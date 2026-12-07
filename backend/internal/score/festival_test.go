package score

import "testing"

// brf27 은 덱 v7 BRF-27(부락페 글로벌 스테이지)의 입력이다 — 시드와 별도로 여기서 규칙을 고정한다.
func brf27() Input {
	f := DeckBase()
	return Input{
		BaseSellThroughBp: 8500, PrevYearSellThroughBp: 8500,
		UnitPrice: 10_000, MilestoneDrawdown: true, ThirdPartyCustody: true, PrincipalFirst: true,
		SalesDataLinked: true, TermMonths: 7, SettlementProcedure: true, RefundOnUndersubscription: true,
		Venue: VenueOutdoor, HeadlinerConfirmed: false, IssuerPriorEditions: 3, ArtistContractSigned: true,
		VenueContractSigned: true, SponsorTier: SponsorListedOrPublic, BrokerStatus: PartyNegotiating,
		TrusteeStatus: PartyNegotiating, ConflictDisclosed: false, PerksSeparated: true, ReferralTicketOnly: true,
		RiskDisclosureWritten: true, Recurring: true, LocalTourismLinked: true,
		Festival: &f,
	}.Normalized()
}

func TestFestivalNormalize(t *testing.T) {
	in := brf27()
	if errs := in.Validate(); len(errs) != 0 {
		t.Fatalf("BRF-27 입력이 검증을 통과해야 한다: %+v", errs)
	}
	if in.ProjectCost != 2_432_000_000 || in.Units != 160_000 || in.SubordinatedAmount != 832_000_000 || in.TicketCapacity != 50_000 {
		t.Fatalf("사업비 %d · 주수 %d · 후순위 %d · 최대 매수 %d", in.ProjectCost, in.Units, in.SubordinatedAmount, in.TicketCapacity)
	}
	costs := in.Festival.Costs()
	want := []int64{1_000_000_000, 400_000_000, 210_000_000, 400_000_000, 150_000_000, 150_000_000, 42_000_000, 80_000_000}
	for i, c := range costs {
		if c.Amount != want[i] {
			t.Errorf("사업비 %d %s = %d, want %d", i, c.Label, c.Amount, want[i])
		}
	}
}

// 덱 11 · 12장 판매율 민감도 표(사업 손익 · 관객 · 금융사 · 부산시 환원).
func TestFestivalDeckTable(t *testing.T) {
	in := brf27()
	cases := []struct {
		bp             int64
		profit         int64
		senior, junior float64
		city           int64
		zone           Zone
	}{
		{10000, 1_306_409_091, 26.9, 47.8, 499_204_545, ZoneProfit},
		{9000, 932_568_182, 21.1, 36.8, 303_655_682, ZoneProfit},
		{8500, 745_647_727, 18.5, 31.7, 213_541_477, ZoneProfit},
		{7000, 184_886_364, 10.4, 0, 84_000_000, ZoneProfit},
		{6000, -188_954_546, 0, -22.7, 72_000_000, ZoneAbsorbed},
		{5000, -562_795_454, 0, -67.6, 60_000_000, ZoneAbsorbed},
		{4000, -936_636_364, -6.5, -100, 48_000_000, ZoneLoss},
		{3000, -1_310_477_273, -29.9, -100, 36_000_000, ZoneLoss},
	}
	for _, c := range cases {
		r := RowAt(in, c.bp)
		fr := r.Festival
		if fr == nil {
			t.Fatalf("%d: festival 행 없음", c.bp)
		}
		if fr.BusinessProfit != c.profit || r.OperatingProfit != c.profit {
			t.Errorf("%d: 사업 손익 %d, want %d", c.bp, fr.BusinessProfit, c.profit)
		}
		if fr.Senior.Return.Pct != c.senior || r.InvestorReturn.Pct != c.senior {
			t.Errorf("%d: 관객 %v, want %v", c.bp, fr.Senior.Return.Pct, c.senior)
		}
		if fr.Junior.Return.Pct != c.junior {
			t.Errorf("%d: 금융사 %v, want %v", c.bp, fr.Junior.Return.Pct, c.junior)
		}
		if fr.City.Total != c.city {
			t.Errorf("%d: 부산시 환원 %d, want %d", c.bp, fr.City.Total, c.city)
		}
		if r.Zone != c.zone {
			t.Errorf("%d: 구간 %s, want %s", c.bp, r.Zone, c.zone)
		}
	}
	r := RowAt(in, 8500).Festival
	if r.City.Royalty != 102_000_000 || r.City.Fund != 111_541_477 {
		t.Errorf("85%% 환원 = 로열티 %d + 기금 %d", r.City.Royalty, r.City.Fund)
	}
	if r.Senior.Payout != 1_895_770_739 || r.Senior.PerUnitPayout != 11_848 {
		t.Errorf("85%% 관객 지급 %d · 1주 %d", r.Senior.Payout, r.Senior.PerUnitPayout)
	}
	if got := 50 * r.Senior.PerUnitPayout; got != 592_400 {
		t.Errorf("투자자 A 50주 = %d, want 592,400", got)
	}
	if r.Waterfall.OperatorBonus != 74_564_772 || r.Waterfall.SeniorTarget != 240_000_000 || r.Waterfall.JuniorTarget != 208_000_000 {
		t.Errorf("워터폴 %+v", r.Waterfall)
	}
}

func TestFestivalThresholdsAndGate(t *testing.T) {
	in := brf27()
	res := Score(in)
	if res.KeyFigures.BreakEven.SellThrough.Pct != 65.1 || res.KeyFigures.LossStart.SellThrough.Pct != 42.8 {
		t.Fatalf("손익분기 %v · 손실 시작 %v, want 65.1 · 42.8", res.KeyFigures.BreakEven.SellThrough, res.KeyFigures.LossStart.SellThrough)
	}
	if !res.Gate.Passed || res.Gate.Code != "issue" || res.Gate.Label != "발행 적합" {
		t.Errorf("기본 게이트 %+v", res.Gate)
	}
	if res.Model != ModelFestival || res.RulesVersion != FestivalRulesVersion {
		t.Errorf("모델 %s · 규칙 %s", res.Model, res.RulesVersion)
	}
	if res.KeyFigures.BaseReturn.Pct != 18.5 || res.KeyFigures.JuniorReturn == nil || res.KeyFigures.JuniorReturn.Pct != 31.7 || *res.KeyFigures.CityReturn != 213_541_477 {
		t.Errorf("기본 판매율 핵심값 %+v", res.KeyFigures)
	}
	want := map[string][3]float64{ // 손익분기 · 손실 시작 · 사업비(억)
		PresetBase:         {65.1, 42.8, 24.32},
		PresetConservative: {91.1, 60.3, 30.22},
		PresetOptimistic:   {48.7, 32.1, 24.32},
	}
	for _, p := range PresetSummaries(in) {
		w := want[p.Code]
		if p.BreakEven.SellThrough.Pct != w[0] || p.LossStart.SellThrough.Pct != w[1] || float64(p.Capex)/1e8 != w[2] {
			t.Errorf("%s: 손익분기 %v · 손실 시작 %v · 사업비 %d", p.Code, p.BreakEven.SellThrough.Pct, p.LossStart.SellThrough.Pct, p.Capex)
		}
		if (p.Code == PresetConservative) == p.Gate.Passed {
			t.Errorf("%s: 게이트 %+v", p.Code, p.Gate)
		}
	}
	cons, _ := mustPreset(PresetConservative).Apply(in)
	if cons.Festival.HeadlinerFee != 700_000_000 || cons.Festival.SubHeadlinerFee != 250_000_000 || cons.Festival.UpgradePrice != 70_000 || cons.Festival.SeniorAmount != 2_000_000_000 {
		t.Errorf("보수 프리셋 %+v", *cons.Festival)
	}
	opt, _ := mustPreset(PresetOptimistic).Apply(in)
	if opt.Festival.DailyCapacity != 30_000 || opt.Festival.UpgradePrice != 90_000 {
		t.Errorf("낙관 프리셋 %+v", *opt.Festival)
	}
}

func TestFestivalScoreBands(t *testing.T) {
	in := brf27()
	base := Score(in)
	cmp := ComparePreset(in, mustPreset(PresetConservative))
	t.Logf("기본 %d %s · 보수 %d %s", base.Total, base.Verdict.Label, cmp.After.Total, cmp.After.Verdict.Label)
	if base.Total != 83 || cmp.After.Total != 69 {
		t.Errorf("기본 %d · 보수 %d, want 83 · 69(규칙 판 %s)", base.Total, cmp.After.Total, FestivalRulesVersion)
	}
	if base.Verdict.Code != "conditional" {
		t.Errorf("기본 판정 %+v (총점 %d)", base.Verdict, base.Total)
	}
	if cmp.After.Total >= 70 || cmp.After.Gate.Passed {
		t.Errorf("보수: 총점 %d · 게이트 %+v — 70 미만 · 발행하지 않음이어야", cmp.After.Total, cmp.After.Gate)
	}
	if cmp.Preset != PresetConservative || cmp.Before.Total != base.Total {
		t.Errorf("비교 %s · before %d", cmp.Preset, cmp.Before.Total)
	}
}

func TestFestivalSimulationShape(t *testing.T) {
	sim := SimulateAt(brf27(), 100, 7250)
	if sim.Festival == nil || len(sim.Festival.Costs) != 8 || sim.Festival.Capex != 2_432_000_000 || len(sim.Festival.Presets) != 3 {
		t.Fatalf("festival 머리 %+v", sim.Festival)
	}
	if sim.Offering != 1_600_000_000 || sim.Subordinated != 832_000_000 || sim.FundingGap != 0 {
		t.Errorf("조달 %d · %d · 차이 %d", sim.Offering, sim.Subordinated, sim.FundingGap)
	}
	// 100 · 90 · 85(기본) · 72.5(현재) · 70 · 65.1(손익분기) · 60 · 50 · 42.8(손실 시작) · 40 · 30
	if len(sim.Sensitivity) != 11 {
		t.Fatalf("민감도 %d행", len(sim.Sensitivity))
	}
	var marks []string
	for _, r := range sim.Sensitivity {
		marks = append(marks, r.Markers...)
	}
	for _, m := range []string{MarkerBase, MarkerBreakEven, MarkerLossStart, MarkerCurrent} {
		found := false
		for _, x := range marks {
			found = found || x == m
		}
		if !found {
			t.Errorf("민감도에 %s 없음", m)
		}
	}
	for i := 1; i < len(sim.Sensitivity); i++ {
		if sim.Sensitivity[i].SellThrough.Bp >= sim.Sensitivity[i-1].SellThrough.Bp {
			t.Fatalf("민감도 내림차순 아님")
		}
	}
}

func mustPreset(code string) PresetDef {
	p, ok := FindPreset(code)
	if !ok {
		panic(code)
	}
	return p
}

// 근거 문장 · 신고서의 "출처" 이름: 축제 종목은 금융사 후순위 · 업그레이드권으로, 예전 종목은 그대로.
func TestFieldLabelFor(t *testing.T) {
	want := map[string]string{"subordinatedAmount": "금융사 후순위 출자", "ticketCapacity": "업그레이드권 판매 가능 수량",
		"ticketPrice": "업그레이드권 단가", "unitPrice": "1주 가격"}
	for f, w := range want {
		if got := FieldLabelFor(brf27(), f); got != w {
			t.Errorf("축제 %s = %q, want %q", f, got, w)
		}
	}
	if got := FieldLabelFor(wave27(), "subordinatedAmount"); got != "발행인 후순위 자기투자" {
		t.Errorf("예전 종목 = %q", got)
	}
	for f := range FestivalFieldLabels {
		if FieldLabels[f] == "" {
			t.Errorf("FestivalFieldLabels 의 %s 는 FieldLabels 에 없는 칸", f)
		}
	}
}
