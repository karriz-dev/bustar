package agent

import (
	"fmt"
	"regexp"
	"strconv"
	"strings"
	"unicode/utf8"

	"github.com/karriz-dev/bustar/backend/internal/filing"
	"github.com/karriz-dev/bustar/backend/internal/score"
)

// Fact 는 프롬프트에 싣는 입력 칸 하나다(사람이 읽는 값).
type Fact struct {
	Field string
	Label string
	Value string
}

// EventFacts 는 프롬프트의 행사 정보다. 종목 ID · 채점 기록 ID · 시각은 싣지 않는다 — 같은 내용이면
// 데모 리셋 뒤에도 같은 캐시 키가 되게(행사장 대비).
type EventFacts struct {
	Code          string
	Name          string
	SceneName     string
	VenueName     string
	StartsOn      string
	EndsOn        string
	LiquidationOn string
	Summary       string
}

func (e EventFacts) block() string {
	var b strings.Builder
	b.WriteString("<행사>\n")
	b.WriteString("코드: " + e.Code + "\n이름: " + e.Name + "\n장면: " + e.SceneName + "\n장소: " + e.VenueName + "\n")
	if e.StartsOn != "" {
		b.WriteString("일정: " + e.StartsOn + " ~ " + e.EndsOn + "\n")
	}
	if e.LiquidationOn != "" {
		b.WriteString("청산 예정: " + e.LiquidationOn + "\n")
	}
	b.WriteString("소개: " + e.Summary + "\n</행사>\n")
	return b.String()
}

var enumLabels = map[string]string{
	"outdoor": "야외", "indoor": "실내",
	"confirmed": "확정", "negotiating": "협의 중", "none": "없음",
	"listed_or_public": "상장사 · 공공기관", "general": "일반 기업",
}

// festivalFactLabels 는 축제(v7) 종목에서 뜻이 바뀌는 칸 이름이다.
var festivalFactLabels = map[string]string{
	"projectCost":        "Upside 사업비(글로벌 스테이지 · 확장 존)",
	"ticketCapacity":     "업그레이드권 최대 매수",
	"ticketPrice":        "업그레이드권 가격(부가세 포함)",
	"baseSellThroughBp":  "업그레이드권 기본 판매율",
	"subordinatedAmount": "금융사 후순위 출자(손실 먼저 흡수 · 보증 아님)",
	"units":              "관객 선순위 발행 주수",
	"conflictDisclosed":  "이해상충 3원칙 · 금융사 후순위 기재",
	"headlinerConfirmed": "헤드라이너 출연 계약 확정(D-45 수시공시)",
	"rainInsurance":      "공연 취소보험",
	// SPC 는 새로 세우는 회사라 실적 · 계약은 위탁 운영사 · 장소 협약 기준이다.
	"issuerPriorEditions":   "운영사(위탁 기획사) 동급 축제 운영 실적",
	"artistContractSigned":  "서브헤드라이너 · 무대 제작 계약 체결(헤드라이너는 D-45 수시공시)",
	"venueContractSigned":   "장소 사용 · 다년 개최 협약(부산시 비금전 보강)",
	"prevYearSellThroughBp": "전년 유료 관객 실적 기준 판매율(가상)",
}

// festivalFacts 는 축제(v7) 종목의 입력 칸이다 — 업그레이드권 · 관객 선순위 · 금융사 후순위 · 워터폴 조건.
func festivalFacts(in score.Input) []Fact {
	f := in.Festival
	won := func(v int64) string { return filing.Won(v) }
	pct := func(bp int64) string { return filing.FmtRate(score.RateFromBp(bp)) }
	yn := func(b bool) string {
		if b {
			return "예"
		}
		return "아니오"
	}
	prev := "실적 없음"
	if in.PrevYearSellThroughBp > 0 {
		prev = pct(in.PrevYearSellThroughBp) + "(전년 유료 관객 실적 근거)"
	}
	rows := []struct{ f, v string }{
		{"festival.headlinerFee", won(f.HeadlinerFee) + " × " + strconv.FormatInt(f.HeadlinerCount, 10) + "팀"},
		{"festival.subHeadlinerFee", won(f.SubHeadlinerFee) + " × " + strconv.FormatInt(f.SubHeadlinerCount, 10) + "팀"},
		{"festival.stageCost", won(f.StageCost)},
		{"festival.zoneOpsCost", won(f.ZoneOpsCost)},
		{"festival.marketingCost", won(f.MarketingCost)},
		{"festival.issuanceCost", won(f.IssuanceCost)},
		{"festival.travelRiderBp", pct(f.TravelRiderBp)},
		{"festival.insuranceBp", pct(f.InsuranceBp)},
		{"projectCost", won(in.ProjectCost)},
		{"festival.upgradePrice", filing.Comma(f.UpgradePrice) + "원"},
		{"festival.dailyCapacity", filing.Comma(f.DailyCapacity) + "명 × " + strconv.FormatInt(f.Days, 10) + "일"},
		{"ticketCapacity", filing.Comma(in.TicketCapacity) + "장"},
		{"baseSellThroughBp", pct(in.BaseSellThroughBp)},
		{"prevYearSellThroughBp", prev},
		{"unitPrice", filing.Comma(in.UnitPrice) + "원"},
		{"units", filing.Comma(in.Units) + "주 (관객 선순위 모집 총액 " + won(in.Offering()) + ")"},
		{"subordinatedAmount", won(in.SubordinatedAmount)},
		{"festival.seniorTargetBp", pct(f.SeniorTargetBp)},
		{"festival.juniorTargetBp", pct(f.JuniorTargetBp)},
		{"festival.cityFundBp", pct(f.CityFundBp)},
		{"festival.royaltyBp", pct(f.RoyaltyBp)},
		{"festival.platformFeeBp", pct(f.PlatformFeeBp)},
		{"festival.fnbCommissionBp", pct(f.FnbCommissionBp)},
		{"festival.mdMarginBp", pct(f.MdMarginBp)},
		{"festival.operatorShareBp", pct(f.OperatorShareBp) + " (상한 " + won(f.OperatorCap) + ")"},
		{"milestoneDrawdown", yn(in.MilestoneDrawdown)},
		{"thirdPartyCustody", yn(in.ThirdPartyCustody)},
		{"principalFirst", yn(in.PrincipalFirst)},
		{"salesDataLinked", yn(in.SalesDataLinked)},
		{"termMonths", strconv.FormatInt(in.TermMonths, 10) + "개월"},
		{"settlementProcedure", yn(in.SettlementProcedure)},
		{"refundOnUndersubscription", yn(in.RefundOnUndersubscription)},
		{"venue", enumLabels[string(in.Venue)]},
		{"headlinerConfirmed", yn(in.HeadlinerConfirmed)},
		{"issuerPriorEditions", strconv.FormatInt(in.IssuerPriorEditions, 10) + "회"},
		{"artistContractSigned", yn(in.ArtistContractSigned)},
		{"venueContractSigned", yn(in.VenueContractSigned)},
		{"brokerStatus", enumLabels[string(in.BrokerStatus)]},
		{"trusteeStatus", enumLabels[string(in.TrusteeStatus)]},
		{"conflictDisclosed", yn(in.ConflictDisclosed)},
		{"perksSeparated", yn(in.PerksSeparated)},
		{"referralTicketOnly", yn(in.ReferralTicketOnly)},
		{"riskDisclosureWritten", yn(in.RiskDisclosureWritten)},
		{"recurring", yn(in.Recurring)},
		{"localTourismLinked", yn(in.LocalTourismLinked)},
	}
	out := make([]Fact, 0, len(rows))
	for _, r := range rows {
		label := score.FieldLabelFor(in, r.f)
		if l, ok := festivalFactLabels[r.f]; ok {
			label = l
		}
		out = append(out, Fact{Field: r.f, Label: label, Value: r.v})
	}
	return out
}

// InputFacts 는 채점 입력을 사람이 읽는 칸 목록으로 바꾼다(api.md §4.1 순서). 축제(v7) 종목은 festivalFacts.
func InputFacts(in score.Input) []Fact {
	if in = in.Normalized(); in.IsFestival() {
		return festivalFacts(in)
	}
	won := func(v int64) string { return filing.Won(v) }
	pct := func(bp int64) string { return filing.FmtRate(score.RateFromBp(bp)) }
	yn := func(b bool) string {
		if b {
			return "예"
		}
		return "아니오"
	}
	prev := "실적 없음"
	if in.PrevYearSellThroughBp > 0 {
		prev = pct(in.PrevYearSellThroughBp)
	}
	rows := []struct {
		f, v string
	}{
		{"projectCost", won(in.ProjectCost)},
		{"ticketCapacity", filing.Comma(in.TicketCapacity) + "장"},
		{"ticketPrice", filing.Comma(in.TicketPrice) + "원"},
		{"sponsorRevenue", won(in.SponsorRevenue)},
		{"fnbMdRevenue", won(in.FnbMdRevenue)},
		{"baseSellThroughBp", pct(in.BaseSellThroughBp)},
		{"prevYearSellThroughBp", prev},
		{"unitPrice", filing.Comma(in.UnitPrice) + "원"},
		{"units", filing.Comma(in.Units) + "주 (모집 총액 " + won(in.Offering()) + ")"},
		{"subordinatedAmount", won(in.SubordinatedAmount)},
		{"sponsorPrepayAmount", won(in.SponsorPrepayAmount)},
		{"sponsorPrepayConfirmed", yn(in.SponsorPrepayConfirmed) + " (아니오 = LOI 단계)"},
		{"investorProfitShareBp", pct(in.InvestorProfitShareBp)},
		{"rainInsurance", yn(in.RainInsurance)},
		{"milestoneDrawdown", yn(in.MilestoneDrawdown)},
		{"thirdPartyCustody", yn(in.ThirdPartyCustody)},
		{"principalFirst", yn(in.PrincipalFirst)},
		{"salesDataLinked", yn(in.SalesDataLinked)},
		{"termMonths", strconv.FormatInt(in.TermMonths, 10) + "개월"},
		{"settlementProcedure", yn(in.SettlementProcedure)},
		{"refundOnUndersubscription", yn(in.RefundOnUndersubscription)},
		{"venue", enumLabels[string(in.Venue)]},
		{"eventDays", strconv.FormatInt(in.EventDays, 10) + "일"},
		{"headlinerConfirmed", yn(in.HeadlinerConfirmed)},
		{"issuerPriorEditions", strconv.FormatInt(in.IssuerPriorEditions, 10) + "회"},
		{"artistContractSigned", yn(in.ArtistContractSigned)},
		{"venueContractSigned", yn(in.VenueContractSigned)},
		{"sponsorTier", enumLabels[string(in.SponsorTier)]},
		{"brokerStatus", enumLabels[string(in.BrokerStatus)]},
		{"trusteeStatus", enumLabels[string(in.TrusteeStatus)]},
		{"conflictDisclosed", yn(in.ConflictDisclosed)},
		{"perksSeparated", yn(in.PerksSeparated)},
		{"referralTicketOnly", yn(in.ReferralTicketOnly)},
		{"riskDisclosureWritten", yn(in.RiskDisclosureWritten)},
		{"recurring", yn(in.Recurring)},
		{"localTourismLinked", yn(in.LocalTourismLinked)},
	}
	out := make([]Fact, 0, len(rows))
	for _, r := range rows {
		out = append(out, Fact{Field: r.f, Label: score.FieldLabel(r.f), Value: r.v})
	}
	return out
}

func factsBlock(facts []Fact) string {
	if len(facts) == 0 {
		return ""
	}
	var b strings.Builder
	b.WriteString("<입력>\n")
	for _, f := range facts {
		fmt.Fprintf(&b, "[%s] %s: %s\n", f.Field, f.Label, f.Value)
	}
	b.WriteString("</입력>\n")
	return b.String()
}

// ── 문장 검사 ────────────────────────────────────────────

var numRe = regexp.MustCompile(`\d[\d,]*(?:\.\d+)?`)

// canonNum 은 숫자 글자를 비교용으로 고른다: 쉼표 · 앞의 0 · 소수점 뒤 끝의 0 을 뺀다("85.0" = "85", "08" = "8").
func canonNum(s string) string {
	s = strings.ReplaceAll(s, ",", "")
	ip, fp, hasDot := strings.Cut(s, ".")
	ip = strings.TrimLeft(ip, "0")
	if ip == "" {
		ip = "0"
	}
	if hasDot {
		fp = strings.TrimRight(fp, "0")
	}
	if fp == "" {
		return ip
	}
	return ip + "." + fp
}

// numberSet 은 글에 있는 숫자들이다.
func numberSet(texts ...string) map[string]bool {
	out := map[string]bool{}
	for _, t := range texts {
		for _, m := range numRe.FindAllString(t, -1) {
			out[canonNum(strings.TrimRight(m, ","))] = true
		}
	}
	return out
}

// numbersAllowed 는 문장의 숫자가 모두 allowed 에 있는가(새로 계산한 숫자 금지).
func numbersAllowed(text string, allowed map[string]bool) bool {
	for _, m := range numRe.FindAllString(text, -1) {
		if !allowed[canonNum(strings.TrimRight(m, ","))] {
			return false
		}
	}
	return true
}

var forbiddenRe = regexp.MustCompile(`확정\s*수익|수익\s*(을|이)?\s*보장|원금\s*(을|이)?\s*보장(합|됩|한다|된다|해)|무위험|투자\s*하세요|지금\s*청약`)

// sentenceOK 는 문장 하나의 공통 검사다: 길이 · 금지 표현 · 숫자.
func sentenceOK(text string, minRunes, maxRunes int, allowed map[string]bool) bool {
	n := utf8.RuneCountInString(text)
	if n < minRunes || n > maxRunes {
		return false
	}
	if forbiddenRe.MatchString(text) {
		return false
	}
	return numbersAllowed(text, allowed)
}
