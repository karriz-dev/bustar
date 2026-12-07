package api

import (
	"crypto/rand"
	"errors"
	"fmt"
	"strings"
	"time"

	"github.com/gofiber/fiber/v3"

	"github.com/karriz-dev/bustar/backend/internal/domain"
	"github.com/karriz-dev/bustar/backend/internal/score"
	"github.com/karriz-dev/bustar/backend/internal/store"
)

// ── 예매 · 공유 링크(api.md §5.3.7, STAR Stage T15) ─────────────────────
//
// 가상 예매(모의 — 결제 · 발권 없음). 공유 링크 보상은 예매 · 방문에만 잇고 청약 전환에는 걸지 않는다 — 공유 경유
// 예매는 홍보 지표로만 세고 매출 원장 · 판매율 · 청약과 섞지 않는다.

const (
	bookingNotice  = "가상 예매 · 모의 연동 — 실제 결제 · 발권 없음"
	bookingDone    = "가상 예매 데이터 · 모의 연동 — 실제 결제 없음"
	maxBookingQty  = 4
	shareCodeChars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789"
)

type bookingDTO struct {
	Mock        bool    `json:"mock"`
	Provider    string  `json:"provider"`
	Label       string  `json:"label"`
	Product     labeled `json:"product"` // 파는 것 — 축제(v7) 종목은 업그레이드권(D-40), 예전 종목 티켓
	TicketPrice int64   `json:"ticketPrice"`
	MaxQuantity int     `json:"maxQuantity"`
	Open        bool    `json:"open"`
	Notice      string  `json:"notice"`
}

func bookingOf(ev *store.Event, in score.Input) bookingDTO {
	b := bookingDTO{Mock: true, Provider: "BUSTAR 가상 예매처(모의)", Label: "예매하기", Product: productOf(in), TicketPrice: in.TicketPrice,
		MaxQuantity: maxBookingQty, Open: domain.BookingOpen(domain.Status(ev.Status)), Notice: bookingNotice}
	if in.IsFestival() {
		b.Provider = "예매처 A (모의 연동)"
		if p := profileOf(ev); p != nil && p.PassName != "" {
			b.Product.Label = p.PassName
		}
	}
	return b
}

type rewardDTO struct {
	Scope string `json:"scope"`
	Note  string `json:"note"`
}

var shareReward = rewardDTO{Scope: "ticket_or_visit_only", Note: "공유 보상은 예매 · 방문에만 연결되며 청약 전환에는 보상이 없습니다."}

type shareEventDTO struct {
	ID   string `json:"id"`
	Code string `json:"code"`
	Name string `json:"name"`
}

type shareStatsDTO struct {
	Bookings int64 `json:"bookings"`
	Tickets  int64 `json:"tickets"`
}

type shareLinkDTO struct {
	Code      string        `json:"code"`
	URL       string        `json:"url"`
	Event     shareEventDTO `json:"event"`
	Stats     shareStatsDTO `json:"stats"`
	CreatedAt time.Time     `json:"createdAt"`
}

func (s *server) shareLinkDTO(l *store.ShareLink, ev store.Event, st store.ShareStats) shareLinkDTO {
	return shareLinkDTO{Code: l.Code, URL: s.Config.Investor.ShareBaseURL + "/events/" + ev.Code + "?s=" + l.Code,
		Event: shareEventDTO{ID: ev.ID, Code: ev.Code, Name: ev.Name}, Stats: shareStatsDTO{Bookings: st.Bookings, Tickets: st.Tickets},
		CreatedAt: l.CreatedAt}
}

func newShareCode() (string, error) {
	b := make([]byte, 10)
	if _, err := rand.Read(b); err != nil {
		return "", err
	}
	out := make([]byte, len(b))
	for i, x := range b {
		out[i] = shareCodeChars[int(x)%len(shareCodeChars)]
	}
	return "s_" + string(out), nil
}

var shareCodeRe = func(c string) bool {
	if !strings.HasPrefix(c, "s_") || len(c) != 12 {
		return false
	}
	for _, r := range c[2:] {
		if !strings.ContainsRune(shareCodeChars, r) {
			return false
		}
	}
	return true
}

type shareLinkRequest struct {
	EventCode string `json:"eventCode"`
}

// createShareLink 는 POST /api/v1/me/share-links — 계정 · 종목마다 링크 하나(처음 201, 있으면 200).
func (s *server) createShareLink(c fiber.Ctx) error {
	var req shareLinkRequest
	if err := decodeJSON(c, &req); err != nil {
		return err
	}
	ev, err := s.eventByCode(c, req.EventCode)
	if err != nil {
		return err
	}
	code, err := newShareCode()
	if err != nil {
		return err
	}
	l, created, err := s.Store.ShareLinkFor(c.Context(), ev.ID, PrincipalFrom(c).UserID, code)
	if err != nil {
		return err
	}
	st, err := s.Store.ShareLinkStats(c.Context(), l)
	if err != nil {
		return err
	}
	status := fiber.StatusOK
	if created {
		status = fiber.StatusCreated
	}
	return c.Status(status).JSON(fiber.Map{"shareLink": s.shareLinkDTO(l, *ev, st), "reward": shareReward})
}

// myShareLinks 는 GET /api/v1/me/share-links — 내 링크와 집계.
func (s *server) myShareLinks(c fiber.Ctx) error {
	links, stats, err := s.Store.ShareLinksOf(c.Context(), PrincipalFrom(c).UserID)
	if err != nil {
		return err
	}
	var ids []string
	for _, l := range links {
		ids = append(ids, l.EventID)
	}
	evs, err := s.Store.EventsByID(c.Context(), ids)
	if err != nil {
		return err
	}
	items := make([]shareLinkDTO, 0, len(links))
	for i := range links {
		ev, ok := evs[links[i].EventID]
		if !ok {
			continue
		}
		items = append(items, s.shareLinkDTO(&links[i], ev, stats[links[i].ID]))
	}
	c.Set(fiber.HeaderCacheControl, "no-store")
	return c.JSON(fiber.Map{"items": items, "reward": shareReward})
}

type bookingRequest struct {
	EventCode string `json:"eventCode"`
	Quantity  int    `json:"quantity"`
	ShareCode string `json:"shareCode"`
}

// publicBooking 은 POST /api/v1/public/bookings — 로그인 없음, 가상 예매. 공유 코드가 그 종목의 것이면 공유 경유로 센다.
func (s *server) publicBooking(c fiber.Ctx) error {
	var req bookingRequest
	if err := decodeJSON(c, &req); err != nil {
		return err
	}
	ev, err := s.eventByCode(c, req.EventCode)
	if err != nil {
		return err
	}
	if req.Quantity < 1 || req.Quantity > maxBookingQty {
		return validationErr([]score.FieldError{{Field: "quantity", Message: "예매 수량은 1~4장으로 적어 주세요."}})
	}
	st := domain.Status(ev.Status)
	if !domain.BookingOpen(st) {
		return stateConflict(st, "booking", "종료된 종목은 예매를 받지 않습니다.")
	}
	in, err := decodeInput(ev)
	if err != nil {
		return err
	}
	b := &store.Booking{EventID: ev.ID, Quantity: req.Quantity, Amount: int64(req.Quantity) * in.TicketPrice}
	if code := strings.TrimSpace(req.ShareCode); code != "" && shareCodeRe(code) {
		l, err := s.Store.ShareLinkByCode(c.Context(), code)
		if err != nil && !errors.Is(err, store.ErrNotFound) {
			return err
		}
		if l != nil && l.EventID == ev.ID {
			b.ShareLinkID = &l.ID
		}
	}
	if err := s.Store.InsertBooking(c.Context(), b); err != nil {
		return err
	}
	via := ""
	if b.ShareLinkID != nil {
		via = "(공유 링크 경유)"
	}
	s.publishOps(opsBooking, "created", ev.Code, fmt.Sprintf("%s 가상 예매 %d장%s", ev.Code, b.Quantity, via))
	return c.Status(fiber.StatusCreated).JSON(fiber.Map{
		"booking": fiber.Map{"id": b.ID, "eventCode": ev.Code, "quantity": b.Quantity, "amount": b.Amount,
			"viaShare": b.ShareLinkID != nil, "createdAt": b.CreatedAt},
		"notice": bookingDone, "reward": shareReward})
}

// eventPromotion 은 GET /api/v1/events/:id/promotion — 콘솔: 홍보 지표(R4.6).
func (s *server) eventPromotion(c fiber.Ctx) error {
	ev, err := s.loadEvent(c)
	if err != nil {
		return err
	}
	p, err := s.Store.PromotionOf(c.Context(), ev.ID)
	if err != nil {
		return err
	}
	c.Set(fiber.HeaderCacheControl, "no-store")
	return c.JSON(fiber.Map{"event": toLabeledEvent(ev), "promotion": fiber.Map{
		"shareLinks": p.ShareLinks,
		"bookings": fiber.Map{"total": p.Bookings, "tickets": p.Tickets, "viaShare": p.ViaShare,
			"viaShareTickets": p.ViaShareTickets},
		"subscribers": p.Subscribers, "virtual": true,
		"notice": "가상 예매 · 모의 연동 — 공유 보상은 예매 · 방문에만, 청약 전환 보상 없음"}, "disclosure": disclosure})
}
