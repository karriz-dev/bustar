package agent

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"log/slog"
	"strconv"
	"sync"
	"time"
)

// CacheEntry 는 캐시 한 줄(입력 해시 → 검증된 응답)이다.
type CacheEntry struct {
	Key           string
	Task          string
	PromptVersion string
	Model         string
	Output        json.RawMessage
	InputTokens   int
	OutputTokens  int
	LatencyMs     int64
	CreatedBy     string
	CreatedAt     time.Time
}

// CallRecord 는 요청 한 번의 기록이다(덧붙이기만). Attempts = 실제 Anthropic 호출 수(재시도 포함).
type CallRecord struct {
	Task         string
	CacheKey     string
	UserID       string
	Source       Source
	Outcome      string
	Model        string
	Attempts     int
	InputTokens  int
	OutputTokens int
	LatencyMs    int64
	HTTPStatus   int
	RequestID    string
	CreatedAt    time.Time
}

// Store 는 캐시 · 호출 기록 저장소다(internal/store 가 PG 로 구현한다).
type Store interface {
	CacheGet(ctx context.Context, key string) (*CacheEntry, error) // 없으면 nil, nil
	CachePut(ctx context.Context, e CacheEntry) error              // 이미 있으면 그대로 둔다
	RecordCall(ctx context.Context, r CallRecord) error
	AttemptsSince(ctx context.Context, since time.Time, userID string) (global, user int, err error)
}

// Config 는 서비스 설정이다(키는 Completer 안에만 있다).
type Config struct {
	Model        string
	Effort       string
	UserDaily    int // 0 이하 = 상한 없음(D-20)
	GlobalDaily  int // 0 이하 = 상한 없음(D-20)
	CallTimeout  time.Duration
	TotalTimeout time.Duration
	CacheOnly    bool
}

// Service 는 STAR Agent 호출을 맡는다. 한 프로세스(컨테이너 하나) 기준이다.
type Service struct {
	cfg   Config
	llm   Completer // nil 이면 키 없음 → 늘 대체 응답
	store Store
	log   *slog.Logger
	now   func() time.Time
	sleep func(context.Context, time.Duration)

	mu            sync.Mutex
	pendingGlobal int
	pendingUser   map[string]int
	flights       map[string]*flight
}

type flight struct {
	done   chan struct{}
	ok     bool
	res    result
	reason string
}

type request struct {
	task     Task
	prompt   string
	validate func([]byte) ([]byte, error)
}

type result struct {
	Output json.RawMessage
	Meta   Meta
	Limit  *Limit
}

// New 는 서비스를 만든다. llm 이 nil 이면 키가 없는 것으로 본다.
func New(cfg Config, llm Completer, st Store, log *slog.Logger) *Service {
	if cfg.CallTimeout <= 0 {
		cfg.CallTimeout = 40 * time.Second
	}
	if cfg.TotalTimeout <= 0 {
		cfg.TotalTimeout = 75 * time.Second
	}
	if cfg.Effort == "" {
		cfg.Effort = "low"
	}
	return &Service{
		cfg: cfg, llm: llm, store: st, log: log, now: time.Now,
		sleep:       sleepCtx,
		pendingUser: map[string]int{}, flights: map[string]*flight{},
	}
}

func sleepCtx(ctx context.Context, d time.Duration) {
	t := time.NewTimer(d)
	defer t.Stop()
	select {
	case <-ctx.Done():
	case <-t.C:
	}
}

// Configured 는 키가 있는가.
func (s *Service) Configured() bool { return s.llm != nil }

// Model 은 쓰는 모델 ID 다.
func (s *Service) Model() string { return s.cfg.Model }

// Limits 는 하루 상한(계정 · 전체)이다. 0 = 상한 없음.
func (s *Service) Limits() (user, global int) { return s.cfg.UserDaily, s.cfg.GlobalDaily }

// CacheOnly 는 캐시 전용 모드인가.
func (s *Service) CacheOnly() bool { return s.cfg.CacheOnly }

func (s *Service) effort(t Task) string {
	if t.Effort != "" {
		return t.Effort
	}
	return s.cfg.Effort
}

// CacheKey 는 같은 입력인지 가리는 해시다: 모델 · effort · 일 이름 · 프롬프트 판 · 시스템 글 · 스키마 ·
// 토큰 상한 · 사용자 글. 길이를 앞에 붙여 이어 붙임이 모호하지 않게 한다.
func CacheKey(model, effort string, t Task, prompt string) string {
	h := sha256.New()
	for _, p := range []string{"bustar-agent/v1", model, effort, t.Name, t.PromptVersion, t.System, string(t.Schema),
		strconv.Itoa(t.MaxTokens), prompt} {
		fmt.Fprintf(h, "%d:%s\n", len(p), p)
	}
	return hex.EncodeToString(h.Sum(nil))
}

func (s *Service) run(ctx context.Context, c Caller, r request) (result, error) {
	start := s.now()
	key := CacheKey(s.cfg.Model, s.effort(r.task), r.task, r.prompt)
	rec := CallRecord{Task: r.task.Name, CacheKey: key, UserID: c.UserID, Model: s.cfg.Model, RequestID: c.RequestID}
	reserved := 0
	finish := func(res result) (result, error) {
		res.Meta.LatencyMs = s.now().Sub(start).Milliseconds()
		rec.Source, rec.LatencyMs, rec.CreatedAt = res.Meta.Source, res.Meta.LatencyMs, s.now().UTC()
		// 기록은 응답과 무관하게 남긴다(요청이 끊겨도). 실패하면 로그만.
		if err := s.store.RecordCall(context.WithoutCancel(ctx), rec); err != nil {
			s.log.Error("ai: 호출 기록 실패", "requestId", c.RequestID, "error", err.Error())
		}
		if reserved > 0 {
			s.release(c.UserID, reserved)
		}
		s.log.Info("ai call", "requestId", c.RequestID, "task", rec.Task, "source", string(rec.Source), "outcome", rec.Outcome,
			"attempts", rec.Attempts, "inputTokens", rec.InputTokens, "outputTokens", rec.OutputTokens,
			"httpStatus", rec.HTTPStatus, "ms", rec.LatencyMs, "model", rec.Model)
		return res, nil
	}

	// 1. 캐시.
	if res, ok, err := s.fromCache(ctx, key, r); err != nil {
		return result{}, err
	} else if ok {
		rec.Outcome = outcomeCacheHit
		return finish(res)
	}
	// 2. 키 없음 · 캐시 전용.
	if s.llm == nil {
		rec.Outcome = ReasonUnconfigured
		return finish(s.fallback(r, ReasonUnconfigured))
	}
	if s.cfg.CacheOnly {
		rec.Outcome = ReasonCacheOnly
		return finish(s.fallback(r, ReasonCacheOnly))
	}
	// 3. 같은 입력이 날아가는 중이면 기다린다(같은 입력으로 두 번 부르지 않는다).
	s.mu.Lock()
	if f, ok := s.flights[key]; ok {
		s.mu.Unlock()
		select {
		case <-f.done:
		case <-ctx.Done():
			return result{}, ctx.Err()
		}
		if f.ok {
			rec.Outcome = outcomeShared
			res := f.res // 이번 요청은 부르지 않았다 — 캐시와 같게 본다(usage 는 처음 만든 호출)
			res.Meta.Source = SourceCache
			return finish(res)
		}
		rec.Outcome = f.reason
		return finish(s.fallback(r, f.reason))
	}
	// 4. 하루 상한(첫 시도 몫을 잡아 둔다).
	lim, err := s.reserveLocked(ctx, c.UserID)
	if err != nil {
		s.mu.Unlock()
		return result{}, err
	}
	if lim != nil {
		s.mu.Unlock()
		rec.Outcome = ReasonLimitUser
		if lim.Scope == "global" {
			rec.Outcome = ReasonLimitGlobal
		}
		res := s.fallback(r, rec.Outcome)
		res.Limit = lim
		return finish(res)
	}
	reserved = 1
	f := &flight{done: make(chan struct{})}
	s.flights[key] = f
	s.mu.Unlock()
	defer func() {
		s.mu.Lock()
		delete(s.flights, key)
		s.mu.Unlock()
		close(f.done)
	}()

	// 5. 실제 호출(실패하면 한 번 더).
	tctx, cancel := context.WithTimeout(ctx, s.cfg.TotalTimeout)
	defer cancel()
	reason := ReasonUpstream
	for attempt := 1; attempt <= 2; attempt++ {
		if attempt == 2 {
			if dl, ok := tctx.Deadline(); ok && time.Until(dl) < 10*time.Second {
				break // 다시 부를 시간이 없다
			}
			s.mu.Lock()
			lim, err := s.reserveLocked(ctx, c.UserID)
			s.mu.Unlock()
			if err != nil || lim != nil {
				break // 재시도 몫이 없다 — 첫 실패 까닭으로 대체 응답
			}
			reserved++
		}
		rec.Attempts++
		callTimeout := s.cfg.CallTimeout
		if r.task.CallTimeout > 0 {
			callTimeout = r.task.CallTimeout
		}
		actx, acancel := context.WithTimeout(tctx, callTimeout)
		t0 := s.now()
		out, err := s.llm.Complete(actx, CompletionRequest{
			Model: s.cfg.Model, System: r.task.System, Prompt: r.prompt, Schema: r.task.Schema,
			MaxTokens: r.task.MaxTokens, Effort: s.effort(r.task),
		})
		acancel()
		rec.InputTokens += out.InputTokens
		rec.OutputTokens += out.OutputTokens
		if out.HTTPStatus != 0 {
			rec.HTTPStatus = out.HTTPStatus
		}
		if err != nil {
			var retry bool
			var wait time.Duration
			reason, retry, wait = classify(err)
			s.log.Warn("ai: 호출 실패", "requestId", c.RequestID, "task", r.task.Name, "attempt", attempt,
				"reason", reason, "error", err.Error())
			if !retry {
				break
			}
			s.sleep(tctx, wait)
			continue
		}
		if out.StopReason == "refusal" {
			reason = ReasonRefusal
			break
		}
		if out.StopReason == "max_tokens" {
			reason = ReasonInvalidOutput // JSON 이 잘렸다 — 같은 상한으로 다시 불러도 같다
			s.log.Warn("ai: 토큰 상한에 닿음", "requestId", c.RequestID, "task", r.task.Name, "maxTokens", r.task.MaxTokens)
			break
		}
		canon, verr := r.validate([]byte(out.Text))
		if verr != nil {
			reason = ReasonInvalidOutput
			s.log.Warn("ai: 응답 검증 실패", "requestId", c.RequestID, "task", r.task.Name, "attempt", attempt,
				"stopReason", out.StopReason, "error", verr.Error())
			continue
		}
		now := s.now().UTC()
		entry := CacheEntry{Key: key, Task: r.task.Name, PromptVersion: r.task.PromptVersion, Model: s.cfg.Model,
			Output: canon, InputTokens: out.InputTokens, OutputTokens: out.OutputTokens,
			LatencyMs: s.now().Sub(t0).Milliseconds(), CreatedBy: c.UserID, CreatedAt: now}
		if err := s.store.CachePut(context.WithoutCancel(ctx), entry); err != nil {
			s.log.Error("ai: 캐시 저장 실패", "requestId", c.RequestID, "error", err.Error())
		}
		rec.Outcome = outcomeOK
		res := result{Output: canon, Meta: Meta{Source: SourceLive, Task: r.task.Name, Model: s.cfg.Model,
			PromptVersion: r.task.PromptVersion, GeneratedAt: now,
			Usage: Usage{InputTokens: rec.InputTokens, OutputTokens: rec.OutputTokens}}}
		f.ok, f.res = true, res
		return finish(res)
	}
	rec.Outcome, f.reason = reason, reason
	return finish(s.fallback(r, reason))
}

// peek 은 캐시만 본다(부르지 않고 기록도 남기지 않는다). 없으면 대체 응답(fallbackReason: not_generated).
// GET 주소가 쓴다 — LLM 을 부르지 않는 읽기.
func (s *Service) peek(ctx context.Context, r request) (result, error) {
	start := s.now()
	key := CacheKey(s.cfg.Model, s.effort(r.task), r.task, r.prompt)
	res, ok, err := s.fromCache(ctx, key, r)
	if err != nil {
		return result{}, err
	}
	if !ok {
		res = s.fallback(r, ReasonNotGenerated)
	}
	res.Meta.LatencyMs = s.now().Sub(start).Milliseconds()
	return res, nil
}

func (s *Service) fromCache(ctx context.Context, key string, r request) (result, bool, error) {
	e, err := s.store.CacheGet(ctx, key)
	if err != nil || e == nil {
		return result{}, false, err
	}
	canon, err := r.validate(e.Output)
	if err != nil { // 검사 규칙이 바뀌었다 — PromptVersion 을 올려야 할 일. 캐시를 쓰지 않는다.
		s.log.Warn("ai: 캐시 응답이 검사를 통과하지 못함", "task", r.task.Name, "error", err.Error())
		return result{}, false, nil
	}
	return result{Output: canon, Meta: Meta{Source: SourceCache, Task: e.Task, Model: e.Model,
		PromptVersion: e.PromptVersion, GeneratedAt: e.CreatedAt.UTC(),
		Usage: Usage{InputTokens: e.InputTokens, OutputTokens: e.OutputTokens}}}, true, nil
}

func (s *Service) fallback(r request, reason string) result {
	return result{Meta: Meta{Source: SourceFallback, FallbackReason: reason, Task: r.task.Name, Model: "rules",
		PromptVersion: r.task.PromptVersion, GeneratedAt: s.now().UTC()}}
}

// reserveLocked 는 하루 상한을 보고 시도 한 번 몫을 잡는다. s.mu 를 잡은 채로 부른다.
// 기록이 아직 DB 에 없는 진행 중 몫(pending)도 함께 센다. 상한이 0 이하면 그 상한은 없다(D-20) —
// 둘 다 없으면 DB 를 읽지 않는다.
func (s *Service) reserveLocked(ctx context.Context, userID string) (*Limit, error) {
	if s.cfg.UserDaily > 0 || s.cfg.GlobalDaily > 0 {
		day := DayStart(s.now())
		g, u, err := s.store.AttemptsSince(ctx, day.UTC(), userID)
		if err != nil {
			return nil, err
		}
		g += s.pendingGlobal
		u += s.pendingUser[userID]
		reset := day.Add(24 * time.Hour).UTC()
		if s.cfg.UserDaily > 0 && u >= s.cfg.UserDaily {
			return &Limit{Scope: "user", Limit: s.cfg.UserDaily, Used: u, ResetAt: reset}, nil
		}
		if s.cfg.GlobalDaily > 0 && g >= s.cfg.GlobalDaily {
			return &Limit{Scope: "global", Limit: s.cfg.GlobalDaily, Used: g, ResetAt: reset}, nil
		}
	}
	s.pendingGlobal++
	s.pendingUser[userID]++
	return nil, nil
}

func (s *Service) release(userID string, n int) {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.pendingGlobal -= n
	if s.pendingUser[userID] -= n; s.pendingUser[userID] <= 0 {
		delete(s.pendingUser, userID)
	}
}

// classify 는 호출 오류를 (까닭, 다시 부를지, 기다릴 시간)으로 나눈다.
func classify(err error) (string, bool, time.Duration) {
	var ue *UpstreamError
	switch {
	case errors.Is(err, context.DeadlineExceeded), errors.Is(err, errIdle):
		return ReasonTimeout, true, 0
	case errors.As(err, &ue):
		wait := 500 * time.Millisecond
		if ue.RetryAfter > 0 {
			if ue.RetryAfter > 5*time.Second {
				return ReasonUpstream, false, 0 // 오래 기다리라면 대체 응답
			}
			wait = ue.RetryAfter
		}
		return ReasonUpstream, ue.Retryable(), wait
	case errors.Is(err, errNetwork), errors.Is(err, errTruncated):
		return ReasonUpstream, true, 500 * time.Millisecond
	}
	return ReasonUpstream, false, 0
}
