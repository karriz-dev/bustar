package score

import "fmt"

// RulesVersion 은 채점 규칙의 판이다. 기획1 의 원본(D-12)이 오면 바꾼다.
//
// 지금 규칙은 D-12 원본이 없어 덱 04① 의 WAVE-27 하위 점수(72 → 보강 78)를 재현하도록
// bustar-backend 가 만든 임시 규칙이다(기획1 검토 대기).
const RulesVersion = "deck-repro-2026-12-03"

// RuleItem 은 지표 안의 채점 항목 하나다(규칙 기반 근거).
type RuleItem struct {
	Key       string `json:"key"`
	Label     string `json:"label"`
	Points    int    `json:"points"`
	MaxPoints int    `json:"maxPoints"`
	Detail    string `json:"detail"` // 입력에서 읽은 값과 구간(예: "후순위 / 모집액 = 50.0% → 50% 이상")
}

type indicatorDef struct {
	key   string
	name  string
	group string
	max   int
	eval  func(c *calc) []RuleItem
}

type groupDef struct {
	key  string
	name string
	max  int
}

// 묶음 · 지표 정의(덱 04① · concept.md §3.1 의 순서와 만점).
var groupDefs = []groupDef{
	{"assetStability", "자산안정성", 35},
	{"structuring", "구조화", 35},
	{"feasibility", "실행가능성", 30},
}

var indicatorDefs = []indicatorDef{
	{"assetRisk", "자산위험", "assetStability", 10, evalAssetRisk},
	{"cashFlowStability", "현금흐름 안정성", "assetStability", 15, evalCashFlow},
	{"counterpartyCredit", "거래상대방 신용", "assetStability", 10, evalCounterparty},
	{"creditEnhancement", "신용보강", "structuring", 20, evalCreditEnhancement},
	{"structureFit", "구조 적합성", "structuring", 10, evalStructureFit},
	{"maturityRepayment", "만기 · 상환", "structuring", 5, evalMaturity},
	{"issuanceFeasibility", "발행 실행가능성", "feasibility", 10, evalIssuance},
	{"regulatoryFit", "규제 적합성", "feasibility", 10, evalRegulatory},
	{"marketability", "상품 시장성", "feasibility", 5, evalMarketability},
	{"scalability", "확장 가능성", "feasibility", 5, evalScalability},
}

// calc 는 채점 중 여러 지표가 함께 쓰는 중간값이다.
type calc struct {
	in        Input
	offering  int64
	be        ratio    // 손익분기(bp 분수, [0,100%] 로 자름)
	ls        ratio    // 원금 손실 시작(bp 분수, [0,100%])
	refBp     int64    // 보수적 기준 판매율 = min(기본 가정, 전년 실적)
	baseTotal int64    // 기본 판매율의 총매출(원) — 축제 종목은 회수재원
	fest      *FestRow // 축제 종목의 기본 판매율 워터폴(예전 종목은 nil)
}

func newCalc(in Input) *calc {
	c := &calc{in: in, offering: in.Offering()}
	beR, _ := breakEven(in)
	lsR, _ := lossStart(in)
	c.be, c.ls = beR.clamp(), lsR.clamp()
	c.refBp = in.BaseSellThroughBp
	if in.PrevYearSellThroughBp > 0 && in.PrevYearSellThroughBp < c.refBp {
		c.refBp = in.PrevYearSellThroughBp
	}
	base := RowAt(in, in.BaseSellThroughBp)
	c.baseTotal = base.TotalRevenue
	c.fest = base.Festival
	return c
}

// tier 는 "값 ≥ 문턱이면 점수" 표에서 처음 맞는 줄의 점수를 돌려준다. 표는 큰 문턱부터.
type tierRow struct {
	atLeastBp int64
	points    int
}

func pickTier(numTimesBp, den int64, rows []tierRow) int {
	// 값 = numTimesBp/den (bp). 값 ≥ 문턱 ⇔ numTimesBp ≥ 문턱 × den.
	for _, r := range rows {
		if den > 0 && numTimesBp >= r.atLeastBp*den {
			return r.points
		}
	}
	return 0
}

func yes(b bool, pts int) int {
	if b {
		return pts
	}
	return 0
}

func ox(b bool) string {
	if b {
		return "있음"
	}
	return "없음"
}

func pct(num, den int64) string {
	if den == 0 {
		return "—"
	}
	r := NewRate(num, den)
	return fmt.Sprintf("%.1f%%", r.Pct)
}

func pctBp(bp int64) string { return fmt.Sprintf("%.1f%%", RateFromBp(bp).Pct) }

// ── 자산안정성 ───────────────────────────────────────────

func evalAssetRisk(c *calc) []RuleItem {
	in := c.in
	venuePts, venue := 2, "야외(날씨 노출)"
	if in.Venue == VenueIndoor {
		venuePts, venue = 4, "실내"
	}
	daysPts := 1
	if in.EventDays >= 2 {
		daysPts = 2
	}
	costPts, costLabel := 0, "30억 원 초과"
	switch {
	case in.ProjectCost <= 1_000_000_000:
		costPts, costLabel = 2, "10억 원 이하"
	case in.ProjectCost <= 3_000_000_000:
		costPts, costLabel = 1, "30억 원 이하"
	}
	return []RuleItem{
		{"venue", "장소의 날씨 노출", venuePts, 4, venue + " — 실내 4 · 야외 2"},
		{"headliner", "핵심 콘텐츠(헤드라이너 · 입점 브랜드) 확정", yes(in.HeadlinerConfirmed, 2), 2, ox(in.HeadlinerConfirmed)},
		{"eventDays", "행사 일수(하루 취소 위험 분산)", daysPts, 2, fmt.Sprintf("%d일 — 2일 이상 2 · 1일 1", in.EventDays)},
		{"costScale", "단일 행사 사업비 규모", costPts, 2, costLabel + " — 10억 이하 2 · 30억 이하 1"},
	}
}

func evalCashFlow(c *calc) []RuleItem {
	in := c.in
	// 안전 여유 = 보수적 기준 판매율 − 손익분기(%p).
	// 여유(bp) = refBp − be.num/be.den ≥ T ⇔ refBp*den − be.num ≥ T*den. 손익분기가 100% 를
	// 넘으면 100% 로 잘린 값이라 여유가 0 이하가 되어 0점이다.
	marginPts := pickTier(c.refBp*c.be.den-c.be.num, c.be.den, []tierRow{
		{3000, 4}, {2000, 3}, {1000, 2}, {500, 1},
	})
	marginLabel := fmt.Sprintf("기준 판매율 %s − 손익분기 %s", pctBp(c.refBp), fmtRate(c.be.rate()))
	prepayPts := 0
	prepayLabel := "선입금 확정 전(LOI)"
	if in.SponsorPrepayConfirmed {
		prepayPts = pickTier(in.SponsorPrepayAmount*BpOne, in.ProjectCost, []tierRow{
			{4000, 4}, {3000, 3}, {2000, 2}, {1000, 1},
		})
		prepayLabel = "확정 선입금 / 사업비 = " + pct(in.SponsorPrepayAmount, in.ProjectCost)
	}
	nonTicketPts := 0
	if c.baseTotal > 0 {
		nonTicketPts = pickTier(in.FixedRevenue()*BpOne, c.baseTotal, []tierRow{
			{4000, 3}, {2500, 2}, {1000, 1},
		})
	}
	return []RuleItem{
		{"prevYearBasis", "판매율 가정의 근거(전년 동급 행사 실적)", yes(in.PrevYearSellThroughBp > 0, 2), 2,
			prevYearLabel(in.PrevYearSellThroughBp)},
		{"safetyMargin", "안전 여유(기준 판매율 − 손익분기)", marginPts, 4, marginLabel + " — 30%p 이상 4 · 20%p 3 · 10%p 2 · 5%p 1"},
		{"sponsorPrepay", "협찬 선입금 확정", prepayPts, 4, prepayLabel + " — 40% 이상 4 · 30% 3 · 20% 2 · 10% 1"},
		{"rainInsurance", "우천 · 취소 보험", yes(in.RainInsurance, 2), 2, ox(in.RainInsurance)},
		{"nonTicketShare", "티켓 외 매출 비중(기본 판매율)", nonTicketPts, 3,
			"(협찬 + F&B · MD) / 총매출 = " + pct(in.FixedRevenue(), c.baseTotal) + " — 40% 이상 3 · 25% 2 · 10% 1"},
	}
}

func prevYearLabel(bp int64) string {
	if bp <= 0 {
		return "전년 실적 없음"
	}
	return "전년 판매율 " + pctBp(bp)
}

func fmtRate(r Rate) string { return fmt.Sprintf("%.1f%%", r.Pct) }

func evalCounterparty(c *calc) []RuleItem {
	in := c.in
	edPts := 1
	switch {
	case in.IssuerPriorEditions >= 3:
		edPts = 4
	case in.IssuerPriorEditions >= 1:
		edPts = 3
	}
	spPts, spLabel := 0, "없음"
	switch in.SponsorTier {
	case SponsorListedOrPublic:
		spPts, spLabel = 2, "상장사 · 공공기관"
	case SponsorGeneral:
		spPts, spLabel = 1, "일반 기업"
	}
	return []RuleItem{
		{"issuerTrackRecord", "발행인 동급 행사 개최 실적", edPts, 4, fmt.Sprintf("%d회 — 3회 이상 4 · 1~2회 3 · 없음 1", in.IssuerPriorEditions)},
		{"artistContract", "출연 · 입점 계약 체결", yes(in.ArtistContractSigned, 2), 2, ox(in.ArtistContractSigned)},
		{"venueContract", "대관(장소) 계약 체결", yes(in.VenueContractSigned, 2), 2, ox(in.VenueContractSigned)},
		{"sponsorTier", "협찬사 신용 구분", spPts, 2, spLabel + " — 상장사 · 공공 2 · 일반 1"},
	}
}

// ── 구조화 ──────────────────────────────────────────────

func evalCreditEnhancement(c *calc) []RuleItem {
	in := c.in
	subPts := 0
	if in.SubordinatedAmount > 0 && c.offering > 0 {
		subPts = pickTier(in.SubordinatedAmount*BpOne, c.offering, []tierRow{
			{6000, 10}, {5000, 8}, {3000, 6}, {1000, 3}, {1, 1},
		})
	}
	// 원금 손실 시작 판매율이 낮을수록 좋다.
	lsPts := 0
	switch {
	case c.ls.atMostBp(3000):
		lsPts = 6
	case c.ls.atMostBp(4000):
		lsPts = 5
	case c.ls.atMostBp(5000):
		lsPts = 3
	case c.ls.atMostBp(6000):
		lsPts = 1
	}
	prepay := in.SponsorPrepayConfirmed && in.SponsorPrepayAmount > 0
	return []RuleItem{
		{"subordinatedRatio", "발행인 후순위 자기투자 / 모집액", subPts, 10,
			pct(in.SubordinatedAmount, c.offering) + " — 60% 이상 10 · 50% 8 · 30% 6 · 10% 3 · 그 밖 1"},
		{"lossStart", "원금 손실 시작 판매율", lsPts, 6,
			fmtRate(c.ls.rate()) + " 미만에서 손실 — 30% 이하 6 · 40% 5 · 50% 3 · 60% 1"},
		{"milestoneDrawdown", "신탁 보관 · 마일스톤별 사업비 인출", yes(in.MilestoneDrawdown, 2), 2, ox(in.MilestoneDrawdown)},
		{"rainInsurance", "우천 · 취소 보험", yes(in.RainInsurance, 1), 1, ox(in.RainInsurance)},
		{"sponsorPrepay", "협찬 선입금 확정", yes(prepay, 1), 1, ox(prepay)},
	}
}

func evalStructureFit(c *calc) []RuleItem {
	in := c.in
	sharePts := 0
	switch {
	case in.InvestorProfitShareBp >= 5000:
		sharePts = 2
	case in.InvestorProfitShareBp >= 3000:
		sharePts = 1
	}
	return []RuleItem{
		{"thirdPartyCustody", "청약금 · 매출금 제3자(신탁) 보관", yes(in.ThirdPartyCustody, 3), 3, ox(in.ThirdPartyCustody)},
		{"principalFirst", "투자자 원금 우선 회수 순서 명시", yes(in.PrincipalFirst, 3), 3, ox(in.PrincipalFirst)},
		{"investorProfitShare", "이익 중 투자자 배분율", sharePts, 2, pctBp(in.InvestorProfitShareBp) + " — 50% 이상 2 · 30% 1"},
		{"salesDataLinked", "예매처 · PG 매출 연동 공시", yes(in.SalesDataLinked, 2), 2, ox(in.SalesDataLinked)},
	}
}

func evalMaturity(c *calc) []RuleItem {
	in := c.in
	termPts := 0
	switch {
	case in.TermMonths <= 12:
		termPts = 3
	case in.TermMonths <= 24:
		termPts = 1
	}
	return []RuleItem{
		{"term", "발행부터 청산까지 기간", termPts, 3, fmt.Sprintf("%d개월 — 12개월 이하 3 · 24개월 이하 1", in.TermMonths)},
		{"settlementProcedure", "정산 · 분배 · 소각 절차 명시", yes(in.SettlementProcedure, 1), 1, ox(in.SettlementProcedure)},
		{"refundOnUndersubscription", "모집 미달 시 전액 반환 규정", yes(in.RefundOnUndersubscription, 1), 1, ox(in.RefundOnUndersubscription)},
	}
}

// ── 실행가능성 ──────────────────────────────────────────

func partyPts(s PartyStatus) (int, string) {
	switch s {
	case PartyConfirmed:
		return 2, "확정"
	case PartyNegotiating:
		return 1, "협의 중"
	}
	return 0, "없음"
}

func evalIssuance(c *calc) []RuleItem {
	in := c.in
	// 모집액 / 사업비 가 낮을수록(투자자 돈에 덜 기댈수록) 좋다.
	ratioPts := 0
	switch {
	case c.offering*BpOne <= 6000*in.ProjectCost:
		ratioPts = 4
	case c.offering*BpOne <= 8000*in.ProjectCost:
		ratioPts = 2
	}
	bPts, bLabel := partyPts(in.BrokerStatus)
	tPts, tLabel := partyPts(in.TrusteeStatus)
	unitOK := in.UnitPrice <= 10_000
	return []RuleItem{
		{"offeringToCost", "모집액 / 사업비", ratioPts, 4, pct(c.offering, in.ProjectCost) + " — 60% 이하 4 · 80% 이하 2"},
		{"broker", "증권사(계좌관리기관) 참여", bPts, 2, bLabel},
		{"trustee", "신탁(청약금 보관) 계약", tPts, 2, tLabel},
		{"minUnit", "최소 청약 단위 1만 원 이하", yes(unitOK, 2), 2, fmt.Sprintf("1주 %d원", in.UnitPrice)},
	}
}

func evalRegulatory(c *calc) []RuleItem {
	in := c.in
	return []RuleItem{
		{"conflictDisclosed", "이해상충 · 발행인 후순위 투자 기재", yes(in.ConflictDisclosed, 3), 3, ox(in.ConflictDisclosed)},
		{"perksSeparated", "투자자 혜택(Perk)을 증권과 분리", yes(in.PerksSeparated, 2), 2, ox(in.PerksSeparated)},
		{"referralTicketOnly", "공유 보상은 예매 · 방문에만(청약 전환 보상 없음)", yes(in.ReferralTicketOnly, 2), 2, ox(in.ReferralTicketOnly)},
		{"riskDisclosure", "원금 비보장 · 손실 시작 판매율 위험 고지", yes(in.RiskDisclosureWritten, 3), 3, ox(in.RiskDisclosureWritten)},
	}
}

func evalMarketability(c *calc) []RuleItem {
	in := c.in
	pyPts := 0
	switch {
	case in.PrevYearSellThroughBp >= 8000:
		pyPts = 3
	case in.PrevYearSellThroughBp >= 6000:
		pyPts = 2
	case in.PrevYearSellThroughBp > 0:
		pyPts = 1
	}
	capPts := 0
	switch {
	case in.TicketCapacity >= 10_000:
		capPts = 2
	case in.TicketCapacity >= 3_000:
		capPts = 1
	}
	return []RuleItem{
		{"prevYearSellThrough", "전년 동급 행사 판매율", pyPts, 3, prevYearLabel(in.PrevYearSellThroughBp) + " — 80% 이상 3 · 60% 2 · 그 밖 1"},
		{"audienceScale", "관객 규모(판매 가능 티켓)", capPts, 2, fmt.Sprintf("%d장 — 1만 장 이상 2 · 3천 장 이상 1", in.TicketCapacity)},
	}
}

func evalScalability(c *calc) []RuleItem {
	in := c.in
	mdPts := 0
	if c.baseTotal > 0 {
		mdPts = pickTier(in.FnbMdRevenue*BpOne, c.baseTotal, []tierRow{{1000, 2}, {500, 1}})
	}
	return []RuleItem{
		{"recurring", "정례 개최(매년 반복)", yes(in.Recurring, 2), 2, ox(in.Recurring)},
		{"mdShare", "F&B · MD 매출 비중(기본 판매율)", mdPts, 2, pct(in.FnbMdRevenue, c.baseTotal) + " — 10% 이상 2 · 5% 1"},
		{"localTourism", "부산 관광 · 지역 연계", yes(in.LocalTourismLinked, 1), 1, ox(in.LocalTourismLinked)},
	}
}
