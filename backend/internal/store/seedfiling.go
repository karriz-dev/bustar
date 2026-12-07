package store

import (
	"time"

	"github.com/karriz-dev/bustar/backend/internal/agent"
	"github.com/karriz-dev/bustar/backend/internal/filing"
	"github.com/karriz-dev/bustar/backend/internal/promo"
	"github.com/karriz-dev/bustar/backend/internal/score"
	"github.com/karriz-dev/bustar/backend/seed"
)

// 승인 · 청약 프리셋의 신고서 판 · 광고 심사 기록(api.md §0.14). AI 를 부르지 않는다 — 규칙 문단(고정 본문)과 규칙
// 분류로, 콘솔에서 처음부터 돌린 흐름(v1 발행사 원안 → v2 STAR 초안(이해상충 누락) → v3 기재 뒤 누락 0)과 같은 꼴.

// 신고서 판 종류(api.md §6.6 filing.kind).
const (
	FilingKindDraft          = "draft"
	FilingKindIssuerOriginal = "issuer_original"
)

// SeedFallbackReason 은 시드가 넣은 AI 산출물의 agent.fallbackReason 이다(LLM 없음 — 고정 규칙 문단 · 규칙 분류).
const SeedFallbackReason = "seed"

// FilingSeed 는 시드 신고서 한 판이다(오래된 것부터 판 번호 1, 2, 3 …). 근거 채점 기록은 시드의 마지막 구조 설계 기록.
type FilingSeed struct {
	Kind       string
	Facts      filing.Facts
	Sections   []filing.Section
	Checks     []filing.Check
	Summary    filing.Summary
	Statements []filing.Statement
	Agent      agent.Meta
	CreatedBy  string
}

// AdReviewSeed 는 시드 광고 심사 한 줄이다(홍보 문구 코드로 잇는다).
type AdReviewSeed struct {
	PromoCode      string
	Category       promo.Category
	RuleCategory   promo.Category
	Reason         string
	Matched        []string
	RequiredNotice string
	Agent          agent.Meta
}

func seedMeta(task, promptVersion string, at time.Time) agent.Meta {
	return agent.Meta{Source: agent.SourceFallback, FallbackReason: SeedFallbackReason, Task: task, Model: "rules",
		PromptVersion: promptVersion, GeneratedAt: at}
}

// filingInfo 는 신고서 문단에 쓰는 종목 정보다(api 의 filingInfo 와 같은 규칙 — 실제 있었던 위험 사례만).
func seedFilingInfo(e seed.Event) filing.EventInfo {
	info := filing.EventInfo{Code: e.Code, Name: e.Name, VenueName: e.VenueName}
	if !e.LiquidationOn.IsZero() {
		info.LiquidationOn = e.LiquidationOn.Format(time.DateOnly)
	}
	if e.Profile != nil {
		for _, r := range e.Profile.RiskCases {
			if r.Kind == "fact" {
				info.RiskNotes = append(info.RiskNotes, r.Text)
			}
		}
	}
	return info
}

// filingVersion 은 규칙 평가 + 규칙 문단으로 한 판을 만든다. original 이면 발행사 원안(origin "issuer").
func filingVersion(info filing.EventInfo, in score.Input, kf score.KeyFigures, f filing.Facts, original bool, at time.Time) FilingSeed {
	rules := filing.Evaluate(in, kf, f)
	fs := FilingSeed{Facts: f, Checks: rules.Checks, Summary: rules.Summary, Statements: filing.Statements(in, kf, f)}
	if original {
		fs.Kind, fs.CreatedBy = FilingKindIssuerOriginal, seed.UserIssuer
		fs.Sections = filing.OriginalSections(info, in, kf, f)
		fs.Agent = agent.Meta{Source: agent.SourceFallback, FallbackReason: "issuer_original", Task: "filing", Model: "rules",
			PromptVersion: "issuer-original-v1", GeneratedAt: at}
		return fs
	}
	// STAR 초안 — 대체 응답과 같은 규칙 문단(api composeSections: 요약정보 첫 문단은 늘 KeyRiskLine).
	tpl := filing.Templates(info, in, kf, f)
	secs := make([]filing.Section, 0, len(rules.Sections))
	for _, s := range rules.Sections {
		if s.Status.Code != filing.StatusMissing {
			s.Paragraphs, s.Origin = append([]string{}, tpl[s.Key]...), "rules"
			if s.Key == "summaryRisk" {
				s.Paragraphs = append([]string{filing.KeyRiskLine(in, kf)}, s.Paragraphs...)
			}
		}
		secs = append(secs, s)
	}
	fs.Kind, fs.CreatedBy, fs.Sections = FilingKindDraft, seed.UserIssuer, secs
	fs.Agent = seedMeta("filing", "seed-fixed-v1", at)
	return fs
}

// SeedFilingsFor 는 승인된 시드 종목의 신고서 판들이다: v1 발행사 원안 → v2 STAR 초안(이해상충 누락 1) → v3 이해상충
// 기재(누락 0 — 승인된 판). 원안이 없는 종목이면 nil.
func SeedFilingsFor(e seed.Event, in score.Input, at time.Time) []FilingSeed {
	orig, ok := seed.IssuerFilingOriginal(e.ID)
	if !ok {
		return nil
	}
	kf := score.Score(in).KeyFigures
	info := seedFilingInfo(e)
	no, yes := false, true
	v1 := filing.Facts{ConflictDisclosed: &orig.ConflictDisclosed, SalesAssumptionBp: &orig.SalesAssumptionBp,
		LossStartStated: &orig.LossStartStated}
	return []FilingSeed{
		filingVersion(info, in, kf, v1, true, at),
		filingVersion(info, in, kf, filing.Facts{ConflictDisclosed: &no}, false, at),
		filingVersion(info, in, kf, filing.Facts{ConflictDisclosed: &yes}, false, at),
	}
}

// SeedAdReviewsFor 는 시드 홍보 문구의 광고 심사 기록이다(규칙 분류 — AI 없음). 위험 고지 숫자는 그 입력의 채점 핵심값.
func SeedAdReviewsFor(eventID string, in score.Input, at time.Time) []AdReviewSeed {
	kf := score.Score(in).KeyFigures
	out := []AdReviewSeed{}
	for _, p := range seed.Promos(eventID) {
		r := promo.Classify(p.Text, p.Format)
		out = append(out, AdReviewSeed{PromoCode: p.Code, Category: r.Category, RuleCategory: r.Category,
			Reason: promo.Reason(r), Matched: append([]string{}, r.Matched...), RequiredNotice: promo.RequiredNotice(r.Category, kf),
			Agent: seedMeta("promo", "seed-rules-v1", at)})
	}
	return out
}
