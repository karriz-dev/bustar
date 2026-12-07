package seed

import (
	"testing"

	"github.com/karriz-dev/bustar/backend/internal/domain"
	"github.com/karriz-dev/bustar/backend/internal/score"
)

// docs/concept.md §5.1 — WAVE-27 수치.
func TestWave27MatchesConcept(t *testing.T) {
	in := Wave27Input()
	if errs := in.Validate(); errs != nil {
		t.Fatalf("검증 실패: %+v", errs)
	}
	checks := []struct {
		name      string
		got, want int64
	}{
		{"사업비 7.5억", in.ProjectCost, 750_000_000},
		{"모집 4억", in.Offering(), 400_000_000},
		{"1주 1만 원", in.UnitPrice, 10_000},
		{"4만 주", in.Units, 40_000},
		{"후순위 2억", in.SubordinatedAmount, 200_000_000},
		{"협찬 선입금 1.5억", in.SponsorPrepayAmount, 150_000_000},
		{"조달 합계 = 사업비", in.FundingTotal(), 750_000_000},
		{"티켓 1.6만 장", in.TicketCapacity, 16_000},
		{"티켓 4.5만 원", in.TicketPrice, 45_000},
		{"협찬 2.0억", in.SponsorRevenue, 200_000_000},
		{"F&B/MD 0.8억", in.FnbMdRevenue, 80_000_000},
		{"기본 판매율 85%", in.BaseSellThroughBp, 8500},
		{"이익 40%", in.InvestorProfitShareBp, 4000},
	}
	for _, c := range checks {
		if c.got != c.want {
			t.Errorf("%s: %d, want %d", c.name, c.got, c.want)
		}
	}

	base := score.Score(in)
	if base.Total != 72 || base.Verdict.ShortLabel != "조건부" {
		t.Errorf("STAR Score = %d %s, want 72 조건부", base.Total, base.Verdict.ShortLabel)
	}
	if got := score.Reinforce(in, score.DefaultReinforcement()).After.Total; got != 78 {
		t.Errorf("보강 = %d, want 78", got)
	}
	sim := score.Simulate(in, 100)
	if sim.BreakEven.SellThrough.Pct != 65.3 || sim.LossStart.SellThrough.Pct != 37.5 {
		t.Errorf("손익분기 %v · 손실 시작 %v, want 65.3 · 37.5", sim.BreakEven.SellThrough.Pct, sim.LossStart.SellThrough.Pct)
	}
	// 85% 매출 = 6.12 + 2.0 + 0.8 = 8.92억, 영업이익 1.42억, 투자자 +0.568억(+14.2%, D-18).
	if sim.Base.TotalRevenue != 892_000_000 || sim.Base.OperatingProfit != 142_000_000 ||
		sim.Base.InvestorProfit != 56_800_000 || sim.Base.InvestorReturn.Pct != 14.2 {
		t.Errorf("85%% 행 = %+v", sim.Base)
	}
}

// docs/concept.md §5.2 — 영도 팝업(시드에서 빠짐 — 규칙 시험용 입력만).
func TestYeongdoMatchesConcept(t *testing.T) {
	in := YeongdoInput()
	if errs := in.Validate(); errs != nil {
		t.Fatalf("검증 실패: %+v", errs)
	}
	if in.Offering() != 50_000_000 {
		t.Errorf("모집 = %d, want 5,000만 원", in.Offering())
	}
	if in.EventDays != 21 || in.TermMonths != 3 || !in.RefundOnUndersubscription {
		t.Errorf("3주 · 90일 · 미달 시 반환이어야 한다: %+v", in)
	}
	if got := score.Score(in).Total; got != 70 {
		t.Errorf("예비 점수 = %d, want 70", got)
	}
}

// 덱 v7 — BRF-27 입력은 덱 11장 BASE 그대로, BIFF-27 은 모집 6억(오픈 예정).
func TestBRF27Seed(t *testing.T) {
	in := BRF27Input()
	if errs := in.Validate(); errs != nil {
		t.Fatalf("검증 실패: %+v", errs)
	}
	checks := []struct {
		name      string
		got, want int64
	}{
		{"사업비 24.32억", in.ProjectCost, 2_432_000_000},
		{"관객 선순위 16억", in.Offering(), 1_600_000_000},
		{"1주 1만 원", in.UnitPrice, 10_000},
		{"16만 주", in.Units, 160_000},
		{"금융사 후순위 8.32억", in.SubordinatedAmount, 832_000_000},
		{"업그레이드권 최대 5만 장", in.TicketCapacity, 50_000},
		{"업그레이드권 8만 원", in.TicketPrice, 80_000},
		{"기본 판매율 85%", in.BaseSellThroughBp, 8500},
	}
	for _, c := range checks {
		if c.got != c.want {
			t.Errorf("%s: %d, want %d", c.name, c.got, c.want)
		}
	}
	res := score.Score(in)
	if res.Total != 83 || res.Verdict.ShortLabel != "조건부" {
		t.Errorf("STAR Score = %d %s, want 83 조건부(score 시험과 같은 값)", res.Total, res.Verdict.ShortLabel)
	}
	if !res.Gate.Passed || res.KeyFigures.BreakEven.SellThrough.Pct != 65.1 || res.KeyFigures.LossStart.SellThrough.Pct != 42.8 {
		t.Errorf("게이트 %+v · 손익분기 %v · 손실 시작 %v", res.Gate, res.KeyFigures.BreakEven.SellThrough, res.KeyFigures.LossStart.SellThrough)
	}
	b := BIFF27Input()
	if errs := b.Validate(); errs != nil {
		t.Fatalf("BIFF-27 검증 실패: %+v", errs)
	}
	if b.Offering() != 600_000_000 || b.Units != 60_000 {
		t.Errorf("BIFF-27 모집 = %d (%d주), want 6억 · 6만 주", b.Offering(), b.Units)
	}
	for _, p := range []string{BRF27Profile().Parties.IssuerName, BRF27Profile().Parties.JuniorName, BIFF27Profile().Parties.JuniorName} {
		if len(p) < len("(가상)") || p[len(p)-len("(가상)"):] != "(가상)" {
			t.Errorf("가상 이름이 아니다: %q", p)
		}
	}
}

func TestSeedShape(t *testing.T) {
	users := Users()
	if len(users) != 7 {
		t.Fatalf("데모 계정 = %d, want 7", len(users))
	}
	ids := map[string]bool{}
	names := map[string]bool{}
	for _, u := range users {
		if ids[u.ID] || names[u.Username] {
			t.Errorf("겹치는 계정 %+v", u)
		}
		ids[u.ID], names[u.Username] = true, true
		if !u.Role.Valid() {
			t.Errorf("역할 %s", u.Role)
		}
	}
	kyc := map[string]domain.KYCStatus{"investor-a": domain.KYCVerified, "investor-b": domain.KYCVerified, "investor-x": domain.KYCNone}
	for _, u := range users {
		if want, ok := kyc[u.Username]; ok && u.KYC != want {
			t.Errorf("%s KYC = %s, want %s", u.Username, u.KYC, want)
		}
	}
	for _, e := range Events() {
		if !e.Status.Valid() || e.Code == "" || e.Input.Validate() != nil {
			t.Errorf("시드 종목 %s 이 잘못됐다", e.Code)
		}
	}
	evs := Events()
	if len(evs) != 2 {
		t.Fatalf("시드 종목 = %d, want 2(BRF-27 · BIFF-27)", len(evs))
	}
	w := evs[0]
	if w.ID != EventBRF27 || w.Code != "BRF-27" || w.Status != domain.StatusRegistered || w.LiquidationOn.Format("2006.01") != "2027.12" {
		t.Errorf("BRF-27 = %s %s %s, want 등록 상태 · 청산 2027.12", w.Code, w.Status, w.LiquidationOn.Format("2006.01"))
	}
	if w.EndsOn.Sub(w.StartsOn).Hours()/24 != 2 || w.Profile == nil || w.Input.Festival == nil {
		t.Errorf("BRF-27 은 사흘 축제(2027-10-01~03) · 프로필 · 축제 입력이 있어야 한다")
	}
	if b := evs[1]; b.ID != EventBIFF27 || b.Code != "BIFF-27" || b.Status != domain.StatusRegistered || b.Profile == nil || !b.Profile.OpeningSoon {
		t.Errorf("BIFF-27 = %s %s, want 등록(오픈 예정)", b.Code, b.Status)
	}
	sub, _ := EventsFor(PresetSubscription)
	if len(sub[0].SeedSubscriptions) != 1 || sub[0].SeedSubscriptions[0].Units != 65 {
		t.Errorf("청약 프리셋 시드 청약 = %+v, want A 65주", sub[0].SeedSubscriptions)
	}
}
