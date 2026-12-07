package api

import (
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net"
	"net/http"
	"strings"
	"testing"
	"time"

	"github.com/gofiber/fiber/v3"

	"github.com/karriz-dev/bustar/backend/internal/config"
	"github.com/karriz-dev/bustar/backend/internal/notify"
	"github.com/karriz-dev/bustar/backend/seed"
)

// liveSrv 은 앱을 실제 포트로 띄운다(스트림이 조각조각 오는지 보려고 — app.Test 는 응답이 끝날 때까지 기다린다).
// 이 앱으로는 app.Test 를 같이 쓰지 않는다(모든 요청을 net/http 로).
type liveSrv struct {
	t    *testing.T
	base string
	app  *fiber.App
}

func listenLive(t *testing.T, a *testApp) *liveSrv {
	t.Helper()
	ln, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	go func() { _ = a.app.Listener(ln, fiber.ListenConfig{DisableStartupMessage: true}) }()
	return &liveSrv{t: t, base: "http://" + ln.Addr().String(), app: a.app}
}

func (l *liveSrv) do(method, path, body, token string) (int, map[string]any, http.Header) {
	l.t.Helper()
	var rd io.Reader
	if body != "" {
		rd = strings.NewReader(body)
	}
	req, _ := http.NewRequest(method, l.base+path, rd)
	if body != "" {
		req.Header.Set("Content-Type", "application/json")
	}
	if token != "" {
		req.Header.Set("Authorization", "Bearer "+token)
	}
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		l.t.Fatalf("%s %s: %v", method, path, err)
	}
	defer resp.Body.Close()
	b, _ := io.ReadAll(resp.Body)
	var m map[string]any
	if len(b) > 0 {
		if err := json.Unmarshal(b, &m); err != nil {
			l.t.Fatalf("%s %s: JSON 아님: %s", method, path, b)
		}
	}
	return resp.StatusCode, m, resp.Header
}

func (l *liveSrv) login(user string) string {
	l.t.Helper()
	st, m, _ := l.do("POST", "/api/v1/auth/login", fmt.Sprintf(`{"username":%q,"password":%q}`, user, config.DefaultDemoPassword), "")
	if st != 200 {
		l.t.Fatalf("로그인 %s = %d %v", user, st, m)
	}
	return m["accessToken"].(string)
}

// stream 은 SSE 를 연다. 200 이면 읽은 건이 ch 로 온다. cancel 로 닫는다.
func (l *liveSrv) stream(path, token, lastID string) (*http.Response, <-chan sseEvent, context.CancelFunc) {
	l.t.Helper()
	ctx, cancel := context.WithCancel(context.Background())
	req, _ := http.NewRequestWithContext(ctx, "GET", l.base+path, nil)
	req.Header.Set("Authorization", "Bearer "+token)
	if lastID != "" {
		req.Header.Set("Last-Event-ID", lastID)
	}
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		cancel()
		l.t.Fatalf("stream %s: %v", path, err)
	}
	ch := make(chan sseEvent, 64)
	if resp.StatusCode == 200 {
		go readSSE(resp.Body, ch)
	} else {
		close(ch)
	}
	l.t.Cleanup(func() { cancel(); _ = resp.Body.Close() })
	return resp, ch, func() { cancel(); _ = resp.Body.Close() }
}

// nextEvent 는 ping 을 건너뛰고 다음 건을 준다.
func nextEvent(t *testing.T, ch <-chan sseEvent, within time.Duration) sseEvent {
	t.Helper()
	deadline := time.Now().Add(within)
	for {
		e := nextSSE(t, ch, time.Until(deadline))
		if e.comment == "" {
			return e
		}
	}
}

func notifOf(t *testing.T, e sseEvent) map[string]any {
	t.Helper()
	if e.event != "notification" || e.id == "" {
		t.Fatalf("notification 이 아니다: %+v", e)
	}
	var m map[string]any
	if err := json.Unmarshal([]byte(e.data), &m); err != nil || m["id"] != e.id {
		t.Fatalf("data = %s", e.data)
	}
	return m
}

// 실제 PG: KYC 철회 → 다시 신청 → 반려(사유) → 신청 → 승인이 투자자 스트림 · 콘솔 스트림에 바로 오고, 목록 · 읽음 ·
// Last-Event-ID 다시 보내기 · 동시 연결 한도(429 STREAM_LIMIT) · 역할 · 리셋(데모 알림 지움) · 종료(bye)까지.
func TestPGNotificationsAndStream(t *testing.T) {
	hub := notify.NewHub(5, 500, 64)
	a, _, _ := pgApp(t, func(d *Deps) {
		d.Hub = hub
		d.Config.Stream.Ping = 150 * time.Millisecond
		d.Config.Stream.Lifetime = 30 * time.Second
		d.Config.Stream.PerDemo = 7 // 공개 데모 계정 상한(운영 기본 50)
	})
	l := listenLive(t, a)
	defer func() { _ = l.app.ShutdownWithTimeout(3 * time.Second) }()
	b, op, br := l.login("investor-b"), l.login("operator"), l.login("broker")
	bID := seed.UserInvestorB

	resp, inv, closeInv := l.stream("/api/v1/me/stream", b, "")
	if resp.StatusCode != 200 || resp.Header.Get("Content-Type") != "text/event-stream" || resp.Header.Get("Cache-Control") != "no-store" ||
		resp.Header.Get("X-Accel-Buffering") != "no" {
		t.Fatalf("스트림 머리 = %d %v", resp.StatusCode, resp.Header)
	}
	e := nextSSE(t, inv, 2*time.Second)
	if e.event != "ready" || !strings.Contains(e.data, `"unread":0`) || !strings.Contains(e.data, `"serverTime"`) {
		t.Fatalf("ready = %+v", e)
	}
	_, ops, _ := l.stream("/api/v1/admin/stream", br, "")
	if e := nextSSE(t, ops, 2*time.Second); e.event != "ready" {
		t.Fatalf("콘솔 ready = %+v", e)
	}
	// ping 은 간격대로(시험 150ms).
	var pings []time.Time
	for len(pings) < 3 {
		e := nextSSE(t, inv, 2*time.Second)
		if e.comment != "ping" {
			t.Fatalf("ping 대신 %+v", e)
		}
		pings = append(pings, e.at)
	}
	if gap := pings[2].Sub(pings[1]); gap < 100*time.Millisecond || gap > 400*time.Millisecond {
		t.Errorf("ping 간격 %s", gap)
	}

	opsOf := func(want string) map[string]any {
		t.Helper()
		e := nextEvent(t, ops, 3*time.Second)
		var m map[string]any
		if e.event != "ops" || e.id != "" || json.Unmarshal([]byte(e.data), &m) != nil {
			t.Fatalf("ops = %+v", e)
		}
		if m["topic"].(string)+"/"+m["action"].(string) != want {
			t.Fatalf("ops = %v, %s 이어야", m, want)
		}
		return m
	}

	// ① 철회(완료 → 철회됨): 투자자에게 kyc.revoked 가 바로.
	start := time.Now()
	if st, m, _ := l.do("POST", "/api/v1/admin/kyc/"+bID+"/revoke", "", op); st != 200 || mapOf(m["kycStatus"])["code"] != "revoked" {
		t.Fatalf("철회 = %d %v", st, m)
	}
	n := notifOf(t, nextEvent(t, inv, 2*time.Second))
	if n["type"] != "kyc.revoked" || n["title"] != "KYC 철회" || n["link"] != "/wallet" || n["eventCode"] != nil || n["readAt"] != nil ||
		mapOf(n["data"])["kycStatus"] != "revoked" {
		t.Errorf("kyc.revoked = %v", n)
	}
	if lag := time.Since(start); lag > 2*time.Second {
		t.Errorf("알림 지연 %s", lag)
	}
	revokedID := n["id"].(string)
	opsOf("kyc/revoked")

	// ② 다시 신청 → 콘솔 kyc/applied(데모 계정은 이름 그대로).
	if st, _, _ := l.do("POST", "/api/v1/me/kyc", "", b); st != 200 {
		t.Fatalf("신청 = %d", st)
	}
	if m := opsOf("kyc/applied"); !strings.Contains(m["summary"].(string), "데모 투자자 B") || m["eventCode"] != nil {
		t.Errorf("applied = %v", m)
	}
	// 같은 상태로 다시 신청하면 ops 가 또 나오지 않는다(바뀐 것만).
	l.do("POST", "/api/v1/me/kyc", "", b)

	// ③ 반려(확인 대기 → 반려됨, 사유).
	if st, m, _ := l.do("POST", "/api/v1/admin/kyc/"+bID+"/revoke", `{"reason":"서류 사진이 흐립니다."}`, op); st != 200 || mapOf(m["kycStatus"])["code"] != "rejected" {
		t.Fatalf("반려 = %d %v", st, m)
	}
	n = notifOf(t, nextEvent(t, inv, 2*time.Second))
	if n["type"] != "kyc.rejected" || n["body"] != "사유: 서류 사진이 흐립니다. 내 지갑에서 다시 신청할 수 있습니다." || mapOf(n["data"])["reason"] != "서류 사진이 흐립니다." {
		t.Errorf("kyc.rejected = %v", n)
	}
	opsOf("kyc/rejected")
	if st, m, _ := l.do("POST", "/api/v1/admin/kyc/"+bID+"/approve", `{"reason":"x"}`, op); st != 422 {
		t.Errorf("승인에 reason = %d %v", st, m)
	}

	// ④ 신청 → 승인.
	l.do("POST", "/api/v1/me/kyc", "", b)
	opsOf("kyc/applied")
	if st, m, _ := l.do("POST", "/api/v1/admin/kyc/"+bID+"/approve", "", op); st != 200 || mapOf(m["kycStatus"])["code"] != "verified" {
		t.Fatalf("승인 = %d %v", st, m)
	}
	n = notifOf(t, nextEvent(t, inv, 2*time.Second))
	if n["type"] != "kyc.verified" || n["body"] != "이제 청약하고 토큰을 받을 수 있습니다." {
		t.Errorf("kyc.verified = %v", n)
	}
	verifiedID := n["id"].(string)
	opsOf("kyc/approved")
	// 이미 승인 → 다시 승인해도 알림 없음.
	l.do("POST", "/api/v1/admin/kyc/"+bID+"/approve", "", op)

	// 목록 · 쪽 나눔 · 읽음.
	st, m, _ := l.do("GET", "/api/v1/me/notifications", "", b)
	items, _ := m["items"].([]any)
	if st != 200 || len(items) != 3 || m["unread"] != float64(3) || m["nextBefore"] != nil {
		t.Fatalf("목록 = %d %v", st, m)
	}
	if mapOf(items[0])["type"] != "kyc.verified" || mapOf(items[2])["type"] != "kyc.revoked" {
		t.Errorf("순서(최근 것부터) = %v", items)
	}
	_, m, _ = l.do("GET", "/api/v1/me/notifications?limit=2", "", b)
	next, _ := m["nextBefore"].(string)
	if len(m["items"].([]any)) != 2 || next == "" {
		t.Fatalf("limit=2 = %v", m)
	}
	_, m, _ = l.do("GET", "/api/v1/me/notifications?limit=2&before="+next, "", b)
	if it := m["items"].([]any); len(it) != 1 || mapOf(it[0])["id"] != revokedID || m["nextBefore"] != nil {
		t.Errorf("다음 쪽 = %v", m)
	}
	for _, q := range []string{"?limit=0", "?limit=51", "?before=abc", "?before=-1"} {
		if st, m, _ := l.do("GET", "/api/v1/me/notifications"+q, "", b); st != 400 || errorOf(t, m) != "BAD_REQUEST" {
			t.Errorf("%s = %d", q, st)
		}
	}
	if st, m, _ := l.do("POST", "/api/v1/me/notifications/read", fmt.Sprintf(`{"ids":[%q]}`, verifiedID), b); st != 200 || m["unread"] != float64(2) {
		t.Errorf("읽음 ids = %d %v", st, m)
	}
	// 다른 계정의 id 는 건드리지 않는다.
	if st, m, _ := l.do("POST", "/api/v1/me/notifications/read", fmt.Sprintf(`{"ids":[%q]}`, revokedID), l.login("investor-a")); st != 200 || m["unread"] != float64(0) {
		t.Errorf("남의 알림 읽음 = %d %v", st, m)
	}
	for _, body := range []string{`{}`, `{"ids":["x"]}`, `{"ids":["0"]}`} {
		if st, m, _ := l.do("POST", "/api/v1/me/notifications/read", body, b); st != 422 || errorOf(t, m) != "VALIDATION_FAILED" {
			t.Errorf("읽음 %s = %d %v", body, st, m)
		}
	}
	if st, m, _ := l.do("POST", "/api/v1/me/notifications/read", `{"all":true,"x":1}`, b); st != 400 {
		t.Errorf("모르는 칸 = %d %v", st, m)
	}
	if st, m, _ := l.do("POST", "/api/v1/me/notifications/read", `{"all":true}`, b); st != 200 || m["unread"] != float64(0) {
		t.Errorf("모두 읽음 = %d %v", st, m)
	}
	_, m, _ = l.do("GET", "/api/v1/me/notifications", "", b)
	if it := mapOf(m["items"].([]any)[0]); it["readAt"] == nil || m["unread"] != float64(0) {
		t.Errorf("읽은 뒤 = %v", m)
	}

	// Last-Event-ID: 그보다 큰 id 만 오래된 것부터 다시 보낸다(ready 뒤).
	_, re, _ := l.stream("/api/v1/me/stream", b, revokedID)
	if e := nextSSE(t, re, 2*time.Second); e.event != "ready" || !strings.Contains(e.data, `"unread":0`) {
		t.Fatalf("다시 붙음 ready = %+v", e)
	}
	r1, r2 := notifOf(t, nextEvent(t, re, 2*time.Second)), notifOf(t, nextEvent(t, re, 2*time.Second))
	if r1["type"] != "kyc.rejected" || r2["type"] != "kyc.verified" || r2["readAt"] == nil {
		t.Errorf("다시 보내기 = %v / %v", r1, r2)
	}

	// 역할: 투자자 스트림은 투자자만, 콘솔 스트림은 콘솔만. 알림 목록도 투자자만.
	for _, c := range []struct{ path, tok string }{{"/api/v1/admin/stream", b}, {"/api/v1/me/stream", op},
		{"/api/v1/me/notifications", op}} {
		if st, m, _ := l.do("GET", c.path, "", c.tok); st != 403 || errorOf(t, m) != "FORBIDDEN" {
			t.Errorf("%s = %d", c.path, st)
		}
	}
	if st, _, _ := l.do("GET", "/api/v1/me/stream", "", ""); st != 401 {
		t.Errorf("토큰 없이 스트림 = %d", st)
	}

	// 동시 연결 한도: 데모 계정 B 는 PerDemo(7) — 지금 2개 → 5개 더 = 7 → 8번째 429 STREAM_LIMIT(오류 꼴 그대로, Retry-After).
	for range 5 {
		if r, _, _ := l.stream("/api/v1/me/stream", b, ""); r.StatusCode != 200 {
			t.Fatalf("한도 안 = %d", r.StatusCode)
		}
	}
	if hub.Count(bID) != 7 {
		t.Fatalf("B 연결 = %d", hub.Count(bID))
	}
	st, m, h := l.do("GET", "/api/v1/me/stream", "", b)
	if st != 429 || errorOf(t, m) != "STREAM_LIMIT" || h.Get("Retry-After") == "" {
		t.Fatalf("8번째 = %d %v", st, m)
	}
	if d := mapOf(mapOf(m["error"])["details"]); d["scope"] != "user" || d["limit"] != float64(7) {
		t.Errorf("details = %v", d)
	}
	// 끊으면 자리가 바로 난다(연결 닫힘 감지 — ping 쓰기 실패를 기다리지 않는다: ping 150ms 두 번보다 빨리).
	closed := time.Now()
	closeInv()
	for hub.Count(bID) > 6 && time.Since(closed) < 3*time.Second {
		time.Sleep(5 * time.Millisecond)
	}
	if hub.Count(bID) != 6 {
		t.Errorf("끊은 뒤 연결 = %d", hub.Count(bID))
	} else if took := time.Since(closed); took > 250*time.Millisecond {
		t.Errorf("끊김을 늦게 알아챔: %s", took)
	}
	if r, _, _ := l.stream("/api/v1/me/stream", b, ""); r.StatusCode != 200 { // 난 자리에 바로 다시 붙는다
		t.Errorf("다시 붙기 = %d", r.StatusCode)
	}

	// 리셋: 데모 투자자 알림은 지운다.
	if st, _, _ := l.do("POST", "/api/v1/admin/demo/reset", "", op); st != 200 {
		t.Fatalf("리셋 = %d", st)
	}
	if _, m, _ := l.do("GET", "/api/v1/me/notifications", "", b); len(m["items"].([]any)) != 0 || m["unread"] != float64(0) {
		t.Errorf("리셋 뒤 = %v", m)
	}

	// 종료: 열린 스트림이 bye(shutdown) 를 받고 Shutdown 이 막히지 않는다.
	t0 := time.Now()
	if err := l.app.ShutdownWithTimeout(5 * time.Second); err != nil {
		t.Errorf("Shutdown = %v", err)
	}
	if took := time.Since(t0); took > 3*time.Second {
		t.Errorf("Shutdown 이 %s 걸림", took)
	}
	sawBye := false
	for e := range re {
		if e.event == "bye" && e.data == `{"reason":"shutdown"}` {
			sawBye = true
		}
	}
	if !sawBye {
		t.Error("종료 때 bye(shutdown) 가 없었다")
	}
}

// 실제 PG: 청약 · 배정 → 발행 → 배정분 전송 → 보내기 → 분배 → 소각이 투자자마다 알림으로 남는다(가짜 게이트웨이).
func TestPGNotificationFlow(t *testing.T) {
	a, _, _ := pgApp(t)
	op, br, tr := a.login("operator"), a.login("broker"), a.login("trustee")
	ta, tb := a.login("investor-a"), a.login("investor-b")
	if st, m, _ := a.do("POST", "/api/v1/admin/demo/reset", `{"preset":"subscription"}`, op); st != 200 {
		t.Fatalf("리셋 = %d %v", st, m)
	}
	_, w, _ := a.do("GET", "/api/v1/public/events/BRF-27", "", "")
	id := w["id"].(string)
	name := w["name"].(string)
	steps := []struct{ path, body, tok string }{
		{"/api/v1/me/subscriptions", `{"eventCode":"BRF-27","units":26}`, tb},
		{"/api/v1/events/" + id + "/allocation/request", "", br},
		{"/api/v1/events/" + id + "/allocation/approve", "", tr},
		{"/api/v1/events/" + id + "/issue", "", op},
		{"/api/v1/events/" + id + "/allocation/deliver", "", op},
		{"/api/v1/me/transfers", `{"eventCode":"BRF-27","to":"investor-b","units":5}`, ta},
		{"/api/v1/me/transfers", `{"eventCode":"BRF-27","to":"investor-x","units":1}`, ta}, // Hook 거부 — 알림 없음
		{"/api/v1/events/" + id + "/sales/batch", `{"batches":4}`, op},
		{"settle", "", ""}, // D-49: 인출 M1~M4 → 정산 요청(SPC) → 확정(신탁)
		{"/api/v1/events/" + id + "/distribute", "", op},
		{"/api/v1/events/" + id + "/close", "", op},
	}
	for _, s := range steps {
		if s.path == "settle" {
			if st, m := a.settleFlow(id); st != 200 {
				t.Fatalf("정산 = %d %v", st, m)
			}
			continue
		}
		if st, m, _ := a.do("POST", s.path, s.body, s.tok); st != 200 && st != 201 {
			t.Fatalf("%s = %d %v", s.path, st, m)
		}
	}
	types := func(tok string) ([]string, []map[string]any) {
		_, m, _ := a.do("GET", "/api/v1/me/notifications?limit=50", "", tok)
		var ts []string
		var ns []map[string]any
		for _, it := range m["items"].([]any) {
			ts = append([]string{mapOf(it)["type"].(string)}, ts...) // 오래된 것부터
			ns = append([]map[string]any{mapOf(it)}, ns...)
		}
		return ts, ns
	}
	// A: 65주 청약 → 50주 배정 → 50주 도착 → (5주 보냄) → 45주 분배 → 45주 소각.
	ats, ans := types(ta)
	if strings.Join(ats, ",") != "subscription.allocated,allocation.delivered,distribution.paid,holding.burned" {
		t.Fatalf("A 알림 = %v", ats)
	}
	if ans[0]["title"] != "배정 확정 · "+name || ans[0]["body"] != "50주가 배정되었습니다. 토큰은 발행 뒤 내 지갑으로 들어옵니다." ||
		ans[0]["eventCode"] != "BRF-27" || ans[0]["link"] != "/portfolio" || mapOf(ans[0]["data"])["refund"] != float64(150_000) {
		t.Errorf("A 배정 = %v", ans[0])
	}
	if d := mapOf(ans[1]["data"]); d["units"] != float64(50) || d["signature"] != "SigTx1" || d["mint"] != "FakeMint1111" {
		t.Errorf("A 도착 = %v", ans[1])
	}
	if ans[2]["body"] != fmt.Sprintf("가상 원화 %s vKRW(1주당 11,848 vKRW)가 내 지갑에 들어왔습니다.", notify.Comma(45*11_848)) || mapOf(ans[2]["data"])["units"] != float64(45) {
		t.Errorf("A 분배 = %v", ans[2])
	}
	if ans[3]["body"] != "정산 · 분배가 끝나 토큰 45주가 소각되었습니다." || ans[3]["title"] != "토큰 소각 · "+name {
		t.Errorf("A 소각 = %v", ans[3])
	}
	// B: 26주 → 20주 배정 → 20주 도착 → A 에게서 5주 받음 → 25주 분배 → 25주 소각.
	bts, bns := types(tb)
	if strings.Join(bts, ",") != "subscription.allocated,allocation.delivered,transfer.received,distribution.paid,holding.burned" {
		t.Fatalf("B 알림 = %v", bts)
	}
	from := mapOf(mapOf(bns[2]["data"])["from"])
	if bns[2]["body"] != "5주를 받았습니다." || from["displayName"] != "데모 투자자 A" || from["wallet"] == "" {
		t.Errorf("B 받음 = %v", bns[2])
	}
	// 알림에 비밀 · 점수 · 이메일이 없다.
	_, m, _ := a.do("GET", "/api/v1/me/notifications?limit=50", "", tb)
	raw, _ := json.Marshal(m)
	for _, bad := range []string{"encryptedSecret", "ENC-SECRET", "score", "verdict", "@"} {
		if strings.Contains(string(raw), bad) {
			t.Errorf("알림에 %s", bad)
		}
	}
	// X(비인가 — 거부된 전송)는 아무것도 받지 않는다.
	if xs, _ := types(a.login("investor-x")); len(xs) != 0 {
		t.Errorf("X 알림 = %v", xs)
	}
}
