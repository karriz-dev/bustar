package api

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"slices"
	"strconv"
	"strings"
	"time"

	"github.com/gofiber/fiber/v3"
	"gorm.io/gorm"

	"github.com/karriz-dev/bustar/backend/internal/alloc"
	"github.com/karriz-dev/bustar/backend/internal/chain"
	"github.com/karriz-dev/bustar/backend/internal/domain"
	"github.com/karriz-dev/bustar/backend/internal/notify"
	"github.com/karriz-dev/bustar/backend/internal/score"
	"github.com/karriz-dev/bustar/backend/internal/store"
	"github.com/karriz-dev/bustar/backend/seed"
)

// ── 청약 · 배정(api.md §5.3.4 · §5.3.5) ───────────────────────────
//
// 업무 규칙: 청약은 청약 · 배정 상태 · KYC 완료 · 지갑 준비만, 배정 요청(Maker, 증권사) 뒤 마감. 배정 확정(Checker,
// 운영자 · 신탁)은 요청한 사람과 달라야 한다. 안분 계산은 internal/alloc. 발행 뒤 배정분 전송은 실제 투자자 줄만(가상
// 청약 몫은 체인 밖 — 계좌부 · 신탁 모의).

const (
	deliverLineBudget = 25 * time.Second // 배정분 한 줄(KYC + 전송, devnet 3~8초)을 시작할 최소 남은 예산
	custodyLabel      = "데모 신탁(모의 연동)"
	deliverPrefix     = "bustar.deliver."
	virtualSubNote    = "가상 청약(다른 채널 · 모의) — 경쟁률 1.3:1 재현"
)

type custodyDTO struct {
	Label        string  `json:"label"`
	Deposited    int64   `json:"deposited"`
	Refund       int64   `json:"refund"`
	RefundStatus labeled `json:"refundStatus"`
	Mock         bool    `json:"mock"`
}

type allocationDTO struct {
	Units       int64      `json:"units"`
	Amount      int64      `json:"amount"`
	Refund      int64      `json:"refund"`
	Ratio       score.Rate `json:"ratio"`
	Method      string     `json:"method"`
	ConfirmedAt time.Time  `json:"confirmedAt"`
}

type tokenDTO struct {
	Mint        string    `json:"mint"`
	Units       int64     `json:"units"`
	Signature   string    `json:"signature"`
	ExplorerURL string    `json:"explorerUrl"`
	Source      string    `json:"source"`
	At          time.Time `json:"at"`
}

type subEventDTO struct {
	ID     string  `json:"id"`
	Code   string  `json:"code"`
	Name   string  `json:"name"`
	Status labeled `json:"status"`
}

type subscriptionDTO struct {
	ID         string         `json:"id"`
	Event      subEventDTO    `json:"event"`
	Units      int64          `json:"units"`
	Amount     int64          `json:"amount"`
	Status     labeled        `json:"status"`
	Custody    custodyDTO     `json:"custody"`
	Allocation *allocationDTO `json:"allocation"`
	Token      *tokenDTO      `json:"token"`
	IsSeed     bool           `json:"isSeed"`
	CreatedAt  time.Time      `json:"createdAt"`
	Investor   *investorRef   `json:"investor,omitempty"` // 콘솔 장부에만
}

// allocResult 는 배정 요청 기록의 계산 결과다.
func allocResult(r *store.AllocationRequest) (alloc.Result, error) {
	var res alloc.Result
	err := json.Unmarshal(r.Result, &res)
	return res, err
}

// deliveryKey 는 배정분 전송 멱등 키의 앞부분이다(청약마다).
func deliveryKey(subID, step string) string { return deliverPrefix + subID + "." + step }

// deliveries 는 종목들의 배정분 전송 성공 기록(청약 ID → 마지막 ok 전송)이다.
func (s *server) deliveries(ctx context.Context, eventIDs []string) (map[string]store.ChainOp, error) {
	out := map[string]store.ChainOp{}
	for _, id := range eventIDs {
		ops, err := s.Store.EventChainOpsByKeyPrefix(ctx, id, deliverPrefix)
		if err != nil {
			return nil, err
		}
		for _, op := range ops {
			rest := strings.TrimPrefix(op.IdempotencyKey, deliverPrefix)
			subID, step, ok := strings.Cut(rest, ".")
			if ok && strings.HasPrefix(step, "transfer") && op.OK && op.Operation == "transfer" {
				out[subID] = op
			}
		}
	}
	return out, nil
}

// subscriptionViews 는 청약 줄들을 응답 꼴로 만든다(종목 · 배정 · 전송 기록을 묶음으로 읽는다).
func (s *server) subscriptionViews(ctx context.Context, subs []store.Subscription) ([]subscriptionDTO, error) {
	var ids []string
	for _, sb := range subs {
		if !slices.Contains(ids, sb.EventID) {
			ids = append(ids, sb.EventID)
		}
	}
	evs, err := s.Store.EventsByID(ctx, ids)
	if err != nil {
		return nil, err
	}
	states, err := s.Store.AllocationStates(ctx, ids)
	if err != nil {
		return nil, err
	}
	dels, err := s.deliveries(ctx, ids)
	if err != nil {
		return nil, err
	}
	confirmed := map[string]alloc.Result{}
	for id, st := range states {
		if st.Approval != nil && st.Request != nil {
			if r, err := allocResult(st.Request); err == nil {
				confirmed[id] = r
			}
		}
	}
	out := make([]subscriptionDTO, 0, len(subs))
	for _, sb := range subs {
		ev := evs[sb.EventID]
		d := subscriptionDTO{ID: sb.ID, Units: sb.Units, Amount: sb.Amount, IsSeed: sb.IsSeed, CreatedAt: sb.CreatedAt,
			Event:   subEventDTO{ID: ev.ID, Code: ev.Code, Name: ev.Name, Status: statusLabeled(ev.Status)},
			Status:  labeled{Code: "applied", Label: "청약 접수"},
			Custody: custodyDTO{Label: custodyLabel, Deposited: sb.Amount, RefundStatus: labeled{Code: "none", Label: ""}, Mock: true}}
		if r, ok := confirmed[sb.EventID]; ok {
			unitPrice := int64(0)
			if sb.Units > 0 {
				unitPrice = sb.Amount / sb.Units
			}
			for _, l := range r.Lines {
				if l.Key != sb.ID {
					continue
				}
				a := &allocationDTO{Units: l.Allocated, Amount: l.Allocated * unitPrice, Ratio: r.Ratio, Method: "pro_rata",
					ConfirmedAt: states[sb.EventID].Approval.CreatedAt}
				a.Refund = sb.Amount - a.Amount
				d.Allocation = a
				d.Custody.Refund = a.Refund
				if a.Refund > 0 {
					d.Custody.RefundStatus = labeled{Code: "refunded", Label: "환급 완료(모의)"}
				}
				if a.Units > 0 {
					d.Status = labeled{Code: "allocated", Label: "배정 완료"}
				} else {
					d.Status = labeled{Code: "refunded", Label: "전액 환급"}
				}
			}
		}
		if op, ok := dels[sb.ID]; ok {
			var req struct {
				Amount string `json:"amount"`
			}
			_ = json.Unmarshal(op.Request, &req)
			n, _ := strconv.ParseInt(req.Amount, 10, 64)
			d.Token = &tokenDTO{Mint: op.Mint, Units: n, Signature: op.Signature, ExplorerURL: op.ExplorerURL, Source: op.Source, At: op.CreatedAt}
		}
		out = append(out, d)
	}
	return out, nil
}

// ── 투자자: 청약 ──

type subscribeRequest struct {
	EventCode string `json:"eventCode"`
	Units     int64  `json:"units"`
}

func (s *server) eventByCode(c fiber.Ctx, code string) (*store.Event, error) {
	code = strings.ToUpper(strings.TrimSpace(code))
	if !codeRe.MatchString(code) {
		return nil, errEventNotFound
	}
	ev, err := s.Store.GetEventByCode(c.Context(), code)
	if errors.Is(err, store.ErrNotFound) {
		return nil, errEventNotFound
	}
	return ev, err
}

// subscribe 는 POST /api/v1/me/subscriptions — 투자자 청약(KYC 완료 · 지갑 준비 · 청약 · 배정 상태 · 배정 요청 전).
func (s *server) subscribe(c fiber.Ctx) error {
	p := PrincipalFrom(c)
	var req subscribeRequest
	if err := decodeJSON(c, &req); err != nil {
		return err
	}
	ev, err := s.eventByCode(c, req.EventCode)
	if err != nil {
		return err
	}
	if p.KYCStatus != string(domain.KYCVerified) {
		return errKYCRequired
	}
	w, err := s.walletOf(c.Context(), p.UserID)
	if err != nil {
		return err
	}
	if !w.Ready {
		return errWalletPending
	}
	in, err := decodeInput(ev)
	if err != nil {
		return err
	}
	if req.Units < 1 || req.Units > in.Units {
		return validationErr([]score.FieldError{{Field: "units", Message: fmt.Sprintf("청약 주수는 1주에서 %d주 사이로 적어 주세요.", in.Units)}})
	}
	sub := &store.Subscription{EventID: ev.ID, UserID: p.UserID, Units: req.Units, Amount: req.Units * in.UnitPrice}
	err = s.Store.InsertSubscription(c.Context(), sub, func(e *store.Event, requested bool) error {
		if st := domain.Status(e.Status); st != domain.StatusSubscription {
			return stateConflict(st, "subscribe", "청약 · 배정 상태의 종목만 청약할 수 있습니다. 지금 상태: "+st.Label()+".")
		}
		if requested {
			return errSubscriptionClosed
		}
		return nil
	})
	if errors.Is(err, store.ErrDuplicate) {
		return newErr(409, "DUPLICATE", "이 종목에는 이미 청약했습니다(종목당 한 건).")
	}
	if err != nil {
		return err
	}
	views, err := s.subscriptionViews(c.Context(), []store.Subscription{*sub})
	if err != nil {
		return err
	}
	s.Log.Info("subscribe", "event", ev.Code, "user", p.UserID, "units", sub.Units)
	s.publishOps(opsSubscription, "created", ev.Code, fmt.Sprintf("%s 님이 %s 에 %s주(%s원) 청약했습니다",
		whoOf(p.UserID, p.DisplayName), ev.Code, notify.Comma(sub.Units), notify.Comma(sub.Amount)))
	return c.Status(fiber.StatusCreated).JSON(fiber.Map{"subscription": views[0], "disclosure": disclosure})
}

// mySubscriptions 는 GET /api/v1/me/subscriptions — 내 청약 · 배정 결과(최근 것부터).
func (s *server) mySubscriptions(c fiber.Ctx) error {
	page := fiber.Query[int](c, "page", 1)
	size := fiber.Query[int](c, "pageSize", 20)
	if page < 1 || size < 1 || size > 100 {
		return badRequest("page 는 1 이상, pageSize 는 1~100 으로 적어 주세요.")
	}
	subs, total, err := s.Store.UserSubscriptions(c.Context(), PrincipalFrom(c).UserID, store.Page{Page: page, PageSize: size})
	if err != nil {
		return err
	}
	items, err := s.subscriptionViews(c.Context(), subs)
	if err != nil {
		return err
	}
	c.Set(fiber.HeaderCacheControl, "no-store")
	return c.JSON(fiber.Map{"items": items, "page": page, "pageSize": size, "total": total})
}

// ── 콘솔: 청약 장부 · 배정 Maker/Checker ──

type countDTO struct {
	Subscribers int64 `json:"subscribers"`
	Units       int64 `json:"units"`
	Amount      int64 `json:"amount"`
}

type virtualDTO struct {
	countDTO
	Note string `json:"note"`
}

type actorDTO struct {
	ID          string `json:"id"`
	DisplayName string `json:"displayName"`
	Role        string `json:"role"`
}

type requestDTO struct {
	ID               string     `json:"id"`
	Version          int        `json:"version"`
	RequestedBy      actorDTO   `json:"requestedBy"`
	RequestedAt      time.Time  `json:"requestedAt"`
	Ratio            score.Rate `json:"ratio"`
	Method           string     `json:"method"`
	AllocatedUnits   int64      `json:"allocatedUnits"`
	VirtualAllocated int64      `json:"virtualAllocatedUnits"`
	UnallocatedUnits int64      `json:"unallocatedUnits"`
}

type allocApprovalDTO struct {
	ApprovedBy actorDTO  `json:"approvedBy"`
	ApprovedAt time.Time `json:"approvedAt"`
	RequestID  string    `json:"requestId"`
}

type deliverySumDTO struct {
	Lines     int `json:"lines"`
	Delivered int `json:"delivered"`
	Failed    int `json:"failed"`
	Pending   int `json:"pending"`
	Skipped   int `json:"-"`
}

type bookDTO struct {
	Status   labeled           `json:"status"`
	Offering offeringDTO       `json:"offering"`
	Applied  countDTO          `json:"applied"`
	Virtual  *virtualDTO       `json:"virtual"`
	Total    countDTO          `json:"total"`
	Demand   score.Rate        `json:"demand"`
	Custody  custodyBookDTO    `json:"custody"`
	Request  *requestDTO       `json:"request"`
	Approval *allocApprovalDTO `json:"approval"`
	Delivery deliverySumDTO    `json:"delivery"`
}

type custodyBookDTO struct {
	Label     string `json:"label"`
	Deposited int64  `json:"deposited"`
	Refund    int64  `json:"refund"`
	Mock      bool   `json:"mock"`
}

func actorOf(users map[string]store.User, id string) actorDTO {
	u := users[id]
	return actorDTO{ID: id, DisplayName: u.DisplayName, Role: u.Role}
}

// computeAlloc 는 지금 청약으로 배정을 계산한다(시드 종목은 가상 청약을 더한다).
func computeAlloc(ev *store.Event, in score.Input, subs []store.Subscription) alloc.Result {
	lines := make([]alloc.Line, 0, len(subs))
	var applied int64
	for _, sb := range subs {
		lines = append(lines, alloc.Line{Key: sb.ID, Units: sb.Units})
		applied += sb.Units
	}
	return alloc.Allocate(in.Units, lines, alloc.VirtualUnits(in.Units, applied, seed.VirtualDemandBp(ev.ID)))
}

// book 은 종목의 청약 장부다(page 는 items 쪽 나눔).
func (s *server) book(c fiber.Ctx, ev *store.Event, page, size int) (fiber.Map, error) {
	ctx := c.Context()
	in, err := decodeInput(ev)
	if err != nil {
		return nil, err
	}
	subs, err := s.Store.EventSubscriptions(ctx, ev.ID)
	if err != nil {
		return nil, err
	}
	states, err := s.Store.AllocationStates(ctx, []string{ev.ID})
	if err != nil {
		return nil, err
	}
	st := states[ev.ID]
	res := computeAlloc(ev, in, subs)
	if st.Request != nil {
		if r, err := allocResult(st.Request); err == nil {
			res = r
		}
	}
	userIDs := []string{}
	for _, sb := range subs {
		userIDs = append(userIDs, sb.UserID)
	}
	if st.Request != nil {
		userIDs = append(userIDs, st.Request.RequestedBy)
	}
	if st.Approval != nil {
		userIDs = append(userIDs, st.Approval.ApprovedBy)
	}
	users, err := s.Store.UsersByID(ctx, userIDs)
	if err != nil {
		return nil, err
	}
	b := bookDTO{Offering: offeringDTO{UnitPrice: in.UnitPrice, Units: in.Units, Amount: in.Offering()},
		Applied: countDTO{Subscribers: int64(len(subs)), Units: res.Applied, Amount: res.Applied * in.UnitPrice},
		Demand:  res.Demand}
	b.Total = b.Applied
	if seed.VirtualDemandBp(ev.ID) > 0 {
		v := &virtualDTO{countDTO: countDTO{Units: res.Virtual, Amount: res.Virtual * in.UnitPrice}, Note: virtualSubNote}
		if res.Virtual > 0 {
			v.Subscribers = int64(seed.VirtualSubscribers(ev.ID))
		}
		b.Virtual = v
		b.Total = countDTO{Subscribers: b.Applied.Subscribers + v.Subscribers, Units: res.Total, Amount: res.Total * in.UnitPrice}
	}
	allocatedAll := res.Allocated + res.VirtualAllocated
	b.Custody = custodyBookDTO{Label: custodyLabel, Deposited: b.Total.Amount, Refund: b.Total.Amount - allocatedAll*in.UnitPrice, Mock: true}
	if st.Request != nil {
		b.Request = &requestDTO{ID: st.Request.ID, Version: st.Request.Version, RequestedBy: actorOf(users, st.Request.RequestedBy),
			RequestedAt: st.Request.CreatedAt, Ratio: res.Ratio, Method: "pro_rata", AllocatedUnits: res.Allocated,
			VirtualAllocated: res.VirtualAllocated, UnallocatedUnits: res.Unallocated}
	}
	if st.Approval != nil {
		b.Approval = &allocApprovalDTO{ApprovedBy: actorOf(users, st.Approval.ApprovedBy), ApprovedAt: st.Approval.CreatedAt,
			RequestID: st.Approval.RequestID}
	}
	switch {
	case st.Approval != nil:
		b.Status = labeled{Code: "confirmed", Label: "배정 확정"}
	case st.Request != nil:
		b.Status = labeled{Code: "requested", Label: "배정 승인 대기"}
	case domain.Status(ev.Status) == domain.StatusSubscription:
		b.Status = labeled{Code: "open", Label: "청약 접수 중"}
	default:
		b.Status = labeled{Code: "not_open", Label: "청약 전"}
	}
	views, err := s.subscriptionViews(ctx, subs)
	if err != nil {
		return nil, err
	}
	ws, err := s.walletsOf(ctx, userIDs)
	if err != nil {
		return nil, err
	}
	for i := range views {
		u := users[subs[i].UserID]
		w := ws[u.ID]
		ref := toInvestorRef(u, &w, true)
		views[i].Investor = &ref
		if views[i].Allocation != nil && views[i].Allocation.Units > 0 {
			b.Delivery.Lines++
			if views[i].Token != nil {
				b.Delivery.Delivered++
			} else {
				b.Delivery.Pending++
			}
		}
	}
	total := len(views)
	from := min((page-1)*size, total)
	to := min(from+size, total)
	return fiber.Map{"event": toLabeledEvent(ev), "book": b, "items": views[from:to], "page": page, "pageSize": size,
		"total": total, "disclosure": disclosure}, nil
}

func pageParams(c fiber.Ctx) (int, int, error) {
	page := fiber.Query[int](c, "page", 1)
	size := fiber.Query[int](c, "pageSize", 20)
	if page < 1 || size < 1 || size > 100 {
		return 0, 0, badRequest("page 는 1 이상, pageSize 는 1~100 으로 적어 주세요.")
	}
	return page, size, nil
}

// getBook 은 GET /api/v1/events/:id/subscriptions — 콘솔: 청약 장부.
func (s *server) getBook(c fiber.Ctx) error {
	ev, err := s.loadEvent(c)
	if err != nil {
		return err
	}
	page, size, err := pageParams(c)
	if err != nil {
		return err
	}
	out, err := s.book(c, ev, page, size)
	if err != nil {
		return err
	}
	c.Set(fiber.HeaderCacheControl, "no-store")
	return c.JSON(out)
}

// openSubscription 은 POST /api/v1/events/:id/subscription/open — 승인 → 청약 · 배정(운영자 · 증권사). 시드 종목이면 시드
// 청약(투자자 A 52주)을 같은 트랜잭션에서 넣는다.
func (s *server) openSubscription(c fiber.Ctx) error {
	ev, err := s.loadEvent(c)
	if err != nil {
		return err
	}
	out, err := s.Store.Transition(c.Context(), ev.ID, domain.ActionOpenSubscribe, PrincipalFrom(c).UserID,
		func(tx *gorm.DB, e *store.Event) error {
			in, err := decodeInput(e)
			if err != nil {
				return err
			}
			if subs := store.SeedSubscriptionsFor(e.ID, in.UnitPrice); len(subs) > 0 {
				return store.InsertSeedSubscriptions(tx, e.ID, subs)
			}
			return nil
		})
	if err != nil {
		return err
	}
	s.Log.Info("subscription open", "event", out.Code, "by", PrincipalFrom(c).Username)
	s.publishOps(opsSubscription, "opened", out.Code, fmt.Sprintf("%s 청약을 열었습니다 — %s", out.Code, PrincipalFrom(c).DisplayName))
	body, err := s.book(c, out, 1, 20)
	if err != nil {
		return err
	}
	return c.JSON(body)
}

// requestAllocation 은 POST /api/v1/events/:id/allocation/request — 배정 요청(Maker: 증권사 · 운영자). 청약 마감.
func (s *server) requestAllocation(c fiber.Ctx) error {
	ev, err := s.loadEvent(c)
	if err != nil {
		return err
	}
	actor := PrincipalFrom(c).UserID
	_, err = s.Store.RequestAllocation(c.Context(), ev.ID, func(e *store.Event, subs []store.Subscription, approved bool) (*store.AllocationRequest, error) {
		st := domain.Status(e.Status)
		if st != domain.StatusSubscription {
			return nil, stateConflict(st, "allocation_request", "청약 · 배정 상태에서만 배정을 요청합니다. 지금 상태: "+st.Label()+".")
		}
		if approved {
			return nil, stateConflict(st, "allocation_request", "이미 배정이 확정되었습니다.")
		}
		in, err := decodeInput(e)
		if err != nil {
			return nil, err
		}
		res := computeAlloc(e, in, subs)
		if res.Total == 0 {
			return nil, validationErr([]score.FieldError{{Field: "subscriptions", Message: "청약이 없어 배정할 수 없습니다."}})
		}
		b, err := json.Marshal(res)
		if err != nil {
			return nil, err
		}
		return &store.AllocationRequest{Offered: res.Offered, Total: res.Total, Allocated: res.Allocated + res.VirtualAllocated,
			Result: b, RequestedBy: actor}, nil
	})
	if err != nil {
		return err
	}
	s.Log.Info("allocation request", "event", ev.Code, "by", PrincipalFrom(c).Username)
	s.publishOps(opsAllocation, "requested", ev.Code, fmt.Sprintf("%s 가 %s 배정을 요청했습니다 — Checker(운영자 · 신탁) 승인 대기",
		PrincipalFrom(c).DisplayName, ev.Code))
	body, err := s.book(c, ev, 1, 20)
	if err != nil {
		return err
	}
	return c.JSON(body)
}

// approveAllocation 은 POST /api/v1/events/:id/allocation/approve — 배정 확정(Checker: 운영자 · 신탁). 요청한 사람과 같으면 409.
func (s *server) approveAllocation(c fiber.Ctx) error {
	ev, err := s.loadEvent(c)
	if err != nil {
		return err
	}
	actor := PrincipalFrom(c).UserID
	_, err = s.Store.ApproveAllocation(c.Context(), ev.ID, actor, func(e *store.Event, req *store.AllocationRequest, approved bool) error {
		st := domain.Status(e.Status)
		if st != domain.StatusSubscription {
			return stateConflict(st, "allocation_approve", "청약 · 배정 상태에서만 배정을 확정합니다. 지금 상태: "+st.Label()+".")
		}
		if approved {
			return stateConflict(st, "allocation_approve", "이미 배정이 확정되었습니다.")
		}
		if req == nil {
			return stateConflict(st, "allocation_approve", "배정 요청이 없습니다. 증권사가 먼저 배정을 요청해야 합니다.")
		}
		return domain.CheckMakerChecker(req.RequestedBy, actor)
	})
	if err != nil {
		return err
	}
	s.Log.Info("allocation approve", "event", ev.Code, "by", PrincipalFrom(c).Username)
	s.notifyAllocation(c, ev)
	s.publishOps(opsAllocation, "approved", ev.Code, fmt.Sprintf("%s 배정을 확정했습니다 — %s", ev.Code, PrincipalFrom(c).DisplayName))
	body, err := s.book(c, ev, 1, 20)
	if err != nil {
		return err
	}
	return c.JSON(body)
}

// ── 배정분 전송 ──

type deliverLineDTO struct {
	SubscriptionID string          `json:"subscriptionId"`
	Investor       investorRef     `json:"investor"`
	Units          int64           `json:"units"`
	Result         labeled         `json:"result"`
	Reason         string          `json:"reason,omitempty"`
	KYC            *chainResultDTO `json:"kyc"`
	Transfer       *chainResultDTO `json:"transfer"`
}

// deliverAllocations 는 POST /api/v1/events/:id/allocation/deliver — 운영자: 배정 확정된 실제 투자자 줄마다 KYC 승인(그 mint)
// → 발행인 → 투자자 배정 수량 전송. 이미 보낸 줄은 건너뛴다(다시 부르면 남은 줄만). 게이트웨이 장애는 그 자리에서 503.
func (s *server) deliverAllocations(c fiber.Ctx) error {
	ev, err := s.loadEvent(c)
	if err != nil {
		return err
	}
	if len(bytes.TrimSpace(c.Body())) > 0 {
		var req struct {
			ReplayScene string `json:"replayScene"`
		}
		if err := decodeJSON(c, &req); err != nil {
			return err
		}
		if req.ReplayScene != "" {
			return validationErr([]score.FieldError{{Field: "replayScene", Message: "배정분 전송에는 대체 기록이 없습니다(라이브만)."}})
		}
	}
	states, err := s.Store.AllocationStates(c.Context(), []string{ev.ID})
	if err != nil {
		return err
	}
	st := states[ev.ID]
	if st.Approval == nil || st.Request == nil {
		return stateConflict(domain.Status(ev.Status), "allocation_deliver", "배정이 확정된 종목만 배정분을 전송합니다(청약 없이 발행한 종목은 S7 전송).")
	}
	mint, err := s.eventMint(c, ev, "allocation_deliver")
	if err != nil {
		return err
	}
	res, err := allocResult(st.Request)
	if err != nil {
		return err
	}
	subs, err := s.Store.EventSubscriptions(c.Context(), ev.ID)
	if err != nil {
		return err
	}
	byID := map[string]store.Subscription{}
	userIDs := []string{}
	for _, sb := range subs {
		byID[sb.ID] = sb
		userIDs = append(userIDs, sb.UserID)
	}
	users, err := s.Store.UsersByID(c.Context(), userIDs)
	if err != nil {
		return err
	}
	ws, err := s.walletsOf(c.Context(), userIDs)
	if err != nil {
		return err
	}
	done, err := s.deliveries(c.Context(), []string{ev.ID})
	if err != nil {
		return err
	}
	lines := []deliverLineDTO{}
	sum := deliverySumDTO{}
	sent := 0
	for _, l := range res.Lines {
		sb, ok := byID[l.Key]
		if !ok || l.Allocated <= 0 {
			continue
		}
		u := users[sb.UserID]
		w := ws[u.ID]
		line := deliverLineDTO{SubscriptionID: sb.ID, Investor: toInvestorRef(u, &w, true), Units: l.Allocated}
		sum.Lines++
		if op, ok := done[sb.ID]; ok {
			_, r := opResult(&op)
			line.Transfer, line.Result = &r, labeled{Code: "already", Label: "이미 전송됨"}
			sum.Delivered++
			lines = append(lines, line)
			continue
		}
		switch {
		case u.KYCStatus != string(domain.KYCVerified):
			line.Result, line.Reason = labeled{Code: "skipped", Label: "건너뜀"}, "KYC 완료가 아닌 투자자입니다."
		case !w.Ready:
			line.Result, line.Reason = labeled{Code: "skipped", Label: "건너뜀"}, "지갑이 아직 없습니다(생성 대기)."
		}
		if line.Result.Code == "skipped" {
			sum.Skipped++
			lines = append(lines, line)
			continue
		}
		// 요청 예산(체인 대기 총합 ~100초)이 모자라면 새 줄을 시작하지 않는다 — 다시 부르면 남은 줄부터.
		if s.chainRemaining(c) < deliverLineBudget {
			line.Result, line.Reason = labeled{Code: "pending", Label: "남음"}, "이번 요청의 시간 예산을 다 써서 멈췄습니다. 다시 누르면 남은 줄부터 보냅니다."
			sum.Pending++
			lines = append(lines, line)
			continue
		}
		kres, kop, err := s.kycOnMint(c, ev, mint, w.Ref(), "approve", 0, false)
		if err != nil {
			return err
		}
		kr := chainResult(kres, kop)
		line.KYC = &kr
		if !kop.OK {
			line.Result, line.Reason = labeled{Code: "failed", Label: "실패"}, "체인이 KYC 승인을 거부했습니다."
			sum.Failed++
			lines = append(lines, line)
			continue
		}
		key, err := s.settledKey(c, deliveryKey(sb.ID, "transfer"), "transfer", mint, w.Ref())
		if err != nil {
			return err
		}
		body := chain.TransferRequest{Mint: mint, From: issuerWallet, To: w.Ref(), Amount: strconv.FormatInt(l.Allocated, 10),
			CreateRecipientAccount: true}
		tres, top, err := s.runChain(c, chainCall{ev: ev, operation: "transfer", path: chain.PathTransfers, key: key, body: body,
			mint: mint, wallet: w.Ref()})
		if err != nil {
			return err
		}
		tr := chainResult(tres, top)
		line.Transfer = &tr
		if top.OK {
			line.Result = labeled{Code: "delivered", Label: "전송 완료"}
			sum.Delivered++
			sent++
			// 체인 성공이 chain_ops 에 기록된 뒤(runChain) — 받은 투자자에게 알린다.
			s.notifyUsers(c.Context(), note{userID: u.ID, typ: notify.AllocationDelivered, eventCode: ev.Code,
				vars: notify.Vars{Event: eventNameOf(ev), Units: l.Allocated},
				data: map[string]any{"subscriptionId": sb.ID, "units": l.Allocated, "mint": mint, "signature": top.Signature,
					"explorerUrl": top.ExplorerURL, "source": top.Source}})
		} else {
			line.Result, line.Reason = labeled{Code: "failed", Label: "실패"}, "체인이 전송을 거부했습니다."
			sum.Failed++
		}
		lines = append(lines, line)
	}
	s.Log.Info("allocation deliver", "event", ev.Code, "lines", sum.Lines, "delivered", sum.Delivered, "failed", sum.Failed)
	if sent > 0 || sum.Failed > 0 {
		s.publishOps(opsAllocation, "delivered", ev.Code, fmt.Sprintf("%s 배정분 전송 — 이번 %d줄 완료 · 누적 %d/%d · 실패 %d · 남음 %d",
			ev.Code, sent, sum.Delivered, sum.Lines, sum.Failed, sum.Pending))
	}
	return c.JSON(fiber.Map{"event": toLabeledEvent(ev), "lines": lines, "summary": fiber.Map{"lines": sum.Lines,
		"delivered": sum.Delivered, "failed": sum.Failed, "skipped": sum.Skipped, "pending": sum.Pending}, "disclosure": disclosure})
}

// notifyAllocation 은 배정 확정(Checker) 뒤 청약한 투자자마다 결과를 알린다(배정 n주 · 0주면 전액 환급).
func (s *server) notifyAllocation(c fiber.Ctx, ev *store.Event) {
	ctx := c.Context()
	states, err := s.Store.AllocationStates(ctx, []string{ev.ID})
	if err != nil {
		s.Log.Warn("notify: 배정 읽기 실패", "kind", store.SafeError(err))
		return
	}
	st := states[ev.ID]
	if st.Request == nil || st.Approval == nil {
		return
	}
	res, err := allocResult(st.Request)
	if err != nil {
		return
	}
	subs, err := s.Store.EventSubscriptions(ctx, ev.ID)
	if err != nil {
		s.Log.Warn("notify: 청약 읽기 실패", "kind", store.SafeError(err))
		return
	}
	in, err := decodeInput(ev)
	if err != nil {
		return
	}
	byID := map[string]store.Subscription{}
	for _, sb := range subs {
		byID[sb.ID] = sb
	}
	var notes []note
	for _, l := range res.Lines {
		sb, ok := byID[l.Key]
		if !ok {
			continue
		}
		amount := l.Allocated * in.UnitPrice
		data := map[string]any{"subscriptionId": sb.ID, "appliedUnits": sb.Units, "units": l.Allocated, "amount": amount,
			"refund": sb.Amount - amount, "ratio": res.Ratio}
		// 0주 배정(전액 환급)도 같은 종류 — 본문은 문구 표의 0주 문장.
		notes = append(notes, note{userID: sb.UserID, typ: notify.SubscriptionAllocated, eventCode: ev.Code, data: data,
			vars: notify.Vars{Event: eventNameOf(ev), Units: l.Allocated, Amount: sb.Amount - amount}})
	}
	s.notifyUsers(ctx, notes...)
}
