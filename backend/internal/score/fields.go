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
}

// ItemFields 는 채점 항목이 읽는 입력 칸 이름이다(없으면 nil).
func ItemFields(itemKey string) []string {
	return append([]string(nil), itemFields[itemKey]...)
}

// FieldLabel 은 입력 칸의 화면 이름이다(모르는 칸이면 빈 문자열).
func FieldLabel(field string) string { return FieldLabels[field] }
