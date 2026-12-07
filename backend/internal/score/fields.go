package score

// FieldLabels 는 채점 입력 칸(api.md §4.1 의 칸 이름) → 화면 이름이다. 근거 문장 · 신고서의 출처 표시에 쓴다.
var FieldLabels = map[string]string{
	"projectCost":               "사업비",
	"ticketCapacity":            "판매 가능 티켓",
	"ticketPrice":               "티켓 평균 단가",
	"sponsorRevenue":            "협찬 매출 총액",
	"fnbMdRevenue":              "F&B · MD 매출",
	"baseSellThroughBp":         "기본 판매율 가정",
	"prevYearSellThroughBp":     "전년 동급 행사 판매율",
	"unitPrice":                 "1주 가격",
	"units":                     "모집 주수",
	"subordinatedAmount":        "발행인 후순위 자기투자",
	"sponsorPrepayAmount":       "협찬 선입금",
	"sponsorPrepayConfirmed":    "협찬 선입금 확정",
	"investorProfitShareBp":     "이익 중 투자자 몫",
	"rainInsurance":             "우천 · 취소 보험",
	"milestoneDrawdown":         "신탁 보관 · 마일스톤별 사업비 인출",
	"thirdPartyCustody":         "청약금 · 매출금 제3자(신탁) 보관",
	"principalFirst":            "투자자 원금 우선 회수 순서",
	"salesDataLinked":           "예매처 · PG 매출 연동 공시",
	"termMonths":                "발행부터 청산까지",
	"settlementProcedure":       "정산 · 분배 · 소각 절차",
	"refundOnUndersubscription": "모집 미달 시 전액 반환",
	"venue":                     "장소",
	"eventDays":                 "행사 일수",
	"headlinerConfirmed":        "핵심 콘텐츠 확정",
	"issuerPriorEditions":       "발행인 동급 행사 개최 실적",
	"artistContractSigned":      "출연 · 입점 계약 체결",
	"venueContractSigned":       "대관(장소) 계약 체결",
	"sponsorTier":               "협찬사 구분",
	"brokerStatus":              "증권사(계좌관리기관)",
	"trusteeStatus":             "신탁(청약금 보관)",
	"conflictDisclosed":         "이해상충 · 발행인 후순위 투자 기재",
	"perksSeparated":            "투자자 혜택(Perk) 분리",
	"referralTicketOnly":        "공유 보상은 예매 · 방문에만",
	"riskDisclosureWritten":     "원금 비보장 · 손실 시작 판매율 위험 고지",
	"recurring":                 "정례 개최",
	"localTourismLinked":        "부산 관광 · 지역 연계",
	// 축제(v7) 가정값(input.festival.*)
	"festival.headlinerFee":      "헤드라이너 개런티(팀당)",
	"festival.headlinerCount":    "헤드라이너 팀 수",
	"festival.subHeadlinerFee":   "서브헤드라이너 개런티(팀당)",
	"festival.subHeadlinerCount": "서브헤드라이너 팀 수",
	"festival.upgradePrice":      "업그레이드권 가격",
	"festival.dailyCapacity":     "일 수용 인원",
	"festival.days":              "운영 일수",
	"festival.seniorAmount":      "관객 선순위 모집액",
	"festival.seniorTargetBp":    "관객 목표수익 상한",
	"festival.juniorTargetBp":    "금융사 목표수익 상한",
	"festival.cityFundBp":        "초과이익 중 부산 기금",
	"festival.royaltyBp":         "부산시 브랜드 로열티",
	"festival.fnbSpendPerHead":   "존 F&B 1인 소비",
	"festival.fnbCommissionBp":   "F&B 입점 수수료",
	"festival.mdSpendPerHead":    "존 MD 1인 소비",
	"festival.mdMarginBp":        "MD 마진",
	"festival.travelRiderBp":     "항공 · 숙박 · 라이더(섭외비 대비)",
	"festival.insuranceBp":       "공연 취소보험(섭외비 대비)",
	"festival.stageCost":         "글로벌 스테이지 제작",
	"festival.zoneOpsCost":       "존 운영",
	"festival.marketingCost":     "해외 마케팅",
	"festival.issuanceCost":      "발행 · 신탁 · 공시",
	"festival.platformFeeBp":     "예매처 수수료",
	"festival.operatorShareBp":   "운영사 성과보수",
	"festival.operatorCap":       "성과보수 상한",
}

// itemFields 는 채점 항목(RuleItem.Key, 지표 안에서) → 그 항목이 읽는 입력 칸이다.
// 같은 항목 키가 두 지표에 있으면(rainInsurance · sponsorPrepay) 같은 칸을 읽는다.
var itemFields = map[string][]string{
	// 자산위험
	"venue":     {"venue"},
	"headliner": {"headlinerConfirmed"},
	"eventDays": {"eventDays"},
	"costScale": {"projectCost"},
	// 현금흐름 안정성
	"prevYearBasis":  {"prevYearSellThroughBp"},
	"safetyMargin":   {"baseSellThroughBp", "prevYearSellThroughBp", "projectCost", "ticketCapacity", "ticketPrice"},
	"sponsorPrepay":  {"sponsorPrepayConfirmed", "sponsorPrepayAmount"},
	"rainInsurance":  {"rainInsurance"},
	"nonTicketShare": {"sponsorRevenue", "fnbMdRevenue", "baseSellThroughBp"},
	// 거래상대방 신용
	"issuerTrackRecord": {"issuerPriorEditions"},
	"artistContract":    {"artistContractSigned"},
	"venueContract":     {"venueContractSigned"},
	"sponsorTier":       {"sponsorTier"},
	// 신용보강
	"subordinatedRatio": {"subordinatedAmount", "unitPrice", "units"},
	"lossStart":         {"subordinatedAmount", "projectCost", "sponsorRevenue", "fnbMdRevenue"},
	"milestoneDrawdown": {"milestoneDrawdown"},
	// 구조 적합성
	"thirdPartyCustody":   {"thirdPartyCustody"},
	"principalFirst":      {"principalFirst"},
	"investorProfitShare": {"investorProfitShareBp"},
	"salesDataLinked":     {"salesDataLinked"},
	// 만기 · 상환
	"term":                      {"termMonths"},
	"settlementProcedure":       {"settlementProcedure"},
	"refundOnUndersubscription": {"refundOnUndersubscription"},
	// 발행 실행가능성
	"offeringToCost": {"unitPrice", "units", "projectCost"},
	"broker":         {"brokerStatus"},
	"trustee":        {"trusteeStatus"},
	"minUnit":        {"unitPrice"},
	// 규제 적합성
	"conflictDisclosed":  {"conflictDisclosed"},
	"perksSeparated":     {"perksSeparated"},
	"referralTicketOnly": {"referralTicketOnly"},
	"riskDisclosure":     {"riskDisclosureWritten"},
	// 상품 시장성
	"prevYearSellThrough": {"prevYearSellThroughBp"},
	"audienceScale":       {"ticketCapacity"},
	// 확장 가능성
	"recurring":    {"recurring"},
	"mdShare":      {"fnbMdRevenue", "baseSellThroughBp"},
	"localTourism": {"localTourismLinked"},
	// 축제(v7) 규칙에만 있는 항목
	"seniorTargetAtBase": {"baseSellThroughBp", "festival.seniorTargetBp", "festival.upgradePrice", "festival.headlinerFee"},
	"publicSupport":      {"venueContractSigned"},
	"issueGate":          {"festival.headlinerFee", "festival.subHeadlinerFee", "festival.upgradePrice", "festival.dailyCapacity", "festival.seniorAmount"},
	"cityFund":           {"festival.cityFundBp"},
}

// ItemFields 는 채점 항목이 읽는 입력 칸 이름이다(없으면 nil).
func ItemFields(itemKey string) []string {
	return append([]string(nil), itemFields[itemKey]...)
}

// FieldLabel 은 입력 칸의 화면 이름이다(모르는 칸이면 빈 문자열). 종목 입력을 알면 FieldLabelFor 를 쓴다.
func FieldLabel(field string) string { return FieldLabels[field] }

// FestivalFieldLabels 는 축제(v7) 종목에서 뜻이 바뀌는 칸의 화면 이름이다(api.md §0.5 — 서버가 덮어쓰는 칸 ·
// SPC 대신 위탁 운영사 · 장소 협약 기준인 칸). 근거 문장 · 신고서의 "출처" 표시에 쓴다.
var FestivalFieldLabels = map[string]string{
	"projectCost":               "Upside 사업비(글로벌 스테이지 · 확장 존)",
	"ticketCapacity":            "업그레이드권 판매 가능 수량",
	"ticketPrice":               "업그레이드권 단가",
	"sponsorRevenue":            "협찬 매출(Baseline — 증권 무관)",
	"fnbMdRevenue":              "확장 존 F&B · MD 수익",
	"baseSellThroughBp":         "업그레이드권 기본 판매율",
	"prevYearSellThroughBp":     "전년 유료 관객 실적 기준 판매율",
	"units":                     "관객 선순위 발행 주수",
	"subordinatedAmount":        "금융사 후순위 출자",
	"sponsorPrepayAmount":       "협찬 선입금(Baseline — 증권 무관)",
	"sponsorPrepayConfirmed":    "협찬 선입금 확정(Baseline — 증권 무관)",
	"investorProfitShareBp":     "워터폴 배분(관객 선순위 몫)",
	"rainInsurance":             "공연 취소보험",
	"principalFirst":            "관객 원금 우선 회수(워터폴 1순위)",
	"salesDataLinked":           "예매처 · 확장 존 POS 매출 연동 공시",
	"eventDays":                 "축제 일수",
	"headlinerConfirmed":        "헤드라이너 출연 계약(D-45 수시공시)",
	"issuerPriorEditions":       "운영사(위탁 기획사) 동급 축제 운영 실적",
	"artistContractSigned":      "서브헤드라이너 · 무대 제작 계약",
	"venueContractSigned":       "장소 사용 · 다년 개최 협약",
	"conflictDisclosed":         "이해상충 3원칙 · 금융사 후순위 기재",
	"riskDisclosureWritten":     "원금 비보장 · 관객 손실 시작 판매율 위험 고지",
	"refundOnUndersubscription": "모집 미달 시 청약금 전액 반환",
}

// FieldLabelFor 는 그 종목 입력에서의 칸 화면 이름이다 — 축제(v7) 종목은 FestivalFieldLabels 가 앞선다.
func FieldLabelFor(in Input, field string) string {
	if in.IsFestival() {
		if l, ok := FestivalFieldLabels[field]; ok {
			return l
		}
	}
	return FieldLabels[field]
}
