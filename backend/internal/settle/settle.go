// Package settle 는 매출 원장(가상 판매 배치) · 판매율 · 정산(투자자 배분)의 규칙이다(S8 · S9).
//
// 순수 함수만 둔다(웹 · DB · 체인을 모른다). 돈은 원 단위 int64, 비율은 score.Rate.
// 예매처 · PG 연동은 모의다 — 판매 배치는 입력(기본 판매율)에서 정한 일정대로 원장 줄을 만든다.
// 정산의 투자자 배분은 score.Allocate(판매율 시뮬과 같은 계산)로 낸다 — 같은 판매율이면 시뮬과 같은 값이다.
package settle

import (
	"github.com/karriz-dev/bustar/backend/internal/score"
)

// Channel 은 매출 갈래다.
type Channel string

// 매출 갈래.
const (
	ChannelTicket  Channel = "ticket"   // 티켓(예매처 · 가상) — 축제(v7) 종목은 업그레이드권 총판매(부가세 포함)
	ChannelSponsor Channel = "sponsor"  // 협찬
	ChannelFnbMd   Channel = "fnb_md"   // F&B · MD
	ChannelZoneFnb Channel = "zone_fnb" // 축제(v7): 확장 존 F&B 입점수수료(SPC 몫)
	ChannelZoneMd  Channel = "zone_md"  // 축제(v7): 확장 존 MD 마진(SPC 몫)
)

// Label 은 화면용 이름이다.
func (c Channel) Label() string {
	switch c {
	case ChannelTicket:
		return "티켓(예매처 · 가상)"
	case ChannelSponsor:
		return "협찬"
	case ChannelFnbMd:
		return "F&B · MD(POS · 가상)"
	case ChannelZoneFnb:
		return "확장 존 F&B 입점수수료(POS · 가상)"
	case ChannelZoneMd:
		return "확장 존 MD 마진(POS · 가상)"
	}
	return string(c)
}

// LabelFor 는 종목 입력에 맞춘 화면 이름이다(축제 종목의 ticket 은 업그레이드권).
func (c Channel) LabelFor(in score.Input) string {
	if in.Festival != nil && c == ChannelTicket {
		return "업그레이드권(예매처 · 가상)"
	}
	return c.Label()
}

// Entry 는 원장 한 줄이다.
type Entry struct {
	BatchNo  int
	EntryNo  int
	Channel  Channel
	Label    string
	Quantity int64 // 티켓 장 수(그 밖은 0)
	Amount   int64 // 원
}

// Batch 는 가상 판매 배치 하나의 계획이다.
type Batch struct {
	No          int
	Label       string
	CumTickets  int64      // 이 배치까지의 누적 판매 티켓
	SellThrough score.Rate // 누적 판매율
	Sponsor     bool       // 협찬 매출(계약 확정)을 이 배치에 넣는가
	FnbMd       bool       // F&B · MD 매출을 이 배치에 넣는가
}

// 누적 판매율 = 기본 판매율 × 비율(%). 마지막 배치는 기본 판매율 그대로(시뮬의 기본 행과 같은 티켓 수).
var plan = []struct {
	pct     int64
	label   string
	sponsor bool
	fnbMd   bool
}{
	{35, "1차 예매(D-45)", true, false},
	{65, "2차 예매(D-30)", false, false},
	{85, "3차 예매(D-7)", false, false},
	{100, "현장 판매 · F&B · MD(D-DAY)", false, true},
}

// festivalPlan 은 축제(v7) 종목의 업그레이드권 판매 일정이다(덱 10장: D-30 판매 시작 · 일 1회 판매율 공시).
var festivalPlan = []struct {
	pct     int64
	label   string
	sponsor bool
	fnbMd   bool
}{
	{35, "1차 판매(D-30)", false, false},
	{65, "2차 판매(D-14)", false, false},
	{85, "3차 판매(D-7)", false, false},
	{100, "현장 판매 · 확장 존 F&B · MD(D-DAY)", false, true},
}

// Plan 은 가상 판매 배치 일정이다(입력의 판매 가능 티켓 · 기본 판매율에서).
func Plan(in score.Input) []Batch {
	in = in.Normalized()
	pl := plan
	if in.Festival != nil {
		pl = festivalPlan
	}
	out := make([]Batch, 0, len(pl))
	for i, p := range pl {
		// 티켓 = 판매 가능 × 기본 판매율 × 비율 (장 단위 버림). 100% 면 score.RowAt 의 기본 행과 같다.
		cum := in.TicketCapacity * in.BaseSellThroughBp * p.pct / (score.BpOne * 100)
		st := score.Rate{}
		if in.TicketCapacity > 0 {
			st = score.NewRate(cum, in.TicketCapacity)
		}
		out = append(out, Batch{No: i + 1, Label: p.label, CumTickets: cum, SellThrough: st, Sponsor: p.sponsor, FnbMd: p.fnbMd})
	}
	return out
}

// BatchEntries 는 배치 b 의 원장 줄이다. soldBefore 는 그 전까지 판 티켓 수.
func BatchEntries(in score.Input, b Batch, soldBefore int64) []Entry {
	in = in.Normalized()
	var out []Entry
	add := func(ch Channel, label string, qty, amt int64) {
		out = append(out, Entry{BatchNo: b.No, EntryNo: len(out) + 1, Channel: ch, Label: label, Quantity: qty, Amount: amt})
	}
	if d := b.CumTickets - soldBefore; d > 0 {
		add(ChannelTicket, b.Label, d, d*in.TicketPrice)
	}
	if b.Sponsor && in.SponsorRevenue > 0 {
		add(ChannelSponsor, "협찬 계약 매출(확정)", 0, in.SponsorRevenue)
	}
	if b.FnbMd && in.FnbMdRevenue > 0 {
		add(ChannelFnbMd, "F&B · MD 매출(현장 POS)", 0, in.FnbMdRevenue)
	}
	if f := in.Festival; f != nil && b.FnbMd {
		// 확장 존 수익은 업그레이드권 보유자(누적 매수) 기준 — 시뮬의 같은 판매율 행과 같은 값.
		if v := f.FnbIncome(b.CumTickets); v > 0 {
			add(ChannelZoneFnb, "확장 존 F&B 입점수수료("+score.RateFromBp(f.FnbCommissionBp).String()+")", 0, v)
		}
		if v := f.MdIncome(b.CumTickets); v > 0 {
			add(ChannelZoneMd, "확장 존 MD 마진("+score.RateFromBp(f.MdMarginBp).String()+")", 0, v)
		}
	}
	return out
}

// Totals 는 원장 합계다.
type Totals struct {
	Entries     int
	BatchesDone int
	TicketsSold int64
	Ticket      int64
	Sponsor     int64
	FnbMd       int64 // 축제 종목은 확장 존 수익(F&B + MD)
	ZoneFnb     int64 // 축제: 확장 존 F&B 입점수수료
	ZoneMd      int64 // 축제: 확장 존 MD 마진
	Total       int64
	SellThrough score.Rate // 판매 티켓 ÷ 판매 가능 티켓
}

// Sum 은 원장 줄을 더한다.
func Sum(in score.Input, entries []Entry) Totals {
	in = in.Normalized()
	var t Totals
	for _, e := range entries {
		t.Entries++
		t.BatchesDone = max(t.BatchesDone, e.BatchNo)
		switch e.Channel {
		case ChannelTicket:
			t.TicketsSold += e.Quantity
			t.Ticket += e.Amount
		case ChannelSponsor:
			t.Sponsor += e.Amount
		case ChannelFnbMd:
			t.FnbMd += e.Amount
		case ChannelZoneFnb:
			t.ZoneFnb += e.Amount
			t.FnbMd += e.Amount
		case ChannelZoneMd:
			t.ZoneMd += e.Amount
			t.FnbMd += e.Amount
		}
	}
	t.Total = t.Ticket + t.Sponsor + t.FnbMd
	if in.TicketCapacity > 0 {
		t.SellThrough = score.NewRate(t.TicketsSold, in.TicketCapacity)
	}
	return t
}

// Next 는 다음 배치다(다 끝났으면 false).
func Next(in score.Input, done int) (Batch, bool) {
	p := Plan(in)
	if done < 0 || done >= len(p) {
		return Batch{}, false
	}
	return p[done], true
}

// Settlement 는 정산 계산 결과다.
type Settlement struct {
	Totals               Totals
	ProjectCost          int64
	OperatingProfit      int64
	SubordinatedAmount   int64
	SubordinatedAbsorbed int64
	Units                int64
	Principal            int64
	ProfitShare          score.Rate
	InvestorProfit       int64
	InvestorPayout       int64
	InvestorReturn       score.Rate
	PerUnitPayout        int64 // 투자자 배분 ÷ 주수(원 단위 버림)
	Dust                 int64 // 나머지
	Zone                 score.Zone
	// 같은 판매율의 시뮬(§4.12)과 같은가 — 판매율이 bp 로 딱 떨어질 때 그 행의 투자자 배분.
	SimulationSellThrough    score.Rate
	SimulationInvestorPayout int64
	MatchesSimulation        bool
	// Festival 은 축제(v7) 종목의 워터폴 정산이다(예전 종목은 nil). 위 칸은 §0.9 의 뜻(관객 선순위 · 금융사 후순위).
	Festival *score.FestRow
}

// Settle 은 원장 합계로 정산한다(사업비는 입력값 — 비용 확정, 가상).
func Settle(in score.Input, t Totals) Settlement {
	in = in.Normalized()
	if f := in.Festival; f != nil {
		fr := f.FromSales(t.TicketsSold, t.Ticket, t.ZoneFnb, t.ZoneMd, in.UnitPrice)
		s := Settlement{
			Totals: t, ProjectCost: fr.Capex, OperatingProfit: fr.BusinessProfit,
			SubordinatedAmount: fr.Junior.Principal, SubordinatedAbsorbed: fr.Junior.Principal - fr.Waterfall.JuniorPrincipal,
			Units: in.Units, Principal: fr.Senior.Principal, ProfitShare: score.RateFromBp(0),
			InvestorProfit: fr.Senior.Profit, InvestorPayout: fr.Senior.Payout, InvestorReturn: fr.Senior.Return, Zone: fr.Zone,
			Festival: &fr,
		}
		if in.Units > 0 && fr.Senior.Payout > 0 {
			s.PerUnitPayout = fr.Senior.Payout / in.Units
			s.Dust = fr.Senior.Payout - s.PerUnitPayout*in.Units
		}
		row := score.RowAt(in, t.SellThrough.Bp)
		s.SimulationSellThrough, s.SimulationInvestorPayout = row.SellThrough, row.InvestorPayout
		s.MatchesSimulation = row.Festival != nil && row.Festival.RecoveryPool == fr.RecoveryPool && row.InvestorPayout == fr.Senior.Payout
		return s
	}
	a := score.Allocate(in, t.Total)
	s := Settlement{
		Totals: t, ProjectCost: in.ProjectCost, OperatingProfit: a.OperatingProfit,
		SubordinatedAmount: in.SubordinatedAmount, SubordinatedAbsorbed: a.SubordinatedAbsorbed,
		Units: in.Units, Principal: in.Offering(), ProfitShare: score.RateFromBp(in.InvestorProfitShareBp),
		InvestorProfit: a.InvestorProfit, InvestorPayout: a.InvestorPayout, InvestorReturn: a.InvestorReturn, Zone: a.Zone,
	}
	if in.Units > 0 && a.InvestorPayout > 0 {
		s.PerUnitPayout = a.InvestorPayout / in.Units
		s.Dust = a.InvestorPayout - s.PerUnitPayout*in.Units
	}
	bp := t.SellThrough.Bp
	row := score.RowAt(in, bp)
	s.SimulationSellThrough, s.SimulationInvestorPayout = row.SellThrough, row.InvestorPayout
	s.MatchesSimulation = row.TotalRevenue == t.Total && row.InvestorPayout == a.InvestorPayout
	return s
}

// OnChainAmount 는 체인에 남은 투자자 보유 units 에 줄 분배액이다(1주당 배분액 × 수량). 나머지 배정분(계좌부 · 신탁
// 지급, 모의)은 체인 분배에서 뺀다 — 분배 프로그램이 보유 비율로 나누므로 보유자마다 1주당 배분액 × 보유 수량이 된다.
func OnChainAmount(perUnitPayout, units int64) int64 { return perUnitPayout * units }
