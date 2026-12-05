// Package chain 은 체인 게이트웨이(bustar-chain) 클라이언트다 — 계약은 docs/chain-api.md §3.
//
// 지키는 것:
//   - 모든 주소(/v1/health 빼고)에 Authorization: Bearer <BUSTAR_CHAIN_TOKEN>. 토큰은 이 구조체 안에만 있고
//     로그 · 오류 · 응답에 싣지 않는다.
//   - 쓰기(POST)는 Idempotency-Key 필수. 503(RPC_UNAVAILABLE · NOT_LANDED · TX_DETAIL_UNAVAILABLE) · 500 은
//     **같은 키로** 다시 부른다. 체인 거부(200 + ok:false)는 끝난 결과라 다시 보내지 않는다(§3.6).
//   - 업무 규칙은 모른다(누구를 승인할지 · 수량). 부르는 쪽(api)이 정한다.
package chain

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log/slog"
	"net/http"
	"net/url"
	"regexp"
	"strings"
	"time"
)

// 쓰기 주소.
const (
	PathSecurities    = "/v1/securities"
	PathKYCApprove    = "/v1/kyc/approve"
	PathKYCRevoke     = "/v1/kyc/revoke"
	PathTokenAccounts = "/v1/token-accounts"
	PathTransfers     = "/v1/transfers"
	PathDistributions = "/v1/distributions"
	PathBurns         = "/v1/burns"
)

// ErrUnconfigured 는 게이트웨이 주소 · 토큰이 없을 때다.
var ErrUnconfigured = errors.New("chain: 게이트웨이가 설정되지 않음")

// ErrUnreachable 은 게이트웨이에 닿지 못했을 때다(연결 거부 · 시간 초과). 원문(주소)은 싣지 않는다.
var ErrUnreachable = errors.New("chain: 게이트웨이에 닿지 못함")

// Client 는 게이트웨이 클라이언트다.
type Client struct {
	base    string
	token   string
	http    *http.Client
	retries int                                  // 503 · 500 · 연결 실패 때 같은 키로 다시 부르는 횟수
	wait    func(attempt int) time.Duration      // 다시 부르기 전 기다림
	sleep   func(context.Context, time.Duration) // 시험에서 바꾼다
}

// New 는 클라이언트를 만든다. timeout 은 HTTP 한 번의 시간 제한(§3.1: 120초 이상).
func New(base, token string, timeout time.Duration) *Client {
	if timeout <= 0 {
		timeout = 150 * time.Second
	}
	return &Client{
		base: strings.TrimRight(base, "/"), token: token, http: &http.Client{Timeout: timeout}, retries: 2,
		wait: func(a int) time.Duration { return time.Duration(a*a) * 2 * time.Second }, // 2초 · 8초
		sleep: func(ctx context.Context, d time.Duration) {
			t := time.NewTimer(d)
			defer t.Stop()
			select {
			case <-ctx.Done():
			case <-t.C:
			}
		},
	}
}

// Configured 는 주소와 토큰이 있는가.
func (c *Client) Configured() bool { return c != nil && c.base != "" && c.token != "" }

// String 은 토큰을 싣지 않는다.
func (c *Client) String() string { return "chain.Client{token:redacted}" }

// LogValue 는 slog 에서 토큰을 싣지 않는다.
func (c *Client) LogValue() slog.Value { return slog.StringValue(c.String()) }

// Error 는 게이트웨이 오류 객체다(§3.3 — 체인 거부든 체인에 가지 않은 오류든 같은 꼴).
type Error struct {
	Layer      string          `json:"layer"` // token-2022 · hook · associated-token · system · runtime · gateway · rpc
	Code       string          `json:"code"`
	Message    string          `json:"message"`
	Reason     string          `json:"reason,omitempty"`
	Program    string          `json:"program,omitempty"`
	CustomCode *int            `json:"customCode,omitempty"`
	HookLog    string          `json:"hookLog,omitempty"`
	Preflight  bool            `json:"preflight,omitempty"`
	Frozen     json.RawMessage `json:"frozen,omitempty"`
	Details    json.RawMessage `json:"details,omitempty"`
}

// Idempotency 는 게이트웨이의 멱등 정보다.
type Idempotency struct {
	Key      string `json:"key"`
	Repeated bool   `json:"repeated"`
	Stored   bool   `json:"stored"`
}

// Tx 는 요청이 보낸 트랜잭션 하나다.
type Tx struct {
	Step        string `json:"step"`
	OK          bool   `json:"ok"`
	Signature   string `json:"signature"`
	ExplorerURL string `json:"explorerUrl"`
}

// Result 는 쓰기 · 대체 기록 응답이다(§3.2). Raw 는 응답 본문 전문(기록용).
type Result struct {
	HTTPStatus   int             `json:"-"`
	Attempts     int             `json:"-"`
	Raw          json.RawMessage `json:"-"`
	OK           bool            `json:"ok"`
	Source       string          `json:"source"` // live · replay
	Operation    string          `json:"operation"`
	Signature    string          `json:"signature"`
	ExplorerURL  string          `json:"explorerUrl"`
	Commitment   string          `json:"commitment"`
	Slot         int64           `json:"slot"`
	Error        *Error          `json:"error"`
	Transactions []Tx            `json:"transactions"`
	Idempotency  *Idempotency    `json:"idempotency"`
	// 대체 기록(source: replay)일 때만.
	Scene      string `json:"scene"`
	RecordedAt string `json:"recordedAt"`
	Notice     string `json:"notice"`
	// 작업별(있는 것만).
	Security     json.RawMessage `json:"security"`
	KYC          json.RawMessage `json:"kyc"`
	TokenAccount json.RawMessage `json:"tokenAccount"`
	Transfer     json.RawMessage `json:"transfer"`
	Before       json.RawMessage `json:"before"`
	After        json.RawMessage `json:"after"`
	Distribution json.RawMessage `json:"distribution"`
	Burn         json.RawMessage `json:"burn"`
}

// Mint 는 발행 응답의 security.mint 다(없으면 "").
func (r *Result) Mint() string {
	if r == nil || len(r.Security) == 0 {
		return ""
	}
	var s struct {
		Mint string `json:"mint"`
	}
	_ = json.Unmarshal(r.Security, &s)
	return s.Mint
}

// Signatures 는 모든 트랜잭션 서명이다.
func (r *Result) Signatures() []string {
	out := []string{}
	for _, t := range r.Transactions {
		if t.Signature != "" {
			out = append(out, t.Signature)
		}
	}
	return out
}

// Settled 는 체인이 결론을 냈는가(HTTP 200 — 성공이든 체인 거부든). 아니면 같은 키로 이어 할 수 있다.
func (r *Result) Settled() bool { return r != nil && r.HTTPStatus == http.StatusOK }

var keyRe = regexp.MustCompile(`^[A-Za-z0-9._:-]{1,200}$`)

// ValidKey 는 게이트웨이가 받는 멱등 키 꼴인가(영숫자 . _ : - 1~200자).
func ValidKey(k string) bool { return keyRe.MatchString(k) }

// retryable 은 같은 키로 다시 부를 응답인가(§3.3 겹 2 표).
func retryable(status int, e *Error) bool {
	switch status {
	case http.StatusServiceUnavailable:
		return true
	case http.StatusInternalServerError:
		return true // 같은 키로 한 번(그래도면 bustar-solanadev)
	}
	return false
}

// Write 는 쓰기 주소를 부른다. 게이트웨이가 답하면(성공 · 체인 거부 · 4xx · 5xx) Result 와 nil,
// 닿지 못하면 ErrUnreachable(마지막 시도의 Result 가 있으면 함께).
func (c *Client) Write(ctx context.Context, path, key string, body any) (*Result, error) {
	if !c.Configured() {
		return nil, ErrUnconfigured
	}
	if !ValidKey(key) {
		return nil, fmt.Errorf("chain: 멱등 키 꼴이 틀림")
	}
	raw, err := json.Marshal(body)
	if err != nil {
		return nil, err
	}
	var last *Result
	var lastErr error
	for attempt := 1; attempt <= c.retries+1; attempt++ {
		if attempt > 1 {
			c.sleep(ctx, c.wait(attempt-1))
			if ctx.Err() != nil {
				break
			}
		}
		res, err := c.do(ctx, http.MethodPost, path, key, raw)
		if err != nil {
			lastErr = err
			continue // 연결 실패 — 같은 키로 다시
		}
		res.Attempts = attempt
		last, lastErr = res, nil
		if !retryable(res.HTTPStatus, res.Error) {
			return res, nil
		}
	}
	if last != nil && lastErr == nil {
		return last, nil // 재시도 뒤에도 503 · 500 — 그 응답을 그대로
	}
	return last, ErrUnreachable
}

// Get 은 읽기 주소를 부른다(본문 그대로). health 는 토큰 없이.
func (c *Client) Get(ctx context.Context, path string) (int, json.RawMessage, error) {
	if !c.Configured() {
		return 0, nil, ErrUnconfigured
	}
	res, err := c.do(ctx, http.MethodGet, path, "", nil)
	if err != nil {
		return 0, nil, err
	}
	return res.HTTPStatus, res.Raw, nil
}

// Replay 는 미리 실행한 기록(§3.8)이다 — 라이브와 같은 꼴 + source: replay.
func (c *Client) Replay(ctx context.Context, scene string) (*Result, error) {
	if !c.Configured() {
		return nil, ErrUnconfigured
	}
	return c.do(ctx, http.MethodGet, "/v1/replays/"+url.PathEscape(scene), "", nil)
}

const maxBody = 4 << 20

func (c *Client) do(ctx context.Context, method, path, key string, body []byte) (*Result, error) {
	var rd io.Reader
	if body != nil {
		rd = bytes.NewReader(body)
	}
	req, err := http.NewRequestWithContext(ctx, method, c.base+path, rd)
	if err != nil {
		return nil, ErrUnreachable
	}
	req.Header.Set("Accept", "application/json")
	if body != nil {
		req.Header.Set("Content-Type", "application/json")
	}
	if key != "" {
		req.Header.Set("Idempotency-Key", key)
	}
	if path != "/v1/health" {
		req.Header.Set("Authorization", "Bearer "+c.token)
	}
	resp, err := c.http.Do(req)
	if err != nil {
		if ctx.Err() != nil {
			return nil, ctx.Err()
		}
		return nil, ErrUnreachable // *url.Error 원문(주소)은 넘기지 않는다
	}
	defer resp.Body.Close()
	b, err := io.ReadAll(io.LimitReader(resp.Body, maxBody))
	if err != nil {
		return nil, ErrUnreachable
	}
	res := &Result{HTTPStatus: resp.StatusCode, Raw: json.RawMessage(b)}
	if len(bytes.TrimSpace(b)) == 0 || !json.Valid(b) {
		res.Raw = json.RawMessage(`{}`)
		res.Error = &Error{Layer: "gateway", Code: fmt.Sprintf("HTTP_%d", resp.StatusCode), Message: "게이트웨이 응답이 JSON 이 아닙니다."}
		return res, nil
	}
	if err := json.Unmarshal(b, res); err != nil {
		res.Error = &Error{Layer: "gateway", Code: "BAD_RESPONSE", Message: "게이트웨이 응답 꼴을 읽지 못했습니다."}
	}
	if resp.StatusCode != http.StatusOK && res.Error == nil {
		res.Error = &Error{Layer: "gateway", Code: fmt.Sprintf("HTTP_%d", resp.StatusCode), Message: "게이트웨이 오류"}
	}
	return res, nil
}

// ── 요청 본문(§3.5) ─────────────────────────────────────

// SecurityRequest 는 POST /v1/securities 본문이다.
type SecurityRequest struct {
	Symbol             string            `json:"symbol"`
	Name               string            `json:"name"`
	URI                string            `json:"uri"`
	AdditionalMetadata map[string]string `json:"additionalMetadata,omitempty"`
	Decimals           int               `json:"decimals"`
	Supply             string            `json:"supply"`
	Issuer             string            `json:"issuer"`
	IssuerMaxBalance   int64             `json:"issuerMaxBalance"`
}

// KYCRequest 는 POST /v1/kyc/approve · revoke 본문이다.
type KYCRequest struct {
	Mint       string `json:"mint"`
	Wallet     string `json:"wallet"`
	MaxBalance *int64 `json:"maxBalance,omitempty"` // approve: 토큰 수량, 0 = 없음
	Freeze     *bool  `json:"freeze,omitempty"`     // revoke
}

// TokenAccountRequest 는 POST /v1/token-accounts 본문이다.
type TokenAccountRequest struct {
	Mint   string `json:"mint"`
	Wallet string `json:"wallet"`
	Thaw   bool   `json:"thaw"`
}

// TransferRequest 는 POST /v1/transfers 본문이다.
type TransferRequest struct {
	Mint                   string `json:"mint"`
	From                   string `json:"from"`
	To                     string `json:"to"`
	Amount                 string `json:"amount"`
	CreateRecipientAccount bool   `json:"createRecipientAccount"`
}

// DistributionRequest 는 POST /v1/distributions 본문이다(§3.5). TotalAmount 는 vKRW 최소 단위(1원, 가상) 정수 문자열.
type DistributionRequest struct {
	Mint         string `json:"mint"`
	TotalAmount  string `json:"totalAmount"`
	Funding      string `json:"funding"`
	PayBatchSize int    `json:"payBatchSize"`
}

// BurnItem 은 부분 소각 한 줄이다.
type BurnItem struct {
	Wallet string `json:"wallet"`
	Amount int64  `json:"amount"`
}

// BurnRequest 는 POST /v1/burns 본문이다. Burns 가 없으면 전량(scope all).
type BurnRequest struct {
	Mint  string     `json:"mint"`
	Burns []BurnItem `json:"burns,omitempty"`
}

// Holder 는 GET /v1/securities/{mint}/holders 의 보유자 한 줄이다(필요한 칸만).
type Holder struct {
	Label   string `json:"label"`
	Wallet  string `json:"wallet"`
	Balance string `json:"balance"`
}

// Holders 는 보유자 응답이다.
type Holders struct {
	OK      bool     `json:"ok"`
	Mint    string   `json:"mint"`
	Supply  string   `json:"supply"`
	Holders []Holder `json:"holders"`
	Error   *Error   `json:"error"`
}

// Supply 는 GET /v1/securities/{mint}/supply 응답이다.
type Supply struct {
	OK          bool   `json:"ok"`
	Mint        string `json:"mint"`
	Supply      string `json:"supply"`
	ExplorerURL string `json:"explorerUrl"`
	Error       *Error `json:"error"`
}

// TruncateBytes 는 s 를 n 바이트 이하로 자른다(UTF-8 글자 경계에서). 메타데이터 길이 제한용.
func TruncateBytes(s string, n int) string {
	if len(s) <= n {
		return s
	}
	for n > 0 && n < len(s) && (s[n]&0xC0) == 0x80 {
		n--
	}
	return s[:n]
}
