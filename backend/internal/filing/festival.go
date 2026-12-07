package filing

import (
	"fmt"
	"strings"

	"github.com/karriz-dev/bustar/backend/internal/score"
)

// 축제(덱 v7) 종목의 신고서 — 목차 key 8개는 그대로, 제목 · 근거 칸 · 문단 · 점검 문구만 관객 선순위 · 금융사 후순위 ·
// 워터폴에 맞춘다(api.md §0.12).

// festivalSections 는 축제 종목의 목차다(key · 번호 같음).
var festivalSections = []SectionDef{
	{"summaryRisk", 1, "요약정보 · 핵심투자위험", []string{"baseSellThroughBp", "festival.seniorAmount", "riskDisclosureWritten"}},
	{"offering", 2, "모집 또는 매출에 관한 사항(관객 선순위)", []string{"unitPrice", "units", "festival.seniorAmount"}},
	{"businessDistribution", 3, "공동사업의 내용 · 워터폴 배분 순서", []string{"principalFirst", "festival.seniorTargetBp", "festival.juniorTargetBp", "projectCost"}},
	{"investmentRisk", 4, "투자위험 — 업그레이드권 판매 부진 · 헤드라이너 불참 · 공연 취소", []string{"venue", "festival.insuranceBp", "headlinerConfirmed", "baseSellThroughBp"}},
	{"businessReality", 5, "사업 실재성(장소 협약 · 출연 계약)", []string{"artistContractSigned", "venueContractSigned"}},
	{"custody", 6, "청약금 · 매출금 제3자 보관(신탁) · 마일스톤 인출", []string{"thirdPartyCustody", "milestoneDrawdown"}},
	{"conflictSubordination", 7, "이해상충 3원칙 · 금융사 후순위 출자", []string{"subordinatedAmount", "conflictDisclosed"}},
	{"disclosureSettlement", 8, "수시공시 사유 · 정산 · 청산 절차", []string{"salesDataLinked", "settlementProcedure", "termMonths"}},
}

// festivalLabels 는 축제 종목에서 뜻이 바뀌는 근거 칸 이름이다.
var festivalLabels = map[string]string{
	"subordinatedAmount": "금융사 후순위 출자",
	"conflictDisclosed":  "이해상충 3원칙 · 금융사 후순위 기재",
	"baseSellThroughBp":  "업그레이드권 기본 판매율",
	"headlinerConfirmed": "헤드라이너 출연 계약(D-45 수시공시)",
}

// SectionsFor 는 입력에 맞는 목차 정의다.
func SectionsFor(in score.Input) []SectionDef {
	if in.IsFestival() {
		return festivalSections
	}
	return Sections
}

// labelFor 는 근거 칸 이름이다(축제 종목은 바뀐 뜻).
func labelFor(in score.Input, field string) string {
	if in.IsFestival() {
		if l, ok := festivalLabels[field]; ok {
			return l
		}
	}
	return score.FieldLabelFor(in, field)
}

// conflictPrinciples 는 이해상충 3원칙이다(덱 v7).
const conflictPrinciples = "① 부산시 · 위탁 기획사는 SPC 주체가 아닙니다 ② 운영사는 자기 계약을 심사하지 않습니다 " +
	"③ 출자사 이해관계 업체는 MD · F&B 계약에서 배제합니다"

// festivalBasis 는 판매율 가정의 근거 글이다("85%(근거: 전년 유료 관객 실적)").
func festivalBasis(in score.Input, kf score.KeyFigures) string {
	if in.PrevYearSellThroughBp > 0 {
		return fmtRate(kf.BaseSellThrough) + "(근거: 전년 유료 관객 실적)"
	}
	return fmtRate(kf.BaseSellThrough) + "(근거: STAR Score 기본 판매율)"
}

// festivalChecks 는 축제 종목의 점검 이름 · 문구다(key 같음). [이름, 통과, 실패]
func festivalChecks(in score.Input, kf score.KeyFigures, assumed score.Rate) map[string][3]string {
	junior := Won(in.SubordinatedAmount)
	return map[string][3]string{
		"conflictDisclosure": {"이해상충 3원칙 · 금융사 후순위 출자 기재",
			"금융사 후순위 출자 " + junior + "과 이해상충 3원칙이 기재되었습니다.",
			"금융사 후순위 출자 " + junior + "과 이해상충 3원칙(SPC 주체 제외 · 자기 계약 심사 금지 · 이해관계 업체 배제)을 기재해야 합니다."},
		"lossStartStated": {"관객 원금 손실 시작 판매율을 요약 첫 장에 기재",
			"관객 원금 손실 시작 업그레이드권 판매율(" + fmtRate(kf.LossStart.SellThrough) + ")을 요약 첫 장에 적습니다.",
			"원금 비보장 · 관객 원금 손실 시작 판매율 위험 고지가 없습니다."},
		"salesAssumptionBasis": {"업그레이드권 판매율 가정이 STAR Score 근거와 같음",
			"업그레이드권 판매율 가정 " + fmtRate(assumed) + "은 STAR Score 근거 " + festivalBasis(in, kf) + "와 같습니다.",
			"업그레이드권 판매율 가정 " + fmtRate(assumed) + "이 STAR Score 근거 " + festivalBasis(in, kf) + "와 다릅니다 — " + fmtRate(kf.BaseSellThrough) + "로 정정해야 합니다."},
		"thirdPartyCustody": {"청약금 · 출자금 · 매출금 제3자(신탁) 보관",
			"청약금 · 출자금 · 업그레이드권 매출금을 신탁에 분리 보관합니다(모의).", "청약금 · 매출금 제3자 보관 구조가 없습니다."},
		"contractReality": {"사업 실재성(장소 협약 · 서브 · 무대 계약)",
			"장소 협약 · 서브 · 무대 제작 계약을 근거로 첨부합니다(가상).", "장소 협약 또는 서브 · 무대 계약이 체결되지 않았습니다."},
		"perksSeparated": {"관객 혜택(선예매 · 굿즈)을 증권 권리와 분리",
			"선예매 · 한정 굿즈는 증권 밖 별도 혜택입니다.", "관객 혜택을 증권 권리와 분리해야 합니다."},
		"referralTicketOnly": {"공유 보상은 예매 · 방문에만(청약 전환 보상 없음)",
			"공유 보상은 예매 · 방문에만 연결됩니다.", "공유 보상을 청약 전환에 걸 수 없습니다."},
		"settlementProcedure": {"정산(D+45) · 워터폴 분배 · 소각 절차",
			"D+45 정산 · 워터폴 분배 · 토큰 소각 절차가 있습니다.", "정산 · 분배 · 소각 절차를 적어야 합니다."},
	}
}

// festivalKeyRiskLine 은 축제 종목 요약정보 첫 문단이다.
func festivalKeyRiskLine(in score.Input, kf score.KeyFigures) string {
	s := "이 증권은 원금이 보장되지 않는 사업형 투자계약증권(관객 선순위)입니다. "
	if kf.LossStart.Exists {
		s += "업그레이드권 판매율 " + fmtRate(kf.LossStart.SellThrough) + " 미만이면 관객 원금 손실이 시작됩니다"
	} else {
		s += "관객 원금 손실 시작 판매율: " + kf.LossStart.Note
	}
	paren := []string{}
	if kf.BreakEven.Exists {
		paren = append(paren, "손익분기 "+fmtRate(kf.BreakEven.SellThrough))
	}
	if in.SubordinatedAmount > 0 {
		paren = append(paren, "금융사 후순위 "+score.EokText(in.SubordinatedAmount)+" 원 소진 뒤")
	}
	if len(paren) > 0 {
		s += "("
		for i, p := range paren {
			if i > 0 {
				s += ", "
			}
			s += p
		}
		s += ")"
	}
	return s + "."
}

// festivalTemplates 는 축제 종목의 목차별 규칙 문단이다.
func festivalTemplates(ev EventInfo, in score.Input, kf score.KeyFigures, f Facts) map[string][]string {
	fe := in.Festival
	yesNo := func(b bool, y, n string) string {
		if b {
			return y
		}
		return n
	}
	assumed, ret := kf.BaseSellThrough, kf.BaseReturn
	if f.SalesAssumptionBp != nil && *f.SalesAssumptionBp != kf.BaseSellThrough.Bp {
		assumed, ret = score.RateFromBp(*f.SalesAssumptionBp), score.RowAt(in, *f.SalesAssumptionBp).InvestorReturn
	}
	lossClause := fmt.Sprintf(" 업그레이드권 판매율이 가정(%s)보다 낮으면 수익률이 떨어지고 %s 미만에서는 관객 원금 손실이 납니다(금융사 후순위가 먼저 흡수).",
		fmtRate(assumed), fmtRate(kf.LossStart.SellThrough))
	if !f.LossStartWritten(in) {
		lossClause = " 업그레이드권 판매율이 가정(" + fmtRate(assumed) + ")보다 낮으면 수익률이 떨어질 수 있습니다."
	}
	return map[string][]string{
		"summaryRisk": {fmt.Sprintf("%s(%s)은 %s에서 열리는 축제의 Upside 층(글로벌 스테이지 · 확장 존)을 SPC 가 맡아, 업그레이드권 매출과 확장 존 수수료로 사업비를 회수하는 공동사업입니다. 기본 축제(Baseline)는 예산 · 협찬 · 기본 입장권으로 열리며 이 증권과 무관합니다. 업그레이드권 판매율 가정은 %s이며 이때 관객 선순위 수익률은 %s입니다(1회차 정산 기준).",
			ev.Name, ev.Code, ev.VenueName, fmtRate(assumed), fmtSigned(ret))},
		"offering": {fmt.Sprintf("관객 선순위: 1주 %s, %s주, 모집 총액 %s을 모집합니다. 금융사 후순위 %s은 별도 출자(계좌부 · 신탁 기록)로 이 모집에 들어가지 않습니다. 청약금은 신탁에 보관합니다(모의 연동).",
			Won(in.UnitPrice), comma(in.Units), Won(in.Offering()), Won(in.SubordinatedAmount))},
		"businessDistribution": {fmt.Sprintf("Upside 사업비 %s(헤드라이너 · 서브 섭외, 항공 · 숙박 · 라이더, 스테이지 제작, 존 운영, 해외 마케팅, 공연 취소보험, 발행 · 신탁 · 공시)을 관객 선순위 %s과 금융사 후순위 %s으로 조달합니다. 회수재원(업그레이드권 순매출 − 예매처 수수료 − 부산시 로열티 + 확장 존 수수료)은 %s 순서로 나눕니다.",
			Won(in.ProjectCost), Won(fe.Senior()), Won(fe.Junior()), score.WaterfallOrder)},
		"investmentRisk": riskParas(ev, fmt.Sprintf("야외 축제로 업그레이드권 판매 부진 · 헤드라이너 불참 · 공연 취소 위험이 있습니다. 공연 취소보험 %s, 헤드라이너 %d팀 출연 계약은 %s입니다.%s",
			yesNo(fe.InsuranceBp > 0, "가입(섭외비의 "+fmtRate(score.RateFromBp(fe.InsuranceBp))+")", "미가입"), fe.HeadlinerCount,
			yesNo(in.HeadlinerConfirmed, "확정", "D-45 수시공시로 확정 예정"), lossClause)),
		"businessReality": {fmt.Sprintf("장소 사용 · 다년 개최 협약(부산시 비금전 보강) %s, 서브 · 무대 제작 계약 %s. 헤드라이너 출연 계약은 D-45 에 수시공시합니다. 계약서 사본을 근거로 첨부합니다(가상 데이터).",
			yesNo(in.VenueContractSigned, "체결", "미체결"), yesNo(in.ArtistContractSigned, "체결", "미체결"))},
		"custody": {"청약금 · 출자금 · 업그레이드권 매출금은 신탁에 분리 보관하고 마일스톤(M1 발행 → M2 헤드라이너 계약 · 공연 취소보험 → M3 판매 시작 → M4 행사)별로 발행인 요청 · 신탁 확인을 거쳐 사업비를 인출합니다(모의 연동)."},
		"conflictSubordination": {fmt.Sprintf("금융사 후순위 %s이 관객보다 먼저 손실을 흡수합니다(보증 아님). 이해상충 3원칙: %s.",
			Won(in.SubordinatedAmount), conflictPrinciples)},
		"disclosureSettlement": {fmt.Sprintf("예매처 · 확장 존 POS 매출을 신탁에 집계해 업그레이드권 판매율을 일 1회 공시하고(모의 연동), 헤드라이너 출연 계약 · 공연 취소보험 가입(D-45) 같은 중요 변경은 수시공시합니다. 축제가 끝나면 D+45 정산보고서 공시 → 워터폴 분배 → 토큰 소각 순으로 %d개월 안에 청산합니다%s.",
			in.TermMonths, yesNo(ev.LiquidationOn != "", "(청산 예정 "+ev.LiquidationOn+")", ""))},
	}
}

// riskParas 는 투자위험 문단이다 — 실제 있었던 위험 사례가 있으면 둘째 문단으로 붙인다.
func riskParas(ev EventInfo, first string) []string {
	out := []string{first}
	if len(ev.RiskNotes) > 0 {
		out = append(out, "지난 사례: "+strings.Join(ev.RiskNotes, " "))
	}
	return out
}

// festivalStatements 는 축제 종목의 기재 사항 줄 문구다(lossStart · conflictSubordination).
func festivalLossStatement(kf score.KeyFigures, in score.Input) string {
	return festivalKeyRiskLine(in, kf)[len("이 증권은 원금이 보장되지 않는 사업형 투자계약증권(관객 선순위)입니다. "):]
}
