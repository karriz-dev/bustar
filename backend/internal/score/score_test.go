package score

import (
	"reflect"
	"strings"
	"testing"
)

// wave27 은 docs/concept.md §5.1 의 WAVE-27 입력이다(시드와 별도로 여기서 규칙을 고정한다).
func wave27() Input {
	return Input{
		ProjectCost:           750_000_000,
		TicketCapacity:        16_000,
		TicketPrice:           45_000,
		SponsorRevenue:        200_000_000,
		FnbMdRevenue:          80_000_000,
		BaseSellThroughBp:     8500,
		PrevYearSellThroughBp: 8500,

		UnitPrice:                 10_000,
		Units:                     40_000,
		SubordinatedAmount:        200_000_000,
		SponsorPrepayAmount:       150_000_000,
		SponsorPrepayConfirmed:    false,
		InvestorProfitShareBp:     4000,
		RainInsurance:             false,
		MilestoneDrawdown:         true,
		ThirdPartyCustody:         true,
		PrincipalFirst:            true,
		SalesDataLinked:           true,
		TermMonths:                4,
		SettlementProcedure:       true,
		RefundOnUndersubscription: false,

		Venue:                VenueOutdoor,
		EventDays:            2,
		HeadlinerConfirmed:   false,
		IssuerPriorEditions:  2,
		ArtistContractSigned: true,
		VenueContractSigned:  true,
		SponsorTier:          SponsorGeneral,
		BrokerStatus:         PartyNegotiating,
		TrusteeStatus:        PartyNegotiating,

		ConflictDisclosed:     false,
		PerksSeparated:        true,
		ReferralTicketOnly:    true,
		RiskDisclosureWritten: true,

		Recurring:          true,
		LocalTourismLinked: true,
	}
}

func TestWave27InputValid(t *testing.T) {
	if errs := wave27().Validate(); len(errs) != 0 {
		t.Fatalf("WAVE-27 입력이 검증을 통과해야 한다: %+v", errs)
	}
	in := wave27()
	if got := in.Offering(); got != 400_000_000 {
		t.Errorf("모집액 = %d, want 4억", got)
	}
	if got := in.FundingTotal(); got != in.ProjectCost {
		t.Errorf("조달 합계 = %d, want 사업비 %d", got, in.ProjectCost)
	}
}

// 덱 04① · concept.md §3.1: 기본 72 · 조건부(20/35 · 28/35 · 24/30).
func TestWave27BaseScore(t *testing.T) {
	r := Score(wave27())
	if r.Total != 72 {
		t.Fatalf("총점 = %d, want 72", r.Total)
	}
	if r.Verdict.Code != "conditional" || r.Verdict.ShortLabel != "조건부" || r.Verdict.Label != "조건부추진" {
		t.Errorf("판정 = %+v, want conditional · 조건부 · 조건부추진", r.Verdict)
	}
	wantGroups := map[string][2]int{"assetStability": {20, 35}, "structuring": {28, 35}, "feasibility": {24, 30}}
	for _, g := range r.Groups {
		w := wantGroups[g.Key]
		if g.Score != w[0] || g.Max != w[1] {
			t.Errorf("묶음 %s = %d/%d, want %d/%d", g.Name, g.Score, g.Max, w[0], w[1])
		}
	}
	want := map[string][2]int{
		"assetRisk": {6, 10}, "cashFlowStability": {6, 15}, "counterpartyCredit": {8, 10},
		"creditEnhancement": {15, 20}, "structureFit": {9, 10}, "maturityRepayment": {4, 5},
		"issuanceFeasibility": {8, 10}, "regulatoryFit": {7, 10}, "marketability": {5, 5}, "scalability": {4, 5},
	}
	n := 0
	for _, g := range r.Groups {
		for _, ind := range g.Indicators {
			n++
			w, ok := want[ind.Key]
			if !ok {
				t.Errorf("알 수 없는 지표 %s", ind.Key)
				continue
			}
			if ind.Score != w[0] || ind.Max != w[1] {
				t.Errorf("지표 %s = %d/%d, want %d/%d (%+v)", ind.Name, ind.Score, ind.Max, w[0], w[1], ind.Items)
			}
			maxSum := 0
			for _, it := range ind.Items {
				maxSum += it.MaxPoints
			}
			if maxSum != ind.Max {
				t.Errorf("지표 %s 항목 만점 합 %d ≠ 지표 만점 %d", ind.Name, maxSum, ind.Max)
			}
		}
	}
	if n != 10 {
		t.Errorf("지표 수 = %d, want 10", n)
	}
	if ind, _ := r.Indicator("cashFlowStability"); !ind.Weak {
		t.Errorf("현금흐름 안정성 6/15 는 약한 지표여야 한다")
	}
}

// 덱 04①: 우천 취소보험 + 협찬 선입금 1.5억 확정 → 현금흐름 +4, 신용보강 +2 → 78.
func TestWave27Reinforced(t *testing.T) {
	cmp := Reinforce(wave27(), DefaultReinforcement())
	if cmp.Before.Total != 72 || cmp.After.Total != 78 || cmp.TotalDelta != 6 {
		t.Fatalf("보강 %d → %d (Δ%d), want 72 → 78 (Δ6)", cmp.Before.Total, cmp.After.Total, cmp.TotalDelta)
	}
	if cmp.After.Verdict.Code != "conditional" {
		t.Errorf("보강 후 판정 = %s, want conditional", cmp.After.Verdict.Code)
	}
	want := map[string]int{"cashFlowStability": 4, "creditEnhancement": 2}
	if len(cmp.Deltas) != len(want) {
		t.Fatalf("바뀐 지표 = %+v, want 현금흐름 +4 · 신용보강 +2 만", cmp.Deltas)
	}
	for _, d := range cmp.Deltas {
		if want[d.Key] != d.Delta {
			t.Errorf("지표 %s Δ%d, want Δ%d", d.Name, d.Delta, want[d.Key])
		}
	}
	if ind, _ := cmp.After.Indicator("cashFlowStability"); ind.Score != 10 {
		t.Errorf("보강 후 현금흐름 = %d, want 10", ind.Score)
	}
	if ind, _ := cmp.After.Indicator("creditEnhancement"); ind.Score != 17 {
		t.Errorf("보강 후 신용보강 = %d, want 17", ind.Score)
	}
	// 보험 · 선입금은 손익 모형을 바꾸지 않는다.
	if cmp.Before.KeyFigures != cmp.After.KeyFigures {
		t.Errorf("보강이 손익 핵심값을 바꿨다: %+v → %+v", cmp.Before.KeyFigures, cmp.After.KeyFigures)
	}
}

// concept.md §5.1: 손익분기 65.3%, 손실 시작 37.5% 미만.
func TestWave27Thresholds(t *testing.T) {
	sim := Simulate(wave27(), 100)
	if !sim.BreakEven.Exists || sim.BreakEven.SellThrough.Pct != 65.3 || sim.BreakEven.SellThrough.Bp != 6528 {
		t.Errorf("손익분기 = %+v, want 65.3%% (6528bp)", sim.BreakEven)
	}
	if !sim.LossStart.Exists || sim.LossStart.SellThrough.Pct != 37.5 || sim.LossStart.SellThrough.Bp != 3750 {
		t.Errorf("손실 시작 = %+v, want 37.5%% (3750bp)", sim.LossStart)
	}
	r := Score(wave27())
	if r.KeyFigures.BreakEven != sim.BreakEven || r.KeyFigures.LossStart != sim.LossStart {
		t.Errorf("채점의 핵심값이 시뮬과 다르다")
	}
	if r.KeyFigures.BaseReturn.Pct != 14.2 {
		t.Errorf("기본 판매율 수익률 = %v, want 14.2", r.KeyFigures.BaseReturn.Pct)
	}
	// 37.5% 정확히는 후순위가 다 흡수(0%), 그 아래는 손실.
	at := RowAt(wave27(), 3750)
	if at.Zone != ZoneAbsorbed || at.InvestorProfit != 0 || at.SubordinatedAbsorbed != 200_000_000 {
		t.Errorf("37.5%% 행 = %+v, want 후순위 2억 흡수 · 투자자 0", at)
	}
	below := RowAt(wave27(), 3740)
	if below.Zone != ZoneLoss || below.InvestorProfit >= 0 {
		t.Errorf("37.4%% 행 = %+v, want 원금 손실", below)
	}
	if r := RowAt(wave27(), 6530); r.OperatingProfit < 0 {
		t.Errorf("65.3%% 영업손익 = %d, want ≥ 0", r.OperatingProfit)
	}
	if r := RowAt(wave27(), 6520); r.OperatingProfit >= 0 {
		t.Errorf("65.2%% 영업손익 = %d, want < 0", r.OperatingProfit)
	}
}

// concept.md §5.1 민감도 표, 수익률은 D-18(반올림 전 금액으로 정확히 계산).
func TestWave27Sensitivity(t *testing.T) {
	type want struct {
		bp, total, op, investorProfit, sub int64
		ret                                float64
		zone                               Zone
		totalEok, opEok                    string // 덱 표의 0.1억 표기
	}
	rows := []want{
		{10000, 1_000_000_000, 250_000_000, 100_000_000, 0, 25.0, ZoneProfit, "10.0", "+2.5"},
		{8500, 892_000_000, 142_000_000, 56_800_000, 0, 14.2, ZoneProfit, "8.9", "+1.4"},
		{6000, 712_000_000, -38_000_000, 0, 38_000_000, 0, ZoneAbsorbed, "7.1", "−0.4"},
		{3000, 496_000_000, -254_000_000, -54_000_000, 200_000_000, -13.5, ZoneLoss, "5.0", "−2.5"},
	}
	sim := Simulate(wave27(), 50)
	if len(sim.Sensitivity) != 4 {
		t.Fatalf("민감도 행 = %d, want 4", len(sim.Sensitivity))
	}
	for i, w := range rows {
		got := sim.Sensitivity[i]
		if got.SellThrough.Bp != w.bp || got.TotalRevenue != w.total || got.OperatingProfit != w.op ||
			got.InvestorProfit != w.investorProfit || got.SubordinatedAbsorbed != w.sub ||
			got.InvestorReturn.Pct != w.ret || got.Zone != w.zone {
			t.Errorf("판매율 %d bp 행 = %+v, want %+v", w.bp, got, w)
		}
		if got.InvestorPayout != 400_000_000+w.investorProfit {
			t.Errorf("판매율 %d bp 투자자 회수액 = %d", w.bp, got.InvestorPayout)
		}
		if s := eok(got.TotalRevenue, false); s != w.totalEok {
			t.Errorf("판매율 %d bp 총매출 표기 = %s억, want %s억", w.bp, s, w.totalEok)
		}
		if s := eok(got.OperatingProfit, true); s != w.opEok {
			t.Errorf("판매율 %d bp 영업손익 표기 = %s억, want %s억", w.bp, s, w.opEok)
		}
	}
	if sim.Sensitivity[1].InvestorReturn.Bp != 1420 || sim.Sensitivity[3].InvestorReturn.Bp != -1350 {
		t.Errorf("수익률 bp = %d · %d, want 1420 · −1350", sim.Sensitivity[1].InvestorReturn.Bp, sim.Sensitivity[3].InvestorReturn.Bp)
	}
	if sim.Base.SellThrough.Bp != 8500 || sim.Base.InvestorReturn.Pct != 14.2 {
		t.Errorf("기본 행 = %+v", sim.Base)
	}
}

// eok 은 덱 표처럼 0.1억 단위로 반올림해 적는다(시험 전용 — 화면 표기는 프런트 formatWon).
func eok(won int64, signed bool) string {
	tenth := roundDiv(won, 10_000_000)
	neg := tenth < 0
	if neg {
		tenth = -tenth
	}
	s := itoa(tenth/10) + "." + itoa(tenth%10)
	switch {
	case neg:
		return "−" + s
	case signed && tenth > 0:
		return "+" + s
	}
	return s
}

func itoa(v int64) string {
	if v == 0 {
		return "0"
	}
	var b []byte
	for v > 0 {
		b = append([]byte{byte('0' + v%10)}, b...)
		v /= 10
	}
	return string(b)
}

func TestSimulationGrid(t *testing.T) {
	sim := Simulate(wave27(), 100)
	// 0~100% 101 칸 + 기준선 2개(37.5 · 65.28 — 85 는 격자 위).
	if len(sim.Rows) != 103 {
		t.Fatalf("행 수 = %d, want 103", len(sim.Rows))
	}
	prev := int64(-1)
	var prevRet int64 = -1 << 62
	marks := map[string]int64{}
	for _, r := range sim.Rows {
		if r.SellThrough.Bp <= prev {
			t.Fatalf("행이 오름차순이 아니다: %d 뒤 %d", prev, r.SellThrough.Bp)
		}
		prev = r.SellThrough.Bp
		if r.InvestorReturn.Bp < prevRet {
			t.Fatalf("수익률이 판매율과 함께 줄었다(%d bp)", r.SellThrough.Bp)
		}
		prevRet = r.InvestorReturn.Bp
		for _, m := range r.Markers {
			marks[m] = r.SellThrough.Bp
		}
	}
	if marks[MarkerBase] != 8500 || marks[MarkerBreakEven] != 6528 || marks[MarkerLossStart] != 3750 {
		t.Errorf("기준선 = %+v", marks)
	}
	if sim.FundingGap != 0 || sim.Offering != 400_000_000 {
		t.Errorf("조달 = %+v", sim)
	}
	if s := Simulate(wave27(), 1); s.StepBp != 10 {
		t.Errorf("간격 하한 = %d, want 10", s.StepBp)
	}
}

// 후순위를 빼면 손실 시작이 손익분기와 같아지고 신용보강이 크게 떨어진다.
func TestWithoutSubordination(t *testing.T) {
	zero := int64(0)
	in := Reinforcement{SubordinatedAmount: &zero}.Apply(wave27())
	sim := Simulate(in, 100)
	if sim.LossStart.SellThrough != sim.BreakEven.SellThrough {
		t.Errorf("후순위 0: 손실 시작 %+v ≠ 손익분기 %+v", sim.LossStart, sim.BreakEven)
	}
	r := Score(in)
	ce, _ := r.Indicator("creditEnhancement")
	if ce.Score != 2 || r.Total != 59 || r.Verdict.Code != "restructure" {
		t.Errorf("후순위 0: 신용보강 %d · 총점 %d · %s, want 2 · 59 · restructure", ce.Score, r.Total, r.Verdict.Code)
	}
	if row := RowAt(in, 6000); row.Zone != ZoneLoss || row.InvestorReturn.Pct != -9.5 {
		t.Errorf("후순위 0, 60%% 행 = %+v, want −9.5%%", row)
	}
}

// 입력 한 값을 바꾸면 점수가 바뀐다(R1.1 — 하드코딩이 아님).
func TestInputChangesScore(t *testing.T) {
	in := wave27()
	in.ConflictDisclosed = true // 신고서에 이해상충 · 후순위 기재
	if got := Score(in).Total; got != 75 {
		t.Errorf("이해상충 기재 후 총점 = %d, want 75", got)
	}
	in = wave27()
	in.ProjectCost = 800_000_000 // 사업비 +0.5억 → 손익분기 · 손실 시작이 오른다
	sim := Simulate(in, 100)
	if sim.BreakEven.SellThrough.Pct != 72.2 || sim.LossStart.SellThrough.Pct != 44.4 {
		t.Errorf("사업비 8억: 손익분기 %v · 손실 시작 %v, want 72.2 · 44.4", sim.BreakEven.SellThrough.Pct, sim.LossStart.SellThrough.Pct)
	}
	if got := Score(in).Total; got >= 72 {
		t.Errorf("사업비 8억 총점 = %d, want < 72", got)
	}
}

func TestThresholdEdges(t *testing.T) {
	in := wave27()
	in.SubordinatedAmount = 600_000_000 // 고정 매출 2.8억 + 후순위 6억 > 사업비 7.5억
	if ls := Simulate(in, 100).LossStart; ls.Exists || ls.SellThrough.Bp != 0 {
		t.Errorf("후순위 과다: 손실 시작 = %+v, want 없음(0%%)", ls)
	}
	in = wave27()
	in.ProjectCost = 2_000_000_000 // 100% 에도 적자
	if be := Simulate(in, 100).BreakEven; be.Exists || be.SellThrough.Bp != BpOne {
		t.Errorf("사업비 20억: 손익분기 = %+v, want 없음(100%%)", be)
	}
	in = wave27()
	in.TicketCapacity = 0
	if be := Simulate(in, 100).BreakEven; be.Exists {
		t.Errorf("티켓 없음: 손익분기 = %+v, want 없음", be)
	}
	_ = Score(in) // 티켓이 없어도 채점이 멈추지 않는다
}

func TestValidate(t *testing.T) {
	in := wave27()
	in.ProjectCost = 0
	in.BaseSellThroughBp = 12000
	in.Venue = "rooftop"
	in.SponsorPrepayAmount = 300_000_000
	errs := in.Validate()
	fields := map[string]bool{}
	for _, e := range errs {
		fields[e.Field] = true
		if e.Message == "" {
			t.Errorf("빈 오류 문장: %+v", e)
		}
	}
	for _, f := range []string{"projectCost", "baseSellThroughBp", "venue", "sponsorPrepayAmount"} {
		if !fields[f] {
			t.Errorf("%s 오류가 없다: %+v", f, errs)
		}
	}
}

func TestRateRounding(t *testing.T) {
	cases := []struct {
		num, den int64
		bp       int64
		pct      float64
	}{
		{1, 8, 1250, 12.5},
		{-1, 8, -1250, -12.5},
		{47, 72, 6528, 65.3},
		{2, 3, 6667, 66.7},
		{-2, 3, -6667, -66.7},
		{1, 2000, 5, 0.1},    // 0.05% → 0.1%
		{-1, 2000, -5, -0.1}, // 0 에서 먼 쪽
		{0, 5, 0, 0},
	}
	for _, c := range cases {
		r := NewRate(c.num, c.den)
		if r.Bp != c.bp || r.Pct != c.pct {
			t.Errorf("NewRate(%d,%d) = %+v, want {%d %v}", c.num, c.den, r, c.bp, c.pct)
		}
	}
	if VerdictFor(85).Code != "proceed" || VerdictFor(84).Code != "conditional" || VerdictFor(70).Code != "conditional" ||
		VerdictFor(69).Code != "restructure" || VerdictFor(50).Code != "restructure" || VerdictFor(49).Code != "hold" {
		t.Errorf("판정 경계가 덱 06 각주와 다르다")
	}
}

func TestTopicParticle(t *testing.T) {
	cases := map[string]string{"사업비": "사업비는", "기본 판매율": "기본 판매율은", "협찬 선입금": "협찬 선입금은", "F&B · MD 매출": "F&B · MD 매출은", "MD": "MD는"}
	for in, want := range cases {
		if got := topic(in); got != want {
			t.Errorf("topic(%q) = %q, want %q", in, got, want)
		}
	}
}

// 근거 문장 · 신고서의 출처: 모든 채점 항목이 입력 칸에 이어지고, 칸 이름은 Input 의 JSON 이름이다.
func TestItemFieldsCoverAllItems(t *testing.T) {
	tags := map[string]bool{}
	rt := reflect.TypeOf(Input{})
	for i := range rt.NumField() {
		if name := strings.Split(rt.Field(i).Tag.Get("json"), ",")[0]; name != "festival" {
			tags[name] = true
		}
	}
	ft := reflect.TypeOf(Festival{}) // 축제(v7) 칸은 "festival.<칸>"
	for i := range ft.NumField() {
		tags["festival."+strings.Split(ft.Field(i).Tag.Get("json"), ",")[0]] = true
	}
	for f := range FieldLabels {
		if !tags[f] {
			t.Errorf("FieldLabels 의 %s 는 입력 칸이 아니다", f)
		}
	}
	if len(FieldLabels) != len(tags) {
		t.Errorf("입력 칸 %d개 중 이름표 %d개", len(tags), len(FieldLabels))
	}
	for _, g := range Score(wave27()).Groups {
		for _, ind := range g.Indicators {
			for _, it := range ind.Items {
				fs := ItemFields(it.Key)
				if len(fs) == 0 {
					t.Errorf("항목 %s.%s 에 입력 칸이 없다", ind.Key, it.Key)
				}
				for _, f := range fs {
					if FieldLabel(f) == "" {
						t.Errorf("항목 %s 의 칸 %s 에 이름표가 없다", it.Key, f)
					}
				}
			}
		}
	}
}
