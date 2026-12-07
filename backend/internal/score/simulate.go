package score

import "sort"

// Zone 은 판매율 한 지점에서 투자자가 놓인 구간이다.
type Zone string

// 구간.
const (
	ZoneProfit   Zone = "profit"   // 영업이익 ≥ 0: 원금 + 이익 배분
	ZoneAbsorbed Zone = "absorbed" // 영업손실을 후순위가 모두 흡수: 투자자 0%
	ZoneLoss     Zone = "loss"     // 후순위 소진 뒤 투자자 원금 손실
)

// 행 표시(슬라이더 위 기준선).
const (
	MarkerBase      = "base"      // 기본 판매율 가정
	MarkerBreakEven = "breakEven" // 손익분기
	MarkerLossStart = "lossStart" // 원금 손실 시작
	MarkerCurrent   = "current"   // 요청한 지점(at — 슬라이더 "현재")
)

// Row 는 판매율 한 지점의 손익이다. 돈은 원.
type Row struct {
	SellThrough          Rate     `json:"sellThrough"`
	TicketsSold          int64    `json:"ticketsSold"`
	TicketRevenue        int64    `json:"ticketRevenue"`
	SponsorRevenue       int64    `json:"sponsorRevenue"`
	FnbMdRevenue         int64    `json:"fnbMdRevenue"`
	TotalRevenue         int64    `json:"totalRevenue"`
	ProjectCost          int64    `json:"projectCost"`
	OperatingProfit      int64    `json:"operatingProfit"`      // 음수면 영업손실
	SubordinatedAbsorbed int64    `json:"subordinatedAbsorbed"` // 후순위가 흡수한 손실
	InvestorProfit       int64    `json:"investorProfit"`       // 투자자 손익(이익 배분 또는 −원금 손실)
	InvestorPayout       int64    `json:"investorPayout"`       // 투자자가 돌려받는 돈(원금 포함)
	InvestorReturn       Rate     `json:"investorReturn"`       // 투자자 수익률
	Zone                 Zone     `json:"zone"`
	Markers              []string `json:"markers"`
	// Festival 은 축제(v7) 종목의 워터폴 세부다(예전 종목은 null).
	Festival *FestRow `json:"festival"`
}

// Threshold 는 판매율 문턱값이다.
//
//   - Exists=false 면 그 문턱이 0~100% 안에 없다(Note 에 까닭).
//   - SellThrough 는 [0%, 100%] 로 자른 값이다.
type Threshold struct {
	Exists      bool   `json:"exists"`
	SellThrough Rate   `json:"sellThrough"`
	Note        string `json:"note"`
}

// Simulation 은 판매율 손익 시뮬레이션 결과다(슬라이더 한 번에 그릴 수 있게 일괄 계산).
type Simulation struct {
	Offering            int64     `json:"offering"`            // 투자자 모집액
	Subordinated        int64     `json:"subordinated"`        // 후순위
	SponsorPrepay       int64     `json:"sponsorPrepay"`       // 협찬 선입금
	FundingTotal        int64     `json:"fundingTotal"`        // 조달 합계
	ProjectCost         int64     `json:"projectCost"`         // 사업비
	FundingGap          int64     `json:"fundingGap"`          // 사업비 − 조달 합계(0 이면 맞음)
	InvestorProfitShare Rate      `json:"investorProfitShare"` // 이익 중 투자자 몫
	BaseSellThrough     Rate      `json:"baseSellThrough"`     // 기본 판매율 가정
	BreakEven           Threshold `json:"breakEven"`           // 손익분기 판매율(영업손익 0)
	LossStart           Threshold `json:"lossStart"`           // 이 판매율 "미만"에서 투자자 원금 손실
	Base                Row       `json:"base"`                // 기본 판매율의 행
	Sensitivity         []Row     `json:"sensitivity"`         // 덱 05A 민감도 표(100 · 기본 · 60 · 30%)
	StepBp              int64     `json:"stepBp"`              // Rows 의 간격
	Rows                []Row     `json:"rows"`                // 0~100% 격자 + 기준선 지점(오름차순)
	Assumptions         []string  `json:"assumptions"`         // 계산 가정(화면 각주용)
	Festival            *FestSim  `json:"festival"`            // 축제(v7) 종목만(예전 종목은 null)
}

// 덱 05A 민감도 표의 판매율.
var sensitivityPoints = []int64{10000, 8500, 6000, 3000}

// RowAt 은 판매율 s(bp)에서의 손익을 계산한다.
func RowAt(in Input, s int64) Row {
	if s < 0 {
		s = 0
	}
	if s > BpOne {
		s = BpOne
	}
	if in.Festival != nil {
		return festivalRow(in.Normalized(), s)
	}
	tickets := in.TicketCapacity * s / BpOne // 장 단위 버림
	ticketRev := tickets * in.TicketPrice
	total := ticketRev + in.SponsorRevenue + in.FnbMdRevenue

	a := Allocate(in, total)
	return Row{
		SellThrough:          RateFromBp(s),
		TicketsSold:          tickets,
		TicketRevenue:        ticketRev,
		SponsorRevenue:       in.SponsorRevenue,
		FnbMdRevenue:         in.FnbMdRevenue,
		TotalRevenue:         total,
		ProjectCost:          in.ProjectCost,
		OperatingProfit:      a.OperatingProfit,
		SubordinatedAbsorbed: a.SubordinatedAbsorbed,
		InvestorProfit:       a.InvestorProfit,
		InvestorPayout:       a.InvestorPayout,
		InvestorReturn:       a.InvestorReturn,
		Zone:                 a.Zone,
		Markers:              []string{},
	}
}

// Allocation 은 총매출에서 투자자 배분까지다(판매율 시뮬과 정산 원장이 같은 계산을 쓴다).
type Allocation struct {
	OperatingProfit      int64 // 총매출 − 사업비(음수면 영업손실)
	SubordinatedAbsorbed int64 // 후순위가 흡수한 손실
	InvestorProfit       int64 // 투자자 손익(이익 배분 또는 −원금 손실)
	InvestorPayout       int64 // 투자자가 돌려받는 돈(원금 포함)
	InvestorReturn       Rate
	Zone                 Zone
}

// Allocate 는 총매출(원)로 투자자 배분을 계산한다: 이익이면 원금 + 이익 × 투자자 몫(원 단위 버림),
// 손실이면 후순위가 먼저 흡수하고 남은 손실이 투자자 원금에서 빠진다.
func Allocate(in Input, totalRevenue int64) Allocation {
	offering := in.Offering()
	op := totalRevenue - in.ProjectCost
	a := Allocation{OperatingProfit: op}
	switch {
	case op >= 0:
		a.InvestorProfit = op * in.InvestorProfitShareBp / BpOne // 원 단위 버림
		a.Zone = ZoneProfit
	default:
		loss := -op
		a.SubordinatedAbsorbed = min(loss, in.SubordinatedAmount)
		investorLoss := min(loss-a.SubordinatedAbsorbed, offering)
		a.InvestorProfit = -investorLoss
		if investorLoss > 0 {
			a.Zone = ZoneLoss
		} else {
			a.Zone = ZoneAbsorbed
		}
	}
	a.InvestorPayout = offering + a.InvestorProfit
	if offering > 0 {
		a.InvestorReturn = NewRate(a.InvestorProfit, offering)
	}
	return a
}

// variableDen 은 판매율 1(=100%)당 티켓 매출(원)이다.
func (in Input) variableDen() int64 { return in.TicketCapacity * in.TicketPrice }

// thresholdAt 은 "티켓 매출 + 고정 매출 + cushion = 사업비" 가 되는 판매율(bp 분수)을 구한다.
// ok=false 면 티켓 매출이 없어 판매율로 닿을 수 없다(그때 always 는 판매율과 무관하게 넘는지).
func (in Input) thresholdAt(cushion int64) (r ratio, ok bool, always bool) {
	need := in.ProjectCost - in.FixedRevenue() - cushion // 티켓으로 채워야 할 돈
	den := in.variableDen()
	if den == 0 {
		return ratio{}, false, need <= 0
	}
	return ratio{num: need * BpOne, den: den}, true, need <= 0
}

// BreakEvenRatio 는 손익분기 판매율의 정확한 분수(bp)와 존재 여부다.
func breakEven(in Input) (ratio, Threshold) {
	if in.Festival != nil {
		f := in.Normalized().Festival
		r, ok, always := f.festThreshold(f.Capex())
		return thresholdFrom(r, ok, always,
			"판매율 0%에서도 사업 손실이 없습니다.",
			"판매율 100%에서도 사업 손실이 납니다.",
			"업그레이드권 매출이 없어 판매율로 손익분기에 닿지 않습니다.")
	}
	r, ok, always := in.thresholdAt(0)
	return thresholdFrom(r, ok, always,
		"판매율 0%에서도 영업손실이 없습니다.",
		"판매율 100%에서도 영업손실이 납니다.",
		"티켓 매출이 없어 판매율로 손익분기에 닿지 않습니다.")
}

func lossStart(in Input) (ratio, Threshold) {
	if in.Festival != nil {
		f := in.Normalized().Festival
		r, ok, always := f.festThreshold(f.Senior())
		return thresholdFrom(r, ok, always,
			"판매율 0%에서도 금융사 후순위가 손실을 모두 흡수해 관객 원금 손실이 없습니다.",
			"판매율 100%에서도 관객 원금 손실이 납니다.",
			"업그레이드권 매출이 없어 판매율과 무관합니다.")
	}
	r, ok, always := in.thresholdAt(in.SubordinatedAmount)
	return thresholdFrom(r, ok, always,
		"판매율 0%에서도 후순위가 손실을 모두 흡수해 원금 손실이 없습니다.",
		"판매율 100%에서도 원금 손실이 납니다.",
		"티켓 매출이 없어 판매율과 무관합니다.")
}

func thresholdFrom(r ratio, ok, always bool, belowZero, aboveFull, noTicket string) (ratio, Threshold) {
	switch {
	case !ok && always:
		return ratio{0, 1}, Threshold{Exists: false, SellThrough: RateFromBp(0), Note: belowZero}
	case !ok:
		return ratio{BpOne, 1}, Threshold{Exists: false, SellThrough: RateFromBp(BpOne), Note: noTicket}
	case r.num <= 0:
		return ratio{0, 1}, Threshold{Exists: false, SellThrough: RateFromBp(0), Note: belowZero}
	case !r.atMostBp(BpOne):
		return ratio{BpOne, 1}, Threshold{Exists: false, SellThrough: RateFromBp(BpOne), Note: aboveFull}
	}
	return r, Threshold{Exists: true, SellThrough: r.clamp().rate()}
}

// Simulate 는 판매율 손익을 0~100% 격자(stepBp 간격)와 기준선 지점에서 일괄 계산한다.
// stepBp 는 10(0.1%)~2500(25%) 로 잘린다.
func Simulate(in Input, stepBp int64) Simulation { return SimulateAt(in, stepBp, -1) }

// SimulateAt 은 Simulate 에 "현재" 지점(at, bp)을 더한다. at < 0 이면 없음.
func SimulateAt(in Input, stepBp, at int64) Simulation {
	in = in.Normalized()
	stepBp = min(max(stepBp, 10), 2500)
	if at > BpOne {
		at = BpOne
	}
	_, be := breakEven(in)
	_, ls := lossStart(in)
	offering := in.Offering()

	sim := Simulation{
		Offering:            offering,
		Subordinated:        in.SubordinatedAmount,
		SponsorPrepay:       in.SponsorPrepayAmount,
		FundingTotal:        in.FundingTotal(),
		ProjectCost:         in.ProjectCost,
		FundingGap:          in.ProjectCost - in.FundingTotal(),
		InvestorProfitShare: RateFromBp(in.InvestorProfitShareBp),
		BaseSellThrough:     RateFromBp(in.BaseSellThroughBp),
		BreakEven:           be,
		LossStart:           ls,
		StepBp:              stepBp,
		Assumptions: []string{
			"티켓 매출만 판매율에 비례하고 협찬 · F&B · MD 매출과 사업비는 고정입니다(덱 05A 가정).",
			"영업손실은 발행인 후순위 자기투자가 먼저 흡수하고, 남은 손실이 투자자 원금에서 빠집니다.",
			"영업이익이 나면 투자자는 원금을 먼저 돌려받고 이익의 배분율만큼 더 받습니다.",
			"수익률은 반올림 전 금액으로 계산합니다(D-18).",
			"가상 데이터 · 원금 비보장.",
		},
	}
	if in.Festival != nil {
		sim.Assumptions = festivalAssumptions()
		fs := festSim(in, be, ls)
		sim.Festival = &fs
	}

	marks := map[int64][]string{in.BaseSellThroughBp: {MarkerBase}}
	if be.Exists {
		marks[be.SellThrough.Bp] = append(marks[be.SellThrough.Bp], MarkerBreakEven)
	}
	if ls.Exists {
		marks[ls.SellThrough.Bp] = append(marks[ls.SellThrough.Bp], MarkerLossStart)
	}
	if at >= 0 {
		marks[at] = append(marks[at], MarkerCurrent)
	}
	points := map[int64]struct{}{}
	for s := int64(0); s <= BpOne; s += stepBp {
		points[s] = struct{}{}
	}
	points[BpOne] = struct{}{}
	for s := range marks {
		points[s] = struct{}{}
	}
	keys := make([]int64, 0, len(points))
	for s := range points {
		keys = append(keys, s)
	}
	sort.Slice(keys, func(i, j int) bool { return keys[i] < keys[j] })

	sim.Rows = make([]Row, 0, len(keys))
	for _, s := range keys {
		r := RowAt(in, s)
		if m, ok := marks[s]; ok {
			r.Markers = append(r.Markers, m...)
		}
		sim.Rows = append(sim.Rows, r)
	}

	sim.Base = RowAt(in, in.BaseSellThroughBp)
	sim.Base.Markers = append(sim.Base.Markers, MarkerBase)

	// 민감도 표: 예전 종목은 덱 05A(100 · 기본 · 60 · 30%), 축제 종목은 덱 11 · 12장(100 · 90 · 85 · 70 · 60 · 50 · 40 ·
	// 30% + 기본 + 손익분기 + 손실 시작). 둘 다 요청한 지점(at)을 끼운다. 같은 판매율은 한 행(markers 합침).
	var pts []int64
	if in.Festival != nil {
		pts = append([]int64{}, festivalSensitivityPoints...)
		pts = append(pts, in.BaseSellThroughBp)
		if be.Exists {
			pts = append(pts, be.SellThrough.Bp)
		}
		if ls.Exists {
			pts = append(pts, ls.SellThrough.Bp)
		}
	} else {
		pts = append([]int64{}, sensitivityPoints...)
		pts[1] = in.BaseSellThroughBp // 기본 판매율 자리(WAVE-27 은 85%)
	}
	if at >= 0 {
		pts = append(pts, at)
	}
	seen := map[int64]bool{}
	for _, s := range pts {
		if seen[s] {
			continue
		}
		seen[s] = true
		r := RowAt(in, s)
		if in.Festival != nil {
			r.Markers = append(r.Markers, marks[s]...)
		} else {
			if s == in.BaseSellThroughBp {
				r.Markers = append(r.Markers, MarkerBase)
			}
			if s == at {
				r.Markers = append(r.Markers, MarkerCurrent)
			}
		}
		sim.Sensitivity = append(sim.Sensitivity, r)
	}
	sort.SliceStable(sim.Sensitivity, func(i, j int) bool {
		return sim.Sensitivity[i].SellThrough.Bp > sim.Sensitivity[j].SellThrough.Bp
	})
	return sim
}
