package api

import (
	"encoding/json"
	"fmt"
	"net/http"
	"slices"
	"sort"
	"time"

	"github.com/gofiber/fiber/v3"
	"gorm.io/gorm"

	"github.com/karriz-dev/bustar/backend/internal/alloc"
	"github.com/karriz-dev/bustar/backend/internal/domain"
	"github.com/karriz-dev/bustar/backend/internal/festival"
	"github.com/karriz-dev/bustar/backend/internal/score"
	"github.com/karriz-dev/bustar/backend/internal/settle"
	"github.com/karriz-dev/bustar/backend/internal/store"
)

// ── 신탁 · SPC(D-49, api.md §0.15) ─────────────────────────────
//
// 신탁 계좌(모의) 원장은 저장하지 않고 기록(청약 · 배정 · 인출 · 판매 원장 · 정산 · 분배)에서 만든다 — 지금 값은 기록에서
// 계산한다. 사업비 인출(M1~M4)은 발행인(SPC) 요청(Maker) → 신탁 승인(Checker), 정산은 SPC 요청 → 신탁 확정.

var (
	errMilestoneOrder        = newErr(http.StatusConflict, "MILESTONE_ORDER", "마일스톤 순서대로 인출합니다 — 앞 마일스톤이 승인된 뒤 요청할 수 있습니다.")
	errTrustBalance          = newErr(http.StatusConflict, "TRUST_BALANCE_INSUFFICIENT", "인출액이 신탁 잔액보다 큽니다.")
	errDrawdownNotRequested  = newErr(http.StatusConflict, "DRAWDOWN_NOT_REQUESTED", "발행인(SPC)의 인출 요청이 없습니다.")
	errDrawdownsIncomplete   = newErr(http.StatusConflict, "DRAWDOWNS_INCOMPLETE", "사업비 인출 M1 ~ M4 가 모두 승인된 뒤 정산을 요청할 수 있습니다.")
	errSettlementNotReqested = newErr(http.StatusConflict, "SETTLEMENT_NOT_REQUESTED", "발행인(SPC)의 정산 요청이 없습니다.")
	errDrawdownMakerChecker  = newErr(http.StatusConflict, "MAKER_CHECKER", "인출을 요청한 사람과 승인하는 사람이 같을 수 없습니다.")
	errSettleMakerChecker    = newErr(http.StatusConflict, "MAKER_CHECKER", "정산을 요청한 사람과 확정하는 사람이 같을 수 없습니다.")
)

const (
	trustPayee    = "기획사 A (가상) · 공급사(모의)"
	trustNoteText = "청약금 · 출자금 · 매출금을 발행인(SPC)과 분리해 보관합니다. 실제 신탁 계좌가 아닙니다(모의)."
)

type trustAccountDTO struct {
	Trustee string `json:"trustee"`
	Name    string `json:"name"`
	Kind    string `json:"kind"`
	Mock    bool   `json:"mock"`
	Note    string `json:"note"`
}

type trustSummaryDTO struct {
	Deposits    int64 `json:"deposits"`
	Refunds     int64 `json:"refunds"`
	JuniorIn    int64 `json:"juniorIn"`
	Drawn       int64 `json:"drawn"`
	Collections int64 `json:"collections"`
	Payouts     int64 `json:"payouts"`
	Balance     int64 `json:"balance"`
	// TotalIn · TotalOut 은 들어온 줄 · 나간 줄의 합이다(늘 Balance = TotalIn − TotalOut).
	TotalIn  int64 `json:"totalIn"`
	TotalOut int64 `json:"totalOut"`
}

type trustEntryDTO struct {
	Seq          int       `json:"seq"`
	At           time.Time `json:"at"`
	Kind         labeled   `json:"kind"`
	Direction    string    `json:"direction"` // in · out
	Amount       int64     `json:"amount"`
	Balance      int64     `json:"balance"`
	Counterparty string    `json:"counterparty"`
	Memo         string    `json:"memo"`
	Milestone    *string   `json:"milestone"`
	Link         any       `json:"link"`
	order        int
}

type evidenceItemDTO struct {
	Key   string `json:"key"`
	Label string `json:"label"`
}

type evidenceCheckDTO struct {
	Key   string `json:"key"`
	Label string `json:"label"`
	OK    bool   `json:"ok"`
}

type actorRefDTO struct {
	At time.Time   `json:"at"`
	By *roleRefDTO `json:"by"`
}

type drawdownRequestDTO struct {
	At       time.Time   `json:"at"`
	By       *roleRefDTO `json:"by"`
	Evidence []string    `json:"evidence"`
}

type coSignDTO struct {
	Label     string `json:"label"`
	Holder    string `json:"holder"`
	Confirmed bool   `json:"confirmed"`
}

type drawdownDTO struct {
	Milestone  string              `json:"milestone"`
	No         int                 `json:"no"`
	Label      string              `json:"label"`
	DDay       string              `json:"dday"`
	Date       *string             `json:"date"`
	Amount     int64               `json:"amount"`
	Cumulative int64               `json:"cumulative"`
	Items      string              `json:"items"`
	Payee      string              `json:"payee"`
	Evidence   []evidenceItemDTO   `json:"evidence"`
	Status     labeled             `json:"status"`
	Request    *drawdownRequestDTO `json:"request"`
	Approval   *actorRefDTO        `json:"approval"`
	CoSign     coSignDTO           `json:"coSign"`
}

type settlementRequestDTO struct {
	RequestedAt time.Time          `json:"requestedAt"`
	RequestedBy *roleRefDTO        `json:"requestedBy"`
	Evidence    []evidenceCheckDTO `json:"evidence"`
	Confirmed   bool               `json:"confirmed"`
	ConfirmedAt *time.Time         `json:"confirmedAt"`
	ConfirmedBy *roleRefDTO        `json:"confirmedBy"`
}

type trustCheckDTO struct {
	Key      string `json:"key"`
	Label    string `json:"label"`
	OK       *bool  `json:"ok"`
	Expected int64  `json:"expected"`
	Actual   int64  `json:"actual"`
}

type trustDTO struct {
	Account           trustAccountDTO       `json:"account"`
	Balance           int64                 `json:"balance"`
	Summary           trustSummaryDTO       `json:"summary"`
	Stage             labeled               `json:"stage"`
	Entries           []trustEntryDTO       `json:"entries"`
	Drawdowns         []drawdownDTO         `json:"drawdowns"`
	SettlementRequest *settlementRequestDTO `json:"settlementRequest"`
	Checks            []trustCheckDTO       `json:"checks"`
}

// trustBrief 는 인출 응답에 싣는 신탁 요약이다.
type trustBrief struct {
	Balance int64           `json:"balance"`
	Summary trustSummaryDTO `json:"summary"`
	Stage   labeled         `json:"stage"`
}

// 원장 줄 종류(api.md §0.15.2 — 같은 시각이면 이 순서).
var trustKinds = map[string]struct {
	label string
	in    bool
	order int
}{
	"subscription_deposit": {"청약금 입금", true, 1},
	"virtual_deposit":      {"가상 청약 청약금 입금", true, 2},
	"subscription_refund":  {"초과 청약 환급", false, 3},
	"junior_capital":       {"금융사 후순위 출자금 입금", true, 4},
	"drawdown":             {"사업비 인출", false, 5},
	"sales_collection":     {"매출금 집계", true, 6},
	"royalty_payment":      {"부산시 브랜드 로열티 지급", false, 7},
	"junior_payout":        {"금융사 후순위 지급", false, 8},
	"operator_bonus":       {"운영사 성과보수 지급", false, 9},
	"city_fund":            {"부산 축제기금 지급(초과이익)", false, 10},
	"senior_distribution":  {"관객 선순위 분배", false, 11},
}

// trustLedger 는 기록에서 만든 신탁 원장 · 인출 · 대사다(roleOf 가 nil 이면 by 칸을 비운다).
type trustLedger struct {
	view      trustDTO
	recs      *store.TrustRecords
	plan      []festival.Milestone
	approved  int // 승인된 인출 수
	waterfall *festival.SettlementWaterfall
}

func buildTrust(ev *store.Event, in score.Input, recs *store.TrustRecords, roleOf func(string) *roleRefDTO) (*trustLedger, error) {
	in = in.Normalized()
	f := in.Festival
	if f == nil {
		return nil, fmt.Errorf("not festival")
	}
	if roleOf == nil {
		roleOf = func(string) *roleRefDTO { return nil }
	}
	p := profileOf(ev)
	parties := festival.Parties{JuniorName: "금융사 A (가상)", OperatorName: "기획사 A (가상)", CityFundName: "부산 축제기금 (가상)", TrustName: "신탁사 A (가상)"}
	if p != nil {
		parties = p.Parties
	}
	trustName := parties.TrustName
	if trustName == "" {
		trustName = "신탁사 A (가상)"
	}
	price := in.UnitPrice
	t := &trustLedger{recs: recs, plan: festival.DrawdownPlan(f, festival.Dates{StartsOn: ev.StartsOn, EndsOn: ev.EndsOn})}
	var es []trustEntryDTO
	add := func(at time.Time, kind string, amount int64, counterparty, memo string, milestone *string, link any) {
		if amount <= 0 {
			return
		}
		k := trustKinds[kind]
		dir := "out"
		if k.in {
			dir = "in"
		}
		es = append(es, trustEntryDTO{At: at.UTC(), Kind: labeled{Code: kind, Label: k.label}, Direction: dir, Amount: amount,
			Counterparty: counterparty, Memo: memo, Milestone: milestone, Link: link, order: k.order})
	}

	// 1 청약금 · 가상 청약 · 환급 · 금융사 출자(배정 승인 = M1).
	for _, sb := range recs.Subscriptions {
		add(sb.CreatedAt, "subscription_deposit", sb.Amount, fmt.Sprintf("투자자 청약 %s주", commaInt(sb.Units)), "", nil, nil)
	}
	var res alloc.Result
	if recs.AllocationRequest != nil {
		if err := json.Unmarshal(recs.AllocationRequest.Result, &res); err != nil {
			return nil, err
		}
		add(recs.AllocationRequest.CreatedAt, "virtual_deposit", res.Virtual*price,
			fmt.Sprintf("가상 청약 몫 %s주(다른 채널 · 모의)", commaInt(res.Virtual)), "", nil, nil)
	}
	if a := recs.Approval; a != nil {
		for _, l := range res.Lines {
			if l.Units > l.Allocated {
				add(a.CreatedAt, "subscription_refund", (l.Units-l.Allocated)*price,
					fmt.Sprintf("투자자 청약 %s주 → 배정 %s주", commaInt(l.Units), commaInt(l.Allocated)), "", nil, nil)
			}
		}
		add(a.CreatedAt, "subscription_refund", (res.Virtual-res.VirtualAllocated)*price,
			fmt.Sprintf("가상 청약 몫 %s주 → 배정 %s주", commaInt(res.Virtual), commaInt(res.VirtualAllocated)), "", nil, nil)
		m1 := "m1"
		add(a.CreatedAt, "junior_capital", f.Junior(), parties.JuniorName, "배정 확정 = M1 · 모의", &m1, fiber.Map{"type": "allocation"})
	}
	// 2 사업비 인출(승인된 것).
	for _, m := range t.plan {
		if d, ok := recs.Drawdowns[m.Key]; ok && d.Approval != nil {
			key := m.Key
			add(d.Approval.CreatedAt, "drawdown", d.Request.Amount, trustPayee, m.Label, &key, fiber.Map{"type": "drawdown", "milestone": m.Key})
			t.approved++
		}
	}
	// 3 매출금 집계(배치마다 — 회수재원 + 로열티가 늘어난 만큼).
	byBatch := map[int][]store.SalesEntry{}
	batches := []int{}
	for _, r := range recs.Sales {
		if _, ok := byBatch[r.BatchNo]; !ok {
			batches = append(batches, r.BatchNo)
		}
		byBatch[r.BatchNo] = append(byBatch[r.BatchNo], r)
	}
	sort.Ints(batches)
	var cum []store.SalesEntry
	var prevBasis int64
	for _, b := range batches {
		cum = append(cum, byBatch[b]...)
		tt := settle.Sum(in, toSettleEntries(cum))
		fr := f.FromSales(tt.TicketsSold, tt.Ticket, tt.ZoneFnb, tt.ZoneMd, in.UnitPrice)
		basis := fr.RecoveryPool + fr.Royalty
		at := byBatch[b][len(byBatch[b])-1].CreatedAt
		add(at, "sales_collection", basis-prevBasis, "예매처 A · 확장 존 POS(모의)",
			fmt.Sprintf("%d차 배치 · 누적 판매율 %s", b, tt.SellThrough.String()), nil, fiber.Map{"type": "sales_batch", "batchNo": b})
		prevBasis = basis
	}
	// 4 정산 지급(신탁 확정 때) · 관객 선순위 분배(플랫폼 운영자 분배 때).
	if st := recs.Settlement; st != nil {
		var dto settlementDTO
		if err := json.Unmarshal(st.Summary, &dto); err != nil {
			return nil, err
		}
		if w := dto.Waterfall; w != nil {
			t.waterfall = w
			add(st.CreatedAt, "royalty_payment", w.Royalty, parties.CityFundName, "총판매의 "+score.RateFromBp(f.RoyaltyBp).String(), nil, nil)
			add(st.CreatedAt, "junior_payout", w.Junior.Payout, w.Junior.Holder, "원금 + 수익(워터폴)", nil, nil)
			add(st.CreatedAt, "operator_bonus", w.Operator.Amount, w.Operator.Holder, "잔여 "+score.RateFromBp(f.OperatorShareBp).String()+" · 상한 "+score.EokText(f.OperatorCap), nil, nil)
			add(st.CreatedAt, "city_fund", w.City.Fund, w.City.Holder, w.City.Note, nil, nil)
			if d := recs.Distribution; d != nil {
				var link any
				if op := recs.DistributionOp; op != nil {
					link = fiber.Map{"type": "chain", "operation": "distribution", "signature": op.Signature, "explorerUrl": op.ExplorerURL}
				}
				add(d.CreatedAt, "senior_distribution", w.Senior.PerUnitPayout*w.Senior.Units, "관객 선순위 보유자(체인 vKRW · 계좌부)",
					fmt.Sprintf("1주 %s원 × %s주 — 끝전 %s원은 신탁에 남음", commaInt(w.Senior.PerUnitPayout), commaInt(w.Senior.Units), commaInt(w.Senior.Dust)), nil, link)
			}
		}
	}

	sort.SliceStable(es, func(i, j int) bool {
		if !es[i].At.Equal(es[j].At) {
			return es[i].At.Before(es[j].At)
		}
		return es[i].order < es[j].order
	})
	var sum trustSummaryDTO
	for i := range es {
		e := &es[i]
		e.Seq = i + 1
		switch e.Kind.Code {
		case "subscription_deposit", "virtual_deposit":
			sum.Deposits += e.Amount
		case "subscription_refund":
			sum.Refunds += e.Amount
		case "junior_capital":
			sum.JuniorIn += e.Amount
		case "drawdown":
			sum.Drawn += e.Amount
		case "sales_collection":
			sum.Collections += e.Amount
		default:
			sum.Payouts += e.Amount
		}
		if e.Direction == "in" {
			sum.Balance += e.Amount
			sum.TotalIn += e.Amount
		} else {
			sum.Balance -= e.Amount
			sum.TotalOut += e.Amount
		}
		e.Balance = sum.Balance
	}
	if es == nil {
		es = []trustEntryDTO{}
	}

	// 인출 단계.
	status := domain.Status(ev.Status)
	afterIssue := status == domain.StatusIssued || status == domain.StatusOperating
	pastOps := status == domain.StatusSettled || status == domain.StatusDistributed || status == domain.StatusClosed
	dds := make([]drawdownDTO, 0, len(t.plan))
	prevApproved := true
	for i, m := range t.plan {
		lock := "대기(발행 전)"
		switch {
		case pastOps:
			lock = "인출 기간 끝(정산 뒤)"
		case afterIssue && i > 0:
			lock = fmt.Sprintf("대기(M%d 승인 대기)", t.plan[i-1].No)
		}
		ev := make([]evidenceItemDTO, 0, len(m.Evidence))
		for _, x := range m.Evidence {
			ev = append(ev, evidenceItemDTO{Key: x.Key, Label: x.Label})
		}
		d := drawdownDTO{Milestone: m.Key, No: m.No, Label: m.Label, DDay: m.DDay, Date: m.Date, Amount: m.Amount, Cumulative: m.Cumulative,
			Items: m.Items, Payee: trustPayee, Evidence: ev, Status: labeled{Code: "locked", Label: lock},
			CoSign: coSignDTO{Label: "금융사 A 확인(모의)", Holder: parties.JuniorName}}
		rec, has := recs.Drawdowns[m.Key]
		switch {
		case has && rec.Approval != nil:
			d.Status = labeled{Code: "approved", Label: "인출 완료"}
			d.Approval = &actorRefDTO{At: rec.Approval.CreatedAt.UTC(), By: roleOf(rec.Approval.ApprovedBy)}
			d.CoSign.Confirmed = true
		case has:
			d.Status = labeled{Code: "requested", Label: "신탁 승인 대기"}
		case afterIssue && prevApproved:
			d.Status = labeled{Code: "ready", Label: "인출 요청 가능"}
		}
		if has {
			var keys []string
			_ = json.Unmarshal(rec.Request.Evidence, &keys)
			if keys == nil {
				keys = []string{}
			}
			d.Request = &drawdownRequestDTO{At: rec.Request.CreatedAt.UTC(), By: roleOf(rec.Request.RequestedBy), Evidence: keys}
		}
		prevApproved = has && rec.Approval != nil
		dds = append(dds, d)
	}

	// 정산 요청.
	var sr *settlementRequestDTO
	if r := recs.SettlementRequest; r != nil {
		sr = &settlementRequestDTO{RequestedAt: r.CreatedAt.UTC(), RequestedBy: roleOf(r.RequestedBy), Evidence: []evidenceCheckDTO{}}
		_ = json.Unmarshal(r.Evidence, &sr.Evidence)
		if st := recs.Settlement; st != nil {
			at := st.CreatedAt.UTC()
			sr.Confirmed, sr.ConfirmedAt = true, &at
			if st.CreatedBy != nil {
				sr.ConfirmedBy = roleOf(*st.CreatedBy)
			}
		}
	}

	// 대사.
	capex := f.Capex()
	ptr := func(b bool) *bool { return &b }
	checks := []trustCheckDTO{
		{Key: "fundedEqualsCapex", Label: "관객 선순위 청약 확정액 + 금융사 후순위 출자 = 사업비", Expected: capex,
			Actual: sum.Deposits - sum.Refunds + sum.JuniorIn},
		{Key: "drawdownsEqualCapex", Label: "사업비 인출 합계 = 사업비", Expected: capex, Actual: sum.Drawn},
		{Key: "collectionsEqualSales", Label: "매출금 집계 = 판매 원장(회수재원 + 로열티)", Expected: prevBasis, Actual: sum.Collections},
		{Key: "payoutsEqualWaterfall", Label: "정산 지급 = 정산 워터폴(로열티 · 관객 · 금융사 · 운영사 · 부산 기금)"},
		{Key: "closingBalance", Label: "청산 뒤 잔액 = 끝전(dust)"},
	}
	if recs.Approval != nil {
		checks[0].OK = ptr(checks[0].Actual == capex)
	}
	if t.approved == len(t.plan) {
		checks[1].OK = ptr(sum.Drawn == capex)
	}
	if len(batches) > 0 {
		checks[2].OK = ptr(sum.Collections == prevBasis)
	}
	if w := t.waterfall; w != nil && recs.Distribution != nil {
		checks[3].Expected = w.Royalty + w.Senior.Payout + w.Junior.Payout + w.Operator.Amount + w.City.Fund - w.Senior.Dust
		checks[3].Actual = sum.Payouts
		checks[3].OK = ptr(checks[3].Expected == checks[3].Actual)
		checks[4].Expected, checks[4].Actual = w.Senior.Dust, sum.Balance
		checks[4].OK = ptr(sum.Balance == w.Senior.Dust)
	}

	t.view = trustDTO{
		Account: trustAccountDTO{Trustee: trustName, Name: ev.Code + " 관리신탁 계좌(모의)", Kind: "관리형 금전신탁(모의)", Mock: true, Note: trustNoteText},
		Balance: sum.Balance, Summary: sum, Stage: trustStage(recs, sum, t.approved, len(t.plan), batches),
		Entries: es, Drawdowns: dds, SettlementRequest: sr, Checks: checks,
	}
	return t, nil
}

func trustStage(recs *store.TrustRecords, sum trustSummaryDTO, approved, total int, batches []int) labeled {
	switch {
	case recs.Distribution != nil && recs.Settlement != nil:
		return labeled{Code: "closed", Label: "분배 끝 — 끝전만 남음"}
	case recs.Settlement != nil:
		return labeled{Code: "settled", Label: "정산 확정 — 관객 분배 대기"}
	case len(batches) > 0:
		return labeled{Code: "collecting", Label: "매출금 집계 중"}
	case approved == total && total > 0:
		return labeled{Code: "drawn", Label: "사업비 인출 끝"}
	case approved > 0:
		return labeled{Code: "drawing", Label: "사업비 인출 중"}
	case recs.Approval != nil:
		return labeled{Code: "funded", Label: "청약 · 출자 확정 — 사업비 인출 대기"}
	case sum.Deposits > 0:
		return labeled{Code: "subscribing", Label: "청약금 보관 중"}
	}
	return labeled{Code: "empty", Label: "기록 없음"}
}

func (t *trustLedger) brief() trustBrief {
	return trustBrief{Balance: t.view.Balance, Summary: t.view.Summary, Stage: t.view.Stage}
}

func (t *trustLedger) drawdown(milestone string) *drawdownDTO {
	for i := range t.view.Drawdowns {
		if t.view.Drawdowns[i].Milestone == milestone {
			return &t.view.Drawdowns[i]
		}
	}
	return nil
}

// festivalInput 은 축제 종목의 입력이다(아니면 409 not_festival).
func festivalInput(ev *store.Event, action string) (score.Input, error) {
	in, err := decodeInput(ev)
	if err != nil {
		return in, err
	}
	if !in.IsFestival() {
		e := stateConflict(domain.Status(ev.Status), action, "신탁 계좌 · 사업비 인출은 축제(덱 v7) 종목에만 있습니다.")
		if m, ok := e.Details.(map[string]any); ok {
			m["reason"] = "not_festival"
		}
		return in, e
	}
	return in, nil
}

// roleResolver 는 기록의 사람 id 를 역할 이름으로 바꾼다(이름 · id 는 싣지 않는다).
func (s *server) roleResolver(c fiber.Ctx, recs *store.TrustRecords) (func(string) *roleRefDTO, error) {
	ids := []string{}
	for _, d := range recs.Drawdowns {
		ids = append(ids, d.Request.RequestedBy)
		if d.Approval != nil {
			ids = append(ids, d.Approval.ApprovedBy)
		}
	}
	if r := recs.SettlementRequest; r != nil {
		ids = append(ids, r.RequestedBy)
	}
	if st := recs.Settlement; st != nil && st.CreatedBy != nil {
		ids = append(ids, *st.CreatedBy)
	}
	users, err := s.Store.UsersByID(c.Context(), ids)
	if err != nil {
		return nil, err
	}
	return func(id string) *roleRefDTO {
		u, ok := users[id]
		if !ok {
			return nil
		}
		return &roleRefDTO{Role: u.Role, RoleLabel: domain.Role(u.Role).Label()}
	}, nil
}

// readTrust 는 지금 기록으로 원장을 만든다(응답용 — 역할 이름 포함).
func (s *server) readTrust(c fiber.Ctx, ev *store.Event, in score.Input) (*trustLedger, error) {
	recs, err := s.Store.TrustRecords(c.Context(), ev.ID)
	if err != nil {
		return nil, err
	}
	roleOf, err := s.roleResolver(c, recs)
	if err != nil {
		return nil, err
	}
	return buildTrust(ev, in, recs, roleOf)
}

// getTrust 는 GET /api/v1/events/:id/trust — 신탁 계좌(모의) 원장 · 인출 · 정산 요청 · 대사(콘솔 역할).
func (s *server) getTrust(c fiber.Ctx) error {
	ev, err := s.loadEvent(c)
	if err != nil {
		return err
	}
	in, err := festivalInput(ev, "trust")
	if err != nil {
		return err
	}
	t, err := s.readTrust(c, ev, in)
	if err != nil {
		return err
	}
	// 정산 요청 뒤 · 확정 전: 신탁이 확정 전에 보는 워터폴 미리보기(정산 요청 응답의 preview 와 같은 꼴, 저장 안 함).
	var preview *settlementDTO
	if r := t.recs; r.SettlementRequest != nil && r.Settlement == nil {
		p := computeSettlement(ev, in, settle.Sum(in, toSettleEntries(r.Sales)))
		p.Request = t.view.SettlementRequest
		preview = &p
	}
	c.Set(fiber.HeaderCacheControl, "no-store")
	return c.JSON(fiber.Map{"event": toLabeledEvent(ev), "account": t.view.Account, "balance": t.view.Balance, "summary": t.view.Summary,
		"stage": t.view.Stage, "entries": t.view.Entries, "drawdowns": t.view.Drawdowns, "settlementRequest": t.view.SettlementRequest,
		"settlementPreview": preview, "checks": t.view.Checks, "disclosure": disclosure})
}

type drawdownRequestBody struct {
	Milestone string   `json:"milestone"`
	Evidence  []string `json:"evidence"`
}

// requestDrawdown 은 POST /api/v1/events/:id/drawdowns — 사업비 인출 요청(발행인(SPC) = Maker).
func (s *server) requestDrawdown(c fiber.Ctx) error {
	ev, err := s.loadEvent(c)
	if err != nil {
		return err
	}
	in, err := festivalInput(ev, "drawdown")
	if err != nil {
		return err
	}
	var body drawdownRequestBody
	if err := decodeJSON(c, &body); err != nil {
		return err
	}
	plan := festival.DrawdownPlan(in.Normalized().Festival, festival.Dates{StartsOn: ev.StartsOn, EndsOn: ev.EndsOn})
	idx := slices.IndexFunc(plan, func(m festival.Milestone) bool { return m.Key == body.Milestone })
	if idx < 0 {
		return validationErr([]score.FieldError{{Field: "milestone", Message: "milestone 은 m1 · m2 · m3 · m4 중 하나로 적어 주세요."}})
	}
	m := plan[idx]
	if fe := evidenceErrors(m, body.Evidence); fe != nil {
		return validationErr(fe)
	}
	actor := PrincipalFrom(c).UserID
	out, err := s.Store.WithTrustLock(c.Context(), ev.ID, func(tx *gorm.DB, e *store.Event, recs *store.TrustRecords) error {
		if st := domain.Status(e.Status); st != domain.StatusIssued && st != domain.StatusOperating {
			return stateConflict(st, "drawdown", "사업비 인출은 발행 뒤(발행 · 운영 상태)에 요청합니다.")
		}
		if err := milestoneOrder(plan, idx, recs); err != nil {
			return err
		}
		t, err := buildTrust(e, in, recs, nil)
		if err != nil {
			return err
		}
		if m.Amount > t.view.Balance {
			return balanceErr(m.Amount, t.view.Balance)
		}
		evJSON, _ := json.Marshal(body.Evidence)
		return tx.Create(&store.DrawdownRequest{ID: store.NewID(), EventID: e.ID, Milestone: m.Key, Amount: m.Amount, Evidence: evJSON,
			RequestedBy: actor, CreatedAt: time.Now().UTC()}).Error
	})
	if err != nil {
		return err
	}
	t, err := s.readTrust(c, out, in)
	if err != nil {
		return err
	}
	s.Log.Info("drawdown request", "event", out.Code, "milestone", m.Key, "amount", m.Amount, "by", PrincipalFrom(c).Username)
	return c.Status(http.StatusCreated).JSON(fiber.Map{"event": toLabeledEvent(out), "drawdown": t.drawdown(m.Key), "trust": t.brief(),
		"disclosure": disclosure})
}

// approveDrawdown 은 POST /api/v1/events/:id/drawdowns/:milestone/approve — 사업비 인출 승인(신탁 = Checker).
func (s *server) approveDrawdown(c fiber.Ctx) error {
	ev, err := s.loadEvent(c)
	if err != nil {
		return err
	}
	in, err := festivalInput(ev, "drawdown_approve")
	if err != nil {
		return err
	}
	key := c.Params("milestone")
	plan := festival.DrawdownPlan(in.Normalized().Festival, festival.Dates{StartsOn: ev.StartsOn, EndsOn: ev.EndsOn})
	if !slices.ContainsFunc(plan, func(m festival.Milestone) bool { return m.Key == key }) {
		return newErr(http.StatusNotFound, "NOT_FOUND", "그런 마일스톤이 없습니다(m1 ~ m4).")
	}
	actor := PrincipalFrom(c).UserID
	var amount int64
	out, err := s.Store.WithTrustLock(c.Context(), ev.ID, func(tx *gorm.DB, e *store.Event, recs *store.TrustRecords) error {
		if st := domain.Status(e.Status); st != domain.StatusIssued && st != domain.StatusOperating {
			return stateConflict(st, "drawdown_approve", "사업비 인출은 발행 뒤(발행 · 운영 상태)에 승인합니다.")
		}
		d, ok := recs.Drawdowns[key]
		if !ok {
			return errDrawdownNotRequested
		}
		if d.Approval != nil {
			e := *errMilestoneOrder
			e.Message = "이미 승인한 마일스톤입니다."
			e.Details = map[string]any{"milestone": key, "next": nextMilestone(plan, recs)}
			return &e
		}
		if d.Request.RequestedBy == actor {
			return errDrawdownMakerChecker
		}
		t, err := buildTrust(e, in, recs, nil)
		if err != nil {
			return err
		}
		if d.Request.Amount > t.view.Balance {
			return balanceErr(d.Request.Amount, t.view.Balance)
		}
		amount = d.Request.Amount
		return tx.Create(&store.DrawdownApproval{ID: store.NewID(), EventID: e.ID, RequestID: d.Request.ID, ApprovedBy: actor,
			CreatedAt: time.Now().UTC()}).Error
	})
	if err != nil {
		return err
	}
	t, err := s.readTrust(c, out, in)
	if err != nil {
		return err
	}
	s.Log.Info("drawdown approve", "event", out.Code, "milestone", key, "amount", amount, "by", PrincipalFrom(c).Username)
	s.publishOps(opsChain, "drawdown", out.Code, fmt.Sprintf("%s · 사업비 인출 %s 승인 — %s원(신탁 · 모의)", out.Code, upper(key), commaInt(amount)))
	return c.JSON(fiber.Map{"event": toLabeledEvent(out), "drawdown": t.drawdown(key), "trust": t.brief(), "disclosure": disclosure})
}

func upper(k string) string {
	if k == "" {
		return k
	}
	return string(k[0]-'a'+'A') + k[1:]
}

func balanceErr(amount, balance int64) *Error {
	e := *errTrustBalance
	e.Details = map[string]any{"amount": amount, "balance": balance}
	return &e
}

// evidenceErrors 는 인출 근거 검사다 — 그 마일스톤의 키를 모두, 모르는 키 없이.
func evidenceErrors(m festival.Milestone, got []string) []score.FieldError {
	want := map[string]bool{}
	for _, e := range m.Evidence {
		want[e.Key] = true
	}
	seen := map[string]bool{}
	for _, g := range got {
		if !want[g] {
			return []score.FieldError{{Field: "evidence", Message: "모르는 근거입니다: " + g}}
		}
		seen[g] = true
	}
	for _, e := range m.Evidence {
		if !seen[e.Key] {
			return []score.FieldError{{Field: "evidence", Message: "근거를 모두 확인해 주세요: " + e.Label}}
		}
	}
	return nil
}

func nextMilestone(plan []festival.Milestone, recs *store.TrustRecords) any {
	for _, m := range plan {
		if d, ok := recs.Drawdowns[m.Key]; !ok || d.Approval == nil {
			return m.Key
		}
	}
	return nil
}

// milestoneOrder 는 idx 마일스톤을 지금 요청할 수 있는가다(앞 단계 승인 · 이 단계 처음).
func milestoneOrder(plan []festival.Milestone, idx int, recs *store.TrustRecords) error {
	bad := func(msg string) error {
		e := *errMilestoneOrder
		if msg != "" {
			e.Message = msg
		}
		e.Details = map[string]any{"milestone": plan[idx].Key, "next": nextMilestone(plan, recs)}
		return &e
	}
	if _, ok := recs.Drawdowns[plan[idx].Key]; ok {
		return bad("이미 요청한 마일스톤입니다.")
	}
	for _, m := range plan[:idx] {
		if d, ok := recs.Drawdowns[m.Key]; !ok || d.Approval == nil {
			return bad("")
		}
	}
	return nil
}

// settlementEvidence 는 정산 요청 때 서버가 확인한 근거다.
func settlementEvidence(t settle.Totals, total int, festivalOK bool) []evidenceCheckDTO {
	out := []evidenceCheckDTO{{Key: "salesClosed", Label: fmt.Sprintf("판매 마감 · 가상 판매 배치 %d/%d", t.BatchesDone, total), OK: true}}
	if festivalOK {
		out = append(out, evidenceCheckDTO{Key: "drawdownsDone", Label: "사업비 인출 M1 ~ M4 완료(신탁 승인)", OK: true},
			evidenceCheckDTO{Key: "trustReconciled", Label: "신탁 매출금 집계 = 판매 원장", OK: true})
	}
	return out
}

// requestSettlement 는 POST /api/v1/events/:id/settlement/request — 정산 요청(발행인(SPC) = Maker). 상태는 그대로(운영).
func (s *server) requestSettlement(c fiber.Ctx) error {
	ev, err := s.loadEvent(c)
	if err != nil {
		return err
	}
	actor := PrincipalFrom(c).UserID
	var preview settlementDTO
	out, err := s.Store.WithTrustLock(c.Context(), ev.ID, func(tx *gorm.DB, e *store.Event, recs *store.TrustRecords) error {
		st := domain.Status(e.Status)
		if st != domain.StatusOperating {
			return stateConflict(st, "settlement_request", "정산 요청은 운영 상태(판매 뒤)에서 합니다.")
		}
		if recs.SettlementRequest != nil {
			e := stateConflict(st, "settlement_request", "이미 정산을 요청했습니다 — 신탁 확정을 기다립니다.")
			e.Details.(map[string]any)["reason"] = "already_requested"
			return e
		}
		in, err := decodeInput(e)
		if err != nil {
			return err
		}
		t := settle.Sum(in, toSettleEntries(recs.Sales))
		if _, more := settle.Next(in, t.BatchesDone); more {
			return stateConflict(st, "settlement_request",
				fmt.Sprintf("가상 판매 배치를 모두 돌려야 정산합니다(%d/%d).", t.BatchesDone, len(settle.Plan(in))))
		}
		// 신탁이 출자된(배정 확정) 축제 종목은 인출 M1~M4 가 끝나야 한다. 청약 없이 승인에서 바로 발행한 종목(이전 흐름)은
		// 신탁 원장이 비어 인출 단계가 없다.
		fest := in.IsFestival() && recs.Approval != nil
		if fest {
			tl, err := buildTrust(e, in, recs, nil)
			if err != nil {
				return err
			}
			if tl.approved < len(tl.plan) {
				e := *errDrawdownsIncomplete
				e.Details = map[string]any{"approved": tl.approved, "total": len(tl.plan)}
				return &e
			}
		}
		preview = computeSettlement(e, in, t)
		evJSON, _ := json.Marshal(settlementEvidence(t, len(settle.Plan(in)), fest))
		return tx.Create(&store.SettlementRequest{ID: store.NewID(), EventID: e.ID, Evidence: evJSON, RequestedBy: actor,
			CreatedAt: time.Now().UTC()}).Error
	})
	if err != nil {
		return err
	}
	sr, err := s.settlementRequestOf(c, out.ID)
	if err != nil {
		return err
	}
	preview.Request = sr
	s.Log.Info("settlement request", "event", out.Code, "by", PrincipalFrom(c).Username)
	s.publishOps(opsChain, "settlement_request", out.Code, out.Code+" · 발행인(SPC)이 정산을 요청했습니다 — 신탁 확정 대기")
	return c.Status(http.StatusCreated).JSON(fiber.Map{"event": toLabeledEvent(out), "settlementRequest": sr, "preview": preview,
		"disclosure": disclosure})
}

// settlementRequestOf 는 종목의 정산 요청(역할 이름 포함)이다(없으면 nil).
func (s *server) settlementRequestOf(c fiber.Ctx, eventID string) (*settlementRequestDTO, error) {
	recs, err := s.Store.TrustRecords(c.Context(), eventID)
	if err != nil {
		return nil, err
	}
	if recs.SettlementRequest == nil {
		return nil, nil
	}
	roleOf, err := s.roleResolver(c, recs)
	if err != nil {
		return nil, err
	}
	r := recs.SettlementRequest
	sr := &settlementRequestDTO{RequestedAt: r.CreatedAt.UTC(), RequestedBy: roleOf(r.RequestedBy), Evidence: []evidenceCheckDTO{}}
	_ = json.Unmarshal(r.Evidence, &sr.Evidence)
	if st := recs.Settlement; st != nil {
		at := st.CreatedAt.UTC()
		sr.Confirmed, sr.ConfirmedAt = true, &at
		if st.CreatedBy != nil {
			sr.ConfirmedBy = roleOf(*st.CreatedBy)
		}
	}
	return sr, nil
}
