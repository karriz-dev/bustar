package score

import "fmt"

// 축제(v7) 종목의 채점 규칙 — 지표 10개 · 만점 · 묶음은 예전과 같고, 지표 안 항목이 덱 v7 구조(Upside 사업비 ·
// 공연 취소보험 · 금융사 후순위 · 관객 원금 손실 시작 · 워터폴 · 발행 게이트 · 부산 기금 환원)를 본다.
//
// D-12 원본이 없어 bustar-backend 가 정한 임시 규칙이다. 기본 프리셋(덱 BASE)은 조건부추진 · 발행 적합,
// 보수 프리셋(개런티↑)은 구조보완 · 발행하지 않음이 되도록 맞췄다(score_test 가 고정).
var festivalIndicatorDefs = []indicatorDef{
	{"assetRisk", "자산위험", "assetStability", 10, festAssetRisk},
	{"cashFlowStability", "현금흐름 안정성", "assetStability", 15, festCashFlow},
	{"counterpartyCredit", "거래상대방 신용", "assetStability", 10, festCounterparty},
	{"creditEnhancement", "신용보강", "structuring", 20, festCreditEnhancement},
	{"structureFit", "구조 적합성", "structuring", 10, festStructureFit},
	{"maturityRepayment", "만기 · 상환", "structuring", 5, evalMaturity},
	{"issuanceFeasibility", "발행 실행가능성", "feasibility", 10, festIssuance},
	{"regulatoryFit", "규제 적합성", "feasibility", 10, festRegulatory},
	{"marketability", "상품 시장성", "feasibility", 5, festMarketability},
	{"scalability", "확장 가능성", "feasibility", 5, festScalability},
}

func festAssetRisk(c *calc) []RuleItem {
	in, f := c.in, c.in.Festival
	venuePts, venue := 2, "야외(날씨 노출)"
	if in.Venue == VenueIndoor {
		venuePts, venue = 4, "실내"
	}
	daysPts := 1
	if f.Days >= 2 {
		daysPts = 2
	}
	capex := f.Capex()
	costPts, costLabel := 0, "30억 원 초과"
	switch {
	case capex <= 2_500_000_000:
		costPts, costLabel = 2, "25억 원 이하"
	case capex <= 3_000_000_000:
		costPts, costLabel = 1, "30억 원 이하"
	}
	return []RuleItem{
		{"venue", "장소의 날씨 노출", venuePts, 4, venue + " — 실내 4 · 야외 2"},
		{"headliner", "헤드라이너 출연 계약 확정", yes(in.HeadlinerConfirmed, 2), 2, ox(in.HeadlinerConfirmed) + " — 미확정이면 D-45 수시공시로 확정"},
		{"eventDays", "Upside 운영 일수(하루 취소 위험 분산)", daysPts, 2, fmt.Sprintf("%d일 — 2일 이상 2 · 1일 1", f.Days)},
		{"costScale", "Upside 사업비 규모", costPts, 2, EokText(capex) + " — " + costLabel + " · 25억 이하 2 · 30억 이하 1"},
	}
}

func festCashFlow(c *calc) []RuleItem {
	in, f := c.in, c.in.Festival
	marginPts := pickTier(c.refBp*c.be.den-c.be.num, c.be.den, []tierRow{
		{3000, 5}, {2000, 4}, {1000, 3}, {500, 1},
	})
	marginLabel := fmt.Sprintf("기준 판매율 %s − 손익분기 %s", pctBp(c.refBp), fmtRate(c.be.rate()))
	insPts := 0
	switch {
	case f.InsuranceBp >= 300:
		insPts = 2
	case f.InsuranceBp > 0:
		insPts = 1
	}
	zone := c.fest.ZoneIncome()
	zonePts := 0
	if c.fest.RecoveryPool > 0 {
		zonePts = pickTier(zone*BpOne, c.fest.RecoveryPool, []tierRow{{1000, 2}, {500, 1}})
	}
	target := c.fest.Senior.Principal * f.SeniorTargetBp / BpOne
	reached := c.fest.Senior.Profit >= target && target > 0
	return []RuleItem{
		{"prevYearBasis", "판매율 가정의 근거(전년 유료 관객 실적)", yes(in.PrevYearSellThroughBp > 0, 2), 2, prevYearLabel(in.PrevYearSellThroughBp)},
		{"safetyMargin", "안전 여유(기준 판매율 − 손익분기)", marginPts, 5, marginLabel + " — 30%p 이상 5 · 20%p 4 · 10%p 3 · 5%p 1"},
		{"rainInsurance", "공연 취소보험(섭외비 대비)", insPts, 2, bpText(f.InsuranceBp) + " — 3% 이상 2 · 그 밖 1"},
		{"nonTicketShare", "업그레이드권 외 수익(확장 존 F&B · MD) / 회수재원", zonePts, 2, pct(zone, c.fest.RecoveryPool) + " — 10% 이상 2 · 5% 1"},
		{"salesDataLinked", "업그레이드권 판매율 일 1회 공시(예매처 연동)", yes(in.SalesDataLinked, 2), 2, ox(in.SalesDataLinked)},
		{"seniorTargetAtBase", "기본 판매율에서 관객 목표수익 달성", yes(reached, 2), 2,
			fmt.Sprintf("기본 판매율 %s 의 관객 수익률 %s — 목표 %s", pctBp(in.BaseSellThroughBp), fmtRate(c.fest.Senior.Return), bpText(f.SeniorTargetBp))},
	}
}

func festCounterparty(c *calc) []RuleItem {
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
		spPts, spLabel = 2, "상장 금융사"
	case SponsorGeneral:
		spPts, spLabel = 1, "일반 금융사"
	}
	return []RuleItem{
		{"issuerTrackRecord", "운영사(위탁 기획사) 동급 축제 운영 실적", edPts, 4, fmt.Sprintf("%d회 — 3회 이상 4 · 1~2회 3 · 없음 1", in.IssuerPriorEditions)},
		{"artistContract", "출연 · 제작 계약(서브 · 무대) 체결", yes(in.ArtistContractSigned, 2), 2, ox(in.ArtistContractSigned)},
		{"venueContract", "부산시 다년 개최 협약(장소 · 안전 · 교통 — 비금전 보강)", yes(in.VenueContractSigned, 2), 2, ox(in.VenueContractSigned)},
		{"sponsorTier", "후순위 출자 금융사 신용", spPts, 2, spLabel + " — 상장 금융사 2 · 일반 1"},
	}
}

func festCreditEnhancement(c *calc) []RuleItem {
	in, f := c.in, c.in.Festival
	senior, junior := f.Senior(), f.Junior()
	subPts := 0
	if junior > 0 && senior > 0 {
		subPts = pickTier(junior*BpOne, senior, []tierRow{{6000, 10}, {5000, 8}, {3000, 6}, {1000, 3}, {1, 1}})
	}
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
	return []RuleItem{
		{"subordinatedRatio", "금융사 후순위 / 관객 선순위(손실 먼저 흡수 · 보증 아님)", subPts, 10,
			pct(junior, senior) + " — 60% 이상 10 · 50% 8 · 30% 6 · 10% 3 · 그 밖 1"},
		{"lossStart", "관객 원금 손실 시작 판매율", lsPts, 6,
			fmtRate(c.ls.rate()) + " 미만에서 손실 — 30% 이하 6 · 40% 5 · 50% 3 · 60% 1"},
		{"milestoneDrawdown", "독립 신탁 보관 · 마일스톤별 사업비 인출", yes(in.MilestoneDrawdown, 2), 2, ox(in.MilestoneDrawdown)},
		{"rainInsurance", "공연 취소보험 사업비 반영", yes(f.InsuranceBp > 0, 1), 1, ox(f.InsuranceBp > 0)},
		{"publicSupport", "부산시 비금전 보강(금전 보증 · 손실보전 없음)", yes(in.VenueContractSigned, 1), 1, ox(in.VenueContractSigned)},
	}
}

func festStructureFit(c *calc) []RuleItem {
	in, f := c.in, c.in.Festival
	terms := f.SeniorTargetBp > 0 && f.JuniorTargetBp > 0 && f.CityFundBp > 0
	return []RuleItem{
		{"thirdPartyCustody", "청약금 · 매출금 독립 신탁 보관", yes(in.ThirdPartyCustody, 3), 3, ox(in.ThirdPartyCustody)},
		{"principalFirst", "관객 원금 최우선 회수(워터폴 1순위)", yes(in.PrincipalFirst, 3), 3, ox(in.PrincipalFirst)},
		{"investorProfitShare", "목표수익 상한 · 초과이익 배분 · 부산 기금 명시", yes(terms, 2), 2,
			fmt.Sprintf("관객 %s · 금융사 %s · 부산 기금 %s", bpText(f.SeniorTargetBp), bpText(f.JuniorTargetBp), bpText(f.CityFundBp))},
		{"salesDataLinked", "예매처 · POS 매출 신탁 집계", yes(in.SalesDataLinked, 2), 2, ox(in.SalesDataLinked)},
	}
}

func festIssuance(c *calc) []RuleItem {
	in := c.in
	_, be := breakEven(in)
	g := GateFor(be)
	bPts, bLabel := partyPts(in.BrokerStatus)
	tPts, tLabel := partyPts(in.TrusteeStatus)
	return []RuleItem{
		{"issueGate", "발행 게이트(손익분기 ≤ 80%)", yes(g.Passed, 5), 5, g.Label + " — " + g.Reason},
		{"broker", "증권사(계좌관리기관) 참여", bPts, 2, bLabel},
		{"trustee", "신탁(청약금 · 매출금 보관) 계약", tPts, 2, tLabel},
		{"minUnit", "최소 청약 단위 1만 원 이하", yes(in.UnitPrice <= 10_000, 1), 1, fmt.Sprintf("1주 %d원", in.UnitPrice)},
	}
}

func festRegulatory(c *calc) []RuleItem {
	in := c.in
	return []RuleItem{
		{"conflictDisclosed", "이해상충 3원칙 · 금융사 후순위 출자 기재", yes(in.ConflictDisclosed, 3), 3, ox(in.ConflictDisclosed)},
		{"perksSeparated", "관객 혜택(선예매 · 굿즈)을 증권과 분리", yes(in.PerksSeparated, 2), 2, ox(in.PerksSeparated)},
		{"referralTicketOnly", "공유 보상은 예매에만(청약 전환 보상 없음)", yes(in.ReferralTicketOnly, 2), 2, ox(in.ReferralTicketOnly)},
		{"riskDisclosure", "원금 비보장 · 관객 손실 시작 판매율 첫 장 고지", yes(in.RiskDisclosureWritten, 3), 3, ox(in.RiskDisclosureWritten)},
	}
}

func festMarketability(c *calc) []RuleItem {
	in, f := c.in, c.in.Festival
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
	switch n := f.MaxTickets(); {
	case n >= 10_000:
		capPts = 2
	case n >= 3_000:
		capPts = 1
	}
	return []RuleItem{
		{"prevYearSellThrough", "전년 동급 판매율(유료 관객 실적)", pyPts, 3, prevYearLabel(in.PrevYearSellThroughBp) + " — 80% 이상 3 · 60% 2 · 그 밖 1"},
		{"audienceScale", "업그레이드권 최대 매수", capPts, 2, fmt.Sprintf("%s장 — 1만 장 이상 2 · 3천 장 이상 1", commaInt(f.MaxTickets()))},
	}
}

func festScalability(c *calc) []RuleItem {
	in, f := c.in, c.in.Festival
	fundPts := 0
	switch {
	case f.CityFundBp >= 5000:
		fundPts = 2
	case f.CityFundBp > 0:
		fundPts = 1
	}
	return []RuleItem{
		{"recurring", "매년 반복 발행(정례 개최)", yes(in.Recurring, 2), 2, ox(in.Recurring)},
		{"cityFund", "초과이익 부산 축제기금 환원(다음 해 Baseline)", fundPts, 2, bpText(f.CityFundBp) + " — 50% 이상 2 · 있음 1"},
		{"localTourism", "부산 관광 · 지역 연계(외지 관객)", yes(in.LocalTourismLinked, 1), 1, ox(in.LocalTourismLinked)},
	}
}
