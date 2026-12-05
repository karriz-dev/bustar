// Package filing 은 증권신고서(투자계약증권) 목차 8개의 상태와 필수 기재 점검을 정하는 규칙이다(T08).
//
// 순수 함수만 둔다(웹 · DB · LLM 을 모른다). 상태 · 점검 결과는 여기 규칙이 정하고 LLM 은 문단만 쓴다.
// 원금 손실 시작 · 손익분기 판매율은 저장된 M1 채점 기록(score.KeyFigures)에서 받는다(R1.6) — 여기서 다시 계산하지 않는다.
//
// S3 기재 사항(Facts)은 점수 입력이 아니다(api.md §4.11): 신고서 판에만 저장되고 점검표에만 반영된다.
package filing

import (
	"fmt"
	"strconv"
	"strings"

	"github.com/karriz-dev/bustar/backend/internal/score"
)

// Facts 는 S3 에서 발행사가 신고서에 적는 기재 사항이다(점수 입력이 아님). nil 은 "입력값 그대로".
type Facts struct {
	ConflictDisclosed *bool `json:"conflictDisclosed,omitempty"` // 이해상충 · 발행인 후순위 투자 기재
}

// Merge 는 prev 위에 next 의 칸을 덮어쓴다(새 판은 이전 판의 기재 사항을 이어받는다).
func (f Facts) Merge(next Facts) Facts {
	out := f
	if next.ConflictDisclosed != nil {
		v := *next.ConflictDisclosed
		out.ConflictDisclosed = &v
	}
	return out
}

// StatusCode 는 목차 항목의 상태다(R2.1, 덱 04①).
type StatusCode string

// 목차 상태.
const (
	StatusDone     StatusCode = "done"     // 작성완료
	StatusCheck    StatusCode = "check"    // 확인필요
	StatusEvidence StatusCode = "evidence" // 근거첨부
	StatusMissing  StatusCode = "missing"  // 누락
)

// Label 은 화면용 이름이다.
func (s StatusCode) Label() string {
	switch s {
	case StatusDone:
		return "작성완료"
	case StatusCheck:
		return "확인필요"
	case StatusEvidence:
		return "근거첨부"
	case StatusMissing:
		return "누락"
	}
	return string(s)
}

// Status 는 { code, label } 꼴이다.
type Status struct {
	Code  StatusCode `json:"code"`
	Label string     `json:"label"`
}

func status(c StatusCode) Status { return Status{Code: c, Label: c.Label()} }

// Source 는 근거가 된 입력 칸이다(api.md §4.1 칸 이름).
type Source struct {
	Field string `json:"field"`
	Label string `json:"label"`
}

// Section 은 목차 한 항목이다. Paragraphs · Origin 은 문단을 붙이는 쪽(api)이 채운다.
type Section struct {
	Key        string   `json:"key"`
	No         int      `json:"no"`
	Title      string   `json:"title"`
	Status     Status   `json:"status"`
	Paragraphs []string `json:"paragraphs"`
	Sources    []Source `json:"sources"`
	// Origin 은 문단을 누가 썼나: llm(STAR Agent) · rules(규칙 문장) · none(누락이라 문단 없음).
	Origin string `json:"origin"`
}

// Fix 는 점검을 풀 수 있는 칸이다.
type Fix struct {
	Field string `json:"field"` // facts.conflictDisclosed · input.riskDisclosureWritten …
}

// Check 는 필수 기재 점검 한 줄이다.
type Check struct {
	Key      string `json:"key"`
	Label    string `json:"label"`
	OK       bool   `json:"ok"`
	Severity string `json:"severity"` // required
	Message  string `json:"message"`
	Section  string `json:"section"` // 관련 목차 key
	Fix      *Fix   `json:"fix"`
}

// Summary 는 목차 상태별 개수다.
type Summary struct {
	Sections int `json:"sections"`
	Done     int `json:"done"`
	Check    int `json:"check"`
	Evidence int `json:"evidence"`
	Missing  int `json:"missing"`
	Failed   int `json:"failedChecks"` // ok=false 인 필수 점검 수
}

// SectionDef 는 목차 정의다(concept.md §3.2 순서).
type SectionDef struct {
	Key    string
	No     int
	Title  string
	Fields []string // 근거 칸
}

// Sections 는 투자계약증권 신고서 목차 8개다.
var Sections = []SectionDef{
	{"summaryRisk", 1, "요약정보 · 핵심투자위험", []string{"baseSellThroughBp", "subordinatedAmount", "riskDisclosureWritten"}},
	{"offering", 2, "모집 또는 매출에 관한 사항", []string{"unitPrice", "units"}},
	{"businessDistribution", 3, "공동사업의 내용 · 수익 배분 순서", []string{"principalFirst", "investorProfitShareBp", "projectCost"}},
	{"investmentRisk", 4, "투자위험(판매 부진 · 우천 · 출연 취소)", []string{"venue", "rainInsurance", "headlinerConfirmed", "baseSellThroughBp"}},
	{"businessReality", 5, "사업 실재성(공연장 대관 · 출연 계약)", []string{"artistContractSigned", "venueContractSigned"}},
	{"custody", 6, "청약금 · 매출금 제3자 보관(신탁)", []string{"thirdPartyCustody", "milestoneDrawdown"}},
	{"conflictSubordination", 7, "이해상충 · 발행인 후순위 투자", []string{"subordinatedAmount", "conflictDisclosed"}},
	{"disclosureSettlement", 8, "수시공시 사유 · 정산 · 청산 절차", []string{"salesDataLinked", "settlementProcedure", "termMonths"}},
}

// ConflictDisclosed 는 이해상충 · 후순위 기재가 되었는가(기재 사항이 있으면 그것, 없으면 입력값).
func ConflictDisclosed(in score.Input, f Facts) bool {
	if f.ConflictDisclosed != nil {
		return *f.ConflictDisclosed
	}
	return in.ConflictDisclosed
}

// Result 는 규칙 평가 결과다(문단 없음).
type Result struct {
	Sections []Section `json:"sections"`
	Checks   []Check   `json:"checks"`
	Summary  Summary   `json:"summary"`
}

// Evaluate 는 입력 · 저장된 M1 핵심값 · 기재 사항으로 목차 상태와 필수 기재 점검표를 만든다.
func Evaluate(in score.Input, kf score.KeyFigures, f Facts) Result {
	conflictOK := in.SubordinatedAmount == 0 || ConflictDisclosed(in, f)
	checks := []Check{
		{Key: "conflictDisclosure", Label: "이해상충 · 발행인 후순위 투자 기재", OK: conflictOK, Severity: "required",
			Section: "conflictSubordination", Fix: &Fix{Field: "facts.conflictDisclosed"}},
		{Key: "lossStartStated", Label: "원금 손실 시작 판매율을 요약 첫 장에 기재", OK: in.RiskDisclosureWritten,
			Severity: "required", Section: "summaryRisk", Fix: &Fix{Field: "input.riskDisclosureWritten"}},
		{Key: "thirdPartyCustody", Label: "청약금 · 매출금 제3자(신탁) 보관", OK: in.ThirdPartyCustody,
			Severity: "required", Section: "custody", Fix: &Fix{Field: "input.thirdPartyCustody"}},
		{Key: "contractReality", Label: "사업 실재성(출연 · 대관 계약)", OK: in.ArtistContractSigned && in.VenueContractSigned,
			Severity: "required", Section: "businessReality", Fix: &Fix{Field: "input.venueContractSigned"}},
		{Key: "perksSeparated", Label: "투자자 혜택(Perk)을 증권 권리와 분리", OK: in.PerksSeparated,
			Severity: "required", Section: "summaryRisk", Fix: &Fix{Field: "input.perksSeparated"}},
		{Key: "referralTicketOnly", Label: "공유 보상은 예매 · 방문에만(청약 전환 보상 없음)", OK: in.ReferralTicketOnly,
			Severity: "required", Section: "summaryRisk", Fix: &Fix{Field: "input.referralTicketOnly"}},
		{Key: "settlementProcedure", Label: "정산 · 분배 · 소각 절차", OK: in.SettlementProcedure,
			Severity: "required", Section: "disclosureSettlement", Fix: &Fix{Field: "input.settlementProcedure"}},
	}
	msgs := map[string][2]string{ // [통과, 실패]
		"conflictDisclosure": {"발행인 후순위 자기투자와 이해상충 내용이 기재되었습니다.",
			"발행인 후순위 자기투자와 이해상충 내용을 기재해야 합니다."},
		"lossStartStated": {"원금 손실 시작 판매율(" + fmtRate(kf.LossStart.SellThrough) + ")을 요약 첫 장에 적습니다.",
			"원금 비보장 · 손실 시작 판매율 위험 고지가 없습니다."},
		"thirdPartyCustody":   {"청약금 · 매출금을 신탁에 보관합니다(모의).", "청약금 · 매출금 제3자 보관 구조가 없습니다."},
		"contractReality":     {"출연 · 대관 계약을 근거로 첨부합니다(가상).", "출연 또는 대관 계약이 체결되지 않았습니다."},
		"perksSeparated":      {"투자자 혜택은 증권 권리와 분리되어 있습니다.", "투자자 혜택을 증권 권리와 분리해야 합니다."},
		"referralTicketOnly":  {"공유 보상은 예매 · 방문에만 연결됩니다.", "공유 보상을 청약 전환에 걸 수 없습니다."},
		"settlementProcedure": {"정산 · 분배 · 소각 절차가 있습니다.", "정산 · 분배 · 소각 절차를 적어야 합니다."},
	}
	failed := 0
	for i := range checks {
		m := msgs[checks[i].Key]
		if checks[i].OK {
			checks[i].Message, checks[i].Fix = m[0], nil
		} else {
			checks[i].Message = m[1]
			failed++
		}
	}

	st := map[string]StatusCode{}
	st["summaryRisk"] = pick(in.RiskDisclosureWritten, StatusDone, StatusMissing)
	st["offering"] = pick(in.UnitPrice > 0 && in.Units > 0, StatusDone, StatusMissing)
	st["businessDistribution"] = pick(in.PrincipalFirst && in.InvestorProfitShareBp > 0, StatusDone, StatusCheck)
	riskOpen := in.Venue == score.VenueOutdoor && (!in.RainInsurance || !in.HeadlinerConfirmed)
	st["investmentRisk"] = pick(riskOpen || in.EventDays < 1, StatusCheck, StatusDone)
	st["businessReality"] = pick(in.ArtistContractSigned && in.VenueContractSigned, StatusEvidence, StatusMissing)
	st["custody"] = pick(in.ThirdPartyCustody, StatusDone, StatusMissing)
	switch {
	case in.SubordinatedAmount > 0 && !ConflictDisclosed(in, f):
		st["conflictSubordination"] = StatusMissing
	case ConflictDisclosed(in, f):
		st["conflictSubordination"] = StatusDone
	default:
		st["conflictSubordination"] = StatusCheck // 후순위 없음 — 이해상충 기재만 확인
	}
	switch {
	case in.SettlementProcedure && in.SalesDataLinked:
		st["disclosureSettlement"] = StatusDone
	case in.SettlementProcedure || in.SalesDataLinked:
		st["disclosureSettlement"] = StatusCheck
	default:
		st["disclosureSettlement"] = StatusMissing
	}

	res := Result{Checks: checks}
	for _, d := range Sections {
		srcs := make([]Source, 0, len(d.Fields))
		for _, fld := range d.Fields {
			srcs = append(srcs, Source{Field: fld, Label: score.FieldLabel(fld)})
		}
		s := Section{Key: d.Key, No: d.No, Title: d.Title, Status: status(st[d.Key]), Paragraphs: []string{}, Sources: srcs, Origin: "none"}
		res.Sections = append(res.Sections, s)
		switch s.Status.Code {
		case StatusDone:
			res.Summary.Done++
		case StatusCheck:
			res.Summary.Check++
		case StatusEvidence:
			res.Summary.Evidence++
		case StatusMissing:
			res.Summary.Missing++
		}
	}
	res.Summary.Sections, res.Summary.Failed = len(res.Sections), failed
	return res
}

func pick(cond bool, yes, no StatusCode) StatusCode {
	if cond {
		return yes
	}
	return no
}

// EventInfo 는 문단에 쓰는 행사 정보다.
type EventInfo struct {
	Code          string
	Name          string
	VenueName     string
	LiquidationOn string // 2027-09-22 (없으면 "")
}

// KeyRiskLine 은 요약정보 첫 문단(규칙)이다 — 원금 손실 시작 판매율을 요약 첫 장에 쓴다(덱 05A · R1.6).
// LLM 문단이 있어도 이 문장이 늘 맨 앞이다.
func KeyRiskLine(in score.Input, kf score.KeyFigures) string {
	var b strings.Builder
	b.WriteString("이 증권은 원금이 보장되지 않는 사업형 투자계약증권입니다. ")
	if kf.LossStart.Exists {
		b.WriteString("판매율 " + fmtRate(kf.LossStart.SellThrough) + " 미만이면 투자자 원금 손실이 시작됩니다")
	} else {
		b.WriteString("원금 손실 시작 판매율: " + kf.LossStart.Note)
	}
	if kf.BreakEven.Exists {
		b.WriteString("(손익분기 판매율 " + fmtRate(kf.BreakEven.SellThrough) + ")")
	}
	b.WriteString(". ")
	if in.SubordinatedAmount > 0 {
		b.WriteString("발행인 후순위 자기투자 " + Won(in.SubordinatedAmount) + "이 영업손실을 먼저 흡수합니다.")
	} else {
		b.WriteString("발행인 후순위 자기투자가 없어 영업손실이 곧 투자자 손실이 됩니다.")
	}
	return b.String()
}

// Templates 는 목차별 규칙 문단(대체 응답)이다. 누락 항목은 문단이 없다. summaryRisk 의 KeyRiskLine 은
// 여기 넣지 않는다(부르는 쪽이 늘 맨 앞에 붙인다).
func Templates(ev EventInfo, in score.Input, kf score.KeyFigures, f Facts) map[string][]string {
	yesNo := func(b bool, y, n string) string {
		if b {
			return y
		}
		return n
	}
	out := map[string][]string{
		"summaryRisk": {fmt.Sprintf("%s(%s)은 %s에서 열리는 행사의 티켓 · 협찬 · F&B/MD 매출에서 사업비를 뺀 이익을 투자자와 나누는 공동사업입니다. 기본 판매율 가정은 %s이며 이때 투자자 수익률은 %s입니다.",
			ev.Name, ev.Code, ev.VenueName, fmtRate(kf.BaseSellThrough), fmtSigned(kf.BaseReturn))},
		"offering": {fmt.Sprintf("1주 %s, %s주, 모집 총액 %s을 모집합니다. 청약금은 신탁에 보관합니다(모의 연동).",
			Won(in.UnitPrice), comma(in.Units), Won(in.Offering()))},
		"businessDistribution": {fmt.Sprintf("사업비 %s을 투자자 모집 · 발행인 후순위 · 협찬 선입금으로 조달합니다. 영업이익이 나면 투자자 원금을 먼저 돌려준 뒤 이익의 %s를 투자자에게 배분하고, 영업손실은 발행인 후순위가 먼저 부담합니다.",
			Won(in.ProjectCost), fmtRate(score.RateFromBp(in.InvestorProfitShareBp)))},
		"investmentRisk": {fmt.Sprintf("%s 행사로 판매 부진 · 우천 · 출연 취소 위험이 있습니다. 우천 · 취소 보험 %s, 핵심 콘텐츠(헤드라이너) %s입니다. 판매율이 기본 가정(%s)보다 낮으면 수익률이 떨어지고 %s 미만에서는 원금 손실이 납니다.",
			yesNo(in.Venue == score.VenueOutdoor, "야외", "실내"), yesNo(in.RainInsurance, "가입", "미가입"),
			yesNo(in.HeadlinerConfirmed, "확정", "미확정"), fmtRate(kf.BaseSellThrough), fmtRate(kf.LossStart.SellThrough))},
		"businessReality": {fmt.Sprintf("출연 계약 %s, 대관 계약 %s. 계약서 사본을 근거로 첨부합니다(가상 데이터).",
			yesNo(in.ArtistContractSigned, "체결", "미체결"), yesNo(in.VenueContractSigned, "체결", "미체결"))},
		"custody": {fmt.Sprintf("청약금과 매출금은 제3자(신탁)에 보관하고%s 사업비를 인출합니다(모의 연동).",
			yesNo(in.MilestoneDrawdown, " 마일스톤별로", ""))},
		"conflictSubordination": {fmt.Sprintf("발행인은 후순위로 %s을 자기투자하며 영업손실을 투자자보다 먼저 부담합니다. 발행인이 행사 운영자이자 투자자라는 이해상충과 그 관리 방법(신탁 보관 · 매출 연동 공시)을 기재합니다.",
			Won(in.SubordinatedAmount))},
		"disclosureSettlement": {fmt.Sprintf("예매처 · PG 매출을 연동해 판매율을 공시하고(모의 연동), 헤드라이너 확정 등 중요 변경은 수시공시합니다. 행사가 끝나면 정산보고서 공시 → 분배 → 토큰 소각 순으로 %d개월 안에 청산합니다%s.",
			in.TermMonths, yesNo(ev.LiquidationOn != "", "(청산 예정 "+ev.LiquidationOn+")", ""))},
	}
	if in.SubordinatedAmount == 0 {
		out["conflictSubordination"] = []string{"발행인 후순위 자기투자는 없습니다. 발행인이 행사 운영자라는 이해상충과 그 관리 방법(신탁 보관 · 매출 연동 공시)을 기재합니다."}
	}
	res := Evaluate(in, kf, f)
	for _, s := range res.Sections {
		if s.Status.Code == StatusMissing {
			delete(out, s.Key)
		}
	}
	return out
}

// Won 은 원 금액을 "200,000,000원(2억 원)" 꼴로 적는다(억 단위로 떨어질 때만 괄호).
func Won(v int64) string {
	s := comma(v) + "원"
	if e := Eok(v); e != "" {
		s += "(" + e + " 원)"
	}
	return s
}

// Eok 은 1천만 원 이상이고 100만 원 단위로 떨어지는 금액을 "7.5억" 꼴로 적는다(아니면 "").
func Eok(v int64) string {
	if v < 10_000_000 || v%1_000_000 != 0 {
		return ""
	}
	m := v / 1_000_000 // 억의 1/100
	whole, frac := m/100, m%100
	if frac == 0 {
		return strconv.FormatInt(whole, 10) + "억"
	}
	fs := strings.TrimRight(fmt.Sprintf("%02d", frac), "0")
	return strconv.FormatInt(whole, 10) + "." + fs + "억"
}

func comma(v int64) string {
	neg := v < 0
	if neg {
		v = -v
	}
	s := strconv.FormatInt(v, 10)
	var b strings.Builder
	for i, r := range s {
		if i > 0 && (len(s)-i)%3 == 0 {
			b.WriteByte(',')
		}
		b.WriteRune(r)
	}
	if neg {
		return "-" + b.String()
	}
	return b.String()
}

// Comma 는 천 단위 쉼표를 넣는다.
func Comma(v int64) string { return comma(v) }

func fmtRate(r score.Rate) string {
	return strings.TrimSuffix(fmt.Sprintf("%.1f", r.Pct), ".0") + "%"
}

func fmtSigned(r score.Rate) string {
	switch {
	case r.Bp > 0:
		return "+" + fmtRate(r)
	case r.Bp < 0:
		return "−" + fmtRate(score.Rate{Bp: -r.Bp, Pct: -r.Pct})
	}
	return "0%"
}

// FmtRate 는 Rate 를 "65.3%" 꼴로 적는다(끝의 .0 빼기).
func FmtRate(r score.Rate) string { return fmtRate(r) }
