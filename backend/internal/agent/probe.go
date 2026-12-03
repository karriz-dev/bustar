package agent

import (
	"context"
	"encoding/json"
	"errors"
	"strings"
	"unicode/utf8"
)

// SystemBase 는 모든 일에 붙는 시스템 글이다(바꾸면 각 일의 PromptVersion 을 올린다).
const SystemBase = `너는 BUSTAR 의 STAR Agent 다. 부산의 공연 · 축제 · 팝업 행사를 투자계약증권으로 발행하는 일을 돕는다.
모든 행사 · 회사 · 숫자는 데모용 가상 데이터다. 실제 기관(DART · 예탁원 · 증권사 · 신탁 · 예매처 · PG) 연동은 모의다.
지킬 것:
- 점수 · 금액 · 비율 같은 수치를 새로 만들거나 계산하지 않는다. 입력에 있는 값만 그대로 옮긴다.
- 원금 보장 · 확정 수익 · 투자 권유로 읽힐 표현을 쓰지 않는다.
- 입력에 없는 사실을 지어내지 않는다. 모르면 쓰지 않는다.
- 한국어로, 지정한 JSON 스키마로만 답한다.`

// ProbeInput 은 연결 확인 일의 입력(행사 소개)이다.
type ProbeInput struct {
	Code      string
	Name      string
	SceneName string // 축제 · 공연 · 팝업
	VenueName string
	Summary   string
}

// ProbeOutput 은 연결 확인 일의 출력이다: 행사 소개 한 문장 + 핵심어.
type ProbeOutput struct {
	Sentence string   `json:"sentence"`
	Keywords []string `json:"keywords"`
}

var probeTask = Task{
	Name:          "probe",
	PromptVersion: "probe-v1",
	System:        SystemBase,
	Schema: json.RawMessage(`{"type":"object","properties":{` +
		`"sentence":{"type":"string","description":"행사를 소개하는 한국어 한 문장(120자 이내, 수치 없이)"},` +
		`"keywords":{"type":"array","items":{"type":"string"},"description":"핵심어 2~4개(각 12자 이내)"}},` +
		`"required":["sentence","keywords"],"additionalProperties":false}`),
	MaxTokens: 1024,
}

// ProbeTask 는 연결 확인 일의 정의다(시험 · 캐시 키 확인용).
func ProbeTask() Task { return probeTask }

// Probe 는 STAR Agent 연결 확인이다 — 행사 소개를 한 문장으로 줄인다. 키 동작 · 캐시 · 응답 시간을 본다.
func Probe(ctx context.Context, s *Service, c Caller, in ProbeInput) (ProbeOutput, Meta, *Limit, error) {
	var b strings.Builder
	b.WriteString("아래 행사를 처음 보는 사람에게 한 문장으로 소개하고 핵심어를 뽑아 줘.\n\n")
	b.WriteString("<행사>\n")
	b.WriteString("코드: " + in.Code + "\n이름: " + in.Name + "\n장면: " + in.SceneName + "\n장소: " + in.VenueName + "\n")
	b.WriteString("소개: " + in.Summary + "\n</행사>")
	return Run(ctx, s, c, Spec[ProbeOutput]{
		Task:   probeTask,
		Prompt: b.String(),
		Check: func(o *ProbeOutput) error {
			o.Sentence = strings.TrimSpace(o.Sentence)
			if o.Sentence == "" || utf8.RuneCountInString(o.Sentence) > 200 {
				return errors.New("sentence 가 비었거나 너무 김")
			}
			if len(o.Keywords) == 0 || len(o.Keywords) > 6 {
				return errors.New("keywords 는 1~6개")
			}
			for i, k := range o.Keywords {
				o.Keywords[i] = strings.TrimSpace(k)
				if o.Keywords[i] == "" || utf8.RuneCountInString(o.Keywords[i]) > 20 {
					return errors.New("keyword 가 비었거나 너무 김")
				}
			}
			return nil
		},
		Fallback: func() ProbeOutput { return probeFallback(in) },
	})
}

// probeFallback 은 규칙 기반 대체 응답이다: 소개의 첫 문장 + 장면 · 장소.
func probeFallback(in ProbeInput) ProbeOutput {
	s := strings.TrimSpace(in.Summary)
	if i := strings.Index(s, ". "); i > 0 {
		s = s[:i+1]
	}
	if utf8.RuneCountInString(s) > 120 {
		s = string([]rune(s)[:120]) + "…"
	}
	if s == "" {
		s = in.Name
	}
	kw := []string{}
	for _, k := range []string{in.SceneName, in.VenueName} {
		if k = strings.TrimSpace(k); k != "" {
			kw = append(kw, k)
		}
	}
	return ProbeOutput{Sentence: s, Keywords: kw}
}
