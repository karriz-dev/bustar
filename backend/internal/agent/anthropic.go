package agent

import (
	"bufio"
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log/slog"
	"net"
	"net/http"
	"strconv"
	"strings"
	"time"
)

// Completer 는 LLM 한 번 호출이다(시험에서 바꿔 끼운다).
type Completer interface {
	Complete(ctx context.Context, req CompletionRequest) (Completion, error)
}

// CompletionRequest 는 호출 하나의 입력이다.
type CompletionRequest struct {
	Model     string
	System    string
	Prompt    string
	Schema    json.RawMessage
	MaxTokens int
	Effort    string
}

// Completion 은 호출 하나의 결과다. 오류여도 토큰 수 · HTTP 상태는 채울 수 있다.
type Completion struct {
	Text         string // 텍스트 블록을 이은 것(구조화 출력이면 JSON)
	StopReason   string // end_turn · max_tokens · refusal …
	Model        string
	InputTokens  int
	OutputTokens int
	HTTPStatus   int
}

// UpstreamError 는 Anthropic 이 돌려준 오류다. 응답 본문 · 키는 싣지 않는다(종류와 상태만).
type UpstreamError struct {
	Status     int
	Type       string // invalid_request_error · authentication_error · rate_limit_error · overloaded_error …
	RetryAfter time.Duration
}

func (e *UpstreamError) Error() string {
	return fmt.Sprintf("anthropic: HTTP %d %s", e.Status, e.Type)
}

// Retryable 은 다시 불러 볼 만한 오류인가.
func (e *UpstreamError) Retryable() bool {
	switch e.Status {
	case http.StatusTooManyRequests, http.StatusInternalServerError, http.StatusBadGateway,
		http.StatusServiceUnavailable, http.StatusGatewayTimeout, 529:
		return true
	}
	return e.Type == "overloaded_error" || e.Type == "api_error"
}

// errIdle 은 스트림에서 다음 이벤트가 오지 않아 끊었을 때다.
var errIdle = errors.New("anthropic: 스트림 대기 시간 초과")

// errTruncated 는 message_stop 전에 스트림이 끝났을 때다.
var errTruncated = errors.New("anthropic: 스트림이 중간에 끝남")

// APIVersion 은 anthropic-version 머리 값이다(2026-12-03 docs: 최신 판, temperature · top_p · top_k 제거).
const APIVersion = "2026-10-21"

// Anthropic 은 Messages API(스트리밍) 클라이언트다. 키는 이 구조체 안에만 있다.
type Anthropic struct {
	baseURL string
	key     string
	idle    time.Duration
	http    *http.Client
}

// NewAnthropic 은 클라이언트를 만든다. idle 은 스트림 이벤트 사이 최대 대기 시간이다.
func NewAnthropic(baseURL, key string, idle time.Duration) *Anthropic {
	tr := http.DefaultTransport.(*http.Transport).Clone()
	tr.ResponseHeaderTimeout = idle
	tr.MaxIdleConnsPerHost = 4
	return &Anthropic{baseURL: strings.TrimRight(baseURL, "/"), key: key, idle: idle, http: &http.Client{Transport: tr}}
}

// String 은 키를 싣지 않는다(실수로 %v 로 찍혀도).
func (a *Anthropic) String() string { return "agent.Anthropic{key:redacted}" }

// LogValue 는 slog 에서 키를 싣지 않는다.
func (a *Anthropic) LogValue() slog.Value { return slog.StringValue(a.String()) }

type msgRequest struct {
	Model        string       `json:"model"`
	MaxTokens    int          `json:"max_tokens"`
	System       string       `json:"system,omitempty"`
	Messages     []msgMessage `json:"messages"`
	Stream       bool         `json:"stream"`
	OutputConfig outputConfig `json:"output_config"`
}

type msgMessage struct {
	Role    string `json:"role"`
	Content string `json:"content"`
}

type outputConfig struct {
	Effort string        `json:"effort,omitempty"`
	Format *outputFormat `json:"format,omitempty"`
}

type outputFormat struct {
	Type   string          `json:"type"`
	Schema json.RawMessage `json:"schema"`
}

type sseUsage struct {
	InputTokens   int `json:"input_tokens"`
	OutputTokens  int `json:"output_tokens"`
	CacheCreation int `json:"cache_creation_input_tokens"`
	CacheRead     int `json:"cache_read_input_tokens"`
}

func (u sseUsage) input() int { return u.InputTokens + u.CacheCreation + u.CacheRead }

type sseEvent struct {
	Type    string `json:"type"`
	Index   int    `json:"index"`
	Message *struct {
		Model string   `json:"model"`
		Usage sseUsage `json:"usage"`
	} `json:"message"`
	ContentBlock *struct {
		Type string `json:"type"`
	} `json:"content_block"`
	Delta *struct {
		Type       string `json:"type"`
		Text       string `json:"text"`
		StopReason string `json:"stop_reason"`
	} `json:"delta"`
	Usage *sseUsage `json:"usage"`
	Error *struct {
		Type string `json:"type"`
	} `json:"error"`
}

const (
	maxSSELine  = 4 << 20 // 한 줄 4MB
	maxTextSize = 1 << 20 // 답 1MB
)

// Complete 는 스트리밍으로 부르고 텍스트 블록을 모은다. 이벤트 사이가 idle 보다 길면 끊는다.
func (a *Anthropic) Complete(ctx context.Context, req CompletionRequest) (Completion, error) {
	body := msgRequest{
		Model: req.Model, MaxTokens: req.MaxTokens, System: req.System, Stream: true,
		Messages:     []msgMessage{{Role: "user", Content: req.Prompt}},
		OutputConfig: outputConfig{Effort: req.Effort},
	}
	if len(req.Schema) > 0 {
		body.OutputConfig.Format = &outputFormat{Type: "json_schema", Schema: req.Schema}
	}
	raw, err := json.Marshal(body)
	if err != nil {
		return Completion{}, err
	}
	ctx, cancel := context.WithCancelCause(ctx)
	defer cancel(nil)
	hreq, err := http.NewRequestWithContext(ctx, http.MethodPost, a.baseURL+"/v1/messages", bytes.NewReader(raw))
	if err != nil {
		return Completion{}, err
	}
	hreq.Header.Set("content-type", "application/json")
	hreq.Header.Set("accept", "text/event-stream")
	hreq.Header.Set("anthropic-version", APIVersion)
	hreq.Header.Set("x-api-key", a.key)

	resp, err := a.http.Do(hreq)
	if err != nil {
		return Completion{}, scrubTransportErr(ctx, err)
	}
	defer resp.Body.Close()
	out := Completion{HTTPStatus: resp.StatusCode}
	if resp.StatusCode != http.StatusOK {
		return out, readUpstreamError(resp)
	}

	idle := time.AfterFunc(a.idle, func() { cancel(errIdle) })
	defer idle.Stop()

	var text strings.Builder
	textBlocks := map[int]bool{}
	rd := bufio.NewReaderSize(resp.Body, 64<<10)
	var data bytes.Buffer
	done := false
	for !done {
		line, err := readLine(rd)
		if err != nil {
			if cause := context.Cause(ctx); cause != nil {
				return out, cause
			}
			if errors.Is(err, io.EOF) {
				return out, errTruncated
			}
			return out, scrubTransportErr(ctx, err)
		}
		idle.Reset(a.idle)
		switch {
		case len(line) == 0: // 이벤트 끝
			if data.Len() == 0 {
				continue
			}
			var ev sseEvent
			if err := json.Unmarshal(data.Bytes(), &ev); err != nil {
				return out, fmt.Errorf("anthropic: 이벤트 JSON 을 읽지 못함: %w", err)
			}
			data.Reset()
			switch ev.Type {
			case "message_start":
				if ev.Message != nil {
					out.Model = ev.Message.Model
					out.InputTokens = ev.Message.Usage.input()
					out.OutputTokens = ev.Message.Usage.OutputTokens
				}
			case "content_block_start":
				if ev.ContentBlock != nil && ev.ContentBlock.Type == "text" {
					textBlocks[ev.Index] = true
				}
			case "content_block_delta":
				if ev.Delta != nil && ev.Delta.Type == "text_delta" && textBlocks[ev.Index] {
					if text.Len()+len(ev.Delta.Text) > maxTextSize {
						return out, errors.New("anthropic: 답이 너무 큼")
					}
					text.WriteString(ev.Delta.Text)
				}
			case "message_delta":
				if ev.Delta != nil && ev.Delta.StopReason != "" {
					out.StopReason = ev.Delta.StopReason
				}
				if ev.Usage != nil { // 누적 값
					out.OutputTokens = max(out.OutputTokens, ev.Usage.OutputTokens)
					out.InputTokens = max(out.InputTokens, ev.Usage.input())
				}
			case "message_stop":
				done = true
			case "error":
				t := "stream_error"
				if ev.Error != nil && ev.Error.Type != "" {
					t = ev.Error.Type
				}
				return out, &UpstreamError{Status: 0, Type: t}
			}
		case bytes.HasPrefix(line, []byte("data:")):
			data.Write(bytes.TrimSpace(line[len("data:"):]))
		default:
			// event: · ping · 주석(:) — event 이름은 data 의 type 과 같으니 data 만 본다
		}
	}
	out.Text = text.String()
	return out, nil
}

func readLine(rd *bufio.Reader) ([]byte, error) {
	var buf []byte
	for {
		chunk, err := rd.ReadSlice('\n')
		buf = append(buf, chunk...)
		if len(buf) > maxSSELine {
			return nil, errors.New("anthropic: SSE 줄이 너무 김")
		}
		if err == bufio.ErrBufferFull {
			continue
		}
		if err != nil {
			if len(buf) > 0 && errors.Is(err, io.EOF) {
				return bytes.TrimRight(buf, "\r\n"), nil
			}
			return nil, err
		}
		return bytes.TrimRight(buf, "\r\n"), nil
	}
}

func readUpstreamError(resp *http.Response) error {
	e := &UpstreamError{Status: resp.StatusCode, Type: "http_" + strconv.Itoa(resp.StatusCode)}
	if s := resp.Header.Get("retry-after"); s != "" {
		if n, err := strconv.Atoi(s); err == nil && n >= 0 {
			e.RetryAfter = time.Duration(n) * time.Second
		}
	}
	b, _ := io.ReadAll(io.LimitReader(resp.Body, 64<<10))
	var body struct {
		Error struct {
			Type string `json:"type"`
		} `json:"error"`
	}
	if json.Unmarshal(b, &body) == nil && body.Error.Type != "" {
		e.Type = body.Error.Type
	}
	return e
}

// scrubTransportErr 는 전송 오류를 분류만 남긴다(*url.Error 는 주소를 싣는다 — 키는 머리에 있어 없지만
// 그래도 원문을 넘기지 않는다).
func scrubTransportErr(ctx context.Context, err error) error {
	if cause := context.Cause(ctx); cause != nil && !errors.Is(cause, context.Canceled) {
		return cause
	}
	if errors.Is(err, context.DeadlineExceeded) {
		return context.DeadlineExceeded
	}
	if errors.Is(err, context.Canceled) {
		return context.Canceled
	}
	var ne net.Error
	if errors.As(err, &ne) && ne.Timeout() {
		return context.DeadlineExceeded
	}
	return errNetwork
}

var errNetwork = errors.New("anthropic: 네트워크 오류")
