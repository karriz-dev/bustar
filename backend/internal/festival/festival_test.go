package festival_test

import (
	"encoding/json"
	"strings"
	"testing"
	"time"

	"github.com/karriz-dev/bustar/backend/internal/festival"
	"github.com/karriz-dev/bustar/backend/internal/score"
	"github.com/karriz-dev/bustar/backend/seed"
)

func dates() festival.Dates {
	s := time.Date(2027, 10, 1, 0, 0, 0, 0, time.UTC)
	e := time.Date(2027, 10, 3, 0, 0, 0, 0, time.UTC)
	return festival.Dates{StartsOn: &s, EndsOn: &e}
}

func TestViewBRF27(t *testing.T) {
	v := festival.BuildView(seed.BRF27Profile(), seed.BRF27Input(), dates(), "registered")
	if v == nil || v.Model != festival.ModelName || *v.Capex != 2_432_000_000 || len(v.Tranches) != 2 || !v.InvestmentInfo.Disclosed {
		t.Fatalf("view = %+v", v)
	}
	if *v.Tranches[0].Amount != 1_600_000_000 || !v.Tranches[0].OnChain || *v.Tranches[1].Amount != 832_000_000 || v.Tranches[1].OnChain ||
		!v.Tranches[1].AbsorbsLossFirst {
		t.Errorf("tranches = %+v", v.Tranches)
	}
	want := map[string]string{"subscription": "2027-06-03", "headliner": "2027-08-17", "salesStart": "2027-09-01", "festival": "2027-10-01", "settlement": "2027-11-17"}
	for _, s := range v.Schedule {
		if s.Date == nil || *s.Date != want[s.Key] {
			t.Errorf("일정 %s = %v, want %s", s.Key, s.Date, want[s.Key])
		}
	}
	if v.Recruit != nil || v.Phase != festival.PhasePreparing {
		t.Errorf("등록 상태 = recruit %v · phase %v, want null · 준비 중", v.Recruit, v.Phase)
	}
	if b := festival.BuildView(seed.BIFF27Profile(), seed.BIFF27Input(), dates(), "registered"); b.Phase != festival.PhaseOpeningSoon {
		t.Errorf("BIFF-27 phase = %v", b.Phase)
	}
	if r := festival.BuildView(seed.BRF27Profile(), seed.BRF27Input(), dates(), "subscription").Recruit; r == nil || r.Rate.Pct != 62 {
		t.Errorf("recruit = %+v", r)
	} else if r.DaysLeft == nil || *r.DaysLeft != 12 || r.DDay != "D-12" || r.Badge != "모집중 D-12" || *r.OpensOn != "2027-06-03" ||
		*r.ClosesOn != "2027-06-16" || *r.AsOf != "2027-06-04" {
		t.Errorf("청약 남은 날 = %+v, want D-12(06-03 ~ 06-16, 데모 시계 06-04)", r)
	}
	if festival.BuildView(nil, seed.BRF27Input(), dates(), "registered") != nil || festival.BuildView(seed.BRF27Profile(), seed.Wave27Input(), dates(), "registered") != nil {
		t.Error("프로필 · 축제 입력이 없으면 nil")
	}
}

// 승인 전 공개(D-24): 사업비 · 금융사 후순위 · 목표수익 · 워터폴 금액이 없다.
func TestViewRedact(t *testing.T) {
	v := festival.BuildView(seed.BRF27Profile(), seed.BRF27Input(), dates(), "registered")
	v.Redact()
	b, _ := json.Marshal(v)
	for _, bad := range []string{"832000000", "2432000000", "8.32", "24.32", "원금의 15%", "원금의 25%", `"bp"`} {
		if strings.Contains(string(b), bad) {
			t.Errorf("승인 전 festival 에 %s", bad)
		}
	}
	if v.InvestmentInfo.Disclosed || *v.Tranches[0].Amount != 1_600_000_000 || v.UpgradePass.Price != 80_000 {
		t.Errorf("redact = %+v", v)
	}
}

func TestWaterfallBRF27(t *testing.T) {
	in := seed.BRF27Input()
	r := in.Festival.FestivalAt(8500, in.UnitPrice)
	w := festival.BuildWaterfall(seed.BRF27Profile(), in, r, dates())
	var sum int64
	for _, s := range w.Steps {
		sum += s.Amount
	}
	if sum != w.RecoveryPool || len(w.Steps) != 8 {
		t.Errorf("단계 합 %d ≠ 회수재원 %d", sum, w.RecoveryPool)
	}
	if w.Senior.PerUnitPayout != 11_848 || w.Senior.Dust != 90_739 || w.City.Total != 213_541_477 || w.Junior.Holder != "금융사 A (가상)" {
		t.Errorf("waterfall = %+v", w)
	}
	if w.City.Note != "로열티 1.02억 + 초과이익 기금 1.12억 → 2028 Baseline 재원" {
		t.Errorf("city note = %q", w.City.Note)
	}
	lp := festival.LedgerPayments(w)
	if len(lp) != 3 || lp[0].Amount != 1_095_770_739 || lp[1].Amount != 74_564_772 || lp[2].Amount != 213_541_477 {
		t.Errorf("ledgerPayments = %+v", lp)
	}
}

func TestAnnexBRF27(t *testing.T) {
	in := seed.BRF27Input()
	a := festival.BuildAnnex(seed.BRF27Profile(), in, dates())
	keys := []string{"issuerOverview", "capitalStructure", "balanceSheet", "incomeProjection", "budgetPlan", "drawdownPlan",
		"fundFlow", "operatorOverview", "operatorFinancials", "trustOverview", "audit"}
	if a == nil || !a.Virtual || len(a.Tables) != len(keys) {
		t.Fatalf("annex = %+v", a)
	}
	byKey := map[string]festival.Table{}
	for i, tb := range a.Tables {
		if tb.Key != keys[i] {
			t.Errorf("표 %d = %s, want %s", i, tb.Key, keys[i])
		}
		byKey[tb.Key] = tb
	}
	cell := func(table, row, col string) any {
		for _, r := range byKey[table].Rows {
			if r.Key == row {
				return r.Cells[col]
			}
		}
		return "없음"
	}
	if cell("balanceSheet", "assets", "afterSubscription") != int64(2_432_000_000) || cell("balanceSheet", "total", "afterSubscription") != int64(2_432_000_000) ||
		cell("balanceSheet", "assets", "atIncorporation") != int64(10_000_000) {
		t.Error("재무상태표 합계가 사업비 · 자본금과 다르다")
	}
	if cell("budgetPlan", "total", "amount") != int64(2_432_000_000) || cell("drawdownPlan", "total", "amount") != int64(2_432_000_000) {
		t.Error("사업비 집행 · 인출 합계가 24.32억이 아니다")
	}
	if cell("incomeProjection", "cityTotal", "base") != int64(213_541_477) || cell("incomeProjection", "seniorReturn", "base") != score.NewRate(295_770_739, 1_600_000_000) {
		t.Errorf("추정 손익 85%% = %v · %v", cell("incomeProjection", "cityTotal", "base"), cell("incomeProjection", "seniorReturn", "base"))
	}
	if len(byKey["incomeProjection"].Columns) != 6 { // 과목 + 100 · 85 · 손익분기 · 손실 시작 · 30
		t.Errorf("추정 손익 열 = %d", len(byKey["incomeProjection"].Columns))
	}
	b, _ := json.Marshal(a)
	for _, id := range []string{"000-00-00000(가상)", "000000-0000000(가상)"} {
		if !strings.Contains(string(b), id) {
			t.Errorf("가상 식별번호 %s 가 없다", id)
		}
	}
	if festival.BuildAnnex(nil, in, dates()) != nil {
		t.Error("프로필이 없으면 nil")
	}
}
