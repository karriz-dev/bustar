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
