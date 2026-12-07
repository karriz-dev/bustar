// Package promo 는 홍보 문구 3분류(행사 홍보 / 투자 광고 / 반려)의 규칙이다(T10, D-11 기본값).
//
// 순수 함수만 둔다. 규칙이 분류의 바닥을 정하고 STAR Agent(LLM)는 더 엄한 쪽으로만 올린다(Stricter).
// 투자 광고의 처리 상태는 "준법 심사" — 위험 고지(숫자는 승인 대상 채점 기록의 값)를 붙여 게시한다(모의).
package promo

import (
	"regexp"
	"strings"

	"github.com/karriz-dev/bustar/backend/internal/filing"
	"github.com/karriz-dev/bustar/backend/internal/score"
)

// Category 는 분류다.
type Category string

// 분류(엄한 순서: 행사 홍보 < 투자 광고 < 반려).
const (
	EventPromo   Category = "event_promo"   // 행사 홍보
	InvestmentAd Category = "investment_ad" // 투자 광고(준법 심사)
	Rejected     Category = "rejected"      // 반려
)

// Categories 는 모든 분류다(LLM 스키마의 enum).
var Categories = []Category{EventPromo, InvestmentAd, Rejected}

// Valid 는 알려진 분류인가.
func (c Category) Valid() bool { return c == EventPromo || c == InvestmentAd || c == Rejected }

// Label 은 화면용 이름이다.
func (c Category) Label() string {
	switch c {
	case EventPromo:
		return "행사 홍보"
	case InvestmentAd:
		return "투자 광고"
	case Rejected:
		return "반려"
	}
	return string(c)
}

// Handling 은 처리 상태 { code, label } 다.
func (c Category) Handling() (string, string) {
	switch c {
	case InvestmentAd:
		return "compliance_review", "준법 심사"
	case Rejected:
		return "reject", "반려"
	}
	return "publish", "게시 가능"
}

func (c Category) rank() int {
	switch c {
	case InvestmentAd:
		return 1
	case Rejected:
		return 2
	}
	return 0
}

// Stricter 는 둘 중 엄한 분류다.
func Stricter(a, b Category) Category {
	if b.Valid() && b.rank() > a.rank() {
		return b
	}
	return a
}

var (
	// 수익률 수치를 기대 · 약속처럼 쓰거나 원금 · 수익을 보장하는 표현 → 반려.
	rejectRes = []*regexp.Regexp{
		regexp.MustCompile(`(?:연|년|월|매월|매년)?\s*\d+(?:\.\d+)?\s*%\s*(?:의\s*)?(?:수익|이익|이자|배당|리턴)`),
		regexp.MustCompile(`(?:수익률?|이자|배당률?|리턴)\s*\d+(?:\.\d+)?\s*%`),
		regexp.MustCompile(`원금\s*(?:을|이)?\s*(?:보장|보전)`),
		regexp.MustCompile(`(?:수익|이익|이자)\s*(?:을|이)?\s*(?:보장|확정)`),
		regexp.MustCompile(`확정\s*(?:수익|이익|이자|배당)`),
		regexp.MustCompile(`무위험|손실\s*(?:없|제로|0)|무조건\s*(?:수익|이익)|대박`),
	}
	// 증권 취득을 권하거나 투자 조건을 알리는 표현 → 적어도 투자 광고.
	investRe = regexp.MustCompile(`청약|투자|주주|증권|토큰|배당|수익|원금|공모|모집|지분|이익\s*배분|STO`)
)

// Rule 은 규칙 판단이다.
type Rule struct {
	Category Category
	Matched  []string // 문구에서 찾은 표현(나온 순서, 겹침 없음)
}

// Classify 는 문구(text)와 형식(format, 예: "청약 안내")을 규칙으로 분류한다.
func Classify(text, format string) Rule {
	all := strings.TrimSpace(text + " " + format)
	var matched []string
	seen := map[string]bool{}
	add := func(m string) {
		m = strings.TrimSpace(m)
		if m != "" && !seen[m] {
			seen[m] = true
			matched = append(matched, m)
		}
	}
	for _, re := range rejectRes {
		for _, m := range re.FindAllString(all, -1) {
			add(m)
		}
	}
	if len(matched) > 0 {
		return Rule{Category: Rejected, Matched: matched}
	}
	for _, m := range investRe.FindAllString(all, -1) {
		add(m)
	}
	if len(matched) > 0 {
		return Rule{Category: InvestmentAd, Matched: matched}
	}
	return Rule{Category: EventPromo, Matched: []string{}}
}

func quoteList(ms []string, n int) string {
	if len(ms) > n {
		ms = ms[:n]
	}
	q := make([]string, len(ms))
	for i, m := range ms {
		q[i] = "‘" + m + "’"
	}
	return strings.Join(q, " · ")
}

// Reason 은 규칙 분류의 까닭 문장이다(대체 응답 · LLM 이 규칙보다 낮게 본 경우).
func Reason(r Rule) string {
	switch r.Category {
	case Rejected:
		return quoteList(r.Matched, 2) + " 처럼 수익률 수치를 기대 · 약속으로 제시하거나 원금 · 수익을 보장하는 표현은 원금 비보장 상품의 광고에 쓸 수 없어 반려합니다. 수익 정보는 증권신고서의 판매율별 표와 위험 고지로만 안내합니다."
	case InvestmentAd:
		return quoteList(r.Matched, 3) + " 은 증권 취득을 권하거나 투자 조건을 알리는 표현이라 투자 광고입니다. 준법 심사를 거쳐 위험 고지와 함께 게시합니다."
	}
	return "행사 일정 · 라인업 · 장소를 알리는 행사 홍보입니다. 청약 · 수익 표현이 없어 투자 광고에 해당하지 않습니다."
}

// RequiredNotice 는 투자 광고에 붙일 위험 고지다(숫자는 승인 대상 채점 기록의 핵심값). 그 밖은 "".
func RequiredNotice(c Category, kf score.KeyFigures) string {
	if c != InvestmentAd {
		return ""
	}
	b := strings.Builder{}
	b.WriteString("원금 비보장")
	if kf.LossStart.Exists && kf.Senior != nil { // 축제(v7): 업그레이드권 판매율 · 관객 원금
		b.WriteString(" · 업그레이드권 판매율 " + fmtRate(kf.LossStart.SellThrough) + " 미만이면 관객 원금 손실")
		if kf.BreakEven.Exists {
			b.WriteString("(손익분기 " + fmtRate(kf.BreakEven.SellThrough) + ")")
		}
	} else if kf.LossStart.Exists {
		b.WriteString(" · 판매율 " + fmtRate(kf.LossStart.SellThrough) + " 미만이면 원금 손실")
		if kf.BreakEven.Exists {
			b.WriteString("(손익분기 " + fmtRate(kf.BreakEven.SellThrough) + ")")
		}
	}
	b.WriteString(" · 증권신고서(투자설명서)를 확인하세요 · 가상 데이터")
	return b.String()
}

func fmtRate(r score.Rate) string { return filing.FmtRate(r) }
