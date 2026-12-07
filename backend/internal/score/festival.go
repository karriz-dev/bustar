package score

import (
	"fmt"
	"math/big"
)

// 덱 v7(D-36) — 축제 한 건의 Upside 층만 증권으로 만드는 워터폴 모델.
//
// 덱 11장 시뮬레이터(docs/source/deck_v7_simulator.js 의 costs · calc · solve)를 원 단위 정수로 옮겼다.
// 덱은 억 단위 부동소수로 계산하지만 여기서는 모든 금액을 원 단위로 내림(⌊⌋)한다 — 표시 자리(0.1%, 0.1억)에서는
// 덱과 같은 값이 나온다(score_test 가 고정한다). 손익분기 · 손실 시작은 정확한 분수(math/big)로 구한다.

// VatBp 는 업그레이드권 가격에 포함된 부가세율이다(덱 calc: net = gross / 1.1).
const VatBp int64 = 1000

// GateLimitBp 는 발행 게이트다: 손익분기 판매율이 이 값 이하일 때만 발행한다(덱 12장).
const GateLimitBp int64 = 8000

// FestivalRulesVersion 은 축제(v7) 종목의 채점 규칙 판이다.
const FestivalRulesVersion = "v7-festival-2026-12-07"

// 모델 이름(응답 `model`).
const (
	ModelFestival = "festival_v7"
	ModelLegacy   = "legacy"
)

// Festival 은 덱 11장의 가정값이다(돈은 원, 비율은 bp, 사람은 명).
type Festival struct {
	HeadlinerFee      int64 `json:"headlinerFee"`      // hl — 헤드라이너 팀당 개런티
	HeadlinerCount    int64 `json:"headlinerCount"`    // hlN
	SubHeadlinerFee   int64 `json:"subHeadlinerFee"`   // sub
	SubHeadlinerCount int64 `json:"subHeadlinerCount"` // subN
	UpgradePrice      int64 `json:"upgradePrice"`      // price — 업그레이드권 가격(부가세 포함)
	DailyCapacity     int64 `json:"dailyCapacity"`     // capDay — 일 수용 인원
	Days              int64 `json:"days"`              // days — 운영 일수
	SeniorAmount      int64 `json:"seniorAmount"`      // senior — 관객 선순위 모집액
	SeniorTargetBp    int64 `json:"seniorTargetBp"`    // sH — 관객 목표수익 상한
	JuniorTargetBp    int64 `json:"juniorTargetBp"`    // jH — 금융사 목표수익 상한
	CityFundBp        int64 `json:"cityFundBp"`        // fund — 초과이익 중 부산 기금
	RoyaltyBp         int64 `json:"royaltyBp"`         // roy — 부산시 브랜드 로열티(총판매)
	FnbSpendPerHead   int64 `json:"fnbSpendPerHead"`   // fnb — 존 F&B 1인 소비
	FnbCommissionBp   int64 `json:"fnbCommissionBp"`   // fnbR — F&B 입점 수수료
	MdSpendPerHead    int64 `json:"mdSpendPerHead"`    // md — 존 MD 1인 소비
	MdMarginBp        int64 `json:"mdMarginBp"`        // mdR — MD 마진
	TravelRiderBp     int64 `json:"travelRiderBp"`     // trv — 항공 · 숙박 · 라이더(섭외비 대비)
	InsuranceBp       int64 `json:"insuranceBp"`       // ins — 공연 취소보험(섭외비 대비)
	StageCost         int64 `json:"stageCost"`         // stage — 스테이지 제작
	ZoneOpsCost       int64 `json:"zoneOpsCost"`       // ops — 존 운영
	MarketingCost     int64 `json:"marketingCost"`     // mkt — 해외 마케팅
	IssuanceCost      int64 `json:"issuanceCost"`      // iss — 발행 · 신탁 · 공시
	PlatformFeeBp     int64 `json:"platformFeeBp"`     // plat — 예매처 수수료(순매출)
	OperatorShareBp   int64 `json:"operatorShareBp"`   // opR — 운영사 성과보수(잔여)
	OperatorCap       int64 `json:"operatorCap"`       // opCap — 성과보수 상한
}

// DeckBase 는 덱 11장 BASE(부락페 글로벌 스테이지 기본 가정)다.
func DeckBase() Festival {
	return Festival{
		HeadlinerFee: 500_000_000, HeadlinerCount: 2, SubHeadlinerFee: 200_000_000, SubHeadlinerCount: 2,
		UpgradePrice: 80_000, DailyCapacity: 25_000, Days: 2, SeniorAmount: 1_600_000_000,
		SeniorTargetBp: 1500, JuniorTargetBp: 2500, CityFundBp: 5000, RoyaltyBp: 300,
		FnbSpendPerHead: 15_000, FnbCommissionBp: 2500, MdSpendPerHead: 12_000, MdMarginBp: 3000,
		TravelRiderBp: 1500, InsuranceBp: 300, StageCost: 400_000_000, ZoneOpsCost: 150_000_000,
		MarketingCost: 150_000_000, IssuanceCost: 80_000_000, PlatformFeeBp: 400, OperatorShareBp: 1000,
		OperatorCap: 100_000_000,
	}
}

// IsFestival 은 덱 v7 워터폴 모델 입력인가.
func (in Input) IsFestival() bool { return in.Festival != nil }

// Model 은 응답의 모델 이름이다.
func (in Input) Model() string {
	if in.IsFestival() {
		return ModelFestival
	}
	return ModelLegacy
}

// BookingFee 는 섭외비(헤드라이너 + 서브헤드라이너)다.
func (f Festival) BookingFee() int64 {
	return f.HeadlinerFee*f.HeadlinerCount + f.SubHeadlinerFee*f.SubHeadlinerCount
}

// MaxTickets 는 업그레이드권 최대 매수(일 수용 × 일수)다.
func (f Festival) MaxTickets() int64 { return f.DailyCapacity * f.Days }

// CostLine 은 사업비 한 줄이다(덱 09장 · 11장 costs).
type CostLine struct {
	Key    string `json:"key"`
	Label  string `json:"label"`
	Amount int64  `json:"amount"`
}

// Costs 는 사업비 8줄이다(덱 costs 순서).
func (f Festival) Costs() []CostLine {
	fee := f.BookingFee()
	return []CostLine{
		{"headliner", fmt.Sprintf("헤드라이너 %d팀 (팀당 %s)", f.HeadlinerCount, EokText(f.HeadlinerFee)), f.HeadlinerFee * f.HeadlinerCount},
		{"subHeadliner", fmt.Sprintf("서브헤드라이너 %d팀 (팀당 %s)", f.SubHeadlinerCount, EokText(f.SubHeadlinerFee)), f.SubHeadlinerFee * f.SubHeadlinerCount},
		{"travelRider", "항공 · 숙박 · 기술 라이더 (섭외비 " + bpText(f.TravelRiderBp) + ")", fee * f.TravelRiderBp / BpOne},
		{"stage", "글로벌 스테이지 제작", f.StageCost},
		{"zoneOps", "존 운영 (보안 · 인력 · 동선)", f.ZoneOpsCost},
		{"marketing", "해외 마케팅", f.MarketingCost},
		{"insurance", "공연 취소보험 (섭외비 " + bpText(f.InsuranceBp) + ")", fee * f.InsuranceBp / BpOne},
		{"issuance", "발행 · 신탁 · 공시", f.IssuanceCost},
	}
}

// Capex 는 Upside 사업비 합계다.
func (f Festival) Capex() int64 {
	var s int64
	for _, c := range f.Costs() {
		s += c.Amount
	}
	return s
}

// Senior 는 관객 선순위(= min(모집액, 사업비))다.
func (f Festival) Senior() int64 { return min(f.SeniorAmount, f.Capex()) }

// Junior 는 금융사 후순위(= 사업비 − 관객 선순위)다.
func (f Festival) Junior() int64 { return max(f.Capex()-f.Senior(), 0) }

// Normalized 는 축제 입력이면 예전 칸(사업비 · 티켓 · 주수 · 후순위 …)을 축제 가정값에서 다시 채운 사본이다.
// 예전 종목은 그대로 돌려준다. 여러 번 불러도 같다.
func (in Input) Normalized() Input {
	if in.Festival == nil {
		return in
	}
	f := *in.Festival
	out := in
	out.Festival = &f
	out.ProjectCost = f.Capex()
	out.TicketCapacity = f.MaxTickets()
	out.TicketPrice = f.UpgradePrice
	out.SponsorRevenue, out.FnbMdRevenue, out.SponsorPrepayAmount, out.InvestorProfitShareBp = 0, 0, 0, 0
	out.SponsorPrepayConfirmed = false
	if out.UnitPrice > 0 {
		out.Units = f.Senior() / out.UnitPrice
	}
	out.SubordinatedAmount = f.Junior()
	out.RainInsurance = f.InsuranceBp > 0
	out.EventDays = f.Days
	return out
}

// validateFestival 은 축제 가정값을 검사한다(칸 이름은 festival.<칸>).
func (in Input) validateFestival() []FieldError {
	f := in.Festival
	var errs []FieldError
	add := func(field, msg string) { errs = append(errs, FieldError{Field: "festival." + field, Message: msg}) }
	money := func(field, name string, v int64, positive bool) {
		switch {
		case positive && v <= 0:
			add(field, topic(name)+" 0보다 큰 금액으로 적어 주세요.")
		case v < 0:
			add(field, topic(name)+" 0 이상으로 적어 주세요.")
		case v > maxMoney:
			add(field, topic(name)+" 1조 원 이하로 적어 주세요.")
		}
	}
	bp := func(field, name string, v int64) {
		if v < 0 || v > BpOne {
			add(field, topic(name)+" 0%에서 100% 사이로 적어 주세요.")
		}
	}
	count := func(field, name string, v, lo, hi int64) {
		if v < lo || v > hi {
			add(field, fmt.Sprintf("%s %d에서 %d 사이로 적어 주세요.", topic(name), lo, hi))
		}
	}
	money("headlinerFee", "헤드라이너 개런티", f.HeadlinerFee, false)
	count("headlinerCount", "헤드라이너 팀 수", f.HeadlinerCount, 0, 20)
	money("subHeadlinerFee", "서브헤드라이너 개런티", f.SubHeadlinerFee, false)
	count("subHeadlinerCount", "서브헤드라이너 팀 수", f.SubHeadlinerCount, 0, 20)
	if f.UpgradePrice <= 0 || f.UpgradePrice > maxPrice {
		add("upgradePrice", "업그레이드권 가격은 1원에서 1천만 원 사이로 적어 주세요.")
	}
	count("dailyCapacity", "일 수용 인원", f.DailyCapacity, 1, 1_000_000)
	count("days", "운영 일수", f.Days, 1, 30)
	if f.DailyCapacity > 0 && f.Days > 0 && f.DailyCapacity*f.Days > maxCapacity {
		add("dailyCapacity", "최대 매수(일 수용 × 일수)는 1천만 장 이하로 적어 주세요.")
	}
	money("seniorAmount", "관객 선순위 모집액", f.SeniorAmount, true)
	if in.UnitPrice > 0 && f.SeniorAmount > 0 && f.SeniorAmount%in.UnitPrice != 0 {
		add("seniorAmount", "관객 선순위 모집액은 1주 가격의 배수로 적어 주세요.")
	}
	bp("seniorTargetBp", "관객 목표수익 상한", f.SeniorTargetBp)
	bp("juniorTargetBp", "금융사 목표수익 상한", f.JuniorTargetBp)
	bp("cityFundBp", "초과이익 중 부산 기금", f.CityFundBp)
	bp("royaltyBp", "부산시 브랜드 로열티", f.RoyaltyBp)
	money("fnbSpendPerHead", "존 F&B 1인 소비", f.FnbSpendPerHead, false)
	if f.FnbSpendPerHead > maxPrice {
		add("fnbSpendPerHead", "존 F&B 1인 소비는 1천만 원 이하로 적어 주세요.")
	}
	bp("fnbCommissionBp", "F&B 입점 수수료", f.FnbCommissionBp)
	money("mdSpendPerHead", "존 MD 1인 소비", f.MdSpendPerHead, false)
	if f.MdSpendPerHead > maxPrice {
		add("mdSpendPerHead", "존 MD 1인 소비는 1천만 원 이하로 적어 주세요.")
	}
	bp("mdMarginBp", "MD 마진", f.MdMarginBp)
	bp("travelRiderBp", "항공 · 숙박 · 라이더 비율", f.TravelRiderBp)
	bp("insuranceBp", "공연 취소보험 비율", f.InsuranceBp)
	money("stageCost", "스테이지 제작비", f.StageCost, false)
	money("zoneOpsCost", "존 운영비", f.ZoneOpsCost, false)
	money("marketingCost", "해외 마케팅비", f.MarketingCost, false)
	money("issuanceCost", "발행 · 신탁 · 공시 비용", f.IssuanceCost, false)
	bp("platformFeeBp", "예매처 수수료", f.PlatformFeeBp)
	bp("operatorShareBp", "운영사 성과보수", f.OperatorShareBp)
	money("operatorCap", "성과보수 상한", f.OperatorCap, false)
	if len(errs) == 0 {
		if f.BookingFee() > maxMoney || f.Capex() <= 0 || f.Capex() > maxMoney {
			add("headlinerFee", "사업비 합계가 0원보다 크고 1조 원 이하가 되게 적어 주세요.")
		}
	}
	return errs
}

// ── 판매율 한 지점의 워터폴 ─────────────────────────────

// Waterfall 은 회수재원이 차례로 간 곳이다(원).
type Waterfall struct {
	SeniorPrincipal int64 `json:"seniorPrincipal"` // ① 관객 원금
	JuniorPrincipal int64 `json:"juniorPrincipal"` // ② 금융사 원금
	OperatorBonus   int64 `json:"operatorBonus"`   // ③ 운영사 성과보수(잔여 × 10%, 상한)
	SeniorTarget    int64 `json:"seniorTarget"`    // ④ 관객 목표수익(원금 × 15%까지)
	JuniorTarget    int64 `json:"juniorTarget"`    // ⑤ 금융사 목표수익(원금 × 25%까지)
	CityFund        int64 `json:"cityFund"`        // ⑥ 초과이익 × 50% → 부산 축제기금
	SeniorExcess    int64 `json:"seniorExcess"`    // ⑦ 나머지 반분 — 관객
	JuniorExcess    int64 `json:"juniorExcess"`    // ⑦ 나머지 반분 — 금융사
	Unrecovered     int64 `json:"unrecovered"`     // 미회수 손실(사업비 − 회수재원, 0 이상)
}

// TrancheResult 는 한 순위의 결과다.
type TrancheResult struct {
	Principal     int64 `json:"principal"`
	Payout        int64 `json:"payout"`
	Profit        int64 `json:"profit"`
	Return        Rate  `json:"return"`
	PerUnitPayout int64 `json:"perUnitPayout,omitempty"` // 관객 선순위만 — 지급액 ÷ 주수(원 단위 버림)
}

// OperatorResult 는 운영사 성과보수다.
type OperatorResult struct {
	Bonus int64 `json:"bonus"`
}

// CityResult 는 부산시 환원(로열티 + 기금)이다.
type CityResult struct {
	Royalty int64 `json:"royalty"`
	Fund    int64 `json:"fund"`
	Total   int64 `json:"total"`
}

// FestRow 는 판매율 한 지점(또는 원장 합계)의 워터폴 계산이다.
type FestRow struct {
	UpgradeSold    int64          `json:"upgradeSold"`
	GrossSales     int64          `json:"grossSales"`  // 총판매(부가세 포함)
	Vat            int64          `json:"vat"`         // 부가세
	NetSales       int64          `json:"netSales"`    // 순매출
	PlatformFee    int64          `json:"platformFee"` // 예매처 수수료
	Royalty        int64          `json:"royalty"`     // 부산시 로열티(총판매 × 3%)
	FnbIncome      int64          `json:"fnbIncome"`   // 확장 존 F&B 입점수수료
	MdIncome       int64          `json:"mdIncome"`    // 확장 존 MD 마진
	RecoveryPool   int64          `json:"recoveryPool"`
	Capex          int64          `json:"capex"`
	BusinessProfit int64          `json:"businessProfit"`
	Waterfall      Waterfall      `json:"waterfall"`
	Senior         TrancheResult  `json:"senior"`
	Junior         TrancheResult  `json:"junior"`
	Operator       OperatorResult `json:"operator"`
	City           CityResult     `json:"city"`
	Zone           Zone           `json:"-"`
}

// ZoneIncome 은 확장 존 수익(F&B + MD)이다.
func (r FestRow) ZoneIncome() int64 { return r.FnbIncome + r.MdIncome }

// TicketsAt 은 판매율 s(bp)의 업그레이드권 매수(장 단위 버림)다.
func (f Festival) TicketsAt(s int64) int64 {
	s = min(max(s, 0), BpOne)
	return f.MaxTickets() * s / BpOne
}

// FnbIncome 은 n 장에서의 F&B 입점수수료다.
func (f Festival) FnbIncome(n int64) int64 {
	return n * f.FnbSpendPerHead * f.FnbCommissionBp / BpOne
}

// MdIncome 은 n 장에서의 MD 마진이다.
func (f Festival) MdIncome(n int64) int64 { return n * f.MdSpendPerHead * f.MdMarginBp / BpOne }

// FestivalAt 은 판매율 s(bp)의 워터폴이다. unitPrice 는 관객 선순위 1주 가격(1주당 지급액용, 0 이면 계산 안 함).
func (f Festival) FestivalAt(s, unitPrice int64) FestRow {
	n := f.TicketsAt(s)
	return f.FromSales(n, n*f.UpgradePrice, f.FnbIncome(n), f.MdIncome(n), unitPrice)
}

// FromSales 는 원장 합계(매수 · 총판매 · F&B · MD)로 워터폴을 계산한다 — 정산과 시뮬이 같은 계산을 쓴다.
func (f Festival) FromSales(n, gross, fnb, md, unitPrice int64) FestRow {
	capex, senior, junior := f.Capex(), f.Senior(), f.Junior()
	net := gross * BpOne / (BpOne + VatBp)
	plat := net * f.PlatformFeeBp / BpOne
	roy := gross * f.RoyaltyBp / BpOne
	rev := net - plat - roy + fnb + md
	r := FestRow{
		UpgradeSold: n, GrossSales: gross, Vat: gross - net, NetSales: net, PlatformFee: plat, Royalty: roy,
		FnbIncome: fnb, MdIncome: md, RecoveryPool: rev, Capex: capex, BusinessProfit: rev - capex,
	}
	x := max(rev, 0)
	w := &r.Waterfall
	w.SeniorPrincipal = min(x, senior)
	x -= w.SeniorPrincipal
	w.JuniorPrincipal = min(x, junior)
	x -= w.JuniorPrincipal
	w.OperatorBonus = min(x*f.OperatorShareBp/BpOne, f.OperatorCap)
	x -= w.OperatorBonus
	w.SeniorTarget = min(x, senior*f.SeniorTargetBp/BpOne)
	x -= w.SeniorTarget
	w.JuniorTarget = min(x, junior*f.JuniorTargetBp/BpOne)
	x -= w.JuniorTarget
	w.CityFund = x * f.CityFundBp / BpOne
	rest := x - w.CityFund
	w.SeniorExcess = rest / 2
	w.JuniorExcess = rest - w.SeniorExcess
	w.Unrecovered = max(capex-rev, 0)

	sp := w.SeniorPrincipal + w.SeniorTarget + w.SeniorExcess
	jp := w.JuniorPrincipal + w.JuniorTarget + w.JuniorExcess
	r.Senior = TrancheResult{Principal: senior, Payout: sp, Profit: sp - senior}
	if senior > 0 {
		r.Senior.Return = NewRate(sp-senior, senior)
	}
	if unitPrice > 0 && senior >= unitPrice {
		r.Senior.PerUnitPayout = sp / (senior / unitPrice)
	}
	r.Junior = TrancheResult{Principal: junior, Payout: jp, Profit: jp - junior}
	if junior > 0 {
		r.Junior.Return = NewRate(jp-junior, junior)
	}
	r.Operator = OperatorResult{Bonus: w.OperatorBonus}
	r.City = CityResult{Royalty: roy, Fund: w.CityFund, Total: roy + w.CityFund}
	switch {
	case r.BusinessProfit >= 0:
		r.Zone = ZoneProfit
	case rev >= senior:
		r.Zone = ZoneAbsorbed
	default:
		r.Zone = ZoneLoss
	}
	return r
}

// ── 문턱(정확한 분수) ────────────────────────────────────

// perTicket 는 업그레이드권 1장이 회수재원에 보태는 돈(원, 정확한 분수)이다:
// 가격 ÷ 1.1 × (1 − 예매처 수수료) − 가격 × 로열티 + F&B × 수수료 + MD × 마진.
func (f Festival) perTicket() *big.Rat {
	r := new(big.Rat).SetFrac64(f.UpgradePrice*BpOne, BpOne+VatBp)
	r.Mul(r, big.NewRat(BpOne-f.PlatformFeeBp, BpOne))
	r.Sub(r, big.NewRat(f.UpgradePrice*f.RoyaltyBp, BpOne))
	r.Add(r, big.NewRat(f.FnbSpendPerHead*f.FnbCommissionBp+f.MdSpendPerHead*f.MdMarginBp, BpOne))
	return r
}

// festThreshold 는 "회수재원 = target" 인 판매율(bp, 정확한 분수에서 10⁻⁶bp 로 잘라 든 ratio)이다.
func (f Festival) festThreshold(target int64) (r ratio, ok bool, always bool) {
	k := f.perTicket()
	n := f.MaxTickets()
	if k.Sign() <= 0 || n <= 0 {
		return ratio{}, false, target <= 0
	}
	// bp = target × 10000 / (k × n)
	x := new(big.Rat).SetInt64(target * 1)
	x.Mul(x, big.NewRat(BpOne, 1))
	den := new(big.Rat).Mul(k, big.NewRat(n, 1))
	x.Quo(x, den)
	const scale = 1_000_000
	x.Mul(x, big.NewRat(scale, 1))
	num := new(big.Int).Quo(x.Num(), x.Denom()) // 0 쪽 버림 — 표시 자리(0.01bp 아래)에서 영향 없음
	if !num.IsInt64() || num.Int64() > BpOne*scale*1000 {
		return ratio{BpOne * 1000 * scale, scale}, true, target <= 0
	}
	return ratio{num: num.Int64(), den: scale}, true, target <= 0
}

// ── 발행 게이트 ──────────────────────────────────────────

// Gate 는 발행 게이트 판정이다(손익분기 ≤ 80% → 발행 적합).
type Gate struct {
	Passed    bool      `json:"passed"`
	Code      string    `json:"code"`  // issue · no_issue
	Label     string    `json:"label"` // 발행 적합 · 발행하지 않음
	BreakEven Threshold `json:"breakEven"`
	Limit     Rate      `json:"limit"`
	Rule      string    `json:"rule"`
	Reason    string    `json:"reason"`
}

// GateFor 는 손익분기로 게이트를 판정한다.
func GateFor(be Threshold) Gate {
	g := Gate{BreakEven: be, Limit: RateFromBp(GateLimitBp), Rule: "손익분기 판매율이 80% 이하일 때만 발행합니다."}
	switch {
	case !be.Exists && be.SellThrough.Bp == 0:
		g.Passed = true
		g.Reason = "판매율 0%에서도 손실이 없습니다 — 이 라인업이면 증권이 됩니다."
	case !be.Exists:
		g.Reason = "판매율 100%에서도 손익분기에 닿지 않습니다 — 이 라인업으로는 발행하지 않습니다."
	case be.SellThrough.Bp <= GateLimitBp:
		g.Passed = true
		g.Reason = fmt.Sprintf("손익분기 %s ≤ 80%% — 이 라인업이면 증권이 됩니다.", fmtRate(be.SellThrough))
	default:
		g.Reason = fmt.Sprintf("손익분기 %s > 80%% — 이 라인업으로는 발행하지 않습니다.", fmtRate(be.SellThrough))
	}
	if g.Passed {
		g.Code, g.Label = "issue", "발행 적합"
	} else {
		g.Code, g.Label = "no_issue", "발행하지 않음"
	}
	return g
}

// ── 프리셋(덱 11장 PRE) ──────────────────────────────────

// 프리셋 코드.
const (
	PresetBase         = "base"
	PresetConservative = "conservative"
	PresetOptimistic   = "optimistic"
)

// PresetDef 는 프리셋 정의다. 바꾸는 값은 지금 입력에 대한 배율(bp)이다 — BRF-27 기본 입력에 걸면 덱 PRE 값
// (보수: 개런티 7억 / 2.5억 · 가격 7만 원 · 관객 20억, 낙관: 일 수용 3만 명 · 가격 9만 원)이 그대로 나온다.
type PresetDef struct {
	Code  string
	Label string
	scale map[string]int64 // 칸 → 배율(bp)
	order []string
}

// PresetDefs 는 기본 · 보수 · 낙관이다.
var PresetDefs = []PresetDef{
	{Code: PresetBase, Label: "기본"},
	{Code: PresetConservative, Label: "보수 (개런티↑)",
		scale: map[string]int64{"headlinerFee": 14000, "subHeadlinerFee": 12500, "upgradePrice": 8750, "seniorAmount": 12500},
		order: []string{"headlinerFee", "subHeadlinerFee", "upgradePrice", "seniorAmount"}},
	{Code: PresetOptimistic, Label: "낙관 (수용↑)",
		scale: map[string]int64{"dailyCapacity": 12000, "upgradePrice": 11250},
		order: []string{"dailyCapacity", "upgradePrice"}},
}

// FindPreset 는 코드로 프리셋을 찾는다.
func FindPreset(code string) (PresetDef, bool) {
	for _, p := range PresetDefs {
		if p.Code == code {
			return p, true
		}
	}
	return PresetDef{}, false
}

// PresetOverride 는 프리셋이 바꾼 칸 하나다.
type PresetOverride struct {
	Field string `json:"field"`
	Value int64  `json:"value"`
}

// Apply 는 입력에 프리셋을 건 사본과 바꾼 칸을 돌려준다(축제 입력이 아니면 그대로).
func (p PresetDef) Apply(in Input) (Input, []PresetOverride) {
	in = in.Normalized()
	if in.Festival == nil || len(p.order) == 0 {
		return in, []PresetOverride{}
	}
	f := *in.Festival
	out := []PresetOverride{}
	for _, k := range p.order {
		s := p.scale[k]
		switch k {
		case "headlinerFee":
			f.HeadlinerFee = f.HeadlinerFee * s / BpOne
			out = append(out, PresetOverride{k, f.HeadlinerFee})
		case "subHeadlinerFee":
			f.SubHeadlinerFee = f.SubHeadlinerFee * s / BpOne
			out = append(out, PresetOverride{k, f.SubHeadlinerFee})
		case "upgradePrice":
			f.UpgradePrice = f.UpgradePrice * s / BpOne
			out = append(out, PresetOverride{k, f.UpgradePrice})
		case "seniorAmount":
			v := f.SeniorAmount * s / BpOne
			if in.UnitPrice > 0 {
				v -= v % in.UnitPrice
			}
			f.SeniorAmount = v
			out = append(out, PresetOverride{k, f.SeniorAmount})
		case "dailyCapacity":
			f.DailyCapacity = f.DailyCapacity * s / BpOne
			out = append(out, PresetOverride{k, f.DailyCapacity})
		}
	}
	in.Festival = &f
	return in.Normalized(), out
}

// Description 은 프리셋 입력의 한 줄 설명이다(덱 12장 "개런티 5억 / 2억 · 가격 8만 원 · 관객 16억").
func Description(in Input) string {
	if in.Festival == nil {
		return ""
	}
	f := in.Festival
	return fmt.Sprintf("개런티 %s / %s · 가격 %s · 일 수용 %s명 · 관객 %s",
		EokText(f.HeadlinerFee), EokText(f.SubHeadlinerFee), ManwonText(f.UpgradePrice), commaInt(f.DailyCapacity), EokText(f.SeniorAmount))
}

// ── 표시 글(규칙 문장용) ─────────────────────────────────

// EokText 는 원을 "5억" · "2.5억" · "8.32억" 꼴로 적는다(소수 둘째 자리까지, 끝의 0 은 뺀다). 1억 미만이면 "8,000만".
func EokText(won int64) string {
	neg := won < 0
	if neg {
		won = -won
	}
	var s string
	if won < 100_000_000 {
		s = ManwonText(won)
	} else {
		// 0.01억(100만 원) 단위 반올림
		c := (won + 500_000) / 1_000_000
		ip, fp := c/100, c%100
		switch {
		case fp == 0:
			s = fmt.Sprintf("%d억", ip)
		case fp%10 == 0:
			s = fmt.Sprintf("%d.%d억", ip, fp/10)
		default:
			s = fmt.Sprintf("%d.%02d억", ip, fp)
		}
	}
	if neg {
		return "−" + s
	}
	return s
}

// ManwonText 는 원을 "8만 원" · "1.5만 원" 꼴(만 원 미만은 "5,000원")로 적는다.
func ManwonText(won int64) string {
	if won < 10_000 {
		return commaInt(won) + "원"
	}
	c := (won + 500) / 1000 // 0.1만 단위
	if c%10 == 0 {
		return commaInt(c/10) + "만 원"
	}
	return fmt.Sprintf("%s.%d만 원", commaInt(c/10), c%10)
}

func bpText(bp int64) string {
	r := RateFromBp(bp)
	if r.Pct == float64(int64(r.Pct)) {
		return fmt.Sprintf("%d%%", int64(r.Pct))
	}
	return fmt.Sprintf("%.1f%%", r.Pct)
}

func commaInt(v int64) string {
	neg := v < 0
	if neg {
		v = -v
	}
	s := fmt.Sprintf("%d", v)
	out := make([]byte, 0, len(s)+len(s)/3)
	for i := range len(s) {
		if i > 0 && (len(s)-i)%3 == 0 {
			out = append(out, ',')
		}
		out = append(out, s[i])
	}
	if neg {
		return "-" + string(out)
	}
	return string(out)
}
