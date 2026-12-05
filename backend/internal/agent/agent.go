// Package agent 는 STAR Agent — Claude 호출 · 프롬프트 · 응답 캐시 · 대체 응답이다.
//
// 지키는 것:
//   - 점수 · 금액 · 비율은 만들지 않는다(그건 internal/score). LLM 은 문장만 쓴다.
//   - 캐시를 먼저 본다. 같은 입력(캐시 키)으로 다시 부르지 않는다. 같은 입력이 날아가는 중이면 기다린다.
//   - 하루 호출 상한(계정 · 전체)을 넘으면 부르지 않고 규칙 기반 대체 응답을 준다(호출한 쪽이 429).
//     상한이 0 이면 그 상한은 없다(D-20, 2026-12-05 — 기본값).
//   - 실패하면 한 번 재시도하고, 그래도 안 되면 규칙 기반 대체 응답.
//   - 요청마다 호출 수 · 토큰 수를 기록한다. API 키는 어떤 로그 · 오류 · 기록에도 싣지 않는다.
package agent

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"time"
)

// Source 는 응답이 어디서 왔는지다(api.md §6.1).
type Source string

// 응답 출처.
const (
	SourceLive     Source = "live"     // 이번 요청에서 Claude 를 불렀다
	SourceCache    Source = "cache"    // 같은 입력의 이전 응답(DB 캐시)
	SourceFallback Source = "fallback" // 규칙 기반 대체 응답
)

// 대체 응답 까닭(fallbackReason) · 호출 기록의 outcome.
const (
	ReasonUnconfigured  = "unconfigured"   // 키 없음
	ReasonCacheOnly     = "cache_only"     // 캐시 전용 모드(BUSTAR_AI_CACHE_ONLY)
	ReasonLimitUser     = "limit_user"     // 계정 하루 상한
	ReasonLimitGlobal   = "limit_global"   // 전체 하루 상한
	ReasonTimeout       = "timeout"        // 시간 초과
	ReasonUpstream      = "upstream_error" // Anthropic 오류 · 네트워크
	ReasonInvalidOutput = "invalid_output" // 스키마 · 내용 검사 실패, 잘린 응답
	ReasonRefusal       = "refusal"        // 모델이 거절
	ReasonNotGenerated  = "not_generated"  // GET(캐시만 읽기)에서 아직 만든 적 없음

	outcomeOK       = "ok"        // 실제 호출 성공
	outcomeCacheHit = "cache_hit" // 캐시 적중
	outcomeShared   = "shared"    // 같은 입력의 진행 중 호출을 기다려 받음
)

// Task 는 STAR Agent 의 일 하나(프롬프트 · 스키마 · 판)다. 프롬프트나 스키마를 바꾸면 PromptVersion 을 올린다
// (캐시 키가 바뀐다).
type Task struct {
	Name          string
	PromptVersion string
	System        string
	Schema        json.RawMessage // output_config.format 의 JSON 스키마(모든 object 에 additionalProperties:false)
	MaxTokens     int             // 생각 + 답 합계 상한
	Effort        string          // 비면 서비스 기본값
	CallTimeout   time.Duration   // 시도 한 번의 시간 제한(0 이면 서비스 기본값). 재시도 포함 상한은 서비스 값
}

// Usage 는 토큰 수다.
type Usage struct {
	InputTokens  int `json:"inputTokens"`
	OutputTokens int `json:"outputTokens"`
}

// Meta 는 응답에 싣는 STAR Agent 정보다(api.md §6.1 `agent`).
type Meta struct {
	Source         Source    `json:"source"`
	FallbackReason string    `json:"fallbackReason,omitempty"`
	Task           string    `json:"task"`
	Model          string    `json:"model"` // 대체 응답이면 "rules"
	PromptVersion  string    `json:"promptVersion"`
	GeneratedAt    time.Time `json:"generatedAt"` // 이 내용이 만들어진 때(캐시면 처음 만든 때)
	LatencyMs      int64     `json:"latencyMs"`   // 이번 요청의 서버 처리 시간
	Usage          Usage     `json:"usage"`       // live: 이번 호출(재시도 포함), cache: 처음 만든 호출, fallback: 0
}

// Limit 은 하루 상한에 닿았다는 정보다(호출한 쪽이 429 AI_LIMIT_REACHED 로 돌려준다).
type Limit struct {
	Scope   string    `json:"scope"` // user · global
	Limit   int       `json:"limit"`
	Used    int       `json:"used"`
	ResetAt time.Time `json:"resetAt"`
}

// Caller 는 부른 사람이다(기록용).
type Caller struct {
	UserID    string
	RequestID string
}

// Spec 은 일 하나를 부르는 데 필요한 것이다.
type Spec[T any] struct {
	Task     Task
	Prompt   string         // user 메시지(입력을 담은 글). 캐시 키에 들어간다
	Check    func(*T) error // 구조 검증 뒤 내용 검사(nil 가능)
	Fallback func() T       // 규칙 기반 대체 응답
}

// Run 은 spec 을 부른다: 캐시 → 상한 → Claude(재시도 1회) → 대체 응답. 결과는 늘 T 를 채운다.
// Limit 이 nil 이 아니면 하루 상한에 닿아 대체 응답을 준 것이다. error 는 DB 오류 등 응답을 만들 수 없을 때만.
func Run[T any](ctx context.Context, s *Service, caller Caller, spec Spec[T]) (T, Meta, *Limit, error) {
	validate := func(raw []byte) ([]byte, error) {
		v, err := decodeStrict[T](raw)
		if err != nil {
			return nil, err
		}
		if spec.Check != nil {
			if err := spec.Check(&v); err != nil {
				return nil, err
			}
		}
		return json.Marshal(v)
	}
	res, err := s.run(ctx, caller, request{task: spec.Task, prompt: spec.Prompt, validate: validate})
	if err != nil {
		var zero T
		return zero, Meta{}, nil, err
	}
	if res.Meta.Source == SourceFallback {
		return spec.Fallback(), res.Meta, res.Limit, nil
	}
	out, err := decodeStrict[T](res.Output)
	if err != nil { // 검증을 통과한 JSON 이라 일어나지 않는다
		return spec.Fallback(), res.Meta, nil, nil
	}
	return out, res.Meta, nil, nil
}

// Peek 은 캐시만 읽는다 — LLM 을 부르지 않는다(GET 주소용). 캐시가 없으면 대체 응답(not_generated).
func Peek[T any](ctx context.Context, s *Service, spec Spec[T]) (T, Meta, error) {
	validate := func(raw []byte) ([]byte, error) {
		v, err := decodeStrict[T](raw)
		if err != nil {
			return nil, err
		}
		if spec.Check != nil {
			if err := spec.Check(&v); err != nil {
				return nil, err
			}
		}
		return json.Marshal(v)
	}
	res, err := s.peek(ctx, request{task: spec.Task, prompt: spec.Prompt, validate: validate})
	if err != nil {
		var zero T
		return zero, Meta{}, err
	}
	if res.Meta.Source == SourceFallback {
		return spec.Fallback(), res.Meta, nil
	}
	out, err := decodeStrict[T](res.Output)
	if err != nil {
		return spec.Fallback(), res.Meta, nil
	}
	return out, res.Meta, nil
}

func decodeStrict[T any](raw []byte) (T, error) {
	var v T
	dec := json.NewDecoder(bytes.NewReader(raw))
	dec.DisallowUnknownFields()
	if err := dec.Decode(&v); err != nil {
		return v, err
	}
	if dec.More() {
		return v, errors.New("JSON 뒤에 다른 값이 있다")
	}
	return v, nil
}

// KST 는 하루 상한의 날짜 기준(한국 시각)이다.
var KST = time.FixedZone("KST", 9*60*60)

// DayStart 는 t 가 속한 KST 날짜의 0시다.
func DayStart(t time.Time) time.Time {
	k := t.In(KST)
	return time.Date(k.Year(), k.Month(), k.Day(), 0, 0, 0, 0, KST)
}
