package agent

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync"
	"sync/atomic"
	"testing"
	"time"
)

// ── 가짜 저장소 · 가짜 LLM ───────────────────────────────

type memStore struct {
	mu    sync.Mutex
	cache map[string]CacheEntry
	calls []CallRecord
}

func newMemStore() *memStore { return &memStore{cache: map[string]CacheEntry{}} }

func (m *memStore) CacheGet(_ context.Context, key string) (*CacheEntry, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	if e, ok := m.cache[key]; ok {
		return &e, nil
	}
	return nil, nil
}

func (m *memStore) CachePut(_ context.Context, e CacheEntry) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	if _, ok := m.cache[e.Key]; !ok {
		m.cache[e.Key] = e
	}
	return nil
}

func (m *memStore) RecordCall(_ context.Context, r CallRecord) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	m.calls = append(m.calls, r)
	return nil
}

func (m *memStore) AttemptsSince(_ context.Context, since time.Time, userID string) (int, int, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	g, u := 0, 0
	for _, c := range m.calls {
		if c.CreatedAt.Before(since) {
			continue
		}
		g += c.Attempts
		if c.UserID == userID {
			u += c.Attempts
		}
	}
	return g, u, nil
}

func (m *memStore) records() []CallRecord {
	m.mu.Lock()
	defer m.mu.Unlock()
	return append([]CallRecord{}, m.calls...)
}

type fakeLLM struct {
	calls atomic.Int32
	fn    func(n int, req CompletionRequest) (Completion, error)
}

func (f *fakeLLM) Complete(_ context.Context, req CompletionRequest) (Completion, error) {
	n := int(f.calls.Add(1))
	return f.fn(n, req)
}

func okJSON(sentence string) Completion {
	b, _ := json.Marshal(ProbeOutput{Sentence: sentence, Keywords: []string{"축제", "광안리"}})
	return Completion{Text: string(b), StopReason: "end_turn", InputTokens: 300, OutputTokens: 40, HTTPStatus: 200}
}

func quietLog() *slog.Logger { return slog.New(slog.NewTextHandler(io.Discard, nil)) }

func testService(llm Completer, st Store, mod func(*Config)) *Service {
	cfg := Config{Model: "claude-sonnet-5-5", Effort: "low", UserDaily: 20, GlobalDaily: 50,
		CallTimeout: 2 * time.Second, TotalTimeout: 30 * time.Second}
	if mod != nil {
		mod(&cfg)
	}
	s := New(cfg, llm, st, quietLog())
	s.sleep = func(context.Context, time.Duration) {}
	return s
}

var wave = ProbeInput{Code: "WAVE-27", Name: "광안리 썸머 웨이브 페스티벌 2027", SceneName: "축제",
	VenueName: "광안리 해변 특설무대", Summary: "해변 음악 페스티벌 2일. 가상 데이터."}

func caller(u string) Caller { return Caller{UserID: u, RequestID: "rid-" + u} }

// ── 서비스 ───────────────────────────────────────────────

// 같은 입력이면 두 번째는 캐시이고, LLM 은 한 번만 불린다. 호출 수 · 토큰이 기록된다.
func TestLiveThenCache(t *testing.T) {
	st := newMemStore()
	llm := &fakeLLM{fn: func(int, CompletionRequest) (Completion, error) { return okJSON("해변 음악 축제입니다."), nil }}
	s := testService(llm, st, nil)
	ctx := context.Background()

	out, meta, lim, err := Probe(ctx, s, caller("u1"), wave)
	if err != nil || lim != nil || meta.Source != SourceLive || out.Sentence != "해변 음악 축제입니다." {
		t.Fatalf("첫 호출 = %+v %+v %v %v", out, meta, lim, err)
	}
	if meta.Usage.InputTokens != 300 || meta.Usage.OutputTokens != 40 || meta.Model != "claude-sonnet-5-5" {
		t.Errorf("meta = %+v", meta)
	}
	out2, meta2, _, err := Probe(ctx, s, caller("u2"), wave)
	if err != nil || meta2.Source != SourceCache || out2.Sentence != out.Sentence {
		t.Fatalf("둘째 호출 = %+v %+v %v", out2, meta2, err)
	}
	if !meta2.GeneratedAt.Equal(meta.GeneratedAt) || meta2.Usage != meta.Usage {
		t.Errorf("캐시 meta 는 처음 만든 호출의 것: %+v vs %+v", meta2, meta)
	}
	if n := llm.calls.Load(); n != 1 {
		t.Errorf("LLM 호출 %d번, want 1", n)
	}
	recs := st.records()
	if len(recs) != 2 || recs[0].Outcome != "ok" || recs[0].Attempts != 1 || recs[0].InputTokens != 300 ||
		recs[1].Outcome != "cache_hit" || recs[1].Attempts != 0 || recs[1].Source != SourceCache {
		t.Errorf("기록 = %+v", recs)
	}
	if len(st.cache) != 1 {
		t.Errorf("캐시 %d줄", len(st.cache))
	}
	// 입력이 바뀌면 새 키.
	other := wave
	other.Summary = "다른 소개."
	if _, m, _, _ := Probe(ctx, s, caller("u1"), other); m.Source != SourceLive || llm.calls.Load() != 2 {
		t.Errorf("다른 입력 = %+v", m)
	}
}

func TestUnconfiguredAndCacheOnly(t *testing.T) {
	st := newMemStore()
	s := testService(nil, st, nil)
	out, meta, lim, err := Probe(context.Background(), s, caller("u1"), wave)
	if err != nil || lim != nil || meta.Source != SourceFallback || meta.FallbackReason != ReasonUnconfigured || meta.Model != "rules" {
		t.Fatalf("키 없음 = %+v %v", meta, err)
	}
	if out.Sentence != "해변 음악 페스티벌 2일." || len(out.Keywords) != 2 {
		t.Errorf("대체 응답 = %+v", out)
	}
	if r := st.records(); len(r) != 1 || r[0].Attempts != 0 || r[0].Source != SourceFallback {
		t.Errorf("기록 = %+v", r)
	}

	// 캐시 전용: 캐시가 있으면 캐시, 없으면 대체 응답 — 실제 호출은 없다.
	llm := &fakeLLM{fn: func(int, CompletionRequest) (Completion, error) { return okJSON("x"), nil }}
	live := testService(llm, st, nil)
	if _, m, _, _ := Probe(context.Background(), live, caller("u1"), wave); m.Source != SourceLive {
		t.Fatal(m)
	}
	co := testService(llm, st, func(c *Config) { c.CacheOnly = true })
	if _, m, _, _ := Probe(context.Background(), co, caller("u1"), wave); m.Source != SourceCache {
		t.Errorf("캐시 전용 적중 = %+v", m)
	}
	other := wave
	other.Code = "X"
	if _, m, _, _ := Probe(context.Background(), co, caller("u1"), other); m.Source != SourceFallback || m.FallbackReason != ReasonCacheOnly {
		t.Errorf("캐시 전용 빗나감 = %+v", m)
	}
	if llm.calls.Load() != 1 {
		t.Errorf("LLM 호출 %d", llm.calls.Load())
	}
}

func TestRetryThenSuccess(t *testing.T) {
	st := newMemStore()
	llm := &fakeLLM{fn: func(n int, _ CompletionRequest) (Completion, error) {
		if n == 1 {
			return Completion{HTTPStatus: 529}, &UpstreamError{Status: 529, Type: "overloaded_error"}
		}
		return okJSON("두 번째에 됨."), nil
	}}
	s := testService(llm, st, nil)
	out, meta, _, err := Probe(context.Background(), s, caller("u1"), wave)
	if err != nil || meta.Source != SourceLive || out.Sentence != "두 번째에 됨." {
		t.Fatalf("%+v %+v %v", out, meta, err)
	}
	if r := st.records(); len(r) != 1 || r[0].Attempts != 2 || r[0].Outcome != "ok" {
		t.Errorf("기록 = %+v", r)
	}
}

func TestInvalidOutputFallsBack(t *testing.T) {
	cases := []struct {
		name    string
		comp    Completion
		err     error
		reason  string
		retries int32
	}{
		{"스키마 위반", Completion{Text: `{"sentence":"x","keywords":["a"],"extra":1}`, StopReason: "end_turn"}, nil, ReasonInvalidOutput, 2},
		{"빈 문장", Completion{Text: `{"sentence":"","keywords":["a"]}`, StopReason: "end_turn"}, nil, ReasonInvalidOutput, 2},
		{"JSON 아님", Completion{Text: `안녕하세요`, StopReason: "end_turn"}, nil, ReasonInvalidOutput, 2},
		{"잘림", Completion{Text: `{"sentence":"x`, StopReason: "max_tokens"}, nil, ReasonInvalidOutput, 1},
		{"거절", Completion{Text: ``, StopReason: "refusal"}, nil, ReasonRefusal, 1},
		{"인증 오류", Completion{HTTPStatus: 401}, &UpstreamError{Status: 401, Type: "authentication_error"}, ReasonUpstream, 1},
		{"시간 초과", Completion{}, context.DeadlineExceeded, ReasonTimeout, 2},
		{"스트림 대기 초과", Completion{}, errIdle, ReasonTimeout, 2},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			st := newMemStore()
			llm := &fakeLLM{fn: func(int, CompletionRequest) (Completion, error) { return c.comp, c.err }}
			s := testService(llm, st, nil)
			out, meta, lim, err := Probe(context.Background(), s, caller("u1"), wave)
			if err != nil || lim != nil || meta.Source != SourceFallback || meta.FallbackReason != c.reason {
				t.Fatalf("%+v %v", meta, err)
			}
			if out.Sentence == "" {
				t.Error("대체 응답이 비었다")
			}
			if llm.calls.Load() != c.retries {
				t.Errorf("시도 %d, want %d", llm.calls.Load(), c.retries)
			}
			if len(st.cache) != 0 {
				t.Error("실패한 응답이 캐시에 들어갔다")
			}
			if r := st.records(); len(r) != 1 || r[0].Attempts != int(c.retries) || r[0].Outcome != c.reason {
				t.Errorf("기록 = %+v", r)
			}
		})
	}
}

func TestDailyLimits(t *testing.T) {
	st := newMemStore()
	llm := &fakeLLM{fn: func(n int, _ CompletionRequest) (Completion, error) { return okJSON(fmt.Sprintf("문장 %d.", n)), nil }}
	s := testService(llm, st, func(c *Config) { c.UserDaily, c.GlobalDaily = 2, 3 })
	ctx := context.Background()
	in := func(i int) ProbeInput { p := wave; p.Code = fmt.Sprintf("E-%d", i); return p }

	for i := range 2 {
		if _, m, lim, _ := Probe(ctx, s, caller("a"), in(i)); m.Source != SourceLive || lim != nil {
			t.Fatalf("a %d = %+v %v", i, m, lim)
		}
	}
	// a 는 계정 상한(2).
	_, m, lim, err := Probe(ctx, s, caller("a"), in(9))
	if err != nil || lim == nil || lim.Scope != "user" || lim.Limit != 2 || lim.Used != 2 || m.FallbackReason != ReasonLimitUser {
		t.Fatalf("계정 상한 = %+v %+v %v", m, lim, err)
	}
	if !lim.ResetAt.Equal(DayStart(time.Now()).Add(24*time.Hour)) || lim.ResetAt.In(KST).Hour() != 0 {
		t.Errorf("resetAt = %v", lim.ResetAt)
	}
	// 캐시 적중은 상한과 무관.
	if _, m, lim, _ := Probe(ctx, s, caller("a"), in(0)); m.Source != SourceCache || lim != nil {
		t.Errorf("상한 뒤 캐시 = %+v %v", m, lim)
	}
	// b 는 한 번 되고(전체 3), 그다음 전체 상한.
	if _, m, _, _ := Probe(ctx, s, caller("b"), in(3)); m.Source != SourceLive {
		t.Fatalf("b = %+v", m)
	}
	_, m, lim, _ = Probe(ctx, s, caller("b"), in(4))
	if lim == nil || lim.Scope != "global" || m.FallbackReason != ReasonLimitGlobal {
		t.Errorf("전체 상한 = %+v %+v", m, lim)
	}
	if llm.calls.Load() != 3 {
		t.Errorf("LLM 호출 %d, want 3", llm.calls.Load())
	}
	// 재시도도 상한 안에서만: 남은 몫이 1 이면 재시도하지 않는다.
	st2 := newMemStore()
	fail := &fakeLLM{fn: func(int, CompletionRequest) (Completion, error) {
		return Completion{HTTPStatus: 529}, &UpstreamError{Status: 529, Type: "overloaded_error"}
	}}
	s2 := testService(fail, st2, func(c *Config) { c.UserDaily, c.GlobalDaily = 1, 10 })
	if _, m, lim, _ := Probe(ctx, s2, caller("a"), wave); m.FallbackReason != ReasonUpstream || lim != nil || fail.calls.Load() != 1 {
		t.Errorf("상한 1 재시도 = %+v %v %d", m, lim, fail.calls.Load())
	}
}

// 같은 입력이 동시에 오면 LLM 은 한 번만 불리고 나머지는 그 결과를 받는다.
func TestConcurrentSameInputCallsOnce(t *testing.T) {
	st := newMemStore()
	release := make(chan struct{})
	llm := &fakeLLM{fn: func(int, CompletionRequest) (Completion, error) { <-release; return okJSON("한 번."), nil }}
	s := testService(llm, st, nil)
	var wg sync.WaitGroup
	sources := make([]Source, 6)
	for i := range sources {
		wg.Add(1)
		go func() {
			defer wg.Done()
			_, m, _, _ := Probe(context.Background(), s, caller(fmt.Sprintf("u%d", i)), wave)
			sources[i] = m.Source
		}()
	}
	time.Sleep(100 * time.Millisecond)
	close(release)
	wg.Wait()
	if llm.calls.Load() != 1 {
		t.Fatalf("LLM 호출 %d, want 1", llm.calls.Load())
	}
	live := 0
	for _, src := range sources {
		if src == SourceLive {
			live++
		} else if src != SourceCache {
			t.Errorf("source %s", src)
		}
	}
	if live != 1 {
		t.Errorf("live %d, want 1 (%v)", live, sources)
	}
	attempts := 0
	for _, r := range st.records() {
		attempts += r.Attempts
	}
	if attempts != 1 {
		t.Errorf("기록된 시도 %d, want 1", attempts)
	}
}

func TestCacheKeyAndDay(t *testing.T) {
	t1 := ProbeTask()
	k := CacheKey("m", "low", t1, "p")
	t2 := t1
	t2.PromptVersion = "probe-v2"
	if k == CacheKey("m", "low", t2, "p") || k == CacheKey("m2", "low", t1, "p") || k == CacheKey("m", "high", t1, "p") ||
		k == CacheKey("m", "low", t1, "p2") || k != CacheKey("m", "low", t1, "p") {
		t.Error("캐시 키가 입력 요소를 모두 반영해야 한다")
	}
	// 2026-12-03 15:30 UTC = 12-04 00:30 KST → 그날 0시는 12-03 15:00 UTC.
	d := DayStart(time.Date(2026, 12, 3, 15, 30, 0, 0, time.UTC))
	if !d.UTC().Equal(time.Date(2026, 12, 3, 15, 0, 0, 0, time.UTC)) {
		t.Errorf("DayStart = %v", d.UTC())
	}
}

// ── Anthropic 클라이언트(가짜 서버) ──────────────────────

const testKey = "sk-ant-test-0000-DO-NOT-LEAK-7f3a9c"

func sse(events ...string) string {
	var b strings.Builder
	for _, e := range events {
		var m map[string]any
		_ = json.Unmarshal([]byte(e), &m)
		fmt.Fprintf(&b, "event: %s\ndata: %s\n\n", m["type"], e)
	}
	return b.String()
}

func streamOK(text string) string {
	parts := []string{
		`{"type":"message_start","message":{"id":"msg_1","type":"message","role":"assistant","content":[],"model":"claude-sonnet-5-5","stop_reason":null,"usage":{"input_tokens":410,"cache_read_input_tokens":0,"output_tokens":1}}}`,
		`{"type":"content_block_start","index":0,"content_block":{"type":"thinking","thinking":"","signature":""}}`,
		`{"type":"content_block_delta","index":0,"delta":{"type":"thinking_delta","thinking":"생각 {\"x\":1}"}}`,
		`{"type":"content_block_delta","index":0,"delta":{"type":"signature_delta","signature":"abc"}}`,
		`{"type":"content_block_stop","index":0}`,
		`{"type":"ping"}`,
		`{"type":"content_block_start","index":1,"content_block":{"type":"text","text":""}}`,
	}
	rs := []rune(text)
	half := len(rs) / 2
	for _, chunk := range []string{string(rs[:half]), string(rs[half:])} {
		b, _ := json.Marshal(chunk)
		parts = append(parts, `{"type":"content_block_delta","index":1,"delta":{"type":"text_delta","text":`+string(b)+`}}`)
	}
	parts = append(parts,
		`{"type":"content_block_stop","index":1}`,
		`{"type":"message_delta","delta":{"stop_reason":"end_turn","stop_sequence":null},"usage":{"output_tokens":57}}`,
		`{"type":"message_stop"}`)
	return sse(parts...)
}

func TestAnthropicStream(t *testing.T) {
	want := `{"sentence":"해변 축제.","keywords":["축제"]}`
	var gotBody map[string]any
	var gotHeaders http.Header
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		gotHeaders = r.Header.Clone()
		_ = json.NewDecoder(r.Body).Decode(&gotBody)
		w.Header().Set("content-type", "text/event-stream")
		_, _ = io.WriteString(w, streamOK(want))
	}))
	defer srv.Close()
	a := NewAnthropic(srv.URL, testKey, 2*time.Second)
	out, err := a.Complete(context.Background(), CompletionRequest{Model: "claude-sonnet-5-5", System: "sys", Prompt: "p",
		Schema: ProbeTask().Schema, MaxTokens: 512, Effort: "low"})
	if err != nil {
		t.Fatal(err)
	}
	if out.Text != want || out.StopReason != "end_turn" || out.InputTokens != 410 || out.OutputTokens != 57 || out.HTTPStatus != 200 {
		t.Errorf("결과 = %+v", out)
	}
	if gotHeaders.Get("x-api-key") != testKey || gotHeaders.Get("anthropic-version") != APIVersion {
		t.Error("머리가 틀렸다")
	}
	oc, _ := gotBody["output_config"].(map[string]any)
	f, _ := oc["format"].(map[string]any)
	if gotBody["stream"] != true || gotBody["model"] != "claude-sonnet-5-5" || oc["effort"] != "low" || f["type"] != "json_schema" {
		t.Errorf("본문 = %v", gotBody)
	}
	for _, k := range []string{"temperature", "top_p", "top_k"} {
		if _, has := gotBody[k]; has {
			t.Errorf("%s 를 보내면 안 된다(2026-10-21 판에서 400)", k)
		}
	}
}

func TestAnthropicErrors(t *testing.T) {
	cases := []struct {
		status    int
		body      string
		typ       string
		retryable bool
	}{
		{529, `{"type":"error","error":{"type":"overloaded_error","message":"Overloaded"}}`, "overloaded_error", true},
		{401, `{"type":"error","error":{"type":"authentication_error","message":"invalid x-api-key"}}`, "authentication_error", false},
		{400, `{"type":"error","error":{"type":"invalid_request_error","message":"bad"}}`, "invalid_request_error", false},
		{502, `<html>bad gateway</html>`, "http_502", true},
	}
	for _, c := range cases {
		srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			w.WriteHeader(c.status)
			_, _ = io.WriteString(w, c.body)
		}))
		_, err := NewAnthropic(srv.URL, testKey, time.Second).Complete(context.Background(), CompletionRequest{Model: "m", Prompt: "p", MaxTokens: 10})
		srv.Close()
		var ue *UpstreamError
		if !errors.As(err, &ue) || ue.Status != c.status || ue.Type != c.typ || ue.Retryable() != c.retryable {
			t.Errorf("%d: %v", c.status, err)
		}
		if strings.Contains(err.Error(), "invalid x-api-key") || strings.Contains(err.Error(), testKey) {
			t.Errorf("오류 글에 응답 본문 · 키가 실렸다: %v", err)
		}
	}
}

func TestAnthropicStreamErrors(t *testing.T) {
	// 스트림 안 오류 이벤트.
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		_, _ = io.WriteString(w, sse(`{"type":"message_start","message":{"usage":{"input_tokens":5}}}`,
			`{"type":"error","error":{"type":"overloaded_error","message":"Overloaded"}}`))
	}))
	_, err := NewAnthropic(srv.URL, testKey, time.Second).Complete(context.Background(), CompletionRequest{Model: "m", Prompt: "p", MaxTokens: 10})
	srv.Close()
	var ue *UpstreamError
	if !errors.As(err, &ue) || ue.Type != "overloaded_error" || !ue.Retryable() {
		t.Errorf("스트림 오류 = %v", err)
	}
	// message_stop 없이 끝남.
	srv = httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		_, _ = io.WriteString(w, sse(`{"type":"message_start","message":{"usage":{"input_tokens":5}}}`))
	}))
	_, err = NewAnthropic(srv.URL, testKey, time.Second).Complete(context.Background(), CompletionRequest{Model: "m", Prompt: "p", MaxTokens: 10})
	srv.Close()
	if !errors.Is(err, errTruncated) {
		t.Errorf("잘린 스트림 = %v", err)
	}
	// 이벤트 사이 대기 초과.
	srv = httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		_, _ = io.WriteString(w, sse(`{"type":"message_start","message":{"usage":{"input_tokens":5}}}`))
		w.(http.Flusher).Flush()
		select {
		case <-r.Context().Done():
		case <-time.After(3 * time.Second):
		}
	}))
	start := time.Now()
	_, err = NewAnthropic(srv.URL, testKey, 200*time.Millisecond).Complete(context.Background(), CompletionRequest{Model: "m", Prompt: "p", MaxTokens: 10})
	srv.Close()
	if !errors.Is(err, errIdle) || time.Since(start) > 2*time.Second {
		t.Errorf("대기 초과 = %v (%v)", err, time.Since(start))
	}
	// 연결 거부 → 네트워크 오류(주소 · 원문을 싣지 않음).
	_, err = NewAnthropic("http://127.0.0.1:1", testKey, time.Second).Complete(context.Background(), CompletionRequest{Model: "m", Prompt: "p", MaxTokens: 10})
	if !errors.Is(err, errNetwork) {
		t.Errorf("연결 거부 = %v", err)
	}
}

// 키는 로그 · 오류 · 저장소 · 응답 어디에도 없다(서비스 + 실제 HTTP 클라이언트로 성공 · 실패를 모두 돌려 본다).
func TestKeyNeverLeaks(t *testing.T) {
	var n atomic.Int32
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch n.Add(1) {
		case 1:
			w.WriteHeader(401)
			_, _ = io.WriteString(w, `{"type":"error","error":{"type":"authentication_error","message":"invalid x-api-key `+r.Header.Get("x-api-key")+`"}}`)
		default:
			_, _ = io.WriteString(w, streamOK(`{"sentence":"됨.","keywords":["축제"]}`))
		}
	}))
	defer srv.Close()
	var logs bytes.Buffer
	log := slog.New(slog.NewJSONHandler(&logs, &slog.HandlerOptions{Level: slog.LevelDebug}))
	st := newMemStore()
	a := NewAnthropic(srv.URL, testKey, time.Second)
	s := New(Config{Model: "claude-sonnet-5-5", UserDaily: 10, GlobalDaily: 10}, a, st, log)
	s.sleep = func(context.Context, time.Duration) {}
	log.Info("client", "client", a)

	o1, m1, _, _ := Probe(context.Background(), s, caller("u1"), wave) // 401 → 대체 응답
	other := wave
	other.Code = "B"
	o2, m2, _, _ := Probe(context.Background(), s, caller("u1"), other) // 성공
	if m1.Source != SourceFallback || m2.Source != SourceLive {
		t.Fatalf("%+v %+v", m1, m2)
	}
	resp, _ := json.Marshal([]any{o1, m1, o2, m2})
	stored, _ := json.Marshal([]any{st.records(), st.cache})
	for name, b := range map[string][]byte{"logs": logs.Bytes(), "response": resp, "store": stored,
		"fmt": []byte(fmt.Sprintf("%v %+v %#v", a, a, s.cfg))} {
		if bytes.Contains(b, []byte(testKey)) || bytes.Contains(b, []byte("DO-NOT-LEAK")) {
			t.Errorf("%s 에 키가 있다", name)
		}
	}
	if !bytes.Contains(logs.Bytes(), []byte("authentication_error")) {
		t.Error("실패 까닭(종류)은 로그에 남아야 한다")
	}
}

// D-20: 상한 0 = 없음 — 많이 불러도 429(Limit) 가 없고 하루 사용량을 DB 에서 읽지도 않는다.
// 숫자를 넣으면 다시 걸린다.
func TestDailyLimitZeroMeansUnlimited(t *testing.T) {
	st := &countingStore{memStore: newMemStore()}
	llm := &fakeLLM{fn: func(n int, _ CompletionRequest) (Completion, error) { return okJSON(fmt.Sprintf("문장 %d.", n)), nil }}
	s := testService(llm, st, func(c *Config) { c.UserDaily, c.GlobalDaily = 0, 0 })
	ctx := context.Background()
	for i := range 40 {
		p := wave
		p.Code = fmt.Sprintf("U-%d", i)
		if _, m, lim, err := Probe(ctx, s, caller("a"), p); err != nil || lim != nil || m.Source != SourceLive {
			t.Fatalf("%d번째 = %+v %v %v", i+1, m, lim, err)
		}
	}
	if st.attemptsQueries != 0 {
		t.Errorf("상한이 없는데 사용량을 %d번 읽었다", st.attemptsQueries)
	}
	if u, g := s.Limits(); u != 0 || g != 0 {
		t.Errorf("Limits = %d %d", u, g)
	}
	// 같은 기록 위에서 숫자를 넣으면(계정 40 사용) 바로 걸린다.
	limited := testService(llm, st, func(c *Config) { c.UserDaily, c.GlobalDaily = 30, 0 })
	_, m, lim, _ := Probe(ctx, limited, caller("a"), ProbeInput{Code: "U-new", Name: "n", Summary: "s."})
	if lim == nil || lim.Scope != "user" || lim.Limit != 30 || m.FallbackReason != ReasonLimitUser {
		t.Errorf("계정 상한 30 = %+v %+v", m, lim)
	}
	// 전체만 걸어도 걸린다(계정은 상한 없음).
	g := testService(llm, st, func(c *Config) { c.UserDaily, c.GlobalDaily = 0, 10 })
	if _, _, lim, _ := Probe(ctx, g, caller("b"), ProbeInput{Code: "U-g", Name: "n", Summary: "s."}); lim == nil || lim.Scope != "global" {
		t.Errorf("전체 상한 10 = %+v", lim)
	}
}

type countingStore struct {
	*memStore
	attemptsQueries int
}

func (c *countingStore) AttemptsSince(ctx context.Context, since time.Time, userID string) (int, int, error) {
	c.attemptsQueries++
	return c.memStore.AttemptsSince(ctx, since, userID)
}
