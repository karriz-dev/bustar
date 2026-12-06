package api

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"fmt"
	"net/http"
	"strings"
	"sync"
	"time"
	"unicode/utf8"

	"github.com/gofiber/fiber/v3"
	"github.com/gofiber/fiber/v3/middleware/requestid"

	"github.com/karriz-dev/bustar/backend/internal/agent"
	"github.com/karriz-dev/bustar/backend/internal/chain"
	"github.com/karriz-dev/bustar/backend/internal/domain"
	"github.com/karriz-dev/bustar/backend/internal/googleid"
	"github.com/karriz-dev/bustar/backend/internal/notify"
	"github.com/karriz-dev/bustar/backend/internal/score"
	"github.com/karriz-dev/bustar/backend/internal/store"
	"github.com/karriz-dev/bustar/backend/seed"
)

// ── 투자자 M4(api.md §5.3): Google 로그인 · 수탁 지갑 · 데모 KYC ─────────────
//
// 수탁 지갑의 비밀키 암호문은 게이트웨이가 만들고(AES-256-GCM, 열쇠는 게이트웨이에만) 백엔드는 DB 에 두기만 한다.
// 암호문은 응답 · 로그 · chain_ops 기록에 싣지 않는다 — 읽는 곳은 store.CustodialSigner, 쓰는 곳은 signedTransfer 하나.

const (
	kycNotice   = "데모 KYC — 실제 신원 확인이 아닙니다(가상)"
	custodyNote = "수탁형 지갑 — 서명 키는 암호화해 보관하고 화면 · 응답에 나오지 않습니다(devnet 시연)"
	walletPath  = "/api/v1/me/wallet"
)

func labeledKYC(k string) labeled { return labeled{Code: k, Label: domain.KYCStatus(k).Label()} }

// ── 지갑 ──

// walletView 는 계정의 지갑(데모 이름 지갑 또는 수탁 지갑)이다.
type walletView struct {
	Ready     bool
	Custody   string // demo · custodial
	Label     string // 데모 지갑 이름(게이트웨이가 키를 가진 이름)
	PublicKey string
	CreatedAt *time.Time
}

// Ref 는 게이트웨이에서 이 지갑을 가리키는 값이다(데모 = 이름, 수탁 = 공개키).
func (w walletView) Ref() string {
	if w.Label != "" {
		return w.Label
	}
	return w.PublicKey
}

type walletDTO struct {
	Status      labeled    `json:"status"`
	Custody     string     `json:"custody"`
	CustodyNote string     `json:"custodyNote"`
	Label       string     `json:"label"`
	PublicKey   *string    `json:"publicKey"`
	Cluster     string     `json:"cluster"`
	ExplorerURL *string    `json:"explorerUrl"`
	CreatedAt   *time.Time `json:"createdAt"`
	RetryPath   *string    `json:"retryPath"`
}

func (w walletView) dto() walletDTO {
	d := walletDTO{Custody: w.Custody, Label: w.Label, Cluster: "devnet", CreatedAt: w.CreatedAt}
	if w.Custody == "demo" {
		d.CustodyNote = "데모 지갑 — 게이트웨이가 키를 가진 시연용 지갑입니다(devnet)"
	} else {
		d.CustodyNote = custodyNote
	}
	if !w.Ready {
		d.Status = labeled{Code: "pending", Label: "생성 대기"}
		p := walletPath
		d.RetryPath = &p
		return d
	}
	d.Status = labeled{Code: "ready", Label: "사용 가능"}
	pk, ex := w.PublicKey, mintExplorer(w.PublicKey)
	d.PublicKey, d.ExplorerURL = &pk, &ex
	return d
}

func seedUser(id string) (seed.User, bool) {
	for _, u := range seed.Users() {
		if u.ID == id {
			return u, true
		}
	}
	return seed.User{}, false
}

// walletOf 는 계정의 지갑이다. 데모 계정은 게이트웨이 이름 지갑(공개키는 시드 — chain-api.md §1.1), Google 계정은 수탁 지갑.
func (s *server) walletOf(ctx context.Context, userID string) (walletView, error) {
	if su, ok := seedUser(userID); ok {
		if su.WalletLabel == "" {
			return walletView{Custody: "demo"}, nil
		}
		return walletView{Ready: true, Custody: "demo", Label: su.WalletLabel, PublicKey: su.PublicKey}, nil
	}
	w, err := s.Store.WalletOf(ctx, userID)
	if errors.Is(err, store.ErrNotFound) {
		return walletView{Custody: "custodial"}, nil
	}
	if err != nil {
		return walletView{}, err
	}
	t := w.CreatedAt
	return walletView{Ready: true, Custody: "custodial", PublicKey: w.PublicKey, CreatedAt: &t}, nil
}

// walletsOf 는 여러 계정의 지갑이다(N+1 없음).
func (s *server) walletsOf(ctx context.Context, userIDs []string) (map[string]walletView, error) {
	ws, err := s.Store.WalletsOf(ctx, userIDs)
	if err != nil {
		return nil, err
	}
	out := map[string]walletView{}
	for _, id := range userIDs {
		if su, ok := seedUser(id); ok {
			if su.WalletLabel != "" {
				out[id] = walletView{Ready: true, Custody: "demo", Label: su.WalletLabel, PublicKey: su.PublicKey}
			} else {
				out[id] = walletView{Custody: "demo"}
			}
			continue
		}
		if w, ok := ws[id]; ok {
			t := w.CreatedAt
			out[id] = walletView{Ready: true, Custody: "custodial", PublicKey: w.PublicKey, CreatedAt: &t}
		} else {
			out[id] = walletView{Custody: "custodial"}
		}
	}
	return out, nil
}

var errWalletDemo = errors.New("데모 계정은 수탁 지갑을 만들지 않음")

// ensureWallet 은 Google 계정의 수탁 지갑을 만든다(이미 있으면 그대로). 하루 생성 상한 · 게이트웨이 장애는 오류로 —
// 부르는 쪽이 계정은 두고 지갑을 대기로 둔다. 멱등 키는 계정마다 하나라 게이트웨이는 다시 불러도 같은 지갑을 준다.
func (s *server) ensureWallet(ctx context.Context, userID string) (walletView, bool, error) {
	if _, ok := seedUser(userID); ok {
		w, err := s.walletOf(ctx, userID)
		if err != nil {
			return w, false, err
		}
		return w, false, errWalletDemo
	}
	if w, err := s.walletOf(ctx, userID); err != nil || w.Ready {
		return w, false, err
	}
	if lim := s.Config.Investor.WalletDailyLimit; lim >= 0 { // 0 = 만들지 않음(게이트웨이 BUSTAR_WALLET_DAILY_LIMIT 과 같은 뜻)
		n, err := s.Store.CountWalletsSince(ctx, agent.DayStart(time.Now()))
		if err != nil {
			return walletView{}, false, err
		}
		if n >= int64(lim) {
			return walletView{Custody: "custodial"}, false, s.walletLimitErr()
		}
	}
	if !s.Chain.Configured() {
		return walletView{Custody: "custodial"}, false, errChainDown
	}
	// walletRef = 계정 id. 첫 응답을 저장하지 못해 게이트웨이가 암호문을 잊었으면(409 WALLET_SECRET_NOT_RETAINED ·
	// WALLET_REF_EXISTS — chain-api.md §3.5) 새 walletRef · 새 키로 한 번 더(옛 공개키는 버림).
	ref := userID
	nw, err := s.Chain.CreateWallet(ctx, "bustar.wallet."+ref, ref)
	var ge *chain.GatewayError
	if errors.As(err, &ge) && ge.Status == 409 && (ge.Err.Code == "WALLET_SECRET_NOT_RETAINED" || ge.Err.Code == "WALLET_REF_EXISTS") {
		ref = userID + "." + store.NewID()[:8]
		s.Log.Warn("wallet: 첫 응답 유실 — 새 walletRef", "user", userID, "code", ge.Err.Code)
		nw, err = s.Chain.CreateWallet(ctx, "bustar.wallet."+ref, ref)
	}
	if err != nil {
		if errors.As(err, &ge) {
			if ge.Status == 429 {
				return walletView{Custody: "custodial"}, false, s.walletLimitErr()
			}
			s.Log.Warn("wallet: 게이트웨이 거절", "status", ge.Status, "code", ge.Err.Code)
			status := 502
			if ge.Status >= 500 {
				status = 503
			}
			return walletView{Custody: "custodial"}, false, &Error{Status: status, Code: "CHAIN_FAILED",
				Message: "지갑을 만들지 못했습니다. 잠시 뒤 다시 시도해 주세요.",
				Details: map[string]any{"layer": ge.Err.Layer, "code": ge.Err.Code, "gatewayStatus": ge.Status}}
		}
		if errors.Is(ctx.Err(), context.DeadlineExceeded) {
			return walletView{Custody: "custodial"}, false, errChainTimeout
		}
		return walletView{Custody: "custodial"}, false, errChainDown
	}
	row := &store.CustodialWallet{UserID: userID, PublicKey: nw.PublicKey, EncryptedSecret: nw.EncryptedSecret,
		KeyVersion: nw.KeyVersion, Alg: nw.Alg, WalletRef: nw.WalletRef}
	ierr := s.Store.InsertCustodialWallet(ctx, row)
	if ierr != nil && !errors.Is(ierr, store.ErrDuplicate) {
		return walletView{Custody: "custodial"}, false, ierr
	}
	inserted := ierr == nil // 동시에 두 번 만들었으면 먼저 넣은 쪽만 "새로 만듦"(알림도 한 번)
	if inserted {
		s.Log.Info("wallet created", "user", userID, "publicKey", nw.PublicKey)
	}
	w, err := s.walletOf(ctx, userID)
	if err == nil && inserted && w.Ready {
		s.notifyUsers(ctx, note{userID: userID, typ: notify.WalletReady,
			data: map[string]any{"publicKey": w.PublicKey, "explorerUrl": mintExplorer(w.PublicKey), "cluster": "devnet"}})
	}
	return w, inserted && w.Ready, err
}

// walletRetries 는 로그인 때 지갑 만들기가 일시 실패(게이트웨이 시간 초과 · 장애)한 계정을 뒤에서 한 번 더 시도하는
// 목록이다 — 같은 계정이 겹치지 않고, 한꺼번에 많이 돌지 않게.
type walletRetries struct {
	mu      sync.Mutex
	running map[string]bool
}

const (
	walletRetryDelay = 5 * time.Second
	walletRetryMax   = 20 // 동시에 도는 뒤 시도 상한
)

// transientWalletErr 는 뒤에서 다시 시도할 만한 실패인가(상한 · 데모 계정 · 설정 오류는 아니다).
func transientWalletErr(err error) bool {
	if err == nil || errors.Is(err, errWalletDemo) {
		return false
	}
	var e *Error
	if errors.As(err, &e) {
		return e.Status == http.StatusServiceUnavailable || e.Status == http.StatusGatewayTimeout
	}
	return true // DB · 네트워크
}

// retryWalletLater 는 로그인 응답 뒤에 지갑 만들기를 한 번 더 한다. 되면 ensureWallet 이 wallet.ready 알림을 낸다
// (그 사이 투자자가 /me/stream 에 붙어 있으면 바로 받는다 — "지갑 생성이 비동기로 끝나는 경우").
func (s *server) retryWalletLater(userID string) {
	s.walletBg.mu.Lock()
	if s.walletBg.running == nil {
		s.walletBg.running = map[string]bool{}
	}
	if s.walletBg.running[userID] || len(s.walletBg.running) >= walletRetryMax {
		s.walletBg.mu.Unlock()
		return
	}
	s.walletBg.running[userID] = true
	s.walletBg.mu.Unlock()
	go func() {
		defer func() {
			if r := recover(); r != nil {
				s.Log.Error("wallet retry panic", "user", userID)
			}
			s.walletBg.mu.Lock()
			delete(s.walletBg.running, userID)
			s.walletBg.mu.Unlock()
		}()
		time.Sleep(walletRetryDelay)
		ctx, cancel := context.WithTimeout(context.Background(), 60*time.Second)
		defer cancel()
		w, created, err := s.ensureWallet(ctx, userID)
		s.Log.Info("wallet retry", "user", userID, "ready", w.Ready, "created", created, "kind", store.SafeError(err))
	}()
}

func (s *server) walletLimitErr() *Error {
	reset := agent.DayStart(time.Now()).Add(24 * time.Hour)
	return limitErr("WALLET_LIMIT_REACHED", "오늘 만들 수 있는 지갑 수를 넘었습니다. 내일 다시 시도해 주세요(공개 데모 보호).",
		s.Config.Investor.WalletDailyLimit, reset, "")
}

// ── Google 로그인 ──

type googleLoginRequest struct {
	IDToken string `json:"idToken"`
}

// googleUsername 은 Google sub 에서 만든 내부 아이디다(sub · 이메일을 드러내지 않는다).
func googleUsername(sub string) string {
	h := sha256.Sum256([]byte("bustar-google:" + sub))
	return "g-" + hex.EncodeToString(h[:6])
}

// googleLogin 은 POST /api/v1/auth/google — Google ID 토큰 검증 → 투자자 계정 찾기 · 만들기 → 우리 JWT. 첫 로그인이면
// (또는 지갑이 대기면) 수탁 지갑을 만든다 — 실패해도 로그인은 된다(지갑 pending).
func (s *server) googleLogin(c fiber.Ctx) error {
	if !s.google.Enabled() {
		return errGoogleOff
	}
	var req googleLoginRequest
	if err := decodeJSON(c, &req); err != nil {
		return err
	}
	ctx, cancel := context.WithTimeout(c.Context(), 15*time.Second)
	id, err := s.google.Verify(ctx, strings.TrimSpace(req.IDToken))
	cancel()
	switch {
	case errors.Is(err, googleid.ErrUnverified):
		return errGoogleUnverified
	case errors.Is(err, googleid.ErrKeysUnavailable):
		return errGoogleDown
	case err != nil:
		return errGoogleInvalid
	}
	name := id.Name
	if utf8.RuneCountInString(name) > 40 {
		name = string([]rune(name)[:40])
	}
	u, created, err := s.Store.UpsertGoogleUser(c.Context(), store.GoogleProfile{Sub: id.Sub, Email: id.Email, Name: name},
		googleUsername(id.Sub), agent.DayStart(time.Now()), s.Config.Investor.SignupDailyLimit)
	if errors.Is(err, store.ErrLimit) {
		reset := agent.DayStart(time.Now()).Add(24 * time.Hour)
		c.Set(fiber.HeaderRetryAfter, fmt.Sprint(int(time.Until(reset).Seconds())+1))
		return limitErr("SIGNUP_LIMIT_REACHED", "오늘 받을 수 있는 새 가입 수를 넘었습니다. 데모 투자자로 둘러보세요(공개 데모 보호).",
			s.Config.Investor.SignupDailyLimit, reset, "")
	}
	if err != nil {
		return err
	}
	out, err := s.issueSession(c, u)
	if err != nil {
		return err
	}
	bctx, bcancel := s.chainCtx(c)
	wctx, wcancel := context.WithTimeout(bctx, 30*time.Second)
	w, _, werr := s.ensureWallet(wctx, u.ID)
	wcancel()
	bcancel()
	if werr != nil {
		s.Log.Warn("google login: 지갑 대기", "requestId", requestid.FromContext(c), "user", u.ID, "kind", store.SafeError(werr))
		w = walletView{Custody: "custodial"}
		if transientWalletErr(werr) {
			s.retryWalletLater(u.ID)
		}
	}
	s.Log.Info("login", "user", u.Username, "role", u.Role, "provider", "google", "created", created, "wallet", w.Ready)
	c.Set(fiber.HeaderCacheControl, "no-store")
	return c.JSON(fiber.Map{"accessToken": out.AccessToken, "tokenType": out.TokenType, "expiresAt": out.ExpiresAt,
		"user": out.User, "created": created, "wallet": w.dto()})
}

// publicConfig 는 GET /api/v1/public/config — 화면이 로그인 단추를 고르는 데 쓰는 공개 설정.
func (s *server) publicConfig(c fiber.Ctx) error {
	g := fiber.Map{"enabled": s.google.Enabled()}
	if s.google.Enabled() {
		g["clientId"] = s.google.ClientID()
	}
	c.Set(fiber.HeaderCacheControl, publicCache)
	return c.JSON(fiber.Map{"demo": s.Config.Demo, "google": g})
}

// ── 내 지갑 만들기 · 다시 시도 ──

// createMyWallet 은 POST /api/v1/me/wallet — Google 계정의 수탁 지갑 만들기 · 다시 시도.
func (s *server) createMyWallet(c fiber.Ctx) error {
	p := PrincipalFrom(c)
	ctx, cancel := s.chainCtx(c)
	defer cancel()
	w, created, err := s.ensureWallet(ctx, p.UserID)
	if errors.Is(err, errWalletDemo) {
		return stateConflictMsg("데모 투자자는 게이트웨이의 데모 지갑을 씁니다(새로 만들지 않음).")
	}
	if err != nil {
		var e *Error
		if errors.As(err, &e) && e.Code == "WALLET_LIMIT_REACHED" {
			c.Set(fiber.HeaderRetryAfter, fmt.Sprint(int(time.Until(agent.DayStart(time.Now()).Add(24*time.Hour)).Seconds())+1))
		}
		return err
	}
	status := fiber.StatusOK
	if created {
		status = fiber.StatusCreated
	}
	c.Set(fiber.HeaderCacheControl, "no-store")
	return c.Status(status).JSON(fiber.Map{"wallet": w.dto()})
}

// stateConflictMsg 는 상태 표 밖의 409 다(details 없음).
func stateConflictMsg(msg string) *Error {
	return &Error{Status: 409, Code: "STATE_CONFLICT", Message: msg}
}

// ── KYC(데모) ──

type kycDTO struct {
	Status    labeled    `json:"status"`
	AppliedAt *time.Time `json:"appliedAt"`
	DecidedAt *time.Time `json:"decidedAt"`
	Notice    string     `json:"notice"`
}

func kycOf(status string, t store.KYCTimes) kycDTO {
	return kycDTO{Status: labeledKYC(status), AppliedAt: t.AppliedAt, DecidedAt: t.DecidedAt, Notice: kycNotice}
}

// applyKYC 는 POST /api/v1/me/kyc — 투자자의 KYC 신청(none → pending). 이미 심사 중 · 완료면 그대로 200.
func (s *server) applyKYC(c fiber.Ctx) error {
	p := PrincipalFrom(c)
	if p.UserID == seed.UserInvestorX {
		return errKYCLocked
	}
	u, changed, err := s.Store.KYCChange(c.Context(), p.UserID, "apply", domain.KYCPending,
		func(from domain.KYCStatus) bool {
			return from == domain.KYCNone || from == domain.KYCRevoked || from == domain.KYCRejected
		}, p.UserID, 0)
	if err != nil {
		return err
	}
	if changed {
		s.publishOps(opsKYC, "applied", "", whoOf(u.ID, u.DisplayName)+" 님이 KYC 를 신청했습니다 — 확인 대기")
	}
	t, err := s.Store.KYCTimesOf(c.Context(), []string{p.UserID})
	if err != nil {
		return err
	}
	return c.JSON(fiber.Map{"kyc": kycOf(u.KYCStatus, t[p.UserID])})
}

// maskName · maskEmail 은 콘솔 목록에서 Google 계정의 실명 · 이메일을 가린다(콘솔 비밀번호가 공개 — D-26).
func maskName(n string) string {
	r := []rune(strings.TrimSpace(n))
	if len(r) == 0 {
		return "Google 투자자"
	}
	return string(r[0]) + strings.Repeat("*", min(max(len(r)-1, 2), 6))
}

func maskEmail(e string) string {
	local, domainPart, ok := strings.Cut(e, "@")
	if !ok || local == "" {
		return ""
	}
	r := []rune(local)
	keep := min(2, len(r))
	return string(r[:keep]) + "***@" + domainPart
}

// investorRef 는 콘솔 목록의 투자자 꼴이다(Google 계정은 이름 · 이메일을 가림).
type investorRef struct {
	ID           string     `json:"id"`
	DisplayName  string     `json:"displayName"`
	Username     string     `json:"username"`
	Email        string     `json:"email"`
	AuthProvider string     `json:"authProvider"`
	IsDemo       bool       `json:"isDemo"`
	KYCStatus    *labeled   `json:"kycStatus,omitempty"`
	Wallet       *walletRef `json:"wallet,omitempty"`
}

type walletRef struct {
	Status      labeled `json:"status"`
	PublicKey   *string `json:"publicKey"`
	ExplorerURL *string `json:"explorerUrl"`
}

func toInvestorRef(u store.User, w *walletView, withKYC bool) investorRef {
	r := investorRef{ID: u.ID, Username: u.Username, AuthProvider: providerOf(u.AuthProvider), IsDemo: seed.IsSeedUser(u.ID),
		DisplayName: u.DisplayName, Email: u.Email}
	if !r.IsDemo {
		r.DisplayName, r.Email = maskName(u.DisplayName), maskEmail(u.Email)
	}
	if withKYC {
		k := labeledKYC(u.KYCStatus)
		r.KYCStatus = &k
	}
	if w != nil {
		d := w.dto()
		r.Wallet = &walletRef{Status: d.Status, PublicKey: d.PublicKey, ExplorerURL: d.ExplorerURL}
	}
	return r
}

// adminKYCList 는 GET /api/v1/admin/kyc?status=pending — 운영자 · 증권사.
func (s *server) adminKYCList(c fiber.Ctx) error {
	status := fiber.Query[string](c, "status", "pending")
	switch status {
	case "pending", "verified", "rejected", "revoked", "none":
	case "all":
		status = ""
	default:
		return badRequest("status 는 pending · verified · rejected · revoked · none · all 중 하나로 적어 주세요.")
	}
	page := fiber.Query[int](c, "page", 1)
	size := fiber.Query[int](c, "pageSize", 20)
	if page < 1 || size < 1 || size > 100 {
		return badRequest("page 는 1 이상, pageSize 는 1~100 으로 적어 주세요.")
	}
	users, total, err := s.Store.ListInvestors(c.Context(), status, store.Page{Page: page, PageSize: size})
	if err != nil {
		return err
	}
	ids := make([]string, 0, len(users))
	for _, u := range users {
		ids = append(ids, u.ID)
	}
	times, err := s.Store.KYCTimesOf(c.Context(), ids)
	if err != nil {
		return err
	}
	ws, err := s.walletsOf(c.Context(), ids)
	if err != nil {
		return err
	}
	items := make([]fiber.Map, 0, len(users))
	for _, u := range users {
		w := ws[u.ID]
		ref := toInvestorRef(u, &w, false)
		wallet := ref.Wallet
		ref.Wallet = nil
		t := times[u.ID]
		item := fiber.Map{"user": ref, "kycStatus": labeledKYC(u.KYCStatus), "appliedAt": t.AppliedAt,
			"decidedAt": t.DecidedAt, "wallet": wallet, "locked": false, "lockedReason": nil}
		if u.ID == seed.UserInvestorX { // 승인 · 철회하면 422 — 화면이 단추를 숨긴다
			item["locked"], item["lockedReason"] = true, "비인가 시연 계정"
		}
		items = append(items, item)
	}
	c.Set(fiber.HeaderCacheControl, "no-store")
	return c.JSON(fiber.Map{"items": items, "page": page, "pageSize": size, "total": total})
}

type kycDecisionRequest struct {
	LimitWon *int64 `json:"limitWon"`
	Freeze   bool   `json:"freeze"`
	Reason   string `json:"reason"` // (2026-12-06 더함) 승인 전 반려의 사유 — 투자자 알림 kyc.rejected 에 실린다(선택, 80자)
}

const kycReasonMax = 80

type eventChainDTO struct {
	Event fiber.Map      `json:"event"`
	Chain chainResultDTO `json:"chain"`
}

// adminKYCDecide 는 POST /api/v1/admin/kyc/:userId/approve · revoke — 운영자 · 증권사. DB 상태를 바꾸고, 지금 mint 가
// 있는 종목마다 게이트웨이 KYC(화이트리스트 + 동결 해제 / 제거 + 선택 동결)를 부른다.
func (s *server) adminKYCDecide(route string) fiber.Handler {
	return func(c fiber.Ctx) error {
		action := route // 요청마다 따로 — revoke 는 지금 상태에 따라 reject 로 바뀐다
		var req kycDecisionRequest
		if len(strings.TrimSpace(string(c.Body()))) > 0 {
			if err := decodeJSON(c, &req); err != nil {
				return err
			}
		}
		if action == "approve" && req.Freeze {
			return validationErr([]score.FieldError{{Field: "freeze", Message: "freeze 는 철회(revoke)에만 씁니다."}})
		}
		if action == "revoke" && req.LimitWon != nil {
			return validationErr([]score.FieldError{{Field: "limitWon", Message: "limitWon 은 승인(approve)에만 씁니다."}})
		}
		req.Reason = strings.Join(strings.FieldsFunc(req.Reason, func(r rune) bool { return r < 0x20 || r == 0x7f }), " ")
		req.Reason = strings.TrimSpace(req.Reason)
		if action == "approve" && req.Reason != "" {
			return validationErr([]score.FieldError{{Field: "reason", Message: "reason 은 반려 · 철회(revoke)에만 씁니다."}})
		}
		if utf8.RuneCountInString(req.Reason) > kycReasonMax {
			return validationErr([]score.FieldError{{Field: "reason", Message: "사유는 80자까지 적어 주세요."}})
		}
		var limitWon int64
		if req.LimitWon != nil {
			if *req.LimitWon < 0 {
				return validationErr([]score.FieldError{{Field: "limitWon", Message: "투자한도는 0원(없음) 이상으로 적어 주세요."}})
			}
			limitWon = *req.LimitWon
		}
		userID := c.Params("userId")
		if !uuidRe.MatchString(userID) {
			return errUserNotFound
		}
		target, err := s.Store.GetUser(c.Context(), userID)
		if errors.Is(err, store.ErrNotFound) {
			return errUserNotFound
		}
		if err != nil {
			return err
		}
		if target.Role != string(domain.RoleInvestor) {
			return validationErr([]score.FieldError{{Field: "userId", Message: "투자자 계정만 KYC 를 승인 · 철회합니다."}})
		}
		if target.ID == seed.UserInvestorX {
			return validationErr([]score.FieldError{{Field: "userId", Message: "데모 비인가 계정(investor-x)은 KYC 를 바꾸지 않습니다(Transfer Hook 거부 시연용)."}})
		}
		actor := PrincipalFrom(c).UserID
		var u *store.User
		var changed bool
		if action == "approve" {
			u, changed, err = s.Store.KYCChange(c.Context(), userID, "approve", domain.KYCVerified,
				func(domain.KYCStatus) bool { return true }, actor, limitWon)
		} else if domain.KYCStatus(target.KYCStatus) == domain.KYCVerified {
			// 승인 뒤 → 철회(revoked) + 체인 화이트리스트 제거.
			u, changed, err = s.Store.KYCChange(c.Context(), userID, "revoke", domain.KYCRevoked,
				func(from domain.KYCStatus) bool { return from == domain.KYCVerified }, actor, 0)
		} else {
			// 승인 전(확인 대기 · 미신청) → 반려(rejected). 허가 목록에 들어간 적이 없어 체인 작업은 없다.
			action = "reject"
			u, changed, err = s.Store.KYCChange(c.Context(), userID, "reject", domain.KYCRejected,
				func(from domain.KYCStatus) bool { return from == domain.KYCPending || from == domain.KYCNone }, actor, 0)
		}
		if err != nil {
			return err
		}
		results, msg := []eventChainDTO{}, "승인 전 반려 — 허가 목록에 들어간 적이 없어 체인 작업은 없습니다."
		var cerr error
		if action != "reject" {
			results, msg, cerr = s.applyKYCOnChain(c, u, action, limitWon, req.Freeze)
		}
		// 알림은 DB 상태가 커밋된 뒤 · 체인 작업(성공이든 실패든 기록된 뒤)에 낸다. 체인이 실패해도 KYC 상태는 바뀌었다.
		if changed {
			s.notifyKYCDecision(c, u, action, req.Reason, results)
		}
		if cerr != nil {
			return cerr
		}
		w, err := s.walletOf(c.Context(), u.ID)
		if err != nil {
			return err
		}
		s.Log.Info("kyc decision", "action", action, "user", u.ID, "by", PrincipalFrom(c).Username, "chainCalls", len(results))
		return c.JSON(fiber.Map{"user": toInvestorRef(*u, &w, false), "kycStatus": labeledKYC(u.KYCStatus), "chain": results,
			"note": msg})
	}
}

// notifyKYCDecision 은 콘솔의 KYC 승인 · 반려 · 철회를 투자자 알림 · 콘솔 ops 로 낸다. data.chain 은 체인에 성공한 것만.
func (s *server) notifyKYCDecision(c fiber.Ctx, u *store.User, action, reason string, results []eventChainDTO) {
	chainOK := []map[string]any{}
	for _, r := range results {
		if r.Chain.OK {
			var sig, ex any // 트랜잭션 없이 끝난 체인 작업(예: 이미 빠진 지갑의 철회)은 null
			if r.Chain.Signature != "" {
				sig, ex = r.Chain.Signature, r.Chain.ExplorerURL
			}
			chainOK = append(chainOK, map[string]any{"eventCode": r.Event["code"], "operation": r.Chain.Operation,
				"signature": sig, "explorerUrl": ex, "source": r.Chain.Source})
		}
	}
	data := map[string]any{"kycStatus": u.KYCStatus, "chain": chainOK}
	var typ notify.Type
	var opsAction, verb string
	switch action {
	case "approve":
		typ, opsAction, verb = notify.KYCVerified, "approved", "승인"
	case "reject":
		typ, opsAction, verb = notify.KYCRejected, "rejected", "반려"
		data = map[string]any{"kycStatus": u.KYCStatus}
		if reason != "" {
			data["reason"] = reason
		}
	default:
		typ, opsAction, verb = notify.KYCRevoked, "revoked", "철회"
		if reason != "" {
			data["reason"] = reason
		}
	}
	s.notifyUsers(c.Context(), note{userID: u.ID, typ: typ, vars: notify.Vars{Reason: reason}, data: data})
	p := PrincipalFrom(c)
	s.publishOps(opsKYC, opsAction, "", fmt.Sprintf("%s 님의 KYC 를 %s했습니다 — %s", whoOf(u.ID, u.DisplayName), verb, p.DisplayName))
}

// applyKYCOnChain 은 mint 가 있는 종목마다 그 지갑의 KYC 승인 · 철회를 게이트웨이에 쓴다.
func (s *server) applyKYCOnChain(c fiber.Ctx, u *store.User, action string, limitWon int64, freeze bool) ([]eventChainDTO, string, error) {
	results := []eventChainDTO{}
	w, err := s.walletOf(c.Context(), u.ID)
	if err != nil {
		return nil, "", err
	}
	if !w.Ready {
		return results, "지갑이 아직 없어 체인 작업은 건너뛰었습니다 — 지갑이 생기면 발행 · 배정분 전송 때 화이트리스트에 넣습니다.", nil
	}
	evs, _, err := s.Store.ListEvents(c.Context(), store.Page{Page: 1, PageSize: 100})
	if err != nil {
		return nil, "", err
	}
	for i := range evs {
		ev := &evs[i]
		if !domain.ChainActive(domain.Status(ev.Status)) {
			continue
		}
		mintOp, err := s.Store.EventMint(c.Context(), ev.ID)
		if errors.Is(err, store.ErrNotFound) {
			continue
		}
		if err != nil {
			return nil, "", err
		}
		res, op, err := s.kycOnMint(c, ev, mintOp.Mint, w.Ref(), action, limitWon, freeze)
		if err != nil {
			return nil, "", err
		}
		results = append(results, eventChainDTO{Event: fiber.Map{"id": ev.ID, "code": ev.Code}, Chain: chainResult(res, op)})
	}
	note := "지금 mint 가 있는 종목에 반영했습니다."
	if len(results) == 0 {
		if action == "approve" {
			note = "지금 mint 가 있는 종목이 없습니다 — 발행 뒤 배정분 전송 때 화이트리스트에 넣습니다."
		} else {
			note = "지금 mint 가 있는 종목이 없어 체인 작업은 없습니다."
		}
	}
	return results, note, nil
}

// kycOnMint 는 종목 mint 하나에 KYC 승인 · 철회를 쓴다(멱등 키는 결론 난 횟수 + 1 회차).
func (s *server) kycOnMint(c fiber.Ctx, ev *store.Event, mint, ref, action string, limitWon int64, freeze bool) (*chain.Result, *store.ChainOp, error) {
	op, path := "kyc."+action, chain.PathKYCApprove
	body := chain.KYCRequest{Mint: mint, Wallet: ref}
	if action == "approve" {
		in, err := decodeInput(ev)
		if err != nil {
			return nil, nil, err
		}
		units := int64(0)
		if limitWon > 0 && in.UnitPrice > 0 {
			units = limitWon / in.UnitPrice
		}
		body.MaxBalance = &units
	} else {
		path = chain.PathKYCRevoke
		body.Freeze = &freeze
	}
	key, err := s.settledKey(c, fmt.Sprintf("bustar.%s.%s.%s", op, mint, ref), op, mint, ref)
	if err != nil {
		return nil, nil, err
	}
	return s.runChain(c, chainCall{ev: ev, operation: op, path: path, key: key, body: body, mint: mint, wallet: ref})
}
