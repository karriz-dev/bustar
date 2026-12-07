package api

import (
	"encoding/json"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/gofiber/fiber/v3"
	"github.com/golang-jwt/jwt/v5"

	"github.com/karriz-dev/bustar/backend/internal/config"
	"github.com/karriz-dev/bustar/backend/internal/store"
)

const testSecret = "test-secret-test-secret-test-secret-0123456789"

// noDBApp 은 DB 없이 뜬 앱이다(health 는 답하고 DB 가 필요한 요청은 503).
func noDBApp(t *testing.T, demo bool) *testApp {
	t.Helper()
	log := slog.New(slog.NewTextHandler(io.Discard, nil))
	cfg := testConfig(demo)
	return &testApp{t: t, app: New(Deps{Config: cfg, Store: store.New("", log), Log: log, Started: time.Now()})}
}

func testConfig(demo bool) config.Config {
	return config.Config{JWTSecret: []byte(testSecret), TokenTTL: time.Hour, Demo: demo, LoginPerMinute: 3,
		PublicPerMinute: 4, CORSOrigins: []string{"http://localhost:3062"}, Version: "test",
		TrustedProxies: []string{"127.0.0.0/8", "::1/128"}, AnthropicModel: "claude-sonnet-5-5",
		AI: config.AIConfig{UserDaily: 2, GlobalDaily: 5, IPPerMinute: 3}}
}

type testApp struct {
	t   *testing.T
	app *fiber.App
}

func (a *testApp) do(method, path, body, token string) (int, map[string]any, http.Header) {
	a.t.Helper()
	var rd io.Reader
	if body != "" {
		rd = strings.NewReader(body)
	}
	req := httptest.NewRequest(method, path, rd)
	if body != "" {
		req.Header.Set("Content-Type", "application/json")
	}
	if token != "" {
		req.Header.Set("Authorization", "Bearer "+token)
	}
	resp, err := a.app.Test(req, fiber.TestConfig{Timeout: 10 * time.Second, FailOnTimeout: true})
	if err != nil {
		a.t.Fatalf("%s %s: %v", method, path, err)
	}
	defer resp.Body.Close()
	var m map[string]any
	b, _ := io.ReadAll(resp.Body)
	if len(b) > 0 {
		if err := json.Unmarshal(b, &m); err != nil {
			a.t.Fatalf("%s %s: JSON 아님: %s", method, path, b)
		}
	}
	return resp.StatusCode, m, resp.Header
}

// errorOf 는 오류 꼴(하나뿐)을 검사하고 code 를 돌려준다.
func errorOf(t *testing.T, m map[string]any) string {
	t.Helper()
	e, ok := m["error"].(map[string]any)
	if !ok || len(m) != 1 {
		t.Fatalf("오류 꼴이 아니다: %v", m)
	}
	for _, k := range []string{"code", "message", "requestId"} {
		if s, _ := e[k].(string); s == "" {
			t.Fatalf("오류에 %s 가 없다: %v", k, e)
		}
	}
	return e["code"].(string)
}

func TestHealthWithoutDB(t *testing.T) {
	a := noDBApp(t, true)
	st, m, h := a.do("GET", "/api/v1/health", "", "")
	if st != 200 || m["status"] != "degraded" || m["service"] != "bustar-api" {
		t.Fatalf("health = %d %v", st, m)
	}
	db := m["db"].(map[string]any)
	if db["status"] != "unconfigured" {
		t.Errorf("db.status = %v", db["status"])
	}
	if h.Get("X-Request-Id") == "" {
		t.Error("X-Request-Id 머리가 없다")
	}
	if h.Get("X-Content-Type-Options") != "nosniff" {
		t.Error("helmet 머리가 없다")
	}
}

func TestErrorShape(t *testing.T) {
	a := noDBApp(t, true)
	cases := []struct {
		method, path, body, token string
		status                    int
		code                      string
	}{
		{"GET", "/api/v1/nope", "", "", 404, "NOT_FOUND"},
		{"GET", "/api/v1/events", "", "", 401, "UNAUTHENTICATED"},
		{"GET", "/api/v1/events", "", "not-a-jwt", 401, "UNAUTHENTICATED"},
		{"POST", "/api/v1/auth/login", "", "", 400, "BAD_REQUEST"},
		{"POST", "/api/v1/auth/login", `{"username":"issuer","password":"x","extra":1}`, "", 400, "BAD_REQUEST"},
		{"POST", "/api/v1/auth/login", `{"username":"issuer","password":"x"}`, "", 503, "DB_UNAVAILABLE"},
	}
	for _, c := range cases {
		st, m, _ := a.do(c.method, c.path, c.body, c.token)
		if st != c.status {
			t.Errorf("%s %s = %d, want %d (%v)", c.method, c.path, st, c.status, m)
			continue
		}
		if code := errorOf(t, m); code != c.code {
			t.Errorf("%s %s code = %s, want %s", c.method, c.path, code, c.code)
		}
	}
}

func signed(t *testing.T, key string, exp time.Time) string {
	t.Helper()
	cl := Claims{SessionID: "s1", Role: "issuer", RegisteredClaims: jwt.RegisteredClaims{
		Issuer: tokenIssuer, Subject: "u1", ExpiresAt: jwt.NewNumericDate(exp)}}
	s, err := jwt.NewWithClaims(jwt.SigningMethodHS256, cl).SignedString([]byte(key))
	if err != nil {
		t.Fatal(err)
	}
	return s
}

func TestTokenChecks(t *testing.T) {
	a := noDBApp(t, true)
	// 다른 열쇠로 서명 → 401
	st, m, _ := a.do("GET", "/api/v1/auth/me", "", signed(t, "another-secret-another-secret-another-0123", time.Now().Add(time.Hour)))
	if st != 401 || errorOf(t, m) != "UNAUTHENTICATED" {
		t.Errorf("다른 열쇠 = %d %v", st, m)
	}
	// 만료 → 401 SESSION_EXPIRED
	st, m, _ = a.do("GET", "/api/v1/auth/me", "", signed(t, testSecret, time.Now().Add(-time.Hour)))
	if st != 401 || errorOf(t, m) != "SESSION_EXPIRED" {
		t.Errorf("만료 = %d %v", st, m)
	}
	// 서명은 맞지만 세션을 확인할 DB 가 없음 → 503
	st, m, _ = a.do("GET", "/api/v1/auth/me", "", signed(t, testSecret, time.Now().Add(time.Hour)))
	if st != 503 || errorOf(t, m) != "DB_UNAVAILABLE" {
		t.Errorf("DB 없음 = %d %v", st, m)
	}
	// alg=none 은 거부
	none, _ := jwt.NewWithClaims(jwt.SigningMethodNone, Claims{SessionID: "s1", Role: "operator",
		RegisteredClaims: jwt.RegisteredClaims{Issuer: tokenIssuer, Subject: "u1", ExpiresAt: jwt.NewNumericDate(time.Now().Add(time.Hour))}}).
		SignedString(jwt.UnsafeAllowNoneSignatureType)
	st, _, _ = a.do("GET", "/api/v1/auth/me", "", none)
	if st != 401 {
		t.Errorf("alg=none = %d, want 401", st)
	}
}

func TestLoginRateLimit(t *testing.T) {
	a := noDBApp(t, true) // LoginPerMinute: 3
	var last int
	var m map[string]any
	var h http.Header
	for range 4 {
		last, m, h = a.do("POST", "/api/v1/auth/login", `{"username":"issuer","password":"x"}`, "")
	}
	if last != 429 || errorOf(t, m) != "RATE_LIMITED" || h.Get("Retry-After") == "" {
		t.Errorf("4번째 로그인 = %d %v", last, m)
	}
}

func TestDemoAccounts(t *testing.T) {
	st, m, _ := noDBApp(t, true).do("GET", "/api/v1/auth/demo-accounts", "", "")
	if st != 200 || len(m["accounts"].([]any)) != 7 {
		t.Fatalf("demo-accounts = %d %v", st, m)
	}
	for _, a := range m["accounts"].([]any) {
		if _, has := a.(map[string]any)["password"]; has {
			t.Error("비밀번호가 실렸다")
		}
	}
	st, m, _ = noDBApp(t, false).do("GET", "/api/v1/auth/demo-accounts", "", "")
	if st != 404 || errorOf(t, m) != "NOT_FOUND" {
		t.Errorf("데모 꺼짐 = %d %v", st, m)
	}
}

// 체인 호출 기록(GET /events/{id}/chain)의 error 는 기록한 게이트웨이 응답에서 customCode · reason · hookLog 를 채운다.
func TestChainOpErrorCustomCode(t *testing.T) {
	raw := `{"ok":false,"error":{"layer":"hook","code":"NOT_WHITELISTED","message":"m","reason":"recipient not whitelisted","customCode":6001,"hookLog":"Program log: x"}}`
	op := store.ChainOp{Operation: "transfer", ErrorLayer: "hook", ErrorCode: "NOT_WHITELISTED", ErrorMessage: "m", Response: store.JSONB(raw)}
	d := toChainOpDTO(op)
	if d.Error == nil || d.Error.CustomCode == nil || *d.Error.CustomCode != 6001 || d.Error.Reason != "recipient not whitelisted" || d.Error.HookLog == "" {
		t.Fatalf("error = %+v", d.Error)
	}
	op.Response = nil // 응답이 없는 기록(UNREACHABLE 등)은 세 칸만
	if d := toChainOpDTO(op); d.Error == nil || d.Error.CustomCode != nil {
		t.Errorf("응답 없는 기록 error = %+v", d.Error)
	}
}
