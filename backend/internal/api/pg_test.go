package api

import (
	"context"
	"encoding/json"
	"fmt"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"net/url"
	"os"
	"strings"
	"sync"
	"testing"
	"time"

	"gorm.io/driver/postgres"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"

	"github.com/karriz-dev/bustar/backend/internal/chain"
	"github.com/karriz-dev/bustar/backend/internal/config"
	"github.com/karriz-dev/bustar/backend/internal/store"
	"github.com/karriz-dev/bustar/backend/migrations"
	"github.com/karriz-dev/bustar/backend/seed"
)

const pgGatewayToken = "PG-TEST-CHAIN-TOKEN-0123456789"

// fakeGateway 는 체인 게이트웨이(docs/chain-api.md §3)를 흉내 낸다 — devnet 을 부르지 않는다.
type fakeGateway struct {
	mu    sync.Mutex
	calls []string // "path key"
}

func (g *fakeGateway) handler(w http.ResponseWriter, r *http.Request) {
	b, _ := io.ReadAll(r.Body)
	g.mu.Lock()
	g.calls = append(g.calls, r.URL.Path+" "+r.Header.Get("Idempotency-Key"))
	g.mu.Unlock()
	w.Header().Set("Content-Type", "application/json")
	if r.Header.Get("Authorization") != "Bearer "+pgGatewayToken && r.URL.Path != "/v1/health" {
		w.WriteHeader(401)
		_, _ = io.WriteString(w, `{"ok":false,"source":"live","error":{"layer":"gateway","code":"UNAUTHORIZED","message":"x"}}`)
		return
	}
	var body map[string]any
	_ = json.Unmarshal(b, &body)
	idem := fmt.Sprintf(`"idempotency":{"key":%q,"repeated":false,"stored":true}`, r.Header.Get("Idempotency-Key"))
	switch r.URL.Path {
	case "/v1/securities":
		_, _ = fmt.Fprintf(w, `{"ok":true,"source":"live","operation":"security.create","signature":"SigMint1","explorerUrl":"https://explorer.solana.com/tx/SigMint1?cluster=devnet","commitment":"confirmed","slot":10,"error":null,"security":{"mint":"FakeMint1111","supply":%q,"complete":true},"transactions":[{"step":"mint-create","ok":true,"signature":"SigMint1"}],%s}`, body["supply"], idem)
	case "/v1/kyc/approve":
		_, _ = fmt.Fprintf(w, `{"ok":true,"source":"live","operation":"kyc.approve","signature":"SigKyc1","explorerUrl":"https://explorer.solana.com/tx/SigKyc1?cluster=devnet","commitment":"confirmed","slot":11,"error":null,"kyc":{"wallet":%q,"maxBalance":"%v"},%s}`, body["wallet"], body["maxBalance"], idem)
	case "/v1/transfers":
		if body["to"] == "investor-x" {
			_, _ = fmt.Fprintf(w, `{"ok":false,"source":"live","operation":"transfer","signature":"SigRej1","explorerUrl":"https://explorer.solana.com/tx/SigRej1?cluster=devnet","commitment":"confirmed","slot":12,"error":{"layer":"hook","code":"RECIPIENT_NOT_WHITELISTED","message":"받는 지갑이 화이트리스트에 없습니다","customCode":6001},"transfer":{"amount":%q},%s}`, body["amount"], idem)
			return
		}
		_, _ = fmt.Fprintf(w, `{"ok":true,"source":"live","operation":"transfer","signature":"SigTx1","explorerUrl":"https://explorer.solana.com/tx/SigTx1?cluster=devnet","commitment":"confirmed","slot":13,"error":null,"transfer":{"amount":%q},%s}`, body["amount"], idem)
	default:
		w.WriteHeader(404)
		_, _ = io.WriteString(w, `{"ok":false,"source":"live","error":{"layer":"gateway","code":"NOT_FOUND","message":"x"}}`)
	}
}

func (g *fakeGateway) count(prefix string) int {
	g.mu.Lock()
	defer g.mu.Unlock()
	n := 0
	for _, c := range g.calls {
		if strings.HasPrefix(c, prefix) {
			n++
		}
	}
	return n
}

// pgApp 은 BUSTAR_TEST_DATABASE_URL 이 있을 때만 임시 스키마 위에 앱을 띄운다(접속 주소는 출력하지 않는다).
func pgApp(t *testing.T) (*testApp, *fakeGateway, *gorm.DB) {
	t.Helper()
	dsn := os.Getenv("BUSTAR_TEST_DATABASE_URL")
	if dsn == "" {
		t.Skip("BUSTAR_TEST_DATABASE_URL 이 없어 실제 Postgres 시험을 건너뜁니다")
	}
	admin, err := gorm.Open(postgres.Open(dsn), &gorm.Config{Logger: logger.Discard})
	if err != nil {
		t.Fatal("시험 DB 연결 실패")
	}
	schema := "test_api_" + strings.ReplaceAll(store.NewID()[:8], "-", "")
	if err := admin.Exec(`CREATE SCHEMA ` + schema).Error; err != nil {
		t.Fatal("임시 스키마 생성 실패")
	}
	t.Cleanup(func() {
		_ = admin.Exec(`DROP SCHEMA ` + schema + ` CASCADE`).Error
		if s, err := admin.DB(); err == nil {
			_ = s.Close()
		}
	})
	u, err := url.Parse(dsn)
	if err != nil {
		t.Fatal("시험 DB 주소를 해석하지 못함")
	}
	q := u.Query()
	q.Set("search_path", schema)
	u.RawQuery = q.Encode()

	log := slog.New(slog.NewTextHandler(io.Discard, nil))
	hash, err := HashPassword(config.DefaultDemoPassword)
	if err != nil {
		t.Fatal(err)
	}
	st := store.New(u.String(), log)
	var db *gorm.DB
	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()
	st.Run(ctx, func(ctx context.Context, d *gorm.DB) (int, error) {
		n, err := store.Migrate(ctx, d, migrations.FS)
		if err != nil {
			return n, err
		}
		db = d
		_, err = store.SeedDemo(ctx, d, hash, false, seed.PresetDefault)
		return n, err
	})
	if !st.Info().Ready {
		t.Fatalf("Store 준비 안 됨: %s", st.Info().LastError)
	}
	t.Cleanup(st.Close)

	g := &fakeGateway{}
	gw := httptest.NewServer(http.HandlerFunc(g.handler))
	t.Cleanup(gw.Close)
	cfg := testConfig(true)
	cfg.LoginPerMinute, cfg.PublicPerMinute, cfg.AI.IPPerMinute = 1000, 1000, 1000
	cfg.AI.UserDaily, cfg.AI.GlobalDaily = 0, 0
	app := New(Deps{Config: cfg, Store: st, Log: log, DemoPasswordHash: hash, Started: time.Now(),
		Chain: chain.New(gw.URL, pgGatewayToken, 5*time.Second)})
	return &testApp{t: t, app: app}, g, db
}

func (a *testApp) login(user string) string {
	a.t.Helper()
	st, m, _ := a.do("POST", "/api/v1/auth/login", fmt.Sprintf(`{"username":%q,"password":%q}`, user, config.DefaultDemoPassword), "")
	if st != 200 {
		a.t.Fatalf("로그인 %s = %d %v", user, st, m)
	}
	return m["accessToken"].(string)
}

func (a *testApp) raw(method, path, token string) string {
	a.t.Helper()
	req := httptest.NewRequest(method, path, nil)
	if token != "" {
		req.Header.Set("Authorization", "Bearer "+token)
	}
	resp, err := a.app.Test(req)
	if err != nil {
		a.t.Fatal(err)
	}
	defer resp.Body.Close()
	b, _ := io.ReadAll(resp.Body)
	return string(b)
}

// D-25: 투자자에게 가는 응답에 STAR Score(점수 · 판정 · 지표)가 없다. 목록의 쪽 나눔 total 은 빼고 본다.
func assertNoScore(t *testing.T, where, body string) {
	t.Helper()
	var v map[string]any
	if err := json.Unmarshal([]byte(body), &v); err != nil {
		t.Fatalf("%s: JSON 아님", where)
	}
	if _, isList := v["items"]; isList {
		b, _ := json.Marshal(v["items"])
		body = string(b)
	}
	for _, k := range []string{`"latestScore"`, `"total"`, `"verdict"`, `"indicators"`, `"groups"`, `"grade"`, `"starScore"`, `"score"`} {
		if strings.Contains(body, k) {
			t.Errorf("%s 에 %s 가 있다(D-25)", where, k)
		}
	}
}

func metricsOf(t *testing.T, m map[string]any) map[string]any {
	t.Helper()
	mt, ok := m["metrics"].(map[string]any)
	if !ok {
		t.Fatalf("metrics 가 없다: %v", m)
	}
	return mt
}

// D-24 · D-25 · K23: 승인 전에는 공개 · 투자자 응답에 위험 숫자가 없고, 승인(⑤) 뒤에는 저장된 M1 값이 실린다.
func TestPGPublicMetricsAndInvestorGate(t *testing.T) {
	a, _, _ := pgApp(t)
	inv, op := a.login("investor-a"), a.login("operator")

	// 승인 전(기본 시드: WAVE-27 등록 · YEONGDO-27 채점).
	for _, code := range []string{"WAVE-27", "YEONGDO-27"} {
		st, m, _ := a.do("GET", "/api/v1/public/events/"+code, "", "")
		if st != 200 {
			t.Fatalf("%s = %d", code, st)
		}
		mt := metricsOf(t, m)
		if mt["disclosed"] != false || mt["notice"] != "증권신고서와 함께 공시" || mt["reason"] != "before_approval" || len(mt) != 3 {
			t.Errorf("%s 승인 전 metrics = %v", code, mt)
		}
		assertNoScore(t, "public "+code, a.raw("GET", "/api/v1/public/events/"+code, ""))
	}
	body := a.raw("GET", "/api/v1/public/events", "")
	assertNoScore(t, "public list", body)
	for _, n := range []string{"65.3", "37.5", "breakEven", "lossStart"} {
		if strings.Contains(body, n) {
			t.Errorf("승인 전 공개 목록에 %s", n)
		}
	}
	waveID := "e0000000-0000-4000-8000-000000000027"
	_, ev, _ := a.do("GET", "/api/v1/public/events/WAVE-27", "", "")
	waveID = ev["id"].(string)

	// K23: 투자자 역할은 콘솔 주소를 못 받고, 승인 전 시뮬레이션은 403 NOT_DISCLOSED.
	for _, p := range []string{"/api/v1/events", "/api/v1/events/" + waveID, "/api/v1/score/catalog",
		"/api/v1/events/" + waveID + "/score", "/api/v1/events/" + waveID + "/score/evidence",
		"/api/v1/events/" + waveID + "/filing", "/api/v1/events/" + waveID + "/filing/checks", "/api/v1/events/" + waveID + "/chain"} {
		if st, m, _ := a.do("GET", p, "", inv); st != 403 || errorOf(t, m) != "FORBIDDEN" {
			t.Errorf("투자자 %s = %d %v", p, st, m)
		}
	}
	st, m, _ := a.do("GET", "/api/v1/events/"+waveID+"/simulation", "", inv)
	if st != 403 || errorOf(t, m) != "NOT_DISCLOSED" {
		t.Errorf("투자자 승인 전 시뮬 = %d %v", st, m)
	}
	if d := m["error"].(map[string]any)["details"].(map[string]any); d["disclosed"] != false || d["reason"] != "before_approval" {
		t.Errorf("details = %v", d)
	}
	// 콘솔 역할은 그대로.
	if st, _, _ := a.do("GET", "/api/v1/events/"+waveID+"/simulation", "", op); st != 200 {
		t.Errorf("운영자 시뮬 = %d", st)
	}
	if st, _, _ := a.do("GET", "/api/v1/events/"+waveID, "", a.login("broker")); st != 200 {
		t.Errorf("증권사 종목 = %d", st)
	}

	// 승인 상태 시드로 리셋 → WAVE-27 은 승인(채점 72 → 구조 설계 확정 78 판), YEONGDO-27 은 채점 그대로.
	st, m, _ = a.do("POST", "/api/v1/admin/demo/reset", `{"preset":"approved"}`, op)
	if st != 200 || m["preset"] != "approved" {
		t.Fatalf("리셋 = %d %v", st, m)
	}
	if st, m, _ := a.do("POST", "/api/v1/admin/demo/reset", `{"preset":"nope"}`, op); st != 422 || errorOf(t, m) != "VALIDATION_FAILED" {
		t.Errorf("모르는 preset = %d %v", st, m)
	}
	_, w, _ := a.do("GET", "/api/v1/public/events/WAVE-27", "", "")
	mt := metricsOf(t, w)
	if mt["disclosed"] != true {
		t.Fatalf("승인 뒤 metrics = %v", mt)
	}
	pct := func(k string) any { return mt[k].(map[string]any)["sellThrough"].(map[string]any)["pct"] }
	if pct("breakEven") != 65.3 || pct("lossStart") != 37.5 || mt["subordinatedAmount"] != float64(200_000_000) ||
		mt["baseReturn"].(map[string]any)["pct"] != 14.2 || mt["baseSellThrough"].(map[string]any)["pct"] != 85.0 ||
		mt["investorProfitShare"].(map[string]any)["pct"] != 40.0 || mt["asOf"] == nil {
		t.Errorf("WAVE-27 승인 뒤 = %v", mt)
	}
	rows := mt["sensitivity"].([]any)
	if len(rows) != 4 || rows[1].(map[string]any)["isBase"] != true {
		t.Errorf("민감도 = %v", rows)
	}
	assertNoScore(t, "public WAVE-27 승인 뒤", a.raw("GET", "/api/v1/public/events/WAVE-27", ""))
	_, y, _ := a.do("GET", "/api/v1/public/events/YEONGDO-27", "", "")
	if metricsOf(t, y)["disclosed"] != false {
		t.Errorf("YEONGDO-27 은 승인 전이다")
	}
	// 투자자: 승인된 종목의 시뮬은 받는다(공시 뒤), 승인 전 종목은 여전히 403.
	inv = a.login("investor-a")
	_, w, _ = a.do("GET", "/api/v1/public/events/WAVE-27", "", "")
	waveID = w["id"].(string)
	if st, _, _ := a.do("GET", "/api/v1/events/"+waveID+"/simulation", "", inv); st != 200 {
		t.Errorf("투자자 승인 뒤 시뮬 = %d", st)
	}
	assertNoScore(t, "투자자 시뮬", a.raw("GET", "/api/v1/events/"+waveID+"/simulation", inv))
	if st, _, _ := a.do("GET", "/api/v1/events/"+y["id"].(string)+"/simulation", "", inv); st != 403 {
		t.Errorf("투자자 YEONGDO 시뮬 = %d", st)
	}
}

// T11 · 체인: 승인 전 발행은 게이트웨이를 부르지 않고 409. 승인 뒤 발행 → KYC → 전송 · 거부가 기록된다.
// 리셋하면 기록은 남고 종목 연결만 끊긴다(다음 발행은 새 mint).
func TestPGChainFlow(t *testing.T) {
	a, g, db := pgApp(t)
	op := a.login("operator")
	_, w, _ := a.do("GET", "/api/v1/public/events/WAVE-27", "", "")
	id := w["id"].(string)

	st, m, _ := a.do("POST", "/api/v1/events/"+id+"/issue", "", op)
	if st != 409 || errorOf(t, m) != "STATE_CONFLICT" || g.count("/v1/") != 0 {
		t.Fatalf("승인 전 발행 = %d %v, 게이트웨이 호출 %d", st, m, g.count("/v1/"))
	}
	if st, m, _ := a.do("POST", "/api/v1/events/"+id+"/chain/kyc", `{"wallet":"investor-a","action":"approve"}`, op); st != 409 || errorOf(t, m) != "STATE_CONFLICT" {
		t.Errorf("발행 전 KYC = %d %v", st, m)
	}
	if st, _, _ := a.do("POST", "/api/v1/events/"+id+"/issue", "", a.login("issuer")); st != 403 {
		t.Errorf("발행사가 발행 = %d", st)
	}

	if st, _, _ := a.do("POST", "/api/v1/admin/demo/reset", `{"preset":"approved"}`, op); st != 200 {
		t.Fatal("리셋")
	}
	_, w, _ = a.do("GET", "/api/v1/public/events/WAVE-27", "", "")
	id = w["id"].(string)
	st, m, _ = a.do("POST", "/api/v1/events/"+id+"/issue", "", op)
	if st != 200 {
		t.Fatalf("발행 = %d %v", st, m)
	}
	ch := m["chain"].(map[string]any)
	if ch["ok"] != true || ch["source"] != "live" || ch["mint"] != "FakeMint1111" || ch["signature"] != "SigMint1" ||
		m["event"].(map[string]any)["status"].(map[string]any)["code"] != "issued" {
		t.Errorf("발행 응답 = %v", m)
	}
	if !strings.HasPrefix(ch["requestKey"].(string), "bustar.issue."+id+".") {
		t.Errorf("멱등 키 = %v", ch["requestKey"])
	}
	// 다시 발행 → 409(발행 상태), 게이트웨이 호출은 1번 그대로.
	if st, _, _ := a.do("POST", "/api/v1/events/"+id+"/issue", "", op); st != 409 || g.count("/v1/securities") != 1 {
		t.Errorf("두 번째 발행 = %d, 호출 %d", st, g.count("/v1/securities"))
	}
	// 공개 응답은 발행 뒤에도 투자 정보를 싣는다.
	_, w, _ = a.do("GET", "/api/v1/public/events/WAVE-27", "", "")
	if metricsOf(t, w)["disclosed"] != true {
		t.Error("발행 뒤 metrics")
	}

	// KYC: 투자자 A 는 승인(원화 한도 → 토큰 수량), 투자자 X(비인가)는 422 로 게이트웨이를 부르지 않는다.
	st, m, _ = a.do("POST", "/api/v1/events/"+id+"/chain/kyc", `{"wallet":"investor-a","action":"approve","limitWon":5000000}`, op)
	if st != 200 || m["chain"].(map[string]any)["ok"] != true {
		t.Errorf("KYC A = %d %v", st, m)
	}
	if det := m["chain"].(map[string]any)["detail"].(map[string]any); det["kyc"].(map[string]any)["maxBalance"] != "500" {
		t.Errorf("한도 환산 = %v", det)
	}
	if st, m, _ := a.do("POST", "/api/v1/events/"+id+"/chain/kyc", `{"wallet":"investor-x","action":"approve"}`, op); st != 422 || errorOf(t, m) != "VALIDATION_FAILED" {
		t.Errorf("KYC X = %d %v", st, m)
	}
	if g.count("/v1/kyc") != 1 {
		t.Errorf("KYC 호출 %d", g.count("/v1/kyc"))
	}
	// 전송: A 로는 성공, X 로는 체인(Hook)이 거부 — 200 + chain.ok:false + layer · code.
	st, m, _ = a.do("POST", "/api/v1/events/"+id+"/chain/transfers", `{"from":"issuer","to":"investor-a","amount":10}`, op)
	if st != 200 || m["chain"].(map[string]any)["ok"] != true {
		t.Errorf("전송 A = %d %v", st, m)
	}
	st, m, _ = a.do("POST", "/api/v1/events/"+id+"/chain/transfers", `{"from":"issuer","to":"investor-x","amount":10}`, op)
	ch = m["chain"].(map[string]any)
	if st != 200 || ch["ok"] != false || ch["signature"] != "SigRej1" {
		t.Errorf("전송 X = %d %v", st, m)
	}
	if e := ch["error"].(map[string]any); e["layer"] != "hook" || e["code"] != "RECIPIENT_NOT_WHITELISTED" {
		t.Errorf("거부 = %v", e)
	}
	// 같은 전송을 다시 하면 회차가 올라간 새 키(끝난 호출은 이어 하지 않는다).
	a.do("POST", "/api/v1/events/"+id+"/chain/transfers", `{"from":"issuer","to":"investor-x","amount":10}`, op)
	keys := map[string]bool{}
	for _, c := range g.calls {
		keys[c] = true
	}
	if len(keys) != len(g.calls) {
		t.Errorf("끝난 호출에 같은 키를 다시 썼다: %v", g.calls)
	}
	if st, m, _ := a.do("POST", "/api/v1/events/"+id+"/chain/transfers", `{"from":"issuer","to":"issuer","amount":0}`, op); st != 422 {
		t.Errorf("잘못된 전송 = %d %v", st, m)
	}
	if st, _, _ := a.do("POST", "/api/v1/events/"+id+"/chain/transfers", `{"from":"issuer","to":"investor-x","amount":1,"replayScene":"security-create"}`, op); st != 422 {
		t.Errorf("맞지 않는 장면 = %d", st)
	}
	// 기록: 최근 것부터, mint 가 실린다.
	st, m, _ = a.do("GET", "/api/v1/events/"+id+"/chain?pageSize=10", "", a.login("trustee"))
	if st != 200 || m["total"] != float64(5) || m["mint"].(map[string]any)["address"] != "FakeMint1111" {
		t.Errorf("체인 기록 = %d %v", st, m)
	}
	first := m["items"].([]any)[0].(map[string]any)
	if first["operation"] != "transfer" || first["error"].(map[string]any)["layer"] != "hook" {
		t.Errorf("최근 기록 = %v", first)
	}
	// 고칠 수 없다.
	if err := db.Exec(`UPDATE chain_ops SET ok = true`).Error; err == nil {
		t.Error("chain_ops 를 고쳤다")
	}

	// 리셋: 기록은 남고(event_id NULL) 종목은 승인 상태로 — 다음 발행은 새 키(새 mint).
	if st, _, _ := a.do("POST", "/api/v1/admin/demo/reset", `{"preset":"approved"}`, op); st != 200 {
		t.Fatal("두 번째 리셋")
	}
	var kept, linked int64
	db.Raw(`SELECT count(*) FROM chain_ops`).Scan(&kept)
	db.Raw(`SELECT count(*) FROM chain_ops WHERE event_id IS NOT NULL`).Scan(&linked)
	if kept != 5 || linked != 0 {
		t.Errorf("리셋 뒤 기록 %d · 연결 %d", kept, linked)
	}
	time.Sleep(1100 * time.Millisecond) // 멱등 키의 회차(리셋 시각, 초 단위)가 달라지게
	if st, _, _ := a.do("POST", "/api/v1/admin/demo/reset", `{"preset":"approved"}`, op); st != 200 {
		t.Fatal("세 번째 리셋")
	}
	_, w, _ = a.do("GET", "/api/v1/public/events/WAVE-27", "", "")
	if st, _, _ := a.do("POST", "/api/v1/events/"+w["id"].(string)+"/issue", "", op); st != 200 || g.count("/v1/securities") != 2 {
		t.Errorf("리셋 뒤 발행 = %d, 호출 %d", st, g.count("/v1/securities"))
	}
	if len(map[string]bool{g.calls[0]: true, g.calls[len(g.calls)-1]: true}) != 2 {
		t.Errorf("리셋 뒤 발행이 같은 키: %v", g.calls)
	}
}

// T08: 구조 설계 확정 → 초안(키 없음 = 규칙 문단) → 누락 1(이해상충 · 후순위) → 기재하면 해소. 판은 덧붙는다.
// T07: 근거 문장 GET 은 LLM 없이 규칙 문장(not_generated), POST 는 키가 없으면 대체 응답.
func TestPGFilingAndEvidence(t *testing.T) {
	a, _, db := pgApp(t)
	iss := a.login("issuer")
	_, w, _ := a.do("GET", "/api/v1/public/events/WAVE-27", "", "")
	id := w["id"].(string)

	if st, m, _ := a.do("POST", "/api/v1/events/"+id+"/filing/draft", "", iss); st != 409 || errorOf(t, m) != "STATE_CONFLICT" {
		t.Errorf("구조 설계 전 초안 = %d %v", st, m)
	}
	if st, m, _ := a.do("GET", "/api/v1/events/"+id+"/filing", "", iss); st != 404 || errorOf(t, m) != "FILING_NOT_FOUND" {
		t.Errorf("초안 없음 = %d %v", st, m)
	}
	if st, m, _ := a.do("GET", "/api/v1/events/"+id+"/score/evidence", "", iss); st != 404 || errorOf(t, m) != "SCORE_NOT_FOUND" {
		t.Errorf("채점 전 근거 = %d %v", st, m)
	}
	if st, m, _ := a.do("POST", "/api/v1/events/"+id+"/score", "", iss); st != 200 {
		t.Fatalf("채점 = %d %v", st, m)
	}
	// 근거 문장(채점 기록 72점).
	st, m, _ := a.do("GET", "/api/v1/events/"+id+"/score/evidence", "", iss)
	if st != 200 || m["total"] != float64(72) || len(m["indicators"].([]any)) != 10 ||
		m["agent"].(map[string]any)["fallbackReason"] != "not_generated" {
		t.Errorf("근거 GET = %d %v", st, m)
	}
	st, m, _ = a.do("POST", "/api/v1/events/"+id+"/score/evidence", "", iss)
	if st != 200 || m["agent"].(map[string]any)["source"] != "fallback" {
		t.Errorf("근거 POST = %d %v", st, m)
	}
	s0 := m["indicators"].([]any)[0].(map[string]any)["sentences"].([]any)[0].(map[string]any)
	if s0["origin"] != "rules" || len(s0["sources"].([]any)) == 0 || s0["sources"].([]any)[0].(map[string]any)["label"] == "" {
		t.Errorf("근거 문장 = %v", s0)
	}

	// 구조 설계 확정(기본 보강) → 78.
	st, m, _ = a.do("POST", "/api/v1/events/"+id+"/structure", "", iss)
	if st != 200 {
		t.Fatalf("구조 설계 = %d %v", st, m)
	}
	st, m, _ = a.do("GET", "/api/v1/events/"+id+"/filing/checks", "", iss)
	if st != 200 || m["summary"].(map[string]any)["missing"] != float64(1) || m["basis"].(map[string]any)["kind"] != "structured" {
		t.Errorf("점검표 = %d %v", st, m)
	}
	st, m, _ = a.do("POST", "/api/v1/events/"+id+"/filing/draft", "", iss)
	if st != 200 {
		t.Fatalf("초안 = %d %v", st, m)
	}
	f := m["filing"].(map[string]any)
	sum := f["summary"].(map[string]any)
	if f["version"] != float64(1) || sum["done"] != float64(5) || sum["check"] != float64(1) || sum["evidence"] != float64(1) ||
		sum["missing"] != float64(1) || sum["failedChecks"] != float64(1) || m["event"].(map[string]any)["status"].(map[string]any)["code"] != "filing_draft" {
		t.Errorf("초안 1 = %v", m)
	}
	secs := f["sections"].([]any)
	first := secs[0].(map[string]any)["paragraphs"].([]any)[0].(string)
	if !strings.Contains(first, "37.5%") || !strings.Contains(first, "65.3%") {
		t.Errorf("요약 첫 문단 = %s", first)
	}
	if secs[6].(map[string]any)["status"].(map[string]any)["code"] != "missing" || len(secs[6].(map[string]any)["paragraphs"].([]any)) != 0 {
		t.Errorf("이해상충 항목 = %v", secs[6])
	}
	// 누락이 있으면 광고 심사로 못 간다.
	if st, m, _ := a.do("POST", "/api/v1/events/"+id+"/ads/submit", "", iss); st != 409 || errorOf(t, m) != "FILING_INCOMPLETE" {
		t.Errorf("누락 상태 광고 심사 = %d %v", st, m)
	}
	// 기재하면 누락 해소(판 2). 빈 본문으로 다시 만들면 기재 사항을 이어받는다(판 3).
	st, m, _ = a.do("POST", "/api/v1/events/"+id+"/filing/draft", `{"facts":{"conflictDisclosed":true}}`, iss)
	if st != 200 || m["filing"].(map[string]any)["version"] != float64(2) ||
		m["filing"].(map[string]any)["summary"].(map[string]any)["missing"] != float64(0) {
		t.Errorf("초안 2 = %d %v", st, m)
	}
	_, m, _ = a.do("POST", "/api/v1/events/"+id+"/filing/draft", "", iss)
	if m["filing"].(map[string]any)["facts"].(map[string]any)["conflictDisclosed"] != true {
		t.Errorf("기재 사항 이어받기 = %v", m["filing"])
	}
	st, m, _ = a.do("GET", "/api/v1/events/"+id+"/filing?version=1", "", a.login("broker"))
	if st != 200 || m["filing"].(map[string]any)["summary"].(map[string]any)["missing"] != float64(1) {
		t.Errorf("판 1 읽기 = %d %v", st, m)
	}
	if err := db.Exec(`UPDATE filings SET version = 9`).Error; err == nil {
		t.Error("filings 를 고쳤다")
	}
	// 구조 설계 뒤 재채점은 여전히 409.
	if st, m, _ := a.do("POST", "/api/v1/events/"+id+"/score", "", iss); st != 409 {
		t.Errorf("재채점 = %d %v", st, m)
	}

	// T11: 광고 심사로(Maker) → 승인(Checker). 같은 사람이면 409 MAKER_CHECKER. 승인 전에는 발행 409.
	op, brk := a.login("operator"), a.login("broker")
	if st, m, _ := a.do("POST", "/api/v1/events/"+id+"/approve", "", brk); st != 409 || errorOf(t, m) != "STATE_CONFLICT" {
		t.Errorf("심사 전 승인 = %d %v", st, m)
	}
	if st, m, _ := a.do("POST", "/api/v1/events/"+id+"/ads/submit", "", op); st != 200 ||
		m["event"].(map[string]any)["status"].(map[string]any)["code"] != "ad_review" {
		t.Fatalf("광고 심사로 = %d %v", st, m)
	}
	if st, m, _ := a.do("POST", "/api/v1/events/"+id+"/issue", "", op); st != 409 || errorOf(t, m) != "STATE_CONFLICT" {
		t.Errorf("승인 전 발행 = %d %v", st, m)
	}
	if st, m, _ := a.do("POST", "/api/v1/events/"+id+"/approve", "", iss); st != 403 {
		t.Errorf("발행사 승인 = %d %v", st, m)
	}
	if st, m, _ := a.do("POST", "/api/v1/events/"+id+"/approve", "", op); st != 409 || errorOf(t, m) != "MAKER_CHECKER" {
		t.Errorf("같은 사람 승인 = %d %v", st, m)
	}
	_, w, _ = a.do("GET", "/api/v1/public/events/WAVE-27", "", "")
	if metricsOf(t, w)["disclosed"] != false {
		t.Error("승인 전 공개")
	}
	st, m, _ = a.do("POST", "/api/v1/events/"+id+"/approve", "", brk)
	if st != 200 || m["event"].(map[string]any)["status"].(map[string]any)["code"] != "approved" {
		t.Fatalf("승인 = %d %v", st, m)
	}
	ap := m["approval"].(map[string]any)
	if ap["filingVersion"] != float64(3) || ap["makerId"] == ap["checkerId"] || m["metrics"].(map[string]any)["disclosed"] != true {
		t.Errorf("승인 응답 = %v", m)
	}
	_, w, _ = a.do("GET", "/api/v1/public/events/WAVE-27", "", "")
	mt := metricsOf(t, w)
	if mt["disclosed"] != true || mt["lossStart"].(map[string]any)["sellThrough"].(map[string]any)["pct"] != 37.5 {
		t.Errorf("승인 뒤 공개 = %v", mt)
	}
	if st, m, _ := a.do("POST", "/api/v1/events/"+id+"/issue", "", op); st != 200 || m["chain"].(map[string]any)["mint"] != "FakeMint1111" {
		t.Errorf("승인 뒤 발행 = %d %v", st, m)
	}
}
