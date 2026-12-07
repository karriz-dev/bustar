package api

import (
	"encoding/json"
	"testing"
	"time"

	"github.com/karriz-dev/bustar/backend/internal/alloc"
	"github.com/karriz-dev/bustar/backend/internal/domain"
	"github.com/karriz-dev/bustar/backend/internal/festival"
	"github.com/karriz-dev/bustar/backend/internal/settle"
	"github.com/karriz-dev/bustar/backend/internal/store"
	"github.com/karriz-dev/bustar/backend/seed"
)

// brfTrustEvent 는 BRF-27 시드 입력 · 프로필의 종목 줄이다(DB 없음).
func brfTrustEvent(t *testing.T, status domain.Status) *store.Event {
	t.Helper()
	in, _ := json.Marshal(seed.BRF27Input())
	pr, _ := json.Marshal(seed.BRF27Profile())
	return &store.Event{ID: "e1", Code: "BRF-27", Status: string(status), Input: in, Profile: pr}
}

// D-49: 청약 → 배정(가상 몫이 끝수를 받음) → 금융사 출자 → M1~M4 인출 → 판매 85% → 정산 지급 → 관객 분배 → 끝전 90,739.
func TestTrustLedgerReconcilesBRF27(t *testing.T) {
	ev := brfTrustEvent(t, domain.StatusClosed)
	in, err := decodeInput(ev)
	if err != nil {
		t.Fatal(err)
	}
	t0 := time.Date(2026, 12, 7, 9, 0, 0, 0, time.UTC)
	at := func(m int) time.Time { return t0.Add(time.Duration(m) * time.Minute) }
	recs := &store.TrustRecords{Drawdowns: map[string]store.Drawdown{}}
	recs.Subscriptions = []store.Subscription{{ID: "s1", EventID: ev.ID, Units: 65, Amount: 650_000, CreatedAt: at(0)}}
	res := alloc.Allocate(in.Units, []alloc.Line{{Key: "s1", Units: 65}}, alloc.VirtualUnits(in.Units, 65, 13000))
	if res.Lines[0].Allocated != 50 || res.Unallocated != 0 || res.Allocated+res.VirtualAllocated != 160_000 {
		t.Fatalf("배정 %+v", res)
	}
	rj, _ := json.Marshal(res)
	recs.AllocationRequest = &store.AllocationRequest{ID: "r1", Result: rj, CreatedAt: at(1)}
	recs.Approval = &store.AllocationApproval{ID: "a1", RequestID: "r1", CreatedAt: at(2)}

	tl, err := buildTrust(ev, in, recs, nil)
	if err != nil {
		t.Fatal(err)
	}
	if tl.view.Balance != 2_432_000_000 || tl.view.Stage.Code != "funded" || tl.view.Summary.Refunds != 480_000_000 ||
		tl.view.Summary.JuniorIn != 832_000_000 || tl.view.Checks[0].OK == nil || !*tl.view.Checks[0].OK {
		t.Fatalf("배정 뒤 %+v %+v", tl.view.Summary, tl.view.Checks[0])
	}
	if d := tl.view.Drawdowns[0].Status; d.Code != "locked" || d.Label != "인출 기간 끝(정산 뒤)" { // closed 상태 — 인출 불가(발행 뒤 · 운영만)
		t.Fatalf("closed 에서 m1 %+v", d)
	}

	plan := festival.DrawdownPlan(in.Festival, festival.Dates{})
	want := []int64{80_000_000, 817_000_000, 275_000_000, 1_260_000_000}
	for i, m := range plan {
		if m.Amount != want[i] {
			t.Fatalf("%s 금액 %d", m.Key, m.Amount)
		}
		recs.Drawdowns[m.Key] = store.Drawdown{
			Request:  store.DrawdownRequest{ID: "q" + m.Key, Milestone: m.Key, Amount: m.Amount, Evidence: []byte(`[]`), CreatedAt: at(10 + 2*i)},
			Approval: &store.DrawdownApproval{ID: "p" + m.Key, RequestID: "q" + m.Key, CreatedAt: at(11 + 2*i)},
		}
	}
	// 판매: 계획 배치를 모두(기본 85%).
	var sold int64
	for i, b := range settle.Plan(in) {
		for _, e := range settle.BatchEntries(in, b, sold) {
			recs.Sales = append(recs.Sales, store.SalesEntry{BatchNo: e.BatchNo, EntryNo: e.EntryNo, Channel: string(e.Channel), Label: e.Label,
				Quantity: e.Quantity, Amount: e.Amount, CreatedAt: at(30 + i)})
		}
		sold = b.CumTickets
	}
	tot := settle.Sum(in, toSettleEntries(recs.Sales))
	dto := computeSettlement(ev, in, tot)
	sj, _ := json.Marshal(dto)
	recs.SettlementRequest = &store.SettlementRequest{ID: "sr", Evidence: []byte(`[]`), CreatedAt: at(40)}
	recs.Settlement = &store.Settlement{ID: "st", Summary: sj, CreatedAt: at(41)}
	recs.Distribution = &store.EventTransition{CreatedAt: at(42)}

	tl, err = buildTrust(ev, in, recs, nil)
	if err != nil {
		t.Fatal(err)
	}
	w := dto.Waterfall
	if w == nil || w.Senior.PerUnitPayout != 11_848 || w.Senior.Dust != 90_739 {
		t.Fatalf("워터폴 %+v", w)
	}
	if tl.view.Summary.Drawn != 2_432_000_000 || tl.view.Summary.Collections != 3_279_647_727 || tl.view.Balance != 90_739 ||
		tl.view.Stage.Code != "closed" {
		t.Fatalf("청산 뒤 %+v stage %v", tl.view.Summary, tl.view.Stage)
	}
	if sm := tl.view.Summary; sm.TotalIn-sm.TotalOut != sm.Balance || sm.TotalIn != sm.Deposits+sm.JuniorIn+sm.Collections ||
		sm.TotalOut != sm.Refunds+sm.Drawn+sm.Payouts {
		t.Fatalf("totalIn · totalOut %+v", sm)
	}
	for _, c := range tl.view.Checks {
		if c.OK == nil || !*c.OK {
			t.Errorf("대사 %s: %+v", c.Key, c)
		}
	}
	for _, e := range tl.view.Entries {
		if e.Balance < 0 {
			t.Fatalf("음수 잔액 %+v", e)
		}
		if e.Kind.Code == "drawdown" && e.Balance == 0 && e.Milestone != nil && *e.Milestone != "m4" {
			t.Fatalf("m4 전에 0 %+v", e)
		}
	}
	// 기준 잔액: 인출 뒤 0, 판매 뒤 32.80억, 정산 지급 뒤 관객 몫, 분배 뒤 끝전.
	bal := map[string]int64{}
	for _, e := range tl.view.Entries {
		bal[e.Kind.Code] = e.Balance
	}
	if bal["drawdown"] != 0 || bal["sales_collection"] != 3_279_647_727 || bal["city_fund"] != 1_895_770_739 || bal["senior_distribution"] != 90_739 {
		t.Fatalf("단계 잔액 %v", bal)
	}
	if a := tl.view.Drawdowns[3]; a.Status.Code != "approved" || !a.CoSign.Confirmed || a.CoSign.Label != "금융사 A 확인(모의)" {
		t.Fatalf("m4 %+v", a)
	}
}

func TestDrawdownRules(t *testing.T) {
	ev := brfTrustEvent(t, domain.StatusIssued)
	in, _ := decodeInput(ev)
	plan := festival.DrawdownPlan(in.Festival, festival.Dates{})
	recs := &store.TrustRecords{Drawdowns: map[string]store.Drawdown{}}
	if err := milestoneOrder(plan, 1, recs); err == nil { // m2 먼저
		t.Fatal("m2 가 m1 앞에 됨")
	} else if e, ok := err.(*Error); !ok || e.Code != "MILESTONE_ORDER" || e.Details.(map[string]any)["next"] != "m1" {
		t.Fatalf("%+v", err)
	}
	if err := milestoneOrder(plan, 0, recs); err != nil {
		t.Fatal(err)
	}
	recs.Drawdowns["m1"] = store.Drawdown{Request: store.DrawdownRequest{Milestone: "m1"}}
	if err := milestoneOrder(plan, 0, recs); err == nil { // 이미 요청
		t.Fatal("m1 두 번")
	}
	if err := milestoneOrder(plan, 1, recs); err == nil { // m1 승인 전
		t.Fatal("m1 승인 전 m2")
	}
	if fe := evidenceErrors(plan[0], []string{"allocationConfirmed", "juniorDeposited"}); fe == nil || fe[0].Field != "evidence" {
		t.Fatalf("근거 빠짐 %+v", fe)
	}
	if fe := evidenceErrors(plan[0], []string{"allocationConfirmed", "juniorDeposited", "issuanceContract", "x"}); fe == nil {
		t.Fatal("모르는 근거")
	}
	if fe := evidenceErrors(plan[0], []string{"issuanceContract", "juniorDeposited", "allocationConfirmed"}); fe != nil {
		t.Fatalf("%+v", fe)
	}
	// 발행 뒤 빈 원장: m1 ready, 나머지 locked, 잔액 0.
	tl, err := buildTrust(ev, in, recs, nil)
	if err != nil {
		t.Fatal(err)
	}
	if tl.view.Drawdowns[0].Status.Code != "requested" || tl.view.Drawdowns[1].Status.Code != "locked" || tl.view.Balance != 0 ||
		tl.view.Drawdowns[1].Status.Label != "대기(M1 승인 대기)" || tl.view.Drawdowns[3].Status.Label != "대기(M3 승인 대기)" {
		t.Fatalf("%+v", tl.view.Drawdowns)
	}
	ev.Status = string(domain.StatusApproved)
	if tl, _ = buildTrust(ev, in, &store.TrustRecords{Drawdowns: map[string]store.Drawdown{}}, nil); tl.view.Drawdowns[2].Status.Label != "대기(발행 전)" {
		t.Fatalf("발행 전 %+v", tl.view.Drawdowns[2].Status)
	}
}

// D-49: allowedActions 에 신탁 · SPC 단계가 실린다(축제 종목만 인출).
func TestAllowedActionsSteps(t *testing.T) {
	has := func(st domain.Status, fest bool, a domain.Action) bool {
		for _, x := range domain.AllowedWithSteps(st, fest) {
			if x == a {
				return true
			}
		}
		return false
	}
	if !has(domain.StatusSubscription, true, domain.ActionAllocationApprove) || !has(domain.StatusSubscription, true, domain.ActionAllocationRequest) {
		t.Error("청약 · 배정 단계")
	}
	if !has(domain.StatusIssued, true, domain.ActionDrawdownRequest) || !has(domain.StatusOperating, true, domain.ActionDrawdownApprove) ||
		has(domain.StatusOperating, false, domain.ActionDrawdownRequest) {
		t.Error("인출 단계")
	}
	if !has(domain.StatusOperating, true, domain.ActionSettleRequest) || !has(domain.StatusOperating, true, domain.ActionSettle) {
		t.Error("정산 요청 · 확정")
	}
	if r := domain.RolesFor(domain.ActionSettle); len(r) != 1 || r[0] != domain.RoleTrustee {
		t.Errorf("정산 확정 역할 %v", r)
	}
	if r := domain.StepRoles(domain.ActionDrawdownRequest); len(r) != 1 || r[0] != domain.RoleIssuer {
		t.Errorf("인출 요청 역할 %v", r)
	}
	if domain.RoleIssuer.Label() != "발행인(SPC)" || domain.RoleTrustee.Label() != "신탁사 A (가상)" ||
		domain.RoleBroker.Label() != "증권사 A (가상)" || domain.RoleOperator.Label() != "플랫폼 운영자(BUSTAR)" {
		t.Error("역할 이름")
	}
}
