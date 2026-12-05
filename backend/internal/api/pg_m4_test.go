package api

import (
	"crypto/rand"
	"crypto/rsa"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"math/big"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/golang-jwt/jwt/v5"

	"github.com/karriz-dev/bustar/backend/internal/googleid"
)

const testGoogleClient = "test-client.apps.googleusercontent.com"

// fakeGoogle 는 Google JWKS 를 흉내 내고 ID 토큰을 서명해 준다.
type fakeGoogle struct {
	key *rsa.PrivateKey
	srv *httptest.Server
}

func newFakeGoogle(t *testing.T) *fakeGoogle {
	t.Helper()
	k, err := rsa.GenerateKey(rand.Reader, 2048)
	if err != nil {
		t.Fatal(err)
	}
	f := &fakeGoogle{key: k}
	f.srv = httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		w.Header().Set("Cache-Control", "max-age=600")
		_ = json.NewEncoder(w).Encode(map[string]any{"keys": []map[string]string{{"kid": "k1", "kty": "RSA", "alg": "RS256", "use": "sig",
			"n": base64.RawURLEncoding.EncodeToString(k.N.Bytes()), "e": base64.RawURLEncoding.EncodeToString(big.NewInt(int64(k.E)).Bytes())}}})
	}))
	t.Cleanup(f.srv.Close)
	return f
}

func (f *fakeGoogle) verifier() *googleid.Verifier {
	return googleid.New(testGoogleClient, f.srv.URL, nil)
}

func (f *fakeGoogle) token(t *testing.T, sub, email, name string, verified bool, aud string) string {
	t.Helper()
	now := time.Now()
	tok := jwt.NewWithClaims(jwt.SigningMethodRS256, jwt.MapClaims{"iss": "accounts.google.com", "aud": aud, "sub": sub,
		"email": email, "email_verified": verified, "name": name, "iat": now.Unix(), "exp": now.Add(time.Hour).Unix()})
	tok.Header["kid"] = "k1"
	s, err := tok.SignedString(f.key)
	if err != nil {
		t.Fatal(err)
	}
	return s
}

func mapOf(v any) map[string]any { m, _ := v.(map[string]any); return m }

// 투자자 M4 한 바퀴(가짜 게이트웨이 · 가짜 Google): Google 가입 → 수탁 지갑 → KYC → 청약 → 배정 Maker/Checker →
// 발행 → 배정분 전송 → 내 지갑 → 보내기(Hook 거부 · 성공) → 판매 · 정산 · 분배(vKRW) → 소각 → 0, 리셋 정책.
func TestPGInvestorM4(t *testing.T) {
	fg := newFakeGoogle(t)
	a, g, db := pgApp(t, func(d *Deps) {
		d.Google = fg.verifier()
		d.Config.Investor.GoogleClientID = testGoogleClient
		d.Config.Investor.WalletDailyLimit = 30
		d.Config.Investor.UserTransferDaily = 3
		d.Config.Investor.ShareBaseURL = "https://bustar.example"
	})
	op, br, tr := a.login("operator"), a.login("broker"), a.login("trustee")

	// 공개 설정 · Google 로그인(가입) — 지갑이 함께 생긴다.
	st, m, _ := a.do("GET", "/api/v1/public/config", "", "")
	if st != 200 || mapOf(m["google"])["enabled"] != true || mapOf(m["google"])["clientId"] != testGoogleClient {
		t.Fatalf("config = %d %v", st, m)
	}
	idTok := fg.token(t, "google-sub-1", "Tester.One@Example.com", "김테스트", true, testGoogleClient)
	st, m, _ = a.do("POST", "/api/v1/auth/google", fmt.Sprintf(`{"idToken":%q}`, idTok), "")
	if st != 200 || m["created"] != true || mapOf(m["user"])["authProvider"] != "google" || mapOf(m["user"])["email"] != "tester.one@example.com" ||
		mapOf(m["user"])["role"] != "investor" || mapOf(mapOf(m["wallet"])["status"])["code"] != "ready" {
		t.Fatalf("google 가입 = %d %v", st, m)
	}
	gt := m["accessToken"].(string)
	uid := mapOf(m["user"])["id"].(string)
	pub := mapOf(m["wallet"])["publicKey"].(string)
	if pub != fakePub(uid) {
		t.Errorf("지갑 공개키 = %s", pub)
	}
	// 다시 로그인: 같은 계정, 지갑을 다시 만들지 않는다.
	st, m, _ = a.do("POST", "/api/v1/auth/google", fmt.Sprintf(`{"idToken":%q}`, idTok), "")
	if st != 200 || m["created"] != false || mapOf(m["user"])["id"] != uid || g.count("/v1/wallets ") != 1 {
		t.Errorf("다시 로그인 = %d %v (지갑 호출 %d)", st, m, g.count("/v1/wallets "))
	}
	if st, m, _ := a.do("POST", "/api/v1/auth/google", fmt.Sprintf(`{"idToken":%q}`, fg.token(t, "s2", "x@example.com", "", false, testGoogleClient)), ""); st != 403 || errorOf(t, m) != "GOOGLE_EMAIL_UNVERIFIED" {
		t.Errorf("미확인 이메일 = %d %v", st, m)
	}
	if st, m, _ := a.do("POST", "/api/v1/auth/google", fmt.Sprintf(`{"idToken":%q}`, fg.token(t, "s3", "y@example.com", "", true, "other-client")), ""); st != 401 || errorOf(t, m) != "GOOGLE_TOKEN_INVALID" {
		t.Errorf("다른 aud = %d %v", st, m)
	}
	if st, _, _ := a.do("POST", "/api/v1/auth/login", `{"username":"g-x","password":"demo"}`, ""); st != 401 {
		t.Errorf("Google 계정 비밀번호 로그인 = %d", st)
	}
	// 암호문은 DB 에만 — 응답 · 기록에 없다.
	if body := a.raw("GET", "/api/v1/me/wallet", gt); strings.Contains(body, "ENC-SECRET") || !strings.Contains(body, pub) {
		t.Errorf("내 지갑에 암호문 · 공개키 = %s", body)
	}
	var stored string
	db.Raw(`SELECT encrypted_secret FROM custodial_wallets WHERE user_id = ?`, uid).Scan(&stored)
	if stored != fakeSecret(uid) {
		t.Errorf("저장된 암호문이 다르다")
	}
	if err := db.Exec(`UPDATE custodial_wallets SET public_key = 'x'`).Error; err == nil {
		t.Error("custodial_wallets 를 고쳤다")
	}

	// 리셋(청약 프리셋): Google 계정 · 지갑은 남는다.
	if st, m, _ := a.do("POST", "/api/v1/admin/demo/reset", `{"preset":"subscription"}`, op); st != 200 {
		t.Fatalf("리셋 subscription = %d %v", st, m)
	}
	_, w, _ := a.do("GET", "/api/v1/public/events/WAVE-27", "", "")
	id := w["id"].(string)
	if mapOf(w["status"])["code"] != "subscription" || mapOf(w["booking"])["open"] != true {
		t.Fatalf("청약 프리셋 = %v", w["status"])
	}
	st, m, _ = a.do("GET", "/api/v1/me/wallet", "", gt)
	if st != 200 || mapOf(mapOf(m["wallet"])["status"])["code"] != "ready" {
		t.Fatalf("리셋 뒤 지갑 = %d %v", st, m["wallet"])
	}

	// KYC 전 청약 → 403. 신청 → 콘솔 목록(이름 · 이메일 가림) → 승인.
	if st, m, _ := a.do("POST", "/api/v1/me/subscriptions", `{"eventCode":"WAVE-27","units":26}`, gt); st != 403 || errorOf(t, m) != "KYC_REQUIRED" {
		t.Errorf("KYC 전 청약 = %d %v", st, m)
	}
	if st, m, _ := a.do("POST", "/api/v1/me/kyc", "", gt); st != 200 || mapOf(mapOf(m["kyc"])["status"])["code"] != "pending" {
		t.Errorf("KYC 신청 = %d %v", st, m)
	}
	if st, m, _ := a.do("POST", "/api/v1/me/kyc", "", a.login("investor-x")); st != 409 || errorOf(t, m) != "KYC_LOCKED" {
		t.Errorf("X KYC = %d %v", st, m)
	}
	st, m, _ = a.do("GET", "/api/v1/admin/kyc", "", br)
	items, _ := m["items"].([]any)
	if _, mx, _ := a.do("GET", "/api/v1/admin/kyc?status=none", "", br); !kycLocked(mx, "investor-x") {
		t.Errorf("X locked = %v", mx)
	}
	if st != 200 || len(items) != 1 || mapOf(items[0])["locked"] != false || mapOf(mapOf(items[0])["user"])["displayName"] != "김***" ||
		mapOf(mapOf(items[0])["user"])["email"] != "te***@example.com" {
		t.Errorf("KYC 대기 목록 = %d %v", st, m)
	}
	if st, _, _ := a.do("GET", "/api/v1/admin/kyc", "", tr); st != 403 {
		t.Errorf("신탁 KYC 목록 = %d", st)
	}
	// 승인 전 거절 = 반려(rejected, 체인 작업 없음) → 다시 신청 가능.
	st, m, _ = a.do("POST", "/api/v1/auth/google", fmt.Sprintf(`{"idToken":%q}`, fg.token(t, "rej-1", "rej@example.com", "반려 대상", true, testGoogleClient)), "")
	rt, rid := m["accessToken"].(string), mapOf(m["user"])["id"].(string)
	a.do("POST", "/api/v1/me/kyc", "", rt)
	if st, m, _ := a.do("POST", "/api/v1/admin/kyc/"+rid+"/revoke", "", op); st != 200 || mapOf(m["kycStatus"])["code"] != "rejected" ||
		mapOf(m["kycStatus"])["label"] != "반려됨" || len(m["chain"].([]any)) != 0 {
		t.Errorf("반려 = %d %v", st, m)
	}
	if st, m, _ := a.do("POST", "/api/v1/me/kyc", "", rt); st != 200 || mapOf(mapOf(m["kyc"])["status"])["code"] != "pending" {
		t.Errorf("반려 뒤 다시 신청 = %d %v", st, m)
	}
	a.do("POST", "/api/v1/admin/kyc/"+rid+"/revoke", "", op)
	st, m, _ = a.do("POST", "/api/v1/admin/kyc/"+uid+"/approve", `{"limitWon":5000000}`, op)
	if st != 200 || mapOf(m["kycStatus"])["code"] != "verified" || len(m["chain"].([]any)) != 0 {
		t.Fatalf("KYC 승인 = %d %v", st, m)
	}
	gt = a.login2google(fg, "google-sub-1") // 세션의 KYC 를 새로 읽는다(Principal 은 요청마다 DB 에서)

	// 청약: Google 투자자 26주(+ 시드 A 52주). 중복 · 범위.
	st, m, _ = a.do("POST", "/api/v1/me/subscriptions", `{"eventCode":"wave-27","units":26}`, gt)
	if st != 201 || mapOf(m["subscription"])["amount"] != float64(260_000) || mapOf(mapOf(m["subscription"])["status"])["code"] != "applied" {
		t.Fatalf("청약 = %d %v", st, m)
	}
	if st, m, _ := a.do("POST", "/api/v1/me/subscriptions", `{"eventCode":"WAVE-27","units":1}`, gt); st != 409 || errorOf(t, m) != "DUPLICATE" {
		t.Errorf("중복 청약 = %d %v", st, m)
	}
	if st, m, _ := a.do("POST", "/api/v1/events/"+id+"/issue", "", op); st != 409 || errorOf(t, m) != "ALLOCATION_NOT_CONFIRMED" {
		t.Errorf("배정 전 발행 = %d %v", st, m)
	}
	st, m, _ = a.do("GET", "/api/v1/events/"+id+"/subscriptions", "", br)
	bk := mapOf(m["book"])
	if st != 200 || mapOf(bk["status"])["code"] != "open" || mapOf(bk["applied"])["units"] != float64(78) ||
		mapOf(bk["virtual"])["units"] != float64(51_922) || mapOf(bk["total"])["units"] != float64(52_000) ||
		mapOf(bk["demand"])["pct"] != float64(130) {
		t.Errorf("청약 장부 = %d %v", st, bk)
	}

	// 배정: 운영자 요청 → 운영자 승인은 Maker/Checker 거부 → 증권사 다시 요청 → 운영자 승인.
	if st, _, _ := a.do("POST", "/api/v1/events/"+id+"/allocation/request", "", op); st != 200 {
		t.Fatal("배정 요청(운영자)")
	}
	if st, m, _ := a.do("POST", "/api/v1/me/subscriptions", `{"eventCode":"WAVE-27","units":10}`, a.login("investor-b")); st != 409 || errorOf(t, m) != "SUBSCRIPTION_CLOSED" {
		t.Errorf("요청 뒤 청약 = %d %v", st, m)
	}
	if st, m, _ := a.do("POST", "/api/v1/events/"+id+"/allocation/approve", "", op); st != 409 || errorOf(t, m) != "MAKER_CHECKER" {
		t.Errorf("같은 사람 승인 = %d %v", st, m)
	}
	if st, _, _ := a.do("POST", "/api/v1/events/"+id+"/allocation/approve", "", br); st != 403 {
		t.Errorf("증권사 승인 = %d", st)
	}
	if st, m, _ := a.do("POST", "/api/v1/events/"+id+"/allocation/request", "", br); st != 200 || mapOf(mapOf(m["book"])["request"])["version"] != float64(2) {
		t.Fatalf("배정 다시 요청 = %d %v", st, m)
	}
	st, m, _ = a.do("POST", "/api/v1/events/"+id+"/allocation/approve", "", tr)
	if st != 200 || mapOf(mapOf(m["book"])["status"])["code"] != "confirmed" || mapOf(mapOf(mapOf(m["book"])["request"])["ratio"])["bp"] != float64(7692) {
		t.Fatalf("배정 확정 = %d %v", st, m)
	}
	st, m, _ = a.do("GET", "/api/v1/me/subscriptions", "", gt)
	sub := mapOf(m["items"].([]any)[0])
	if st != 200 || mapOf(sub["allocation"])["units"] != float64(20) || mapOf(sub["custody"])["refund"] != float64(60_000) ||
		mapOf(sub["status"])["code"] != "allocated" || sub["token"] != nil {
		t.Errorf("내 배정 = %d %v", st, sub)
	}
	_, m, _ = a.do("GET", "/api/v1/me/subscriptions", "", a.login("investor-a"))
	if sa := mapOf(m["items"].([]any)[0]); mapOf(sa["allocation"])["units"] != float64(40) || mapOf(sa["allocation"])["refund"] != float64(120_000) || sa["isSeed"] != true {
		t.Errorf("A 배정 = %v", sa)
	}

	// 발행 → 배정분 전송(줄마다 KYC + 전송) → 다시 부르면 already.
	if st, m, _ := a.do("POST", "/api/v1/events/"+id+"/issue", "", op); st != 200 || statusOf(m) != "issued" ||
		mapOf(mapOf(m["prepare"])["status"])["code"] != "done" || mapOf(m["prepare"])["wallet"] != "investor-x" {
		t.Fatalf("발행 = %d %v", st, m)
	}
	// 시연 준비는 STAR Launch 단계 기록(token-account.open · investor-x)으로 남고, 다시 해도 한 번만.
	if n := g.count("/v1/token-accounts "); n != 1 {
		t.Errorf("시연 준비 호출 %d", n)
	}
	if st, m, _ := a.do("POST", "/api/v1/events/"+id+"/issue", "", op); st != 409 {
		t.Errorf("두 번째 발행 = %d %v", st, m)
	}
	st, m, _ = a.do("POST", "/api/v1/events/"+id+"/allocation/deliver", "", op)
	if sm := mapOf(m["summary"]); st != 200 || sm["delivered"] != float64(2) || sm["lines"] != float64(2) || sm["pending"] != float64(0) {
		t.Fatalf("배정분 전송 = %d %v", st, m)
	}
	if g.balances[pub] != 20 || g.balances["investor-a"] != 40 || !g.whitelist[pub] {
		t.Errorf("가짜 체인 잔고 = %v", g.balances)
	}
	st, m, _ = a.do("POST", "/api/v1/events/"+id+"/allocation/deliver", "", op)
	if mapOf(mapOf(m["lines"].([]any)[0])["result"])["code"] != "already" || g.count("/v1/transfers ") != 2 {
		t.Errorf("다시 전송 = %d %v (전송 %d)", st, m, g.count("/v1/transfers "))
	}

	// 내 지갑: 체인 잔고 20 · 화이트리스트 · 마지막 전송 서명. 점수 없음(D-25).
	body := a.raw("GET", "/api/v1/me/wallet", gt)
	assertNoScore(t, "내 지갑", body)
	_ = json.Unmarshal([]byte(body), &m)
	h := mapOf(m["holdings"].([]any)[0])
	if mapOf(m["balances"])["source"] != "chain" || h["units"] != float64(20) || h["source"] != "chain" || h["ledgerUnits"] != float64(20) ||
		h["whitelisted"] != true || mapOf(h["lastTransfer"])["signature"] != "SigTx1" || mapOf(h["metrics"])["disclosed"] != true {
		t.Errorf("내 지갑 = %v", m)
	}

	// 내 지갑 보내기: X(화이트리스트 밖) → Hook 거부, A → 성공, 하루 상한 3.
	st, m, _ = a.do("POST", "/api/v1/me/transfers", `{"eventCode":"WAVE-27","to":"investor-x","units":5}`, gt)
	if st != 200 || mapOf(m["chain"])["ok"] != false || mapOf(mapOf(m["chain"])["error"])["layer"] != "hook" {
		t.Errorf("X 로 보내기 = %d %v", st, m)
	}
	st, m, _ = a.do("POST", "/api/v1/me/transfers", `{"eventCode":"WAVE-27","to":"investor-a","units":5}`, gt)
	if st != 200 || mapOf(m["chain"])["ok"] != true || g.balances[pub] != 15 {
		t.Errorf("A 로 보내기 = %d %v", st, m)
	}
	if st, m, _ := a.do("POST", "/api/v1/me/transfers", `{"eventCode":"WAVE-27","to":"`+pub+`","units":1}`, gt); st != 422 {
		t.Errorf("자기에게 = %d %v", st, m)
	}
	var leaked int64
	db.Raw(`SELECT count(*) FROM chain_ops WHERE request::text LIKE '%ENC-SECRET%' OR response::text LIKE '%ENC-SECRET%'`).Scan(&leaked)
	if leaked != 0 {
		t.Errorf("chain_ops 에 암호문 %d", leaked)
	}
	a.do("POST", "/api/v1/me/transfers", `{"eventCode":"WAVE-27","to":"investor-b","units":1}`, gt)
	if st, m, _ := a.do("POST", "/api/v1/me/transfers", `{"eventCode":"WAVE-27","to":"investor-b","units":1}`, gt); st != 429 ||
		errorOf(t, m) != "TRANSFER_LIMIT_REACHED" || mapOf(m["error"])["details"].(map[string]any)["scope"] != "user" {
		t.Errorf("보내기 상한 = %d %v", st, m)
	}

	// 공유 링크 · 가상 예매(공유 경유는 홍보 지표로만).
	st, m, _ = a.do("POST", "/api/v1/me/share-links", `{"eventCode":"WAVE-27"}`, gt)
	code := mapOf(m["shareLink"])["code"].(string)
	if st != 201 || !strings.HasPrefix(mapOf(m["shareLink"])["url"].(string), "https://bustar.example/events/WAVE-27?s=s_") ||
		mapOf(m["reward"])["scope"] != "ticket_or_visit_only" {
		t.Errorf("공유 링크 = %d %v", st, m)
	}
	if st, m, _ := a.do("POST", "/api/v1/me/share-links", `{"eventCode":"WAVE-27"}`, gt); st != 200 || mapOf(m["shareLink"])["code"] != code {
		t.Errorf("공유 링크 다시 = %d %v", st, m)
	}
	if st, m, _ := a.do("POST", "/api/v1/public/bookings", fmt.Sprintf(`{"eventCode":"WAVE-27","quantity":2,"shareCode":%q}`, code), ""); st != 201 ||
		mapOf(m["booking"])["viaShare"] != true || mapOf(m["booking"])["amount"] != float64(90_000) {
		t.Errorf("공유 경유 예매 = %d %v", st, m)
	}
	a.do("POST", "/api/v1/public/bookings", `{"eventCode":"WAVE-27","quantity":1}`, "")
	if st, _, _ := a.do("POST", "/api/v1/public/bookings", `{"eventCode":"WAVE-27","quantity":5}`, ""); st != 422 {
		t.Errorf("예매 5장 = %d", st)
	}
	st, m, _ = a.do("GET", "/api/v1/events/"+id+"/promotion", "", br)
	if pm := mapOf(m["promotion"]); st != 200 || mapOf(pm["bookings"])["total"] != float64(2) || mapOf(pm["bookings"])["viaShare"] != float64(1) ||
		mapOf(pm["bookings"])["viaShareTickets"] != float64(2) || pm["shareLinks"] != float64(1) || pm["subscribers"] != float64(2) {
		t.Errorf("홍보 지표 = %d %v", st, m)
	}
	_, m, _ = a.do("GET", "/api/v1/me/share-links", "", gt)
	if it := mapOf(m["items"].([]any)[0]); mapOf(it["stats"])["tickets"] != float64(2) {
		t.Errorf("내 링크 집계 = %v", m)
	}

	// 판매 → 정산 → 분배(사용자 지갑도 vKRW) → 소각 → 0.
	if st, m, _ := a.do("POST", "/api/v1/events/"+id+"/sales/batch", `{"batches":4}`, op); st != 200 {
		t.Fatalf("판매 = %d %v", st, m)
	}
	if st, m, _ := a.do("POST", "/api/v1/events/"+id+"/settle", "", tr); st != 200 {
		t.Fatalf("정산 = %d %v", st, m)
	}
	if st, m, _ := a.do("POST", "/api/v1/events/"+id+"/distribute", "", op); st != 200 {
		t.Fatalf("분배 = %d %v", st, m)
	}
	_, m, _ = a.do("GET", "/api/v1/me/wallet", "", gt)
	ds := m["distributions"].([]any)
	if len(ds) != 1 || mapOf(ds[0])["units"] != float64(14) || mapOf(ds[0])["amount"] != float64(14*11_420) ||
		mapOf(ds[0])["perUnitPayout"] != float64(11_420) || mapOf(mapOf(m["balances"])["vkrw"])["amount"] != float64(14*11_420) {
		t.Errorf("내 분배 = %v / %v", ds, m["balances"])
	}
	if st, m, _ := a.do("POST", "/api/v1/events/"+id+"/close", "", op); st != 200 || statusOf(m) != "closed" {
		t.Fatalf("소각 = %d %v", st, m)
	}
	_, m, _ = a.do("GET", "/api/v1/me/wallet", "", gt)
	if h := mapOf(m["holdings"].([]any)[0]); h["units"] != float64(0) || h["ledgerUnits"] != float64(0) {
		t.Errorf("소각 뒤 보유 = %v", h)
	}
	if g.supply() != 0 {
		t.Errorf("공급량 %d", g.supply())
	}

	// 리셋(default): 청약 · 링크는 사라지고 Google 계정 · 지갑 · KYC 는 남는다.
	if st, _, _ := a.do("POST", "/api/v1/admin/demo/reset", "", op); st != 200 {
		t.Fatal("리셋")
	}
	_, m, _ = a.do("GET", "/api/v1/me/wallet", "", gt)
	if len(m["holdings"].([]any)) != 0 || mapOf(mapOf(m["kyc"])["status"])["code"] != "verified" || mapOf(mapOf(m["wallet"])["status"])["code"] != "ready" {
		t.Errorf("리셋 뒤 내 지갑 = %v", m)
	}
	// 승인 뒤 철회 = revoked(철회됨) → 다시 신청 가능.
	if st, m, _ := a.do("POST", "/api/v1/admin/kyc/"+uid+"/revoke", "", op); st != 200 || mapOf(m["kycStatus"])["code"] != "revoked" ||
		mapOf(m["kycStatus"])["label"] != "철회됨" {
		t.Errorf("철회 = %d %v", st, m)
	}
	if st, m, _ := a.do("POST", "/api/v1/me/kyc", "", gt); st != 200 || mapOf(mapOf(m["kyc"])["status"])["code"] != "pending" {
		t.Errorf("철회 뒤 다시 신청 = %d %v", st, m)
	}
	var subs, links int64
	db.Raw(`SELECT count(*) FROM subscriptions`).Scan(&subs)
	db.Raw(`SELECT count(*) FROM share_links`).Scan(&links)
	if subs != 0 || links != 0 {
		t.Errorf("리셋 뒤 청약 %d · 링크 %d", subs, links)
	}
}

func (a *testApp) login2google(fg *fakeGoogle, sub string) string {
	a.t.Helper()
	st, m, _ := a.do("POST", "/api/v1/auth/google", fmt.Sprintf(`{"idToken":%q}`, fg.token(a.t, sub, "tester.one@example.com", "김테스트", true, testGoogleClient)), "")
	if st != 200 {
		a.t.Fatalf("google 로그인 = %d %v", st, m)
	}
	return m["accessToken"].(string)
}

// 지갑 생성 실패(게이트웨이 하루 상한) → 계정은 만들고 지갑은 대기, 청약은 WALLET_PENDING. Google 꺼짐 → 503.
func TestPGWalletPendingAndGoogleOff(t *testing.T) {
	fg := newFakeGoogle(t)
	a, g, _ := pgApp(t, func(d *Deps) {
		d.Google = fg.verifier()
		d.Config.Investor.GoogleClientID = testGoogleClient
		d.Config.Investor.WalletDailyLimit = 30
	})
	g.walletErr = "WALLET_DAILY_LIMIT"
	st, m, _ := a.do("POST", "/api/v1/auth/google", fmt.Sprintf(`{"idToken":%q}`, fg.token(t, "p1", "p1@example.com", "대기", true, testGoogleClient)), "")
	if st != 200 || mapOf(mapOf(m["wallet"])["status"])["code"] != "pending" || mapOf(m["wallet"])["retryPath"] != "/api/v1/me/wallet" {
		t.Fatalf("대기 지갑 = %d %v", st, m)
	}
	gt := m["accessToken"].(string)
	if st, m, _ := a.do("POST", "/api/v1/me/wallet", "", gt); st != 429 || errorOf(t, m) != "WALLET_LIMIT_REACHED" {
		t.Errorf("다시 시도(상한) = %d %v", st, m)
	}
	g.mu.Lock()
	g.walletErr = ""
	g.mu.Unlock()
	if st, m, _ := a.do("POST", "/api/v1/me/wallet", "", gt); st != 201 || mapOf(mapOf(m["wallet"])["status"])["code"] != "ready" {
		t.Errorf("다시 시도 = %d %v", st, m)
	}
	if st, m, _ := a.do("POST", "/api/v1/me/wallet", "", gt); st != 200 {
		t.Errorf("이미 있음 = %d %v", st, m)
	}
	if st, _, _ := a.do("POST", "/api/v1/me/wallet", "", a.login("investor-a")); st != 409 {
		t.Errorf("데모 투자자 지갑 만들기 = %d", st)
	}

	b, _, _ := pgApp(t)
	if st, m, _ := b.do("GET", "/api/v1/public/config", "", ""); st != 200 || mapOf(m["google"])["enabled"] != false || mapOf(m["google"])["clientId"] != nil {
		t.Errorf("꺼진 config = %d %v", st, m)
	}
	if st, m, _ := b.do("POST", "/api/v1/auth/google", `{"idToken":"x"}`, ""); st != 503 || errorOf(t, m) != "GOOGLE_NOT_CONFIGURED" {
		t.Errorf("꺼진 google = %d %v", st, m)
	}
}

// 한 요청의 체인 대기 총합이 예산을 넘으면 504 CHAIN_TIMEOUT(같은 키로 다시 부르면 이어 한다).
func TestPGChainBudget(t *testing.T) {
	a, g, _ := pgApp(t, func(d *Deps) { d.Config.ChainBudget = 1500 * time.Millisecond })
	op := a.login("operator")
	if st, _, _ := a.do("POST", "/api/v1/admin/demo/reset", `{"preset":"approved"}`, op); st != 200 {
		t.Fatal("리셋")
	}
	_, w, _ := a.do("GET", "/api/v1/public/events/WAVE-27", "", "")
	id := w["id"].(string)
	if st, m, _ := a.do("POST", "/api/v1/events/"+id+"/issue", "", op); st != 200 {
		t.Fatalf("발행 = %d %v", st, m)
	}
	g.mu.Lock()
	g.delay = 5 * time.Second
	g.mu.Unlock()
	start := time.Now()
	st, m, _ := a.do("POST", "/api/v1/events/"+id+"/chain/transfers", `{"from":"issuer","to":"investor-a","amount":40}`, op)
	if st != 504 || errorOf(t, m) != "CHAIN_TIMEOUT" || time.Since(start) > 4*time.Second {
		t.Errorf("예산 넘김 = %d %v (%s)", st, m, time.Since(start))
	}
	g.mu.Lock()
	g.delay = 0
	g.mu.Unlock()
	if st, m, _ := a.do("POST", "/api/v1/events/"+id+"/chain/transfers", `{"from":"issuer","to":"investor-a","amount":40}`, op); st != 200 || mapOf(m["chain"])["ok"] != true {
		t.Errorf("다시 = %d %v", st, m)
	}
}

func kycLocked(m map[string]any, username string) bool {
	items, _ := m["items"].([]any)
	for _, it := range items {
		if mapOf(mapOf(it)["user"])["username"] == username {
			return mapOf(it)["locked"] == true && mapOf(it)["lockedReason"] == "비인가 시연 계정"
		}
	}
	return false
}
