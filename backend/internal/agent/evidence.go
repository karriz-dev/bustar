package agent

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"slices"
	"strings"

	"github.com/karriz-dev/bustar/backend/internal/score"
)

// ── T07 지표별 근거 문장 ─────────────────────────────────
//
// 점수는 채점 기록 그대로다(LLM 은 문장만). 문장 안 숫자는 프롬프트(입력 · 채점 항목)에 있는 숫자만 허용하고,
// 어긋난 문장은 버린다. 문장이 하나도 남지 않은 지표는 규칙 문장(origin: rules)으로 채운다.

// EvidenceInput 은 근거 문장 일의 입력이다.
type EvidenceInput struct {
	Event EventFacts
	// Facts 는 채점에 쓴 입력값이다. 채점 기록 뒤 입력이 바뀌었으면(stale) 비운다 — 그때는 채점 항목의 detail 만 근거.
	Facts      []Fact
	Indicators []score.Indicator // 채점 기록의 지표 10개(catalog 순서)
}

// EvidenceSentence 는 근거 문장 하나다. Fields 는 근거가 된 입력 칸(api.md §4.1 이름).
type EvidenceSentence struct {
	Text   string   `json:"text"`
	Fields []string `json:"fields"`
	Origin string   `json:"origin"` // llm · rules
}

// EvidenceIndicator 는 지표 하나의 근거 문장들이다.
type EvidenceIndicator struct {
	Key       string             `json:"key"`
	Sentences []EvidenceSentence `json:"sentences"`
}

// EvidenceOutput 은 근거 문장 일의 출력이다(지표 10개, catalog 순서).
type EvidenceOutput struct {
	Indicators []EvidenceIndicator `json:"indicators"`
}

var evidenceTask = Task{
	Name:          "evidence",
	PromptVersion: "evidence-v1",
	System:        SystemBase,
	Schema: json.RawMessage(`{"type":"object","properties":{"indicators":{"type":"array","items":{"type":"object","properties":{` +
		`"key":{"type":"string","description":"지표 key(입력의 <채점> 에 있는 것)"},` +
		`"sentences":{"type":"array","description":"근거 문장 1~2개","items":{"type":"object","properties":{` +
		`"text":{"type":"string","description":"한국어 한 문장(100자 이내). 숫자는 입력 글에 있는 것만"},` +
		`"fields":{"type":"array","items":{"type":"string"},"description":"근거 입력 칸 이름 1~3개(예: prevYearSellThroughBp)"}},` +
		`"required":["text","fields"],"additionalProperties":false}}},` +
		`"required":["key","sentences"],"additionalProperties":false}}},` +
		`"required":["indicators"],"additionalProperties":false}`),
	MaxTokens: 6000,
}

// EvidenceTask 는 근거 문장 일의 정의다.
func EvidenceTask() Task { return evidenceTask }

func evidencePrompt(in EvidenceInput) string {
	var b strings.Builder
	b.WriteString("아래는 STAR Score 채점 기록이다. 점수는 규칙 엔진이 이미 정했다 — 점수를 바꾸거나 다시 계산하거나 평가하지 마라.\n")
	b.WriteString("지표마다 그 점수가 나온 근거를 한국어 문장 1~2개로 써라.\n")
	b.WriteString("- 각 문장은 아래 <채점> 의 항목과 <입력> 의 값에 있는 사실만 말한다. 없는 사실 · 전망 · 권유를 쓰지 않는다.\n")
	b.WriteString("- 숫자는 아래 글에 그대로 있는 숫자만 쓴다(새로 계산하거나 반올림한 숫자 금지).\n")
	b.WriteString("- fields 에는 그 문장의 근거가 된 입력 칸 이름([ ] 안의 영문 이름)을 1~3개 적는다.\n")
	b.WriteString("- 지표 10개를 모두, <채점> 의 순서대로 답한다.\n\n")
	b.WriteString(in.Event.block())
	b.WriteString(factsBlock(in.Facts))
	b.WriteString("<채점>\n")
	for _, ind := range in.Indicators {
		fmt.Fprintf(&b, "지표 %s %s %d/%d점\n", ind.Key, ind.Name, ind.Score, ind.Max)
		for _, it := range ind.Items {
			fmt.Fprintf(&b, "- %s %d/%d점: %s [칸: %s]\n", it.Label, it.Points, it.MaxPoints, it.Detail,
				strings.Join(score.ItemFields(it.Key), ", "))
		}
	}
	b.WriteString("</채점>")
	return b.String()
}

// detailHead 는 채점 항목 detail 에서 구간 설명(" — " 뒤)을 뺀다.
func detailHead(d string) string {
	head, _, _ := strings.Cut(d, " — ")
	return strings.TrimSpace(head)
}

// EvidenceFallback 은 규칙 문장이다: 지표마다 감점이 큰 항목부터 2개(감점이 없으면 앞의 항목).
func EvidenceFallback(in EvidenceInput) EvidenceOutput {
	out := EvidenceOutput{Indicators: make([]EvidenceIndicator, 0, len(in.Indicators))}
	for _, ind := range in.Indicators {
		out.Indicators = append(out.Indicators, EvidenceIndicator{Key: ind.Key, Sentences: ruleSentences(ind)})
	}
	return out
}

func ruleSentences(ind score.Indicator) []EvidenceSentence {
	items := slices.Clone(ind.Items)
	slices.SortStableFunc(items, func(a, b score.RuleItem) int {
		return (b.MaxPoints - b.Points) - (a.MaxPoints - a.Points) // 감점 큰 것부터
	})
	var out []EvidenceSentence
	for _, it := range items {
		if len(out) == 2 {
			break
		}
		fields := score.ItemFields(it.Key)
		if fields == nil {
			fields = []string{}
		}
		out = append(out, EvidenceSentence{
			Text:   fmt.Sprintf("%s: %s (%d/%d점).", it.Label, detailHead(it.Detail), it.Points, it.MaxPoints),
			Fields: fields, Origin: "rules",
		})
	}
	if out == nil {
		out = []EvidenceSentence{}
	}
	return out
}

// evidenceCheck 는 LLM 출력을 검사 · 정리한다: 지표 순서 맞춤, 어긋난 문장 버림, 빈 지표는 규칙 문장.
// 지표 키가 하나도 맞지 않으면 오류(재시도 · 대체 응답).
func evidenceCheck(in EvidenceInput, allowed map[string]bool) func(*EvidenceOutput) error {
	return func(o *EvidenceOutput) error {
		byKey := map[string]EvidenceIndicator{}
		for _, ind := range o.Indicators {
			if _, dup := byKey[ind.Key]; !dup {
				byKey[ind.Key] = ind
			}
		}
		matched := 0
		next := EvidenceOutput{Indicators: make([]EvidenceIndicator, 0, len(in.Indicators))}
		for _, def := range in.Indicators {
			got, ok := byKey[def.Key]
			var keep []EvidenceSentence
			if ok {
				matched++
				for _, s := range got.Sentences {
					s.Text = strings.TrimSpace(s.Text)
					if len(keep) == 3 || !sentenceOK(s.Text, 8, 200, allowed) {
						continue
					}
					var fields []string
					for _, f := range s.Fields {
						f = strings.TrimSpace(f)
						if score.FieldLabel(f) != "" && !slices.Contains(fields, f) && len(fields) < 3 {
							fields = append(fields, f)
						}
					}
					if len(fields) == 0 {
						continue // 근거 칸이 없는 문장은 버린다
					}
					origin := "llm" // 스키마에 origin 이 없어 LLM 은 싣지 못한다. 캐시에서 다시 검사할 때 rules 는 그대로
					if s.Origin == "rules" {
						origin = "rules"
					}
					keep = append(keep, EvidenceSentence{Text: s.Text, Fields: fields, Origin: origin})
				}
			}
			if len(keep) == 0 {
				keep = ruleSentences(def)
			}
			next.Indicators = append(next.Indicators, EvidenceIndicator{Key: def.Key, Sentences: keep})
		}
		if matched == 0 {
			return errors.New("지표 key 가 하나도 맞지 않음")
		}
		*o = next
		return nil
	}
}

func evidenceSpec(in EvidenceInput) Spec[EvidenceOutput] {
	prompt := evidencePrompt(in)
	allowed := numberSet(prompt)
	return Spec[EvidenceOutput]{
		Task:     evidenceTask,
		Prompt:   prompt,
		Check:    evidenceCheck(in, allowed),
		Fallback: func() EvidenceOutput { return EvidenceFallback(in) },
	}
}

// Evidence 는 지표별 근거 문장을 만든다(캐시 → Claude → 대체 응답). 점수는 건드리지 않는다.
func Evidence(ctx context.Context, s *Service, c Caller, in EvidenceInput) (EvidenceOutput, Meta, *Limit, error) {
	return Run(ctx, s, c, evidenceSpec(in))
}

// PeekEvidence 는 캐시만 읽는다(GET). 없으면 규칙 문장(fallbackReason: not_generated).
func PeekEvidence(ctx context.Context, s *Service, in EvidenceInput) (EvidenceOutput, Meta, error) {
	return Peek(ctx, s, evidenceSpec(in))
}
