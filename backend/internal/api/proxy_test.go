package api

import (
	"encoding/json"
	"io"
	"log/slog"
	"net"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/gofiber/fiber/v3"

	"github.com/karriz-dev/bustar/backend/internal/config"
	"github.com/karriz-dev/bustar/backend/internal/store"
)

// liveApp 은 127.0.0.1 에서 실제로 듣는 앱이다(직전 상대가 루프백 — app.Test 는 0.0.0.0 이라 프록시 시험이 안 된다).
func liveApp(t *testing.T, cfg config.Config) string {
	t.Helper()
	log := slog.New(slog.NewTextHandler(io.Discard, nil))
	app := New(Deps{Config: cfg, Store: store.New("", log), Log: log, Started: time.Now()})
	ln, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	go func() { _ = app.Listener(ln, fiber.ListenConfig{DisableStartupMessage: true}) }()
	t.Cleanup(func() { _ = app.ShutdownWithTimeout(time.Second) })
	return "http://" + ln.Addr().String()
}

func loginWith(t *testing.T, base string, hdr map[string]string) int {
	t.Helper()
	req, _ := http.NewRequest("POST", base+"/api/v1/auth/login", strings.NewReader(`{"username":"issuer","password":"x"}`))
	req.Header.Set("Content-Type", "application/json")
	for k, v := range hdr {
		req.Header.Set(k, v)
	}
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	defer resp.Body.Close()
	_, _ = io.Copy(io.Discard, resp.Body)
	return resp.StatusCode
}

// 믿는 프록시(루프백)에서 온 요청은 CF-Connecting-IP · X-Forwarded-For(오른쪽부터)로 실제 IP 를 쓴다.
func TestRateLimitBehindTrustedProxy(t *testing.T) {
	base := liveApp(t, testConfig(true)) // 로그인 분당 3회, 루프백 믿음

	// 같은 실제 IP(CF-Connecting-IP) 는 4번째에 막힌다.
	for i := range 3 {
		if st := loginWith(t, base, map[string]string{"CF-Connecting-IP": "203.0.113.10"}); st == 429 {
			t.Fatalf("%d번째가 벌써 막힘", i+1)
		}
	}
	if st := loginWith(t, base, map[string]string{"CF-Connecting-IP": "203.0.113.10"}); st != 429 {
		t.Errorf("같은 실제 IP 4번째 = %d, want 429", st)
	}
	// 다른 실제 IP 는 따로 센다(프록시 뒤 사용자가 한 IP 로 묶이지 않는다).
	if st := loginWith(t, base, map[string]string{"CF-Connecting-IP": "203.0.113.11"}); st == 429 {
		t.Error("다른 실제 IP 가 막혔다")
	}
	// X-Forwarded-For 의 왼쪽(클라이언트가 넣는 값)을 바꿔도 오른쪽 실제 IP 로 센다.
	for i := range 4 {
		xff := "198.51.100." + string(rune('1'+i)) + ", 192.0.2.50"
		st := loginWith(t, base, map[string]string{"X-Forwarded-For": xff})
		if i < 3 && st == 429 {
			t.Fatalf("XFF %d번째가 벌써 막힘", i+1)
		}
		if i == 3 && st != 429 {
			t.Errorf("XFF 왼쪽만 바꾼 4번째 = %d, want 429", st)
		}
	}
	// 믿는 프록시 IP 는 건너뛴다: "실제, 127.0.0.1" → 실제.
	if st := loginWith(t, base, map[string]string{"X-Forwarded-For": "192.0.2.50, 127.0.0.1"}); st != 429 {
		t.Errorf("믿는 프록시를 건너뛰지 않음 = %d", st)
	}
	// CF-Connecting-IP 가 IP 가 아니면 무시하고 X-Forwarded-For · 상대 주소로.
	if st := loginWith(t, base, map[string]string{"CF-Connecting-IP": "garbage", "X-Forwarded-For": "192.0.2.50"}); st != 429 {
		t.Errorf("잘못된 CF 머리 = %d, want 429(192.0.2.50 으로 셈)", st)
	}
}

// 믿지 않는 곳에서 온 요청은 머리를 바꿔도 제한을 피하지 못한다.
func TestRateLimitIgnoresHeadersFromUntrusted(t *testing.T) {
	cfg := testConfig(true)
	cfg.TrustedProxies = []string{"10.255.255.254"} // 루프백을 믿지 않는다
	base := liveApp(t, cfg)
	codes := []int{}
	for i := range 4 {
		ip := "203.0.113." + string(rune('1'+i))
		codes = append(codes, loginWith(t, base, map[string]string{"CF-Connecting-IP": ip, "X-Forwarded-For": ip}))
	}
	if codes[3] != 429 {
		t.Errorf("머리를 바꿔 가며 4번 = %v, 4번째가 429 여야 한다", codes)
	}

	// app.Test(상대 0.0.0.0 — 믿지 않음)에서도 같다.
	a := noDBApp(t, true)
	var last int
	for i := range 4 {
		req := httptest.NewRequest("POST", "/api/v1/auth/login", strings.NewReader(`{"username":"issuer","password":"x"}`))
		req.Header.Set("Content-Type", "application/json")
		req.Header.Set("CF-Connecting-IP", "203.0.113."+string(rune('1'+i)))
		req.Header.Set("X-Forwarded-For", "203.0.113."+string(rune('1'+i)))
		resp, err := a.app.Test(req)
		if err != nil {
			t.Fatal(err)
		}
		last = resp.StatusCode
		resp.Body.Close()
	}
	if last != 429 {
		t.Errorf("app.Test 4번째 = %d, want 429", last)
	}
}

// 공개 주소: 로그인 없이 부를 수 있고(DB 가 없으면 503 — 401 이 아님), IP 당 횟수 제한이 걸린다.
func TestPublicRoutes(t *testing.T) {
	a := noDBApp(t, true) // 공개 분당 4회
	for _, p := range []string{"/api/v1/public/events", "/api/v1/public/events/WAVE-27"} {
		st, m, _ := a.do("GET", p, "", "")
		if st != 503 || errorOf(t, m) != "DB_UNAVAILABLE" {
			t.Errorf("%s = %d %v", p, st, m)
		}
	}
	st, m, _ := a.do("GET", "/api/v1/public/events?pageSize=500", "", "")
	if st != 400 || errorOf(t, m) != "BAD_REQUEST" {
		t.Errorf("pageSize 500 = %d %v", st, m)
	}
	st, m, _ = a.do("GET", "/api/v1/public/events/bad%20code", "", "")
	if st != 404 || errorOf(t, m) != "EVENT_NOT_FOUND" {
		t.Errorf("잘못된 코드 = %d %v", st, m)
	}
	st, m, h := a.do("GET", "/api/v1/public/events", "", "")
	if st != 429 || errorOf(t, m) != "RATE_LIMITED" || h.Get("Retry-After") == "" {
		t.Errorf("5번째 공개 요청 = %d %v", st, m)
	}
	// 로그인 제한과 공개 제한은 따로 센다.
	st, _, _ = a.do("POST", "/api/v1/auth/login", `{"username":"issuer","password":"x"}`, "")
	if st == 429 {
		t.Error("공개 제한이 로그인 제한을 먹었다")
	}
}

// 공개 꼴은 허용 목록이다 — 내부 칸이 없고 disclosure 는 있다.
func TestPublicEventShape(t *testing.T) {
	ev := &store.Event{ID: "e0000000-0000-4000-8000-000000000027", Code: "WAVE-27", Name: "n", Scene: "FESTIVAL",
		Status: "scored", Input: store.JSONB(`{"unitPrice":10000,"units":40000}`), InputVersion: 3, IsSeed: true}
	d, err := toPublicEventDTO(ev, publicExtras{})
	if err != nil {
		t.Fatal(err)
	}
	b, _ := json.Marshal(d)
	var m map[string]any
	_ = json.Unmarshal(b, &m)
	for _, k := range []string{"input", "latestScore", "allowedActions", "inputVersion", "isSeed", "createdBy"} {
		if _, has := m[k]; has {
			t.Errorf("공개 응답에 %s 가 있다", k)
		}
	}
	want := []string{"id", "code", "name", "scene", "venueName", "startsOn", "endsOn", "liquidationOn", "summary",
		"status", "offering", "metrics", "sales", "settlement", "booking", "festival", "disclosure", "createdAt", "updatedAt"}
	if len(m) != len(want) {
		t.Errorf("칸 %d개, want %d: %v", len(m), len(want), m)
	}
	for _, k := range want {
		if _, has := m[k]; !has {
			t.Errorf("공개 응답에 %s 가 없다", k)
		}
	}
	dis := m["disclosure"].(map[string]any)
	if dis["principalProtected"] != false || dis["virtualData"] != true || dis["referralReward"] != "ticket_or_visit_only" {
		t.Errorf("disclosure = %v", dis)
	}
	off := m["offering"].(map[string]any)
	if off["amount"].(float64) != 400000000 {
		t.Errorf("offering = %v", off)
	}
}

// STAR Agent 주소는 로그인 · 역할 뒤에만, 그 앞에 IP 당 횟수 제한.
func TestAIRoutesNeedLogin(t *testing.T) {
	a := noDBApp(t, true) // AI 분당 3회/IP
	for i := range 3 {
		st, m, _ := a.do("POST", "/api/v1/admin/ai/probe", "", "")
		if st != 401 || errorOf(t, m) != "UNAUTHENTICATED" {
			t.Fatalf("%d번째 = %d %v", i+1, st, m)
		}
	}
	if st, m, _ := a.do("POST", "/api/v1/admin/ai/probe", "", ""); st != 429 || errorOf(t, m) != "RATE_LIMITED" {
		t.Errorf("4번째 = %d %v", st, m)
	}
	if st, m, _ := a.do("GET", "/api/v1/admin/ai/usage", "", ""); st != 401 || errorOf(t, m) != "UNAUTHENTICATED" {
		t.Errorf("usage = %d %v", st, m)
	}
	// health 에 AI 설정 상태가 실리고 키는 없다.
	_, m, _ := a.do("GET", "/api/v1/health", "", "")
	ai := m["ai"].(map[string]any)
	if ai["configured"] != false || ai["model"] != "claude-sonnet-5-5" {
		t.Errorf("health.ai = %v", ai)
	}
}
