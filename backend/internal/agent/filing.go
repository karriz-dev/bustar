package agent

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"strings"
	"time"

	"github.com/karriz-dev/bustar/backend/internal/filing"
	"github.com/karriz-dev/bustar/backend/internal/score"
)

// ── T08 증권신고서 목차 문단 ─────────────────────────────
//
// 목차 상태 · 점검 결과는 규칙(internal/filing)이 정하고 LLM 은 누락이 아닌 항목의 문단만 쓴다.
// 요약정보의 첫 문단(원금 손실 시작 판매율)은 규칙 문장이고 이 일의 출력에 들어가지 않는다(부르는 쪽이 붙인다).

// FilingInput 은 신고서 문단 일의 입력이다.
type FilingInput struct {
	Event      EventFacts
	Facts      []Fact // 채점 입력(구조 설계 확정 판)
	Input      score.Input
	KeyFigures score.KeyFigures // 저장된 M1 채점 기록의 핵심값(R1.6)
	Info       filing.EventInfo
	Filing     filing.Facts
	Rules      filing.Result // 규칙 평가(상태 · 점검)
}

// FilingSection 은 목차 한 항목의 문단이다.
type FilingSection struct {
	Key        string   `json:"key"`
	Paragraphs []string `json:"paragraphs"`
	Origin     string   `json:"origin"` // llm · rules
}

// FilingOutput 은 신고서 문단 일의 출력이다(누락이 아닌 항목만, 목차 순서).
type FilingOutput struct {
	Sections []FilingSection `json:"sections"`
}

var filingTask = Task{
	Name:          "filing",
	PromptVersion: "filing-v3",
	System:        SystemBase,
	Schema: json.RawMessage(`{"type":"object","properties":{"sections":{"type":"array","items":{"type":"object","properties":{` +
		`"key":{"type":"string","description":"목차 key(입력의 <목차> 에 있는 것)"},` +
		`"paragraphs":{"type":"array","items":{"type":"string"},"description":"증권신고서 문체의 한국어 문단 1~2개(각 250자 이내)"}},` +
		`"required":["key","paragraphs"],"additionalProperties":false}}},` +
		`"required":["sections"],"additionalProperties":false}`),
	MaxTokens:   8000,
	CallTimeout: 60 * time.Second,
}

// FilingTask 는 신고서 문단 일의 정의다.
func FilingTask() Task { return filingTask }

// writable 은 문단을 쓸 목차(누락이 아닌 것)다.
func (in FilingInput) writable() []filing.Section {
	var out []filing.Section
	for _, s := range in.Rules.Sections {
		if s.Status.Code != filing.StatusMissing {
			out = append(out, s)
		}
	}
	return out
}

func filingPrompt(in FilingInput) string {
	var b strings.Builder
	b.WriteString("아래 행사의 사업형 투자계약증권 증권신고서 초안 문단을 써라. 데모용 가상 데이터다.\n")
	b.WriteString("- <목차> 의 항목마다 증권신고서 문체(~합니다)로 문단 1~2개. 항목 제목의 내용만 다룬다.\n")
	b.WriteString("- <입력> · <핵심값> 에 있는 사실과 숫자만 쓴다. 숫자를 새로 계산하거나 반올림하지 않는다.\n")
	b.WriteString("- 원금 보장 · 확정 수익 · 투자 권유로 읽힐 표현을 쓰지 않는다. 외부 기관 연동은 모의 연동이라고 적는다.\n")
	b.WriteString("- 상태가 '확인필요'인 항목은 무엇을 확인해야 하는지 함께 적는다.\n")
	b.WriteString("- <입력> 의 '예' · '아니오' 값을 '(아니오)'처럼 괄호로 옮겨 적지 말고 '적용하지 않습니다' · '체결했습니다'처럼 문장으로 풀어 쓴다.\n\n")
	b.WriteString(in.Event.block())
	facts := in.Facts
	if in.Input.IsFestival() { // 이해상충 기재는 입력값이 아니라 신고서 기재 사항으로(입력 '아니오'와 어긋나 보이지 않게)
		facts = append([]Fact{}, in.Facts...)
		for i := range facts {
			if facts[i].Field == "conflictDisclosed" {
				facts[i].Value = map[bool]string{true: "예(신고서에 기재)", false: "아니오"}[filing.ConflictDisclosed(in.Input, in.Filing)]
			}
		}
	}
	b.WriteString(factsBlock(facts))
	kf := in.KeyFigures
	b.WriteString("<핵심값>\n")
	if in.Input.IsFestival() {
		b.WriteString("구조: Baseline(예산 · 협찬 · 기본 입장권 — 증권과 무관) / Upside(글로벌 스테이지 · 확장 존 — 이 증권). 판매율은 업그레이드권 판매율이다.\n")
		fmt.Fprintf(&b, "업그레이드권 판매율 가정: %s\n", filing.FmtRate(kf.BaseSellThrough))
		fmt.Fprintf(&b, "관객 선순위 수익률(1회차 정산 기준): %s\n", filing.FmtRate(kf.BaseReturn))
		if kf.JuniorReturn != nil {
			fmt.Fprintf(&b, "금융사 후순위 수익률: %s\n", filing.FmtRate(*kf.JuniorReturn))
		}
		if kf.CityReturn != nil {
			fmt.Fprintf(&b, "부산시 환원(로열티 + 초과이익 기금): %s\n", filing.Won(*kf.CityReturn))
		}
		fmt.Fprintf(&b, "워터폴 순서: %s\n", score.WaterfallOrder)
		if kf.BreakEven.Exists {
			fmt.Fprintf(&b, "손익분기 업그레이드권 판매율: %s\n", filing.FmtRate(kf.BreakEven.SellThrough))
		}
		if kf.LossStart.Exists {
			fmt.Fprintf(&b, "관객 원금 손실 시작: 업그레이드권 판매율 %s 미만(금융사 후순위 소진 뒤)\n", filing.FmtRate(kf.LossStart.SellThrough))
		}
		fmt.Fprintf(&b, "이해상충 3원칙 · 금융사 후순위 출자: %s\n", map[bool]string{true: "신고서에 기재함", false: "아직 기재하지 않음"}[filing.ConflictDisclosed(in.Input, in.Filing)])
		for _, r := range in.Info.RiskNotes {
			fmt.Fprintf(&b, "지난 위험 사례(사실 — 투자위험 항목에만): %s\n", r)
		}
		b.WriteString("주체(D-49): 발행인 = SPC(이 사업만 하는 가상 회사) · 위탁 운영사(기획사)는 SPC 주체가 아니라 운영 용역 · 성과보수만 받는다 · " +
			"신탁은 청약금 · 출자금 · 매출금을 보관하고 사업비 인출(M1~M4)과 정산을 승인한다 · 증권사는 광고 · 신고서 승인과 배정 요청.\n")
		b.WriteString("회사 · 기관 · 아티스트 이름은 쓰지 않는다(실존 이름 금지 — '금융사 후순위' · '신탁' 처럼 역할로 적는다).\n")
		b.WriteString("</핵심값>\n<목차>\n")
		for _, s := range in.writable() {
			fmt.Fprintf(&b, "%s %d. %s — 상태 %s\n", s.Key, s.No, s.Title, s.Status.Label)
		}
		b.WriteString("</목차>")
		return b.String()
	}
	fmt.Fprintf(&b, "기본 판매율 가정: %s\n", filing.FmtRate(kf.BaseSellThrough))
	fmt.Fprintf(&b, "기본 판매율의 투자자 수익률: %s\n", filing.FmtRate(kf.BaseReturn))
	if kf.BreakEven.Exists {
		fmt.Fprintf(&b, "손익분기 판매율: %s\n", filing.FmtRate(kf.BreakEven.SellThrough))
	}
	if kf.LossStart.Exists {
		fmt.Fprintf(&b, "원금 손실 시작: 판매율 %s 미만\n", filing.FmtRate(kf.LossStart.SellThrough))
	}
	fmt.Fprintf(&b, "이해상충 · 발행인 후순위 투자: %s\n", map[bool]string{true: "신고서에 기재함", false: "아직 기재하지 않음"}[filing.ConflictDisclosed(in.Input, in.Filing)])
	b.WriteString("</핵심값>\n<목차>\n")
	for _, s := range in.writable() {
		fmt.Fprintf(&b, "%s %d. %s — 상태 %s\n", s.Key, s.No, s.Title, s.Status.Label)
	}
	b.WriteString("</목차>")
	return b.String()
}

// FilingFallback 은 규칙 문단이다(대체 응답).
func FilingFallback(in FilingInput) FilingOutput {
	tpl := filing.Templates(in.Info, in.Input, in.KeyFigures, in.Filing)
	out := FilingOutput{Sections: []FilingSection{}}
	for _, s := range in.writable() {
		out.Sections = append(out.Sections, FilingSection{Key: s.Key, Paragraphs: tpl[s.Key], Origin: "rules"})
	}
	return out
}

func filingCheck(in FilingInput, allowed map[string]bool) func(*FilingOutput) error {
	return func(o *FilingOutput) error {
		byKey := map[string]FilingSection{}
		for _, s := range o.Sections {
			if _, dup := byKey[s.Key]; !dup {
				byKey[s.Key] = s
			}
		}
		tpl := filing.Templates(in.Info, in.Input, in.KeyFigures, in.Filing)
		matched := 0
		next := FilingOutput{Sections: []FilingSection{}}
		for _, def := range in.writable() {
			got, ok := byKey[def.Key]
			var keep []string
			if ok {
				matched++
				for _, p := range got.Paragraphs {
					p = strings.TrimSpace(p)
					if len(keep) < 2 && sentenceOK(p, 20, 400, allowed) {
						keep = append(keep, p)
					}
				}
			}
			origin := "llm"
			if ok && got.Origin == "rules" { // 캐시에서 다시 검사할 때
				origin = "rules"
			}
			if len(keep) == 0 {
				keep, origin = tpl[def.Key], "rules"
			}
			next.Sections = append(next.Sections, FilingSection{Key: def.Key, Paragraphs: keep, Origin: origin})
		}
		if matched == 0 {
			return errors.New("목차 key 가 하나도 맞지 않음")
		}
		*o = next
		return nil
	}
}

func filingSpec(in FilingInput) Spec[FilingOutput] {
	prompt := filingPrompt(in)
	tplNums := []string{prompt}
	for _, ps := range filing.Templates(in.Info, in.Input, in.KeyFigures, in.Filing) {
		tplNums = append(tplNums, ps...) // 규칙 문단(캐시 재검사 때)도 통과하게
	}
	return Spec[FilingOutput]{
		Task:     filingTask,
		Prompt:   prompt,
		Check:    filingCheck(in, numberSet(tplNums...)),
		Fallback: func() FilingOutput { return FilingFallback(in) },
	}
}

// FilingDraft 는 신고서 목차 문단을 만든다(캐시 → Claude → 대체 응답).
func FilingDraft(ctx context.Context, s *Service, c Caller, in FilingInput) (FilingOutput, Meta, *Limit, error) {
	return Run(ctx, s, c, filingSpec(in))
}
