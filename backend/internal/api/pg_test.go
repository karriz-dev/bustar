package api

import (
	"context"
	"crypto/sha256"
	"encoding/json"
	"fmt"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"net/url"
	"os"
	"slices"
	"sort"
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
	mu        sync.Mutex
	calls     []string         // "path key"
	balances  map[string]int64 // 지갑(이름 · 공개키) → 보유(mint 하나)
	whitelist map[string]bool  // KYC 승인된 지갑
	vkrw      map[string]int64 // 받은 분배(vKRW)
	walletErr string           // 지갑 만들기를 이 코드로 실패시킨다(시험용)
	delay     time.Duration    // 전송을 이만큼 늦춘다(예산 시험용)
}

// fakePub 은 walletRef 에서 만든 가짜 base58 공개키다.
func fakePub(ref string) string {
	const alpha = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz"
	h := sha256.Sum256([]byte(ref))
	out := make([]byte, 44)
	for i := range out {
		out[i] = alpha[int(h[i%32]+byte(i))%len(alpha)]
	}
	return string(out)
}

func fakeSecret(ref string) string { return "ENC-SECRET-" + ref }

// keys 는 보유 지갑을 정렬해 준다(데모 이름 먼저).
func (g *fakeGateway) keys() []string {
	var out []string
	out = append(out, fakeWallets...)
	var users []string
	for k := range g.balances {
		if !slices.Contains(fakeWallets, k) {
			users = append(users, k)
		}
	}
	sort.Strings(users)
	return append(out, users...)
}

func labelJSON(k string) string {
	if slices.Contains(fakeWallets, k) {
		return fmt.Sprintf("%q", k)
	}
	return "null"
}

func walletOfKey(k string) string {
	if slices.Contains(fakeWallets, k) {
		return "W-" + k
	}
	return k
}

var fakeWallets = []string{"issuer", "investor-a", "investor-b", "investor-x"}

func (g *fakeGateway) supply() int64 {
	var n int64
	for _, v := range g.balances {
		n += v
	}
	return n
}

func (g *fakeGateway) handler(w http.ResponseWriter, r *http.Request) {
	b, _ := io.ReadAll(r.Body)
	g.mu.Lock()
	g.calls = append(g.calls, r.URL.Path+" "+r.Header.Get("Idempotency-Key"))
	delay := g.delay
	g.mu.Unlock()
	if delay > 0 && r.URL.Path == "/v1/transfers" {
		select {
		case <-time.After(delay):
		case <-r.Context().Done():
			return
		}
	}
	w.Header().Set("Content-Type", "application/json")
	if r.Header.Get("Authorization") != "Bearer "+pgGatewayToken && r.URL.Path != "/v1/health" {
		w.WriteHeader(401)
		_, _ = io.WriteString(w, `{"ok":false,"source":"live","error":{"layer":"gateway","code":"UNAUTHORIZED","message":"x"}}`)
		return
	}
	var body map[string]any
	_ = json.Unmarshal(b, &body)
	idem := fmt.Sprintf(`"idempotency":{"key":%q,"repeated":false,"stored":true}`, r.Header.Get("Idempotency-Key"))
	g.mu.Lock()
	defer g.mu.Unlock()
	if g.balances == nil {
		g.balances = map[string]int64{}
	}
	if g.whitelist == nil {
		g.whitelist, g.vkrw = map[string]bool{}, map[string]int64{}
	}
	if pk, ok := strings.CutPrefix(r.URL.Path, "/v1/wallets/"); ok && r.Method == http.MethodGet {
		// 데모 지갑은 이름으로 보유를 적어 두었다 — 실제 게이트웨이처럼 공개키로 읽어도 같은 보유가 보이게.
		for _, u := range seed.Users() {
			if u.PublicKey != "" && u.PublicKey == pk && u.WalletLabel != "" {
				pk = u.WalletLabel
			}
		}
		sec := "[]"
		if _, has := g.balances[pk]; has || g.whitelist[pk] {
			sec = fmt.Sprintf(`[{"mint":"FakeMint1111","symbol":"BRF-27","balance":"%d","tokenAccountExists":true,"accountState":"initialized","frozen":false,"whitelisted":%t}]`,
				g.balances[pk], g.whitelist[pk])
		}
		_, _ = fmt.Fprintf(w, `{"ok":true,"source":"live","wallet":{"publicKey":%q,"kind":"user"},"securities":%s,"payout":{"mint":"VKRW1111","symbol":"vKRW","balance":"%d"},"asOf":{"slot":30,"at":"2026-12-06T01:00:00.000Z"},"cache":{"hit":false,"stale":false}}`,
			pk, sec, g.vkrw[pk])
		return
	}
	switch r.URL.Path {
	case "/v1/wallets":
		if g.walletErr != "" {
			w.WriteHeader(429)
			_, _ = fmt.Fprintf(w, `{"ok":false,"source":"live","error":{"layer":"gateway","code":%q,"message":"x"}}`, g.walletErr)
			return
		}
		ref := body["walletRef"].(string)
		_, _ = fmt.Fprintf(w, `{"ok":true,"source":"live","operation":"wallet.create","wallet":{"walletRef":%q,"publicKey":%q,"explorerUrl":"x","custodial":true,"encryptedSecret":%q,"keyVersion":1,"alg":"AES-256-GCM"},"tokenAccount":null,"signature":null,%s}`,
			ref, fakePub(ref), fakeSecret(ref), idem)
		return
	case "/v1/securities/FakeMint1111/holders":
		var hs []string
		for _, wl := range g.keys() {
			hs = append(hs, fmt.Sprintf(`{"label":%s,"wallet":%q,"balance":"%d"}`, labelJSON(wl), walletOfKey(wl), g.balances[wl]))
		}
		_, _ = fmt.Fprintf(w, `{"ok":true,"mint":"FakeMint1111","supply":"%d","holders":[%s]}`, g.supply(), strings.Join(hs, ","))
		return
	case "/v1/securities/FakeMint1111/supply":
		_, _ = fmt.Fprintf(w, `{"ok":true,"mint":"FakeMint1111","supply":"%d","explorerUrl":"x"}`, g.supply())
		return
	case "/v1/burns":
		before := g.supply()
		var hs []string
		if items, ok := body["burns"].([]any); ok {
			for _, it := range items {
				m := it.(map[string]any)
				wl, amt := m["wallet"].(string), int64(m["amount"].(float64))
				g.balances[wl] -= amt
				hs = append(hs, fmt.Sprintf(`{"label":%q,"amount":"%d","signature":"SigBurnP"}`, wl, amt))
			}
		} else {
			for _, wl := range g.keys() {
				if g.balances[wl] > 0 {
					hs = append(hs, fmt.Sprintf(`{"label":%q,"amount":"%d","signature":"SigBurnA"}`, wl, g.balances[wl]))
					g.balances[wl] = 0
				}
			}
		}
		_, _ = fmt.Fprintf(w, `{"ok":true,"source":"live","operation":"burn","signature":"SigBurn","explorerUrl":"x","commitment":"confirmed","slot":20,"error":null,"burn":{"mint":"FakeMint1111","holders":[%s],"supplyBefore":"%d","supplyAfter":"%d","complete":%t},%s}`,
			strings.Join(hs, ","), before, g.supply(), g.supply() == 0, idem)
		return
	case "/v1/distributions":
		total := int64(0)
		_, _ = fmt.Sscan(body["totalAmount"].(string), &total)
		sup := g.supply()
		var hs []string
		var paid int64
		for _, wl := range g.keys() {
			if b := g.balances[wl]; b > 0 {
				amt := total * b / sup
				paid += amt
				g.vkrw[wl] += amt
				hs = append(hs, fmt.Sprintf(`{"label":%s,"wallet":%q,"balance":"%d","amount":"%d","signature":"SigPay-%s","explorerUrl":"x"}`, labelJSON(wl), walletOfKey(wl), b, amt, wl))
			}
		}
		_, _ = fmt.Fprintf(w, `{"ok":true,"source":"live","operation":"distribution","signature":"SigDistOpen","explorerUrl":"x","commitment":"confirmed","slot":21,"error":null,"distribution":{"complete":true,"address":"DistAddr1","explorerUrl":"x","totalAmount":"%d","dust":"%d","holders":[%s]},"transactions":[{"step":"distribution-open","ok":true,"signature":"SigDistOpen"}],%s}`,
			total, total-paid, strings.Join(hs, ","), idem)
		return
	}
	switch r.URL.Path {
	case "/v1/securities":
		g.balances = map[string]int64{"issuer": 0}
		var sup int64
		_, _ = fmt.Sscan(fmt.Sprint(body["supply"]), &sup)
		g.balances["issuer"] = sup
		_, _ = fmt.Fprintf(w, `{"ok":true,"source":"live","operation":"security.create","signature":"SigMint1","explorerUrl":"https://explorer.solana.com/tx/SigMint1?cluster=devnet","commitment":"confirmed","slot":10,"error":null,"security":{"mint":"FakeMint1111","supply":%q,"complete":true},"transactions":[{"step":"mint-create","ok":true,"signature":"SigMint1"}],%s}`, body["supply"], idem)
	case "/v1/token-accounts":
		_, _ = fmt.Fprintf(w, `{"ok":true,"source":"live","operation":"token-account.open","signature":"SigTa1","explorerUrl":"x","commitment":"confirmed","slot":14,"error":null,"tokenAccount":{"wallet":%q,"thawed":true},%s}`, body["wallet"], idem)
	case "/v1/kyc/approve":
		g.whitelist[fmt.Sprint(body["wallet"])] = true
		_, _ = fmt.Fprintf(w, `{"ok":true,"source":"live","operation":"kyc.approve","signature":"SigKyc1","explorerUrl":"https://explorer.solana.com/tx/SigKyc1?cluster=devnet","commitment":"confirmed","slot":11,"error":null,"kyc":{"wallet":%q,"maxBalance":"%v"},%s}`, body["wallet"], body["maxBalance"], idem)
	case "/v1/transfers":
		if sg, ok := body["signer"].(map[string]any); ok {
			ref, _ := sg["walletRef"].(string)
			if sg["encryptedSecret"] != fakeSecret(ref) || sg["publicKey"] != fakePub(ref) || body["from"] != fakePub(ref) || sg["keyVersion"] != float64(1) {
				w.WriteHeader(422)
				_, _ = io.WriteString(w, `{"ok":false,"source":"live","error":{"layer":"gateway","code":"WALLET_DECRYPT_FAILED","message":"x"}}`)
				return
			}
		}
		to := fmt.Sprint(body["to"])
		if to == "investor-x" || (!slices.Contains(fakeWallets, to) && !g.whitelist[to]) {
			_, _ = fmt.Fprintf(w, `{"ok":false,"source":"live","operation":"transfer","signature":"SigRej1","explorerUrl":"https://explorer.solana.com/tx/SigRej1?cluster=devnet","commitment":"confirmed","slot":12,"error":{"layer":"hook","code":"RECIPIENT_NOT_WHITELISTED","message":"받는 지갑이 화이트리스트에 없습니다","customCode":6001},"transfer":{"amount":%q},%s}`, body["amount"], idem)
			return
		}
		var amt int64
		_, _ = fmt.Sscan(fmt.Sprint(body["amount"]), &amt)
		g.balances[body["from"].(string)] -= amt
		g.balances[body["to"].(string)] += amt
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
func pgApp(t *testing.T, opts ...func(*Deps)) (*testApp, *fakeGateway, *gorm.DB) {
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
	cfg.Investor.UserTransferDaily, cfg.Investor.GlobalTransferDaily = 0, 0
	cfg.Investor.SignupPerMinute, cfg.Investor.BookingPerMinute = 1000, 1000
	deps := Deps{Config: cfg, Store: st, Log: log, DemoPasswordHash: hash, Started: time.Now(),
		Chain: chain.New(gw.URL, pgGatewayToken, 5*time.Second)}
	for _, o := range opts {
		o(&deps)
	}
	app := New(deps)
	return &testApp{t: t, app: app}, g, db
}

// settleFlow 는 D-49 정산 흐름이다: (신탁이 출자된 축제 종목이면) 인출 M1~M4(SPC 요청 → 신탁 승인) → 정산 요청(SPC) →
// 확정(신탁). 확정 응답을 돌려준다.
func (a *testApp) settleFlow(id string) (int, map[string]any) {
	a.t.Helper()
	is, tr := a.login("issuer"), a.login("trustee")
	if st, m, _ := a.do("GET", "/api/v1/events/"+id+"/trust", "", is); st == 200 && m["balance"].(float64) > 0 {
		for _, d := range m["drawdowns"].([]any) {
			dd := mapOf(d)
			if mapOf(dd["status"])["code"] == "approved" {
				continue
			}
			keys := []string{}
			for _, e := range dd["evidence"].([]any) {
				keys = append(keys, fmt.Sprintf("%q", mapOf(e)["key"]))
			}
			body := fmt.Sprintf(`{"milestone":%q,"evidence":[%s]}`, dd["milestone"], strings.Join(keys, ","))
			if st, m, _ := a.do("POST", "/api/v1/events/"+id+"/drawdowns", body, is); st != 201 {
				a.t.Fatalf("인출 요청 %v = %d %v", dd["milestone"], st, m)
			}
			if st, m, _ := a.do("POST", fmt.Sprintf("/api/v1/events/%s/drawdowns/%s/approve", id, dd["milestone"]), "", tr); st != 200 {
				a.t.Fatalf("인출 승인 %v = %d %v", dd["milestone"], st, m)
			}
		}
	}
	if st, m, _ := a.do("POST", "/api/v1/events/"+id+"/settlement/request", "", is); st != 201 {
		return st, m
	}
	st, m, _ := a.do("POST", "/api/v1/events/"+id+"/settle", "", tr)
	return st, m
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
	var v any
	if err := json.Unmarshal([]byte(body), &v); err != nil {
		t.Fatalf("%s: JSON 아님", where)
	}
	if m, ok := v.(map[string]any); ok {
		if items, isList := m["items"]; isList {
			v = items
		}
	}
	// 점수 칸은 어디에도 없다. "total" 은 점수 묶음(verdict · grade · bands 와 함께)일 때만 점수다 — 부산시 환원
	// city.total 같은 돈 합계는 아니다.
	bad := map[string]bool{"latestScore": true, "verdict": true, "indicators": true, "groups": true, "grade": true, "starScore": true, "score": true}
	var walk func(x any)
	walk = func(x any) {
		switch y := x.(type) {
		case map[string]any:
			_, v1 := y["verdict"]
			_, v2 := y["grade"]
			_, v3 := y["bands"]
			for k, c := range y {
				if bad[k] || (k == "total" && (v1 || v2 || v3)) {
					t.Errorf("%s 에 %q 가 있다(D-25)", where, k)
				}
				walk(c)
			}
		case []any:
			for _, c := range y {
				walk(c)
			}
		}
	}
	walk(v)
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

	// 승인 전(기본 시드 D-41: BRF-27 등록 · BIFF-27 등록(오픈 예정)).
	for _, code := range []string{"BRF-27", "BIFF-27"} {
		st, m, _ := a.do("GET", "/api/v1/public/events/"+code, "", "")
		if st != 200 {
			t.Fatalf("%s = %d", code, st)
		}
		mt := metricsOf(t, m)
		if mt["disclosed"] != false || mt["notice"] != "증권신고서와 함께 공시" || mt["reason"] != "before_approval" || len(mt) != 3 {
			t.Errorf("%s 승인 전 metrics = %v", code, mt)
		}
		assertNoScore(t, "public "+code, a.raw("GET", "/api/v1/public/events/"+code, ""))
		if fi := mapOf(mapOf(m["festival"])["investmentInfo"]); fi["disclosed"] != false || mapOf(m["festival"])["capex"] != nil {
			t.Errorf("%s 승인 전 festival = %v", code, m["festival"])
		}
	}
	body := a.raw("GET", "/api/v1/public/events", "")
	assertNoScore(t, "public list", body)
	for _, n := range []string{"65.1", "42.8", "breakEven", "lossStart", "832000000", "원금의 15%"} {
		if strings.Contains(body, n) {
			t.Errorf("승인 전 공개 목록에 %s", n)
		}
	}
	waveID := "e0000000-0000-4000-8000-000000000027"
	_, ev, _ := a.do("GET", "/api/v1/public/events/BRF-27", "", "")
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

	// 승인 상태 시드로 리셋 → BRF-27 은 승인(채점 83 → 구조 설계 확정(기본 프리셋) 판), BIFF-27 은 등록 그대로.
	st, m, _ = a.do("POST", "/api/v1/admin/demo/reset", `{"preset":"approved"}`, op)
	if st != 200 || m["preset"] != "approved" {
		t.Fatalf("리셋 = %d %v", st, m)
	}
	if st, m, _ := a.do("POST", "/api/v1/admin/demo/reset", `{"preset":"nope"}`, op); st != 422 || errorOf(t, m) != "VALIDATION_FAILED" {
		t.Errorf("모르는 preset = %d %v", st, m)
	}
	_, w, _ := a.do("GET", "/api/v1/public/events/BRF-27", "", "")
	mt := metricsOf(t, w)
	if mt["disclosed"] != true {
		t.Fatalf("승인 뒤 metrics = %v", mt)
	}
	pct := func(k string) any { return mt[k].(map[string]any)["sellThrough"].(map[string]any)["pct"] }
	if pct("breakEven") != 65.1 || pct("lossStart") != 42.8 || mt["subordinatedAmount"] != float64(832_000_000) ||
		mt["baseReturn"].(map[string]any)["pct"] != 18.5 || mt["baseSellThrough"].(map[string]any)["pct"] != 85.0 ||
		mt["investorProfitShare"].(map[string]any)["pct"] != 0.0 || mt["asOf"] == nil {
		t.Errorf("BRF-27 승인 뒤 = %v", mt)
	}
	rows := mt["sensitivity"].([]any) // 덱 표 100 · 90 · 85 · 70 · 60 · 50 · 40 · 30 + 손익분기 + 손실 시작
	if len(rows) != 10 || rows[2].(map[string]any)["isBase"] != true {
		t.Errorf("민감도 = %v", rows)
	}
	if fe := mapOf(w["festival"]); mapOf(fe["investmentInfo"])["disclosed"] != true || fe["capex"] != float64(2_432_000_000) {
		t.Errorf("승인 뒤 festival = %v", fe)
	}
	assertNoScore(t, "public BRF-27 승인 뒤", a.raw("GET", "/api/v1/public/events/BRF-27", ""))
	_, y, _ := a.do("GET", "/api/v1/public/events/BIFF-27", "", "")
	if metricsOf(t, y)["disclosed"] != false || mapOf(mapOf(y["festival"])["phase"])["code"] != "opening_soon" {
		t.Errorf("BIFF-27 은 승인 전(오픈 예정)이다: %v", y["festival"])
	}
	// 투자자: 승인된 종목의 시뮬은 받는다(공시 뒤), 승인 전 종목은 여전히 403.
	inv = a.login("investor-a")
	_, w, _ = a.do("GET", "/api/v1/public/events/BRF-27", "", "")
	waveID = w["id"].(string)
	if st, _, _ := a.do("GET", "/api/v1/events/"+waveID+"/simulation", "", inv); st != 200 {
		t.Errorf("투자자 승인 뒤 시뮬 = %d", st)
	}
	assertNoScore(t, "투자자 시뮬", a.raw("GET", "/api/v1/events/"+waveID+"/simulation", inv))
	if st, _, _ := a.do("GET", "/api/v1/events/"+y["id"].(string)+"/simulation", "", inv); st != 403 {
		t.Errorf("투자자 BIFF 시뮬 = %d", st)
	}
}

// T11 · 체인: 승인 전 발행은 게이트웨이를 부르지 않고 409. 승인 뒤 발행 → KYC → 전송 · 거부가 기록된다.
// 리셋하면 기록은 남고 종목 연결만 끊긴다(다음 발행은 새 mint).
func TestPGChainFlow(t *testing.T) {
	a, g, db := pgApp(t)
	op := a.login("operator")
	_, w, _ := a.do("GET", "/api/v1/public/events/BRF-27", "", "")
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
	_, w, _ = a.do("GET", "/api/v1/public/events/BRF-27", "", "")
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
	_, w, _ = a.do("GET", "/api/v1/public/events/BRF-27", "", "")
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
	if st != 200 || m["total"] != float64(6) || m["mint"].(map[string]any)["address"] != "FakeMint1111" { // 발행 + 시연 준비(investor-x) + KYC + 전송 3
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
	if kept != 6 || linked != 0 {
		t.Errorf("리셋 뒤 기록 %d · 연결 %d", kept, linked)
	}
	time.Sleep(1100 * time.Millisecond) // 멱등 키의 회차(리셋 시각, 초 단위)가 달라지게
	if st, _, _ := a.do("POST", "/api/v1/admin/demo/reset", `{"preset":"approved"}`, op); st != 200 {
		t.Fatal("세 번째 리셋")
	}
	_, w, _ = a.do("GET", "/api/v1/public/events/BRF-27", "", "")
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
	_, w, _ := a.do("GET", "/api/v1/public/events/BRF-27", "", "")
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
	// 근거 문장(채점 기록 83점).
	st, m, _ := a.do("GET", "/api/v1/events/"+id+"/score/evidence", "", iss)
	if st != 200 || m["total"] != float64(83) || len(m["indicators"].([]any)) != 10 ||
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

	// 구조 설계 확정(빈 본문 = 기본 프리셋 — 게이트 통과).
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
	// 시드 종목의 첫 초안: v1 발행사 원안 + v2 STAR 초안(T09).
	if f["version"] != float64(2) || f["kind"] != "draft" || sum["done"] != float64(5) || sum["check"] != float64(1) || sum["evidence"] != float64(1) ||
		sum["missing"] != float64(1) || sum["failedChecks"] != float64(1) || m["event"].(map[string]any)["status"].(map[string]any)["code"] != "filing_draft" {
		t.Errorf("초안 1 = %v", m)
	}
	secs := f["sections"].([]any)
	first := secs[0].(map[string]any)["paragraphs"].([]any)[0].(string)
	if !strings.Contains(first, "업그레이드권 판매율 42.8% 미만이면 관객 원금 손실이 시작됩니다") || !strings.Contains(first, "65.1%") ||
		!strings.Contains(first, "금융사 후순위 8.32억 원 소진 뒤") {
		t.Errorf("요약 첫 문단 = %s", first)
	}
	if secs[6].(map[string]any)["title"] != "이해상충 3원칙 · 금융사 후순위 출자" {
		t.Errorf("이해상충 제목 = %v", secs[6].(map[string]any)["title"])
	}
	// 가상 발행인 정보 · 재무제표 부록(D-38) — 서버 계산, 가상 이름.
	ax := mapOf(f["annex"])
	if tbs, _ := ax["tables"].([]any); ax["virtual"] != true || len(tbs) != 11 || mapOf(tbs[0])["key"] != "issuerOverview" {
		t.Errorf("부록 = %v", ax)
	}
	if raw := a.raw("GET", "/api/v1/events/"+id+"/filing", iss); !strings.Contains(raw, "삼락글로벌스테이지 유한회사 (가상)") ||
		!strings.Contains(raw, "000-00-00000(가상)") {
		t.Errorf("GET filing 부록에 가상 발행인이 없다")
	}
	if secs[6].(map[string]any)["status"].(map[string]any)["code"] != "missing" || len(secs[6].(map[string]any)["paragraphs"].([]any)) != 0 {
		t.Errorf("이해상충 항목 = %v", secs[6])
	}
	// 누락이 있으면 광고 심사로 못 간다.
	if st, m, _ := a.do("POST", "/api/v1/events/"+id+"/ads/submit", "", iss); st != 409 || errorOf(t, m) != "FILING_INCOMPLETE" {
		t.Errorf("누락 상태 광고 심사 = %d %v", st, m)
	}
	// T09 정정 diff: v1 원안(95%, 손실 문구 없음) → v2 STAR(85% · 42.8%).
	st, m, _ = a.do("GET", "/api/v1/events/"+id+"/filing/diff", "", iss)
	if st != 200 || m["from"].(map[string]any)["kind"] != "issuer_original" || m["to"].(map[string]any)["version"] != float64(2) {
		t.Fatalf("diff = %d %v", st, m)
	}
	chg := m["changes"].([]any)
	if len(chg) != 2 || chg[0].(map[string]any)["before"] != "업그레이드권 판매율 가정 95%" ||
		chg[0].(map[string]any)["after"] != "업그레이드권 판매율 가정 85%(근거: 전년 유료 관객 실적)" ||
		chg[0].(map[string]any)["afterValue"].(map[string]any)["bp"] != float64(8500) ||
		chg[1].(map[string]any)["op"] != "added" || !strings.Contains(chg[1].(map[string]any)["after"].(string), "42.8%") {
		t.Errorf("diff changes = %v", chg)
	}
	if b := m["basis"].(map[string]any); b["kind"] != "structured" || b["lossStart"].(map[string]any)["sellThrough"].(map[string]any)["pct"] != 42.8 {
		t.Errorf("diff basis = %v", b)
	}
	if st, _, _ := a.do("GET", "/api/v1/events/"+id+"/filing/diff?from=2&to=2", "", iss); st != 400 {
		t.Errorf("from=to = %d", st)
	}
	if st, m, _ := a.do("GET", "/api/v1/events/"+id+"/filing/diff?to=9", "", iss); st != 404 || errorOf(t, m) != "FILING_NOT_FOUND" {
		t.Errorf("없는 판 = %d %v", st, m)
	}
	// 판매율 가정은 요청으로 바꿀 수 없다(STAR 초안은 M1 값).
	if st, _, _ := a.do("POST", "/api/v1/events/"+id+"/filing/draft", `{"facts":{"salesAssumptionBp":9500}}`, iss); st != 400 {
		t.Errorf("판매율 가정 요청 = %d", st)
	}
	// 기재하면 누락 해소(판 3). 빈 본문으로 다시 만들면 기재 사항을 이어받는다(판 4).
	st, m, _ = a.do("POST", "/api/v1/events/"+id+"/filing/draft", `{"facts":{"conflictDisclosed":true}}`, iss)
	if st != 200 || m["filing"].(map[string]any)["version"] != float64(3) ||
		m["filing"].(map[string]any)["summary"].(map[string]any)["missing"] != float64(0) {
		t.Errorf("초안 2 = %d %v", st, m)
	}
	_, m, _ = a.do("POST", "/api/v1/events/"+id+"/filing/draft", "", iss)
	if m["filing"].(map[string]any)["facts"].(map[string]any)["conflictDisclosed"] != true {
		t.Errorf("기재 사항 이어받기 = %v", m["filing"])
	}
	st, m, _ = a.do("GET", "/api/v1/events/"+id+"/filing?version=1", "", a.login("broker"))
	if st != 200 || m["filing"].(map[string]any)["summary"].(map[string]any)["failedChecks"] != float64(3) ||
		m["filing"].(map[string]any)["kindLabel"] != "발행인(SPC) 원안" {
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
	_, w, _ = a.do("GET", "/api/v1/public/events/BRF-27", "", "")
	if metricsOf(t, w)["disclosed"] != false {
		t.Error("승인 전 공개")
	}
	// 승인 전: 공개 신고서 403 NOT_DISCLOSED, 승인 기록 null.
	if st, m, _ := a.do("GET", "/api/v1/public/events/BRF-27/filing", "", ""); st != 403 || errorOf(t, m) != "NOT_DISCLOSED" {
		t.Errorf("승인 전 공개 신고서 = %d %v", st, m)
	}
	if st, m, _ := a.do("GET", "/api/v1/events/"+id+"/approval", "", brk); st != 200 || m["approval"] != nil {
		t.Errorf("승인 전 승인 기록 = %d %v", st, m)
	}
	// T10: 홍보 문구 심사 전 승인 409.
	st, m, _ = a.do("POST", "/api/v1/events/"+id+"/approve", "", brk)
	if st != 409 || errorOf(t, m) != "ADS_NOT_REVIEWED" {
		t.Fatalf("문구 심사 전 승인 = %d %v", st, m)
	}
	if st, m, _ := a.do("POST", "/api/v1/events/"+id+"/promos/review", "", iss); st != 200 ||
		m["summary"].(map[string]any)["pending"] != float64(0) {
		t.Fatalf("문구 심사 = %d %v", st, m)
	}
	st, m, _ = a.do("POST", "/api/v1/events/"+id+"/approve", "", brk)
	if st != 200 || m["event"].(map[string]any)["status"].(map[string]any)["code"] != "approved" {
		t.Fatalf("승인 = %d %v", st, m)
	}
	if ads := m["ads"].(map[string]any); ads["total"] != float64(3) || ads["rejected"] != float64(1) {
		t.Errorf("승인 ads = %v", ads)
	}
	ap := m["approval"].(map[string]any)
	if ap["filingVersion"] != float64(4) || ap["makerId"] == ap["checkerId"] || m["metrics"].(map[string]any)["disclosed"] != true {
		t.Errorf("승인 응답 = %v", m)
	}
	// 승인 기록(PDF 표지): 판 · 시각 · Maker/Checker 역할만(이름 · id 없음).
	st, m, _ = a.do("GET", "/api/v1/events/"+id+"/approval", "", iss)
	apr := mapOf(m["approval"])
	if st != 200 || apr["filingVersion"] != float64(4) || apr["source"] != "workflow" || apr["approvedAt"] == nil ||
		mapOf(apr["maker"])["role"] != "operator" || mapOf(apr["maker"])["roleLabel"] != "플랫폼 운영자(BUSTAR)" ||
		mapOf(apr["checker"])["role"] != "broker" || len(mapOf(apr["checker"])) != 2 {
		t.Errorf("승인 기록 = %d %v", st, m)
	}
	if st, _, _ := a.do("GET", "/api/v1/events/"+id+"/approval", "", a.login("investor-a")); st != 403 {
		t.Errorf("투자자 승인 기록 = %d", st)
	}
	// 공개 신고서(로그인 없음): 승인된 판 하나, 허용 칸만.
	st, m, _ = a.do("GET", "/api/v1/public/events/BRF-27/filing", "", "")
	pf := mapOf(m["filing"])
	if st != 200 || pf["version"] != float64(4) || pf["kind"] == nil || pf["approvedAt"] != apr["approvedAt"] ||
		len(pf["sections"].([]any)) == 0 || len(pf["checks"].([]any)) == 0 || len(pf["statements"].([]any)) == 0 {
		t.Fatalf("공개 신고서 = %d %v", st, m)
	}
	raw, _ := json.Marshal(m)
	for _, bad := range []string{"createdBy", "scoreRunId", "\"agent\"", "\"sources\"", "\"origin\"", "\"fix\"", "\"facts\""} {
		if strings.Contains(string(raw), bad) {
			t.Errorf("공개 신고서에 %s", bad)
		}
	}
	if sec := mapOf(pf["sections"].([]any)[0]); len(sec) != 4 || sec["paragraphs"] == nil {
		t.Errorf("공개 목차 = %v", sec)
	}
	_, w, _ = a.do("GET", "/api/v1/public/events/BRF-27", "", "")
	mt := metricsOf(t, w)
	if mt["disclosed"] != true || mt["lossStart"].(map[string]any)["sellThrough"].(map[string]any)["pct"] != 42.8 {
		t.Errorf("승인 뒤 공개 = %v", mt)
	}
	if ax := mapOf(pf["annex"]); ax["virtual"] != true || len(ax["tables"].([]any)) != 11 {
		t.Errorf("공개 신고서 부록 = %v", pf["annex"])
	}
	if st, m, _ := a.do("POST", "/api/v1/events/"+id+"/issue", "", op); st != 200 || m["chain"].(map[string]any)["mint"] != "FakeMint1111" {
		t.Errorf("승인 뒤 발행 = %d %v", st, m)
	}
}

func statusOf(m map[string]any) any {
	return m["event"].(map[string]any)["status"].(map[string]any)["code"]
}

// S8 · S9: 승인 → 발행 → KYC · 인가 전송 → 가상 판매 배치(85%) → 정산(= 시뮬 85% 행) → 발행인 잔량 부분 소각 →
// 분배(관객 선순위 1주당 11,848 vKRW) → 전량 소각 → 공급량 0 → 종료. 리셋 프리셋 scored 는 83 · 프리셋 게이트.
func TestPGSalesSettlementFlow(t *testing.T) {
	a, g, db := pgApp(t)
	op, tr, inv := a.login("operator"), a.login("trustee"), a.login("investor-a")
	if st, _, _ := a.do("POST", "/api/v1/admin/demo/reset", `{"preset":"approved"}`, op); st != 200 {
		t.Fatal("리셋")
	}
	_, w, _ := a.do("GET", "/api/v1/public/events/BRF-27", "", "")
	id := w["id"].(string)
	if w["sales"] != nil || w["settlement"] != nil {
		t.Errorf("원장 전 공개 sales = %v", w["sales"])
	}
	if st, m, _ := a.do("POST", "/api/v1/events/"+id+"/sales/batch", "", op); st != 409 || errorOf(t, m) != "STATE_CONFLICT" {
		t.Errorf("발행 전 판매 배치 = %d %v", st, m)
	}
	if st, m, _ := a.do("POST", "/api/v1/events/"+id+"/issue", "", op); st != 200 {
		t.Fatalf("발행 = %d %v", st, m)
	}
	// D-49: 청약 없이 승인에서 바로 발행 — 신탁이 비어 인출 409 TRUST_BALANCE_INSUFFICIENT.
	if st, m, _ := a.do("POST", "/api/v1/events/"+id+"/drawdowns",
		`{"milestone":"m1","evidence":["allocationConfirmed","juniorDeposited","issuanceContract"]}`, a.login("issuer")); st != 409 ||
		errorOf(t, m) != "TRUST_BALANCE_INSUFFICIENT" || mapOf(m["error"].(map[string]any)["details"])["balance"] != float64(0) {
		t.Errorf("빈 신탁 인출 = %d %v", st, m)
	}
	a.do("POST", "/api/v1/events/"+id+"/chain/kyc", `{"wallet":"investor-a","action":"approve"}`, op)
	if st, m, _ := a.do("POST", "/api/v1/events/"+id+"/chain/transfers", `{"from":"issuer","to":"investor-a","amount":40}`, op); st != 200 {
		t.Fatalf("전송 = %d %v", st, m)
	}

	// S8: 배치 3회 → 운영, 업그레이드권 72.25%(손익분기 65.1% 넘음). 확장 존 수익은 4차(D-DAY)에.
	if st, _, _ := a.do("POST", "/api/v1/events/"+id+"/sales/batch", "", inv); st != 403 {
		t.Errorf("투자자 판매 배치 = %d", st)
	}
	st, m, _ := a.do("POST", "/api/v1/events/"+id+"/sales/batch", `{"batches":3}`, op)
	if st != 200 || statusOf(m) != "operating" {
		t.Fatalf("배치 3 = %d %v", st, m)
	}
	sl := m["sales"].(map[string]any)
	if sl["sellThrough"].(map[string]any)["bp"] != float64(7225) || sl["revenue"].(map[string]any)["total"] != float64(2_890_000_000) ||
		sl["batchesDone"] != float64(3) || sl["complete"] != false || sl["zone"] != "profit" ||
		sl["breakEven"].(map[string]any)["sellThrough"].(map[string]any)["pct"] != 65.1 || len(m["added"].([]any)) != 3 ||
		mapOf(sl["product"])["code"] != "upgrade_pass" || mapOf(sl["festival"])["zoneIncome"] != float64(0) {
		t.Errorf("판매 = %v", sl)
	}
	if l0 := mapOf(m["ledger"].([]any)[0]); mapOf(l0["channel"])["label"] != "업그레이드권(예매처 · 가상)" {
		t.Errorf("원장 갈래 = %v", l0)
	}
	if st, m, _ := a.do("POST", "/api/v1/events/"+id+"/settlement/request", "", a.login("issuer")); st != 409 || errorOf(t, m) != "STATE_CONFLICT" {
		t.Errorf("배치 중 정산 요청 = %d %v", st, m)
	}
	if st, m, _ := a.do("POST", "/api/v1/events/"+id+"/settle", "", tr); st != 409 || errorOf(t, m) != "STATE_CONFLICT" {
		t.Errorf("배치 중 정산 = %d %v", st, m)
	}
	if st, m, _ = a.do("POST", "/api/v1/events/"+id+"/sales/batch", "", op); st != 200 || m["sales"].(map[string]any)["complete"] != true ||
		mapOf(mapOf(m["sales"])["revenue"])["total"] != float64(3_712_375_000) || mapOf(mapOf(m["sales"])["festival"])["recoveryPool"] != float64(3_177_647_727) {
		t.Fatalf("배치 4 = %d %v", st, m)
	}
	if st, m, _ := a.do("POST", "/api/v1/events/"+id+"/sales/batch", "", op); st != 409 {
		t.Errorf("끝난 뒤 배치 = %d %v", st, m)
	}
	var trans int64
	db.Raw(`SELECT count(*) FROM event_transitions WHERE event_id = ? AND action IN ('open_subscribe','start_ops')`, id).Scan(&trans)
	if trans != 1 { // 발행 → 운영만(청약 · 배정은 발행 전 — 2026-12-06)
		t.Errorf("운영 전이 기록 %d", trans)
	}
	_, w, _ = a.do("GET", "/api/v1/public/events/BRF-27", "", "")
	if ps, ok := w["sales"].(map[string]any); !ok || ps["sellThrough"].(map[string]any)["bp"] != float64(8500) ||
		ps["virtual"] != true || len(ps["history"].([]any)) != 4 || mapOf(mapOf(ps["lossStart"])["sellThrough"])["pct"] != 42.8 ||
		mapOf(ps["product"])["label"] != "업그레이드권" {
		t.Errorf("공개 sales = %v", w["sales"])
	}
	assertNoScore(t, "공개 종목(판매 뒤)", a.raw("GET", "/api/v1/public/events/BRF-27", ""))

	// S9 정산(D-49): 요청(SPC) 없이 확정 409 · 플랫폼 운영자 확정 403 · 청약 없이 발행한 종목은 신탁이 비어 인출 409.
	is := a.login("issuer")
	if st, m, _ := a.do("POST", "/api/v1/events/"+id+"/settle", "", tr); st != 409 || errorOf(t, m) != "SETTLEMENT_NOT_REQUESTED" {
		t.Errorf("요청 전 확정 = %d %v", st, m)
	}
	if st, _, _ := a.do("POST", "/api/v1/events/"+id+"/settle", "", op); st != 403 {
		t.Errorf("플랫폼 운영자 확정 = %d", st)
	}
	if st, _, _ := a.do("POST", "/api/v1/events/"+id+"/settlement/request", "", tr); st != 403 {
		t.Errorf("신탁 정산 요청 = %d", st)
	}
	st, m, _ = a.do("POST", "/api/v1/events/"+id+"/settlement/request", "", is)
	if sr := mapOf(m["settlementRequest"]); st != 201 || statusOf(m) != "operating" || mapOf(sr["requestedBy"])["roleLabel"] != "발행인(SPC)" ||
		mapOf(mapOf(m["preview"])["investor"])["perUnitPayout"] != float64(11_848) {
		t.Fatalf("정산 요청 = %d %v", st, m)
	}
	if st, m, _ := a.do("POST", "/api/v1/events/"+id+"/settlement/request", "", is); st != 409 || errorOf(t, m) != "STATE_CONFLICT" {
		t.Errorf("정산 요청 두 번 = %d %v", st, m)
	}
	// 시뮬 85% 행과 같다.
	st, m, _ = a.do("POST", "/api/v1/events/"+id+"/settle", "", tr)
	if st != 200 || statusOf(m) != "settled" || mapOf(mapOf(m["settlement"])["confirmedBy"])["role"] != "trustee" ||
		mapOf(mapOf(m["settlement"])["request"])["confirmed"] != true {
		t.Fatalf("정산 = %d %v", st, m)
	}
	inv0 := m["settlement"].(map[string]any)["investor"].(map[string]any)
	if inv0["payout"] != float64(1_895_770_739) || inv0["perUnitPayout"] != float64(11_848) || inv0["dust"] != float64(90_739) ||
		inv0["return"].(map[string]any)["pct"] != 18.5 || m["settlement"].(map[string]any)["check"].(map[string]any)["matchesSimulation"] != true {
		t.Errorf("정산 = %v", m["settlement"])
	}
	wf := mapOf(mapOf(m["settlement"])["waterfall"])
	if mapOf(mapOf(wf["junior"])["return"])["pct"] != 31.7 || mapOf(wf["city"])["total"] != float64(213_541_477) ||
		mapOf(wf["operator"])["amount"] != float64(74_564_772) || len(wf["steps"].([]any)) != 8 || wf["unrecovered"] != float64(0) {
		t.Errorf("워터폴 = %v", wf)
	}
	if err := db.Exec(`UPDATE settlements SET investor_payout = 1`).Error; err == nil {
		t.Error("settlements 를 고쳤다")
	}
	if st, _, _ := a.do("POST", "/api/v1/events/"+id+"/close", "", op); st != 409 {
		t.Errorf("분배 전 소각 = %d", st)
	}

	// 분배: 발행인 잔량 159,960 부분 소각 → 40주 × 11,848 = 473,920 vKRW. 금융사 · 운영사 · 부산시는 계좌부 · 신탁 기록(모의).
	st, m, _ = a.do("POST", "/api/v1/events/"+id+"/distribute", "", op)
	if st != 200 || statusOf(m) != "distributed" {
		t.Fatalf("분배 = %d %v", st, m)
	}
	d := m["distribution"].(map[string]any)
	if d["totalAmount"] != float64(473_920) || d["onChainUnits"] != float64(40) || d["perUnitPayout"] != float64(11_848) ||
		d["offChain"].(map[string]any)["units"] != float64(159_960) || d["payoutToken"].(map[string]any)["symbol"] != "vKRW" {
		t.Errorf("분배 = %v", d)
	}
	if lp := d["ledgerPayments"].([]any); len(lp) != 3 || mapOf(lp[0])["amount"] != float64(1_095_770_739) || mapOf(lp[2])["amount"] != float64(213_541_477) ||
		mapOf(mapOf(lp[0])["status"])["code"] != "paid" {
		t.Errorf("ledgerPayments = %v", lp)
	}
	if h := d["holders"].([]any); len(h) != 1 || h[0].(map[string]any)["amount"] != float64(473_920) || h[0].(map[string]any)["signature"] != "SigPay-investor-a" {
		t.Errorf("분배 보유자 = %v", h)
	}
	if pb, ok := m["preBurn"].(map[string]any); !ok || pb["operation"] != "burn" || pb["ok"] != true {
		t.Errorf("부분 소각 = %v", m["preBurn"])
	}

	// 소각 · 종료: 공급량 0.
	st, m, _ = a.do("POST", "/api/v1/events/"+id+"/close", "", op)
	if st != 200 || statusOf(m) != "closed" || m["supply"].(map[string]any)["supply"] != "0" {
		t.Fatalf("소각 = %d %v", st, m)
	}
	st, m, _ = a.do("GET", "/api/v1/events/"+id+"/settlement", "", a.login("broker"))
	if st != 200 || m["distribution"] == nil || m["preBurn"] == nil || m["burn"] == nil ||
		m["supply"].(map[string]any)["supply"] != "0" {
		t.Errorf("정산 기록 = %d %v", st, m)
	}
	_, w, _ = a.do("GET", "/api/v1/public/events/BRF-27", "", "")
	if ps, ok := w["settlement"].(map[string]any); !ok || ps["investor"].(map[string]any)["perUnitPayout"] != float64(11_848) ||
		mapOf(mapOf(ps["waterfall"])["city"])["total"] != float64(213_541_477) || mapOf(mapOf(ps["waterfall"])["nextRound"])["code"] != "BRF-28" {
		t.Errorf("공개 settlement = %v", w["settlement"])
	}
	if g.count("/v1/burns") != 2 || g.count("/v1/distributions") != 1 {
		t.Errorf("소각 %d · 분배 %d", g.count("/v1/burns"), g.count("/v1/distributions"))
	}

	// 리셋(scored): 83 · 기본 프리셋 채점, 원장 · 정산 · 심사 기록은 지워지고 시드 문구 3개가 다시.
	if st, _, _ := a.do("POST", "/api/v1/admin/demo/reset", `{"preset":"scored"}`, op); st != 200 {
		t.Fatal("리셋 scored")
	}
	st, m, _ = a.do("GET", "/api/v1/events/"+id+"/score", "", op)
	if st != 200 || m["result"].(map[string]any)["total"] != float64(83) || statusOf(m) != "scored" ||
		mapOf(mapOf(m["result"])["gate"])["code"] != "issue" {
		t.Errorf("scored 프리셋 = %d %v", st, m["result"])
	}
	// 프리셋: 기본 → 발행 적합 65.1% · 보수 → 발행하지 않음 91.1% · 낙관 48.7%(덱 11 · 12장).
	st, m, _ = a.do("GET", "/api/v1/events/"+id+"/presets", "", op)
	if ps, _ := m["presets"].([]any); st != 200 || len(ps) != 3 || m["current"] != "base" {
		t.Fatalf("presets = %d %v", st, m)
	} else {
		want := []struct {
			code, gate string
			be         float64
			total      float64
		}{{"base", "issue", 65.1, 83}, {"conservative", "no_issue", 91.1, 69}, {"optimistic", "issue", 48.7, -1}}
		for i, w := range want {
			p := mapOf(ps[i])
			if p["code"] != w.code || mapOf(p["gate"])["code"] != w.gate || mapOf(mapOf(p["breakEven"])["sellThrough"])["pct"] != w.be ||
				(w.total >= 0 && mapOf(p["score"])["total"] != w.total) {
				t.Errorf("preset %s = %v", w.code, p)
			}
		}
	}
	if st, _, _ := a.do("GET", "/api/v1/events/"+id+"/presets", "", inv); st != 403 {
		t.Errorf("투자자 presets = %d", st)
	}
	st, m, _ = a.do("POST", "/api/v1/events/"+id+"/score/reinforce", "", op) // 빈 본문 = 보수
	if cmp := mapOf(m["comparison"]); st != 200 || cmp["preset"] != "conservative" || mapOf(mapOf(cmp["after"])["gate"])["code"] != "no_issue" {
		t.Errorf("재채점 비교(보수) = %d %v", st, m)
	}
	if st, m, _ := a.do("POST", "/api/v1/events/"+id+"/score/reinforce", `{"preset":"base","rainInsurance":true}`, op); st != 422 {
		t.Errorf("프리셋 + 토글 = %d %v", st, m)
	}
	st, m, _ = a.do("POST", "/api/v1/events/"+id+"/structure", `{"preset":"conservative"}`, op)
	if st != 409 || errorOf(t, m) != "ISSUE_GATE_FAILED" || mapOf(mapOf(mapOf(m["error"])["details"])["gate"])["code"] != "no_issue" {
		t.Errorf("보수 구조 설계 = %d %v", st, m)
	}
	st, m, _ = a.do("GET", "/api/v1/events/"+id+"/simulation?preset=conservative&at=7250", "", op)
	sim := mapOf(m["simulation"])
	if st != 200 || mapOf(mapOf(sim["breakEven"])["sellThrough"])["pct"] != 91.1 || mapOf(mapOf(sim["festival"])["preset"])["code"] != "conservative" {
		t.Errorf("보수 시뮬 = %d %v", st, sim["breakEven"])
	}
	st, m, _ = a.do("GET", "/api/v1/events/"+id+"/promos", "", op)
	if st != 200 || m["summary"].(map[string]any)["pending"] != float64(3) {
		t.Errorf("리셋 뒤 문구 = %d %v", st, m["summary"])
	}
	if st, m, _ := a.do("GET", "/api/v1/events/"+id+"/settlement", "", op); st != 404 || errorOf(t, m) != "SETTLEMENT_NOT_FOUND" {
		t.Errorf("리셋 뒤 정산 = %d %v", st, m)
	}
}

// T10: 3분류 정답(PRM-031 행사 홍보 · 032 반려 · 033 투자 광고 · 준법 심사) · 즉석 문구 · 상태 · 역할.
func TestPGPromoReview(t *testing.T) {
	a, _, db := pgApp(t)
	iss, op := a.login("issuer"), a.login("operator")
	_, w, _ := a.do("GET", "/api/v1/public/events/BRF-27", "", "")
	id := w["id"].(string)
	if st, m, _ := a.do("POST", "/api/v1/events/"+id+"/promos/review", "", iss); st != 409 || errorOf(t, m) != "STATE_CONFLICT" {
		t.Errorf("등록 상태 심사 = %d %v", st, m)
	}
	a.do("POST", "/api/v1/events/"+id+"/score", "", iss)
	a.do("POST", "/api/v1/events/"+id+"/structure", "", iss)
	a.do("POST", "/api/v1/events/"+id+"/filing/draft", "", iss)
	if st, m, _ := a.do("POST", "/api/v1/events/"+id+"/promos/review", `{"codes":["PRM-999"]}`, iss); st != 404 || errorOf(t, m) != "PROMO_NOT_FOUND" {
		t.Errorf("없는 문구 = %d %v", st, m)
	}
	if st, _, _ := a.do("POST", "/api/v1/events/"+id+"/promos/review", "", a.login("investor-a")); st != 403 {
		t.Errorf("투자자 심사 = %d", st)
	}
	st, m, _ := a.do("POST", "/api/v1/events/"+id+"/promos/review", "", iss)
	if st != 200 {
		t.Fatalf("심사 = %d %v", st, m)
	}
	want := map[string][2]string{"PRM-031": {"event_promo", "publish"}, "PRM-032": {"rejected", "reject"},
		"PRM-033": {"investment_ad", "compliance_review"}}
	for _, it := range m["items"].([]any) {
		x := it.(map[string]any)
		r := x["review"].(map[string]any)
		wc := want[x["code"].(string)]
		if r["category"].(map[string]any)["code"] != wc[0] || r["handling"].(map[string]any)["code"] != wc[1] ||
			r["agent"].(map[string]any)["source"] != "fallback" || r["reason"] == "" {
			t.Errorf("%s = %v", x["code"], r)
		}
		if x["code"] == "PRM-033" && !strings.Contains(r["requiredNotice"].(string), "업그레이드권 판매율 42.8% 미만이면 관객 원금 손실") {
			t.Errorf("위험 고지 = %v", r["requiredNotice"])
		}
		if x["code"] == "PRM-033" && r["handling"].(map[string]any)["label"] != "준법 심사" {
			t.Errorf("처리 상태 = %v", r["handling"])
		}
	}
	st, m, _ = a.do("POST", "/api/v1/events/"+id+"/promos", `{"text":"원금 보장 페스티벌 투자","format":"SNS"}`, op)
	if st != 201 || m["item"].(map[string]any)["code"] != "PRM-034" ||
		m["item"].(map[string]any)["review"].(map[string]any)["category"].(map[string]any)["code"] != "rejected" ||
		m["summary"].(map[string]any)["total"] != float64(4) {
		t.Errorf("즉석 문구 = %d %v", st, m)
	}
	// 같은 글이면 새 문구를 만들지 않는다.
	if st, m, _ := a.do("POST", "/api/v1/events/"+id+"/promos", `{"text":"원금 보장 페스티벌 투자"}`, op); st != 201 ||
		m["item"].(map[string]any)["code"] != "PRM-034" || m["summary"].(map[string]any)["total"] != float64(4) {
		t.Errorf("같은 글 = %d %v", st, m)
	}
	if st, _, _ := a.do("POST", "/api/v1/events/"+id+"/promos", `{"text":""}`, op); st != 422 {
		t.Errorf("빈 문구 = %d", st)
	}
	if err := db.Exec(`UPDATE ad_reviews SET category = 'event_promo'`).Error; err == nil {
		t.Error("ad_reviews 를 고쳤다")
	}
}

// 데모 시작 상태(approved 프리셋)로 승인된 종목: Maker/Checker 기록은 없고(source seed), 시드 신고서 판(v1 원안 → v2 →
// v3 누락 0, AI 없음)과 광고 심사 기록이 있다 → 승인된 판 v3 · 공개 신고서 200(api.md §0.14).
func TestPGApprovalSeedPreset(t *testing.T) {
	a, _, _ := pgApp(t)
	op, iss := a.login("operator"), a.login("issuer")
	for _, preset := range []string{"approved", "subscription"} {
		if st, m, _ := a.do("POST", "/api/v1/admin/demo/reset", `{"preset":"`+preset+`"}`, op); st != 200 {
			t.Fatalf("리셋 %s = %d %v", preset, st, m)
		}
		_, w, _ := a.do("GET", "/api/v1/public/events/BRF-27", "", "")
		id := w["id"].(string)
		st, m, _ := a.do("GET", "/api/v1/events/"+id+"/approval", "", op)
		apr := mapOf(m["approval"])
		if st != 200 || apr["source"] != "seed" || apr["maker"] != nil || apr["checker"] != nil || apr["filingVersion"] != float64(3) ||
			apr["approvedAt"] == nil {
			t.Errorf("%s 시드 승인 기록 = %d %v", preset, st, m)
		}
		st, m, _ = a.do("GET", "/api/v1/events/"+id+"/filing", "", iss)
		f := mapOf(m["filing"])
		sum := mapOf(f["summary"])
		if st != 200 || f["version"] != float64(3) || sum["missing"] != float64(0) || sum["failedChecks"] != float64(0) ||
			mapOf(m["agent"])["fallbackReason"] != "seed" || mapOf(f["annex"])["virtual"] != true {
			t.Errorf("%s 콘솔 신고서 = %d v%v %v agent %v", preset, st, f["version"], sum, m["agent"])
		}
		if st, m, _ := a.do("GET", "/api/v1/events/"+id+"/filing/diff?from=1&to=2", "", iss); st != 200 || len(m["changes"].([]any)) == 0 {
			t.Errorf("%s 정정 diff v1 → v2 = %d %v", preset, st, m)
		}
		st, m, _ = a.do("GET", "/api/v1/public/events/BRF-27/filing", "", "")
		if pf := mapOf(m["filing"]); st != 200 || pf["version"] != float64(3) {
			t.Errorf("%s 공개 신고서 = %d %v", preset, st, m)
		}
		st, m, _ = a.do("GET", "/api/v1/events/"+id+"/promos", "", op)
		got := map[string]string{}
		for _, it := range m["items"].([]any) {
			p := mapOf(it)
			got[p["code"].(string)] = fmt.Sprint(mapOf(mapOf(p["review"])["category"])["code"])
		}
		if st != 200 || got["PRM-031"] != "event_promo" || got["PRM-032"] != "rejected" || got["PRM-033"] != "investment_ad" {
			t.Errorf("%s 시드 광고 심사 = %d %v", preset, st, got)
		}
	}
	if st, m, _ := a.do("GET", "/api/v1/public/events/NOPE-99/filing", "", ""); st != 404 || errorOf(t, m) != "EVENT_NOT_FOUND" {
		t.Errorf("없는 종목 = %d %v", st, m)
	}
}
