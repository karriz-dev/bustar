package agent

import (
	"context"
	"encoding/json"
	"errors"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/karriz-dev/bustar/backend/internal/promo"
)

// ── T10 홍보 문구 3분류 ──────────────────────────────────
//
// 분류의 바닥은 규칙(internal/promo)이 정하고 LLM 은 더 엄한 쪽으로만 올린다 — 합치는 일은 부르는 쪽(api)이 한다.
// LLM 은 분류 · 까닭 · (반려면) 고쳐 쓸 문구를 낸다. 위험 고지 문구는 규칙이 만든다(숫자는 채점 기록에서).

// PromoInput 은 홍보 문구 분류 일의 입력이다. 종목 ID · 시각은 넣지 않는다(리셋 뒤에도 같은 캐시 키).
type PromoInput struct {
	Event  EventFacts
	Code   string
	Format string
	Text   string
}

// PromoOutput 은 홍보 문구 분류 일의 출력이다.
type PromoOutput struct {
	Category   promo.Category `json:"category"`
	Reason     string         `json:"reason"`
	Suggestion string         `json:"suggestion"`
}

var promoTask = Task{
	Name:          "promo",
	PromptVersion: "promo-v1",
	System:        SystemBase,
	Schema: json.RawMessage(`{"type":"object","properties":{` +
		`"category":{"type":"string","enum":["event_promo","investment_ad","rejected"],"description":"event_promo=행사 홍보, investment_ad=투자 광고(준법 심사), rejected=반려"},` +
		`"reason":{"type":"string","description":"분류 까닭 한국어 1~2문장(200자 이내). 문구의 어느 표현 때문인지"},` +
		`"suggestion":{"type":"string","description":"rejected 일 때만: 행사 홍보로 고쳐 쓴 문구 한 줄(60자 이내, 수익 · 청약 표현 없이). 그 밖은 빈 문자열"}},` +
		`"required":["category","reason","suggestion"],"additionalProperties":false}`),
	MaxTokens:   2048,
	CallTimeout: 30 * time.Second,
}

// PromoTask 는 홍보 문구 분류 일의 정의다.
func PromoTask() Task { return promoTask }

func promoPrompt(in PromoInput) string {
	var b strings.Builder
	b.WriteString("아래 행사의 홍보 문구 하나를 세 가지 중 하나로 분류하라. 데모용 가상 데이터다.\n")
	b.WriteString("- event_promo(행사 홍보): 일정 · 라인업 · 장소 · 예매 같은 행사 소식만 있고 증권 · 청약 · 수익 · 투자 표현이 없다.\n")
	b.WriteString("- investment_ad(투자 광고): 청약 · 투자 · 주주 · 증권 · 수익 배분처럼 증권 취득을 권하거나 투자 조건을 알린다. 준법 심사와 위험 고지를 붙여야 게시할 수 있다.\n")
	b.WriteString("- rejected(반려): 수익률 수치를 기대 · 약속처럼 쓰거나, 원금 · 수익 보장, 손실 없음처럼 오인을 부르는 표현. 원금 비보장 상품이라 게시할 수 없다.\n")
	b.WriteString("- 애매하면 더 엄한 쪽을 고른다. 까닭에는 문구 속 어느 표현 때문인지 적는다. 문구에 없는 숫자를 쓰지 않는다.\n\n")
	b.WriteString(in.Event.block())
	b.WriteString("<문구>\n코드: " + in.Code + "\n형식: " + in.Format + "\n내용: " + in.Text + "\n</문구>")
	return b.String()
}

func promoCheck(in PromoInput) func(*PromoOutput) error {
	allowed := numberSet(in.Text, in.Format, in.Event.block())
	return func(o *PromoOutput) error {
		if !o.Category.Valid() {
			return errors.New("분류 값이 틀림")
		}
		o.Reason = strings.TrimSpace(o.Reason)
		n := utf8.RuneCountInString(o.Reason)
		if n < 10 || n > 300 || !numbersAllowed(o.Reason, allowed) {
			return errors.New("까닭 문장 검사 실패")
		}
		o.Suggestion = strings.TrimSpace(o.Suggestion)
		if o.Category != promo.Rejected || !sentenceOK(o.Suggestion, 5, 80, allowed) || promo.Classify(o.Suggestion, "").Category != promo.EventPromo {
			o.Suggestion = "" // 고쳐 쓴 문구는 반려일 때만, 그 자체가 행사 홍보여야 한다
		}
		return nil
	}
}

// PromoFallback 은 규칙 분류다(대체 응답).
func PromoFallback(in PromoInput) PromoOutput {
	r := promo.Classify(in.Text, in.Format)
	return PromoOutput{Category: r.Category, Reason: promo.Reason(r)}
}

func promoSpec(in PromoInput) Spec[PromoOutput] {
	return Spec[PromoOutput]{Task: promoTask, Prompt: promoPrompt(in), Check: promoCheck(in),
		Fallback: func() PromoOutput { return PromoFallback(in) }}
}

// ClassifyPromo 는 홍보 문구를 분류한다(캐시 → Claude → 대체 응답).
func ClassifyPromo(ctx context.Context, s *Service, c Caller, in PromoInput) (PromoOutput, Meta, *Limit, error) {
	return Run(ctx, s, c, promoSpec(in))
}
