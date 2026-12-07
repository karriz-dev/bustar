package settle

import (
	"testing"

	"github.com/karriz-dev/bustar/backend/internal/score"
	"github.com/karriz-dev/bustar/backend/seed"
)

// WAVE-27: 배치 4회 → 판매율 85% · 원장 8.92억 → 정산 투자자 배분 4.568억(+14.2%) = 시뮬 85% 행.
func TestWave27SalesAndSettlement(t *testing.T) {
	in := score.DefaultReinforcement().Apply(seed.Wave27Input()) // 승인된 구조 설계 판
	p := Plan(in)
	if len(p) != 4 {
		t.Fatalf("배치 %d", len(p))
	}
	wantCum := []int64{4760, 8840, 11560, 13600}
	wantBp := []int64{2975, 5525, 7225, 8500}
	var entries []Entry
	var sold int64
	for i, b := range p {
		if b.CumTickets != wantCum[i] || b.SellThrough.Bp != wantBp[i] {
			t.Errorf("배치 %d: %d장 %dbp", b.No, b.CumTickets, b.SellThrough.Bp)
		}
		es := BatchEntries(in, b, sold)
		entries = append(entries, es...)
		sold = b.CumTickets
		tot := Sum(in, entries)
		if i == 2 && tot.Total != 720_200_000 {
			t.Errorf("3차 뒤 원장 %d", tot.Total)
		}
	}
	if p[2].SellThrough.Bp < 6528 || p[1].SellThrough.Bp > 6528 {
		t.Error("3차 배치에서 손익분기 65.3% 를 넘어야 한다")
	}
	tot := Sum(in, entries)
	if tot.Total != 892_000_000 || tot.Ticket != 612_000_000 || tot.Sponsor != 200_000_000 || tot.FnbMd != 80_000_000 {
		t.Fatalf("원장 합계 %+v", tot)
	}
	if tot.BatchesDone != 4 || tot.Entries != 6 || tot.SellThrough.Bp != 8500 {
		t.Fatalf("원장 %+v", tot)
	}
	if _, ok := Next(in, 4); ok {
		t.Error("다 끝났는데 다음 배치가 있다")
	}

	s := Settle(in, tot)
	if s.OperatingProfit != 142_000_000 || s.InvestorProfit != 56_800_000 || s.InvestorPayout != 456_800_000 {
		t.Fatalf("정산 %+v", s)
	}
	if s.InvestorReturn.Pct != 14.2 || s.PerUnitPayout != 11_420 || s.Dust != 0 || s.Zone != score.ZoneProfit {
		t.Fatalf("정산 %+v", s)
	}
	sim := score.Simulate(in, 100)
	if !s.MatchesSimulation || s.InvestorPayout != sim.Base.InvestorPayout {
		t.Fatalf("시뮬 기본 행과 다름: %d vs %d", s.InvestorPayout, sim.Base.InvestorPayout)
	}
	if OnChainAmount(s.PerUnitPayout, 40) != 456_800 {
		t.Errorf("40주 분배액 %d", OnChainAmount(s.PerUnitPayout, 40))
	}
}

// 판매가 손실 구간에서 끝나면 후순위가 먼저 흡수한다(시뮬과 같은 규칙).
func TestSettleLoss(t *testing.T) {
	in := seed.Wave27Input()
	in.BaseSellThroughBp = 3000 // 30%
	var entries []Entry
	var sold int64
	for _, b := range Plan(in) {
		entries = append(entries, BatchEntries(in, b, sold)...)
		sold = b.CumTickets
	}
	s := Settle(in, Sum(in, entries))
	if s.Zone != score.ZoneLoss || s.SubordinatedAbsorbed != 200_000_000 || s.InvestorPayout != 346_000_000 {
		t.Fatalf("손실 정산 %+v", s)
	}
	if !s.MatchesSimulation {
		t.Error("시뮬 30% 행과 같아야 한다")
	}
}

// BRF-27(덱 v7): 업그레이드권 배치 4회 → 85%(42,500장) → 워터폴 정산 = 시뮬 85% 행. 관객 1주 11,848원 · 50주 592,400원.
func TestBRF27SalesAndSettlement(t *testing.T) {
	in := seed.BRF27Input()
	p := Plan(in)
	wantCum := []int64{14_875, 27_625, 36_125, 42_500}
	wantLabel := []string{"1차 판매(D-30)", "2차 판매(D-14)", "3차 판매(D-7)", "현장 판매 · 확장 존 F&B · MD(D-DAY)"}
	var entries []Entry
	var sold int64
	for i, b := range p {
		if b.CumTickets != wantCum[i] || b.Label != wantLabel[i] {
			t.Errorf("배치 %d: %d장 %q", b.No, b.CumTickets, b.Label)
		}
		entries = append(entries, BatchEntries(in, b, sold)...)
		sold = b.CumTickets
	}
	tot := Sum(in, entries)
	if tot.TicketsSold != 42_500 || tot.Ticket != 3_400_000_000 || tot.ZoneFnb != 159_375_000 || tot.ZoneMd != 153_000_000 || tot.Sponsor != 0 {
		t.Fatalf("원장 합계 %+v", tot)
	}
	for _, e := range entries {
		if e.Channel == ChannelFnbMd || e.Channel == ChannelSponsor {
			t.Errorf("축제 종목에 예전 갈래 %s", e.Channel)
		}
	}
	r := Settle(in, tot)
	f := r.Festival
	if f == nil || !r.MatchesSimulation {
		t.Fatalf("워터폴 정산이 시뮬과 다르다: %+v", r)
	}
	if f.RecoveryPool != 3_177_647_727 || f.BusinessProfit != 745_647_727 || f.Senior.Payout != 1_895_770_739 ||
		f.Junior.Payout != 1_095_770_739 || f.City.Total != 213_541_477 || f.Operator.Bonus != 74_564_772 {
		t.Errorf("85%% 정산 = %+v", f)
	}
	if f.Senior.Return.Pct != 18.5 || f.Junior.Return.Pct != 31.7 {
		t.Errorf("수익률 관객 %v · 금융사 %v, want 18.5 · 31.7", f.Senior.Return.Pct, f.Junior.Return.Pct)
	}
	if r.PerUnitPayout != 11_848 || r.Dust != 90_739 || r.Units != 160_000 || r.SubordinatedAbsorbed != 0 {
		t.Errorf("1주당 %d · 나머지 %d · 주수 %d", r.PerUnitPayout, r.Dust, r.Units)
	}
	if got := OnChainAmount(r.PerUnitPayout, 50); got != 592_400 {
		t.Errorf("투자자 A 50주 = %d, want 592,400(덱 592,500 은 반올림 표시)", got)
	}
	// 첫 배치(29.75%)의 예상(시뮬 행 — 확장 존도 그 판매율로)은 관객 원금 손실 구간 1주 6,951원(−30.5%).
	first := Sum(in, BatchEntries(in, p[0], 0))
	row := score.RowAt(in, first.SellThrough.Bp)
	if row.Zone != score.ZoneLoss || row.InvestorPayout/in.Units != 6_951 || row.InvestorReturn.Pct != -30.5 {
		t.Errorf("29.75%% = %s · 1주 %d · %v", row.Zone, row.InvestorPayout/in.Units, row.InvestorReturn.Pct)
	}
	// 원장 기준(확장 존 수익은 아직 없음)은 더 낮다 — 정산은 모든 배치 뒤에만 한다.
	if fr := in.Festival.FromSales(first.TicketsSold, first.Ticket, first.ZoneFnb, first.ZoneMd, in.UnitPrice); fr.Senior.Payout/in.Units != 6_267 {
		t.Errorf("29.75%% 원장 기준 1주 %d", fr.Senior.Payout/in.Units)
	}
}
