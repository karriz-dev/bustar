package festival

import (
	"strconv"

	"github.com/karriz-dev/bustar/backend/internal/score"
)

// 정산 워터폴(api.md §0.9) — 계산은 score.FestRow, 여기서는 이름표 · 받는 이 · 지급 경로를 붙인다.

// Channel 은 지급 경로다(chain: 토큰 보유분 분배 · ledger: 계좌부 · 신탁 지급, 모의).
type Channel struct {
	Code  string `json:"code"`
	Label string `json:"label"`
}

var (
	ChannelChain  = Channel{"chain", "토큰 보유분 × 1주당 지급(vKRW · devnet)"}
	ChannelLedger = Channel{"ledger", "계좌부 · 신탁 지급(모의)"}
	ChannelTrust  = Channel{"ledger", "신탁 지급(모의)"}
)

// WaterfallStep 은 워터폴 한 칸이다. Cap 이 nil 이면 상한 없음.
type WaterfallStep struct {
	No     int    `json:"no"`
	Key    string `json:"key"`
	Label  string `json:"label"`
	To     string `json:"to"` // senior · junior · operator · city
	Cap    *int64 `json:"cap"`
	Amount int64  `json:"amount"`
}

// SeniorPayout 은 관객 선순위 지급이다(체인 분배).
type SeniorPayout struct {
	Label         string     `json:"label"`
	Units         int64      `json:"units"`
	Principal     int64      `json:"principal"`
	Payout        int64      `json:"payout"`
	Profit        int64      `json:"profit"`
	Return        score.Rate `json:"return"`
	PerUnitPayout int64      `json:"perUnitPayout"`
	Dust          int64      `json:"dust"`
	Channel       Channel    `json:"channel"`
}

// JuniorPayout 은 금융사 후순위 지급이다(계좌부 · 신탁, 모의).
type JuniorPayout struct {
	Label     string     `json:"label"`
	Holder    string     `json:"holder"`
	Principal int64      `json:"principal"`
	Payout    int64      `json:"payout"`
	Profit    int64      `json:"profit"`
	Return    score.Rate `json:"return"`
	Channel   Channel    `json:"channel"`
}

// OperatorPayout 은 운영사 성과보수다.
type OperatorPayout struct {
	Label   string  `json:"label"`
	Holder  string  `json:"holder"`
	Amount  int64   `json:"amount"`
	Channel Channel `json:"channel"`
}

// CityReturn 은 부산시 환원(로열티 + 초과이익 기금)이다.
type CityReturn struct {
	Label   string  `json:"label"`
	Holder  string  `json:"holder"`
	Royalty int64   `json:"royalty"`
	Fund    int64   `json:"fund"`
	Total   int64   `json:"total"`
	Note    string  `json:"note"`
	Channel Channel `json:"channel"`
}

// SettlementWaterfall 은 settlement.waterfall 이다.
type SettlementWaterfall struct {
	Model          string          `json:"model"`
	GrossSales     int64           `json:"grossSales"`
	Vat            int64           `json:"vat"`
	NetSales       int64           `json:"netSales"`
	PlatformFee    int64           `json:"platformFee"`
	Royalty        int64           `json:"royalty"`
	FnbIncome      int64           `json:"fnbIncome"`
	MdIncome       int64           `json:"mdIncome"`
	RecoveryPool   int64           `json:"recoveryPool"`
	Capex          int64           `json:"capex"`
	BusinessProfit int64           `json:"businessProfit"`
	Steps          []WaterfallStep `json:"steps"`
	Unrecovered    int64           `json:"unrecovered"`
	Senior         SeniorPayout    `json:"senior"`
	Junior         JuniorPayout    `json:"junior"`
	Operator       OperatorPayout  `json:"operator"`
	City           CityReturn      `json:"city"`
	NextRound      *NextRound      `json:"nextRound"`
}

// LedgerPayment 은 체인 밖 지급 기록 한 줄이다(distribution.ledgerPayments, 모의).
type LedgerPayment struct {
	Key    string    `json:"key"`
	Label  string    `json:"label"`
	Holder string    `json:"holder"`
	Amount int64     `json:"amount"`
	Status CodeLabel `json:"status"`
}

// CityNote 는 부산시 환원 설명 글이다("로열티 1.02억 + 초과이익 기금 1.12억 → 2028 Baseline 재원").
func CityNote(c score.CityResult, d Dates) string {
	next := "다음 해"
	if d.StartsOn != nil {
		next = strconv.Itoa(d.StartsOn.Year() + 1)
	}
	return "로열티 " + score.EokText(c.Royalty) + " + 초과이익 기금 " + score.EokText(c.Fund) + " → " + next + " Baseline 재원"
}

// BuildWaterfall 은 정산 행(r)으로 settlement.waterfall 을 만든다. p 가 nil 이면 받는 이 이름은 기본 가상 이름.
func BuildWaterfall(p *Profile, in score.Input, r score.FestRow, d Dates) *SettlementWaterfall {
	in = in.Normalized()
	f := in.Festival
	if f == nil {
		return nil
	}
	pa := partiesOr(p)
	w := r.Waterfall
	senior, junior := r.Senior.Principal, r.Junior.Principal
	opCap, sCap, jCap := f.OperatorCap, senior*f.SeniorTargetBp/score.BpOne, junior*f.JuniorTargetBp/score.BpOne
	pct := func(bp int64) string { return score.RateFromBp(bp).String() }
	steps := []WaterfallStep{
		{1, "seniorPrincipal", "관객 원금", "senior", &senior, w.SeniorPrincipal},
		{2, "juniorPrincipal", "금융사 원금", "junior", &junior, w.JuniorPrincipal},
		{3, "operatorBonus", "운영사 성과보수(잔여 " + pct(f.OperatorShareBp) + " · 상한 " + score.EokText(f.OperatorCap) + ")", "operator", &opCap, w.OperatorBonus},
		{4, "seniorTarget", "관객 목표수익(원금의 " + pct(f.SeniorTargetBp) + "까지)", "senior", &sCap, w.SeniorTarget},
		{5, "juniorTarget", "금융사 목표수익(원금의 " + pct(f.JuniorTargetBp) + "까지)", "junior", &jCap, w.JuniorTarget},
		{6, "cityFund", "초과이익 " + pct(f.CityFundBp) + " → 부산 축제기금", "city", nil, w.CityFund},
		{7, "seniorExcess", "초과이익 나머지 반분 — 관객", "senior", nil, w.SeniorExcess},
		{8, "juniorExcess", "초과이익 나머지 반분 — 금융사", "junior", nil, w.JuniorExcess},
	}
	var per, dust int64
	if in.Units > 0 && r.Senior.Payout > 0 {
		per = r.Senior.Payout / in.Units
		dust = r.Senior.Payout - per*in.Units
	}
	out := &SettlementWaterfall{
		Model: score.ModelFestival, GrossSales: r.GrossSales, Vat: r.Vat, NetSales: r.NetSales, PlatformFee: r.PlatformFee,
		Royalty: r.Royalty, FnbIncome: r.FnbIncome, MdIncome: r.MdIncome, RecoveryPool: r.RecoveryPool, Capex: r.Capex,
		BusinessProfit: r.BusinessProfit, Steps: steps, Unrecovered: w.Unrecovered,
		Senior: SeniorPayout{Label: "관객 선순위", Units: in.Units, Principal: senior, Payout: r.Senior.Payout, Profit: r.Senior.Profit,
			Return: r.Senior.Return, PerUnitPayout: per, Dust: dust, Channel: ChannelChain},
		Junior: JuniorPayout{Label: "금융사 후순위", Holder: pa.JuniorName, Principal: junior, Payout: r.Junior.Payout,
			Profit: r.Junior.Profit, Return: r.Junior.Return, Channel: ChannelLedger},
		Operator: OperatorPayout{Label: "운영사 성과보수", Holder: pa.OperatorName, Amount: r.Operator.Bonus, Channel: ChannelTrust},
		City: CityReturn{Label: "부산시 환원", Holder: pa.CityFundName, Royalty: r.City.Royalty, Fund: r.City.Fund, Total: r.City.Total,
			Note: CityNote(r.City, d), Channel: ChannelTrust},
	}
	if p != nil {
		nr := p.NextRound
		out.NextRound = &nr
	}
	return out
}

// LedgerPayments 는 정산 워터폴의 체인 밖 지급(금융사 · 운영사 · 부산시)이다.
func LedgerPayments(w *SettlementWaterfall) []LedgerPayment {
	if w == nil {
		return []LedgerPayment{}
	}
	st := CodeLabel{"paid", "신탁 지급(모의)"} // 정산 확정(신탁 Checker) 때 신탁 계좌에서 지급(D-49, api.md §0.15.4)
	return []LedgerPayment{
		{Key: "junior", Label: w.Junior.Label, Holder: w.Junior.Holder, Amount: w.Junior.Payout, Status: st},
		{Key: "operator", Label: w.Operator.Label, Holder: w.Operator.Holder, Amount: w.Operator.Amount, Status: st},
		{Key: "city", Label: "부산 축제기금 환원", Holder: w.City.Holder, Amount: w.City.Total, Status: st},
	}
}

func partiesOr(p *Profile) Parties {
	if p != nil {
		return p.Parties
	}
	return Parties{JuniorName: "금융사 A (가상)", OperatorName: "기획사 A (가상)", CityFundName: "부산 축제기금 (가상)"}
}
