package chain

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync"
	"testing"
	"time"
)

const testToken = "CHAIN-TOKEN-DO-NOT-LEAK-0123456789abcdef"

type gw struct {
	mu    sync.Mutex
	calls []string // "METHOD path key"
	fn    func(n int, r *http.Request, body []byte) (int, string)
}

func (g *gw) server(t *testing.T) *httptest.Server {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		b, _ := io.ReadAll(r.Body)
		g.mu.Lock()
		g.calls = append(g.calls, r.Method+" "+r.URL.Path+" "+r.Header.Get("Idempotency-Key"))
		n := len(g.calls)
		g.mu.Unlock()
		if r.URL.Path != "/v1/health" && r.Header.Get("Authorization") != "Bearer "+testToken {
			w.WriteHeader(401)
			_, _ = io.WriteString(w, `{"ok":false,"source":"live","error":{"layer":"gateway","code":"UNAUTHORIZED","message":"x"}}`)
			return
		}
		st, body := g.fn(n, r, b)
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(st)
		_, _ = io.WriteString(w, body)
	}))
	t.Cleanup(srv.Close)
	return srv
}

func testClient(url string) *Client {
	c := New(url, testToken, 5*time.Second)
	c.sleep = func(context.Context, time.Duration) {}
	return c
}

const hookReject = `{"ok":false,"source":"live","operation":"transfer","signature":"3qKF","explorerUrl":"https://explorer.solana.com/tx/3qKF?cluster=devnet",
"commitment":"confirmed","slot":529195984,"error":{"layer":"hook","code":"RECIPIENT_NOT_WHITELISTED","reason":"AnchorError … 6001","message":"받는 지갑이 …","customCode":6001,"hookLog":"BUSTAR_HOOK_REJECT code=RECIPIENT_NOT_WHITELISTED"},
"logs":["x"],"transactions":[{"step":"transfer","ok":false,"signature":"3qKF"}],"transfer":{"amount":"10"},"before":{},"after":{},
"idempotency":{"key":"k","repeated":false,"stored":true}}`

// 체인 거부(200 + ok:false)는 끝난 결과 — 다시 보내지 않고 layer · code 를 그대로.
func TestWriteHookRejection(t *testing.T) {
	g := &gw{fn: func(int, *http.Request, []byte) (int, string) { return 200, hookReject }}
	c := testClient(g.server(t).URL)
	res, err := c.Write(context.Background(), PathTransfers, "bustar.transfer.m.issuer.investor-x.10.1",
		TransferRequest{Mint: "m", From: "issuer", To: "investor-x", Amount: "10", CreateRecipientAccount: true})
	if err != nil || !res.Settled() || res.OK || res.Error == nil || res.Error.Layer != "hook" ||
		res.Error.Code != "RECIPIENT_NOT_WHITELISTED" || res.Signature != "3qKF" || *res.Error.CustomCode != 6001 {
		t.Fatalf("%+v %v", res, err)
	}
	if len(g.calls) != 1 || !strings.HasSuffix(g.calls[0], "bustar.transfer.m.issuer.investor-x.10.1") {
		t.Errorf("calls = %v", g.calls)
	}
	if len(res.Signatures()) != 1 || !bytes.Contains(res.Raw, []byte("BUSTAR_HOOK_REJECT")) {
		t.Error("서명 · 원문")
	}
}

// 503(NOT_LANDED 등)은 같은 키로 다시. 발행 응답의 mint 를 읽는다.
func TestWriteRetriesSameKey(t *testing.T) {
	g := &gw{fn: func(n int, _ *http.Request, _ []byte) (int, string) {
		if n == 1 {
			return 503, `{"ok":false,"source":"live","error":{"layer":"rpc","code":"NOT_LANDED","message":"x"}}`
		}
		return 200, `{"ok":true,"source":"live","operation":"security.create","signature":"5Fct","security":{"mint":"GjWb","complete":true},
			"transactions":[{"step":"mint-create","ok":true,"signature":"5Fct"},{"step":"mint-to","ok":true,"signature":"3bdg"}],
			"idempotency":{"key":"k","repeated":false,"stored":true}}`
	}}
	c := testClient(g.server(t).URL)
	res, err := c.Write(context.Background(), PathSecurities, "bustar.issue.e1.1", SecurityRequest{Symbol: "WAVE-27"})
	if err != nil || !res.OK || res.Mint() != "GjWb" || res.Attempts != 2 || len(res.Signatures()) != 2 {
		t.Fatalf("%+v %v", res, err)
	}
	if len(g.calls) != 2 || g.calls[0] != g.calls[1] {
		t.Errorf("같은 키로 다시 불러야 한다: %v", g.calls)
	}
	// 계속 503 이면 그 응답(재시도 2번 = 시도 3번).
	g2 := &gw{fn: func(int, *http.Request, []byte) (int, string) {
		return 503, `{"ok":false,"source":"live","error":{"layer":"rpc","code":"RPC_UNAVAILABLE","message":"x"}}`
	}}
	res, err = testClient(g2.server(t).URL).Write(context.Background(), PathTransfers, "k1", map[string]any{})
	if err != nil || res.HTTPStatus != 503 || res.Error.Code != "RPC_UNAVAILABLE" || len(g2.calls) != 3 || res.Settled() {
		t.Errorf("%+v %v %d", res, err, len(g2.calls))
	}
	// 4xx 는 다시 부르지 않는다.
	g3 := &gw{fn: func(int, *http.Request, []byte) (int, string) {
		return 422, `{"ok":false,"source":"live","error":{"layer":"gateway","code":"UNKNOWN_WALLET","message":"모르는 지갑"}}`
	}}
	res, _ = testClient(g3.server(t).URL).Write(context.Background(), PathTransfers, "k2", map[string]any{})
	if res.HTTPStatus != 422 || res.Error.Code != "UNKNOWN_WALLET" || len(g3.calls) != 1 {
		t.Errorf("4xx = %+v %d", res, len(g3.calls))
	}
}

// 토큰이 틀리면 401(다시 부르지 않음). 닿지 못하면 ErrUnreachable. 토큰은 어디에도 없다.
func TestAuthUnreachableAndNoLeak(t *testing.T) {
	g := &gw{fn: func(int, *http.Request, []byte) (int, string) { return 200, `{"ok":true}` }}
	srv := g.server(t)
	bad := New(srv.URL, "wrong-token", time.Second)
	res, err := bad.Write(context.Background(), PathTransfers, "k", map[string]any{})
	if err != nil || res.HTTPStatus != 401 || res.Error.Code != "UNAUTHORIZED" || len(g.calls) != 1 {
		t.Errorf("401 = %+v %v", res, err)
	}
	// health 는 토큰 없이.
	if st, _, err := testClient(srv.URL).Get(context.Background(), "/v1/health"); err != nil || st != 200 {
		t.Errorf("health = %d %v", st, err)
	}
	down := testClient("http://127.0.0.1:1")
	res, err = down.Write(context.Background(), PathTransfers, "k", map[string]any{})
	if !errors.Is(err, ErrUnreachable) || res != nil {
		t.Errorf("닿지 못함 = %+v %v", res, err)
	}
	if _, err := New("", "", 0).Write(context.Background(), PathTransfers, "k", nil); !errors.Is(err, ErrUnconfigured) {
		t.Errorf("미설정 = %v", err)
	}
	if _, err := testClient(srv.URL).Write(context.Background(), PathTransfers, "bad key!", nil); err == nil {
		t.Error("멱등 키 꼴 검사")
	}
	c := testClient(srv.URL)
	b, _ := json.Marshal(c)
	for _, s := range []string{fmt.Sprintf("%v %+v %s", c, c, c), string(b), fmt.Sprint(err)} {
		if strings.Contains(s, testToken) {
			t.Errorf("토큰이 샜다: %s", s)
		}
	}
}

func TestTruncateBytes(t *testing.T) {
	s := "WAVE-27 광안리 썸머"
	for n := range len(s) + 2 {
		got := TruncateBytes(s, n)
		if len(got) > n || !strings.HasPrefix(s, got) || !json.Valid([]byte(`"`+got+`"`)) {
			t.Errorf("%d → %q", n, got)
		}
	}
}
