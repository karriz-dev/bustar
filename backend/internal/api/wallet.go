package api

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"regexp"
	"slices"
	"strconv"
	"strings"
	"time"

	"github.com/gofiber/fiber/v3"

	"github.com/karriz-dev/bustar/backend/internal/agent"
	"github.com/karriz-dev/bustar/backend/internal/chain"
	"github.com/karriz-dev/bustar/backend/internal/domain"
	"github.com/karriz-dev/bustar/backend/internal/notify"
	"github.com/karriz-dev/bustar/backend/internal/score"
	"github.com/karriz-dev/bustar/backend/internal/store"
)

// ── 내 지갑(api.md §5.3.2) · 내 지갑 보내기(§5.3.6) ─────────────────────

const vkrwNote = "가상 원화(vKRW) — 실제 원화 아님 · devnet"

var base58Re = regexp.MustCompile(`^[1-9A-HJ-NP-Za-km-z]{32,44}$`)

// investorWallets 는 내 지갑 보내기의 받는 쪽으로 쓸 수 있는 데모 지갑 이름이다.
var investorWallets = []string{"investor-a", "investor-b", "investor-x"}

type vkrwDTO struct {
	Amount  int64  `json:"amount"`
	Source  string `json:"source"`
	Symbol  string `json:"symbol"`
	Virtual bool   `json:"virtual"`
	Note    string `json:"note"`
}

type balanceErrDTO struct {
	Code    string `json:"code"`
	Message string `json:"message"`
}

type balancesDTO struct {
	Source string         `json:"source"` // chain · ledger
	AsOf   *string        `json:"asOf"`
	Stale  bool           `json:"stale"`
	Error  *balanceErrDTO `json:"error"`
	VKRW   vkrwDTO        `json:"vkrw"`
}

type lastTransferDTO struct {
	Signature   string    `json:"signature"`
	ExplorerURL string    `json:"explorerUrl"`
	Source      string    `json:"source"`
	At          time.Time `json:"at"`
}

type holdingDTO struct {
	Event          subEventDTO      `json:"event"`
	Units          int64            `json:"units"`
	Amount         int64            `json:"amount"`
	Source         string           `json:"source"`
	ChainUnits     *int64           `json:"chainUnits"`
	LedgerUnits    int64            `json:"ledgerUnits"`
	Mint           *string          `json:"mint"`
	MintExplorer   *string          `json:"mintExplorerUrl"`
	Whitelisted    *bool            `json:"whitelisted"`
	Frozen         *bool            `json:"frozen"`
	LastTransfer   *lastTransferDTO `json:"lastTransfer"`
	Metrics        publicMetricsDTO `json:"metrics"`
	SubscriptionID *string          `json:"subscriptionId"`
}

type myDistributionDTO struct {
	Event         subEventDTO    `json:"event"`
	Units         int64          `json:"units"`
	PerUnitPayout int64          `json:"perUnitPayout"`
	Amount        int64          `json:"amount"`
	Signature     string         `json:"signature"`
	ExplorerURL   string         `json:"explorerUrl"`
	Source        string         `json:"source"`
	At            time.Time      `json:"at"`
	PayoutToken   payoutTokenDTO `json:"payoutToken"`
}

// refsOf 는 기록에서 이 지갑을 가리킬 수 있는 값(이름 · 공개키)이다.
func (w walletView) refsOf() []string {
	var out []string
	for _, r := range []string{w.Label, w.PublicKey} {
		if r != "" {
			out = append(out, r)
		}
	}
	return out
}

func transferParts(op store.ChainOp) (from, to string, amount int64) {
	var req struct {
		From   string `json:"from"`
		To     string `json:"to"`
		Amount string `json:"amount"`
	}
	_ = json.Unmarshal(op.Request, &req)
	n, _ := strconv.ParseInt(req.Amount, 10, 64)
	return req.From, req.To, n
}

// getMyWallet 은 GET /api/v1/me/wallet — 내 지갑 · KYC · 잔고(체인에서 읽고 안 되면 원장) · 보유 · 받은 분배.
// 지갑 대기 · 체인 실패여도 200(화면은 배지만 바꾼다). 점수는 싣지 않는다(D-25), 투자 수치는 승인 뒤만(D-24).
func (s *server) getMyWallet(c fiber.Ctx) error {
	p := PrincipalFrom(c)
	ctx := c.Context()
	u, err := s.Store.GetUser(ctx, p.UserID)
	if err != nil {
		return err
	}
	times, err := s.Store.KYCTimesOf(ctx, []string{u.ID})
	if err != nil {
		return err
	}
	ws, err := s.walletSnapshot(c, u.ID)
	if err != nil {
		return err
	}
	userOut := fiber.Map{"id": u.ID, "username": u.Username, "displayName": u.DisplayName, "email": u.Email,
		"authProvider": providerOf(u.AuthProvider), "kycStatus": labeledKYC(u.KYCStatus)}
	c.Set(fiber.HeaderCacheControl, "no-store")
	return c.JSON(fiber.Map{"user": userOut, "kyc": kycOf(u.KYCStatus, times[u.ID]), "wallet": ws.w.dto(), "balances": ws.bal,
		"holdings": ws.holdings, "distributions": ws.dists, "disclosure": disclosure})
}

// walletSnap 은 내 지갑 한 번 읽기의 결과다 — GET /me/wallet 과 GET /me/portfolio 가 같은 값(같은 체인 읽기 · 같은 원장)을 쓴다.
type walletSnap struct {
	w        walletView
	subs     []store.Subscription
	evs      []store.Event // 청약했거나 전송 기록이 있는 지금 종목(만든 순서)
	x        publicExtras
	ledger   map[string]int64 // 종목 → 원장 주수(받은 − 보낸, 소각 전 값)
	holdings []holdingDTO     // evs 와 같은 순서 · 같은 길이
	dists    []myDistributionDTO
	bal      balancesDTO
}

// walletSnapshot 은 지갑 · 청약 · 전송 기록 · 체인 잔고(실패하면 원장)를 한 번에 읽는다.
func (s *server) walletSnapshot(c fiber.Ctx, userID string) (*walletSnap, error) {
	ctx := c.Context()
	w, err := s.walletOf(ctx, userID)
	if err != nil {
		return nil, err
	}
	// 지금 종목 중 청약했거나 전송 기록이 있는 것.
	subs, _, err := s.Store.UserSubscriptions(ctx, userID, store.Page{Page: 1, PageSize: 100})
	if err != nil {
		return nil, err
	}
	refs := w.refsOf()
	transfers, err := s.Store.WalletTransfers(ctx, refs)
	if err != nil {
		return nil, err
	}
	var ids []string
	subOf := map[string]string{}
	for _, sb := range subs {
		subOf[sb.EventID] = sb.ID
		if !slices.Contains(ids, sb.EventID) {
			ids = append(ids, sb.EventID)
		}
	}
	for _, op := range transfers {
		if op.EventID != nil && !slices.Contains(ids, *op.EventID) {
			ids = append(ids, *op.EventID)
		}
	}
	evMap, err := s.Store.EventsByID(ctx, ids)
	if err != nil {
		return nil, err
	}
	evs := make([]store.Event, 0, len(ids))
	for _, id := range ids {
		if ev, ok := evMap[id]; ok {
			evs = append(evs, ev)
		}
	}
	slices.SortFunc(evs, func(a, b store.Event) int { return a.CreatedAt.Compare(b.CreatedAt) })
	x, err := s.publicExtrasFor(c, evs)
	if err != nil {
		return nil, err
	}
	ops, err := s.Store.ChainOpsForEvents(ctx, ids, []string{"security.create", "distribution"})
	if err != nil {
		return nil, err
	}
	mints := map[string]string{}
	dists := map[string]store.ChainOp{}
	for _, op := range ops {
		if op.EventID == nil {
			continue
		}
		switch op.Operation {
		case "security.create":
			if op.Mint != "" {
				mints[*op.EventID] = op.Mint // 오래된 것부터 — 마지막이 지금 mint
			}
		case "distribution":
			dists[*op.EventID] = op
		}
	}
	// 원장: 받은 전송 − 보낸 전송(지금 mint 의 것만), 마지막 전송.
	ledger := map[string]int64{}
	last := map[string]*lastTransferDTO{}
	for _, op := range transfers {
		if op.EventID == nil || (op.Mint != mints[*op.EventID] && op.Source != "replay") {
			continue
		}
		from, to, n := transferParts(op)
		if slices.Contains(refs, to) || slices.Contains(refs, op.Wallet) {
			ledger[*op.EventID] += n
		}
		if slices.Contains(refs, from) {
			ledger[*op.EventID] -= n
		}
		last[*op.EventID] = &lastTransferDTO{Signature: op.Signature, ExplorerURL: op.ExplorerURL, Source: op.Source, At: op.CreatedAt}
	}
	// 체인 읽기(지갑이 있을 때) — 실패하면 원장.
	bal := balancesDTO{Source: "ledger", VKRW: vkrwDTO{Source: "ledger", Symbol: "vKRW", Virtual: true, Note: vkrwNote}}
	var chainBal *chain.WalletBalances
	if w.Ready && w.PublicKey != "" {
		var mintList []string
		for _, ev := range evs {
			if m := mints[ev.ID]; m != "" {
				mintList = append(mintList, m)
			}
		}
		if !s.Chain.Configured() {
			bal.Error = &balanceErrDTO{Code: "CHAIN_UNAVAILABLE", Message: "체인 게이트웨이가 설정되지 않아 원장 값을 보입니다."}
		} else {
			bctx, bcancel := s.chainCtx(c)
			rctx, cancel := context.WithTimeout(bctx, 8*time.Second)
			chainBal, err = s.Chain.Balances(rctx, w.PublicKey, mintList)
			cancel()
			bcancel()
			if err != nil {
				code := "CHAIN_UNAVAILABLE"
				var ge *chain.GatewayError
				if errors.As(err, &ge) {
					code = ge.Err.Code
				}
				s.Log.Warn("wallet: 체인 읽기 실패 — 원장", "user", userID, "code", code)
				bal.Error = &balanceErrDTO{Code: code, Message: "체인에서 잔고를 읽지 못해 백엔드 원장 값을 보입니다."}
				chainBal = nil
			} else {
				bal.Source = "chain"
				bal.Stale = chainBal.Stale
				if chainBal.AsOf != "" {
					a := chainBal.AsOf
					bal.AsOf = &a
				}
				bal.VKRW.Amount, bal.VKRW.Source = chainBal.Payout, "chain"
			}
		}
	}
	holdings := make([]holdingDTO, 0, len(evs))
	distOut := []myDistributionDTO{}
	var ledgerVKRW int64
	for i := range evs {
		ev := &evs[i]
		in, err := decodeInput(ev)
		if err != nil {
			return nil, err
		}
		lu := max(ledger[ev.ID], 0)
		if domain.Status(ev.Status) == domain.StatusClosed {
			lu = 0 // 전량 소각 뒤
		}
		h := holdingDTO{Event: subEventDTO{ID: ev.ID, Code: ev.Code, Name: ev.Name, Status: statusLabeled(ev.Status)},
			LedgerUnits: lu, Units: lu, Source: "ledger", LastTransfer: last[ev.ID],
			Metrics: publicMetrics(ev, in, runPtr(x.runs, ev.ID))}
		if sid, ok := subOf[ev.ID]; ok {
			h.SubscriptionID = &sid
		}
		if m := mints[ev.ID]; m != "" {
			mx := mintExplorer(m)
			h.Mint, h.MintExplorer = &m, &mx
			if chainBal != nil {
				if row, ok := chainBal.Of(m); ok {
					cu, wl, fr := row.Balance, row.Whitelisted, row.Frozen
					h.ChainUnits, h.Whitelisted, h.Frozen = &cu, &wl, &fr
					h.Units, h.Source = cu, "chain"
				} else {
					zero := int64(0)
					h.ChainUnits, h.Units, h.Source = &zero, 0, "chain"
				}
			}
		} else if chainBal != nil {
			h.Source = "chain" // 발행 전 — 체인에 아직 없다(0)
			zero := int64(0)
			h.ChainUnits, h.Units = &zero, 0
		}
		h.Amount = h.Units * in.UnitPrice
		holdings = append(holdings, h)
		if op, ok := dists[ev.ID]; ok {
			if d := myDistribution(op, ev, w, x.settlements); d != nil {
				distOut = append(distOut, *d)
				ledgerVKRW += d.Amount
			}
		}
	}
	if bal.Source == "ledger" {
		bal.VKRW.Amount = ledgerVKRW
	}
	return &walletSnap{w: w, subs: subs, evs: evs, x: x, ledger: ledger, holdings: holdings, dists: distOut, bal: bal}, nil
}

// myDistribution 은 분배 기록에서 이 지갑 몫을 찾는다.
func myDistribution(op store.ChainOp, ev *store.Event, w walletView, settlements map[string]store.Settlement) *myDistributionDTO {
	var body struct {
		Distribution gwDistribution `json:"distribution"`
	}
	if json.Unmarshal(op.Response, &body) != nil {
		return nil
	}
	for _, h := range body.Distribution.Holders {
		if (w.PublicKey == "" || h.Wallet != w.PublicKey) && (w.Label == "" || h.Label != w.Label) {
			continue
		}
		units, amount := atoi64(h.Balance), atoi64(h.Amount)
		per := int64(0)
		if st, ok := settlements[ev.ID]; ok {
			if sd, err := decodeSettlement(&st); err == nil {
				per = sd.Investor.PerUnitPayout
			}
		}
		if per == 0 && units > 0 {
			per = amount / units
		}
		return &myDistributionDTO{Event: subEventDTO{ID: ev.ID, Code: ev.Code, Name: ev.Name, Status: statusLabeled(ev.Status)},
			Units: units, PerUnitPayout: per, Amount: amount, Signature: h.Signature, ExplorerURL: h.ExplorerURL, Source: op.Source,
			At: op.CreatedAt, PayoutToken: payoutTokenDTO{Symbol: "vKRW", Virtual: true, Note: vkrwNote}}
	}
	return nil
}

// ── 내 지갑 보내기 ──

type myTransferRequest struct {
	EventCode   string `json:"eventCode"`
	To          string `json:"to"`
	Units       int64  `json:"units"`
	ReplayScene string `json:"replayScene"` // 데모 모드 · 라이브 실패 때만: wallet-transfer-authorized · wallet-transfer-unauthorized
}

// myTransfer 는 POST /api/v1/me/transfers — 투자자가 자기 지갑에서 보낸다(KYC 완료만). 백엔드는 막지 않는다 —
// 받는 쪽이 화이트리스트 밖이면 Transfer Hook 이, 동결이면 Token-2022 가 거부하고 그 결과(서명)를 200 으로 싣는다.
// 수탁 지갑은 암호문을 게이트웨이에 넘겨 그 안에서만 풀고 서명한다(기록에는 암호문을 뺀 본문).
func (s *server) myTransfer(c fiber.Ctx) error {
	p := PrincipalFrom(c)
	var req myTransferRequest
	if err := decodeJSON(c, &req); err != nil {
		return err
	}
	ev, err := s.eventByCode(c, req.EventCode)
	if err != nil {
		return err
	}
	if p.KYCStatus != string(domain.KYCVerified) {
		return errKYCRequired
	}
	w, err := s.walletOf(c.Context(), p.UserID)
	if err != nil {
		return err
	}
	if !w.Ready {
		return errWalletPending
	}
	in, err := decodeInput(ev)
	if err != nil {
		return err
	}
	to := strings.TrimSpace(req.To)
	var errs []score.FieldError
	if !slices.Contains(investorWallets, to) && !base58Re.MatchString(to) {
		errs = append(errs, score.FieldError{Field: "to", Message: "받는 지갑은 investor-a · investor-b · investor-x 또는 devnet 공개키로 적어 주세요."})
	} else if slices.Contains(w.refsOf(), to) {
		errs = append(errs, score.FieldError{Field: "to", Message: "자기 지갑으로는 보낼 수 없습니다."})
	}
	if req.Units < 1 || req.Units > in.Units {
		errs = append(errs, score.FieldError{Field: "units", Message: fmt.Sprintf("수량은 1주에서 %d주 사이로 적어 주세요.", in.Units)})
	}
	if len(errs) > 0 {
		return validationErr(errs)
	}
	if err := s.checkReplay("wallet-transfer", req.ReplayScene); err != nil {
		return err
	}
	mint, err := s.eventMint(c, ev, "me_transfer")
	if err != nil {
		return err
	}
	if err := s.checkTransferCaps(c, p.UserID); err != nil {
		return err
	}
	body := chain.TransferRequest{Mint: mint, From: w.Ref(), To: to, Amount: strconv.FormatInt(req.Units, 10), CreateRecipientAccount: true}
	call := chainCall{ev: ev, operation: "transfer", path: chain.PathTransfers, body: body, mint: mint, wallet: to, replayScene: req.ReplayScene}
	if w.Custody == "custodial" {
		sg, err := s.Store.CustodialSigner(c.Context(), p.UserID)
		if err != nil {
			return err
		}
		kv, err := strconv.Atoi(sg.KeyVersion)
		if err != nil {
			s.Log.Error("wallet: keyVersion 꼴", "user", p.UserID)
			return errors.New("지갑 keyVersion 꼴이 틀림")
		}
		signed := chain.SignedTransferRequest{TransferRequest: body,
			Signer: chain.Signer{WalletRef: sg.WalletRef, PublicKey: sg.PublicKey, EncryptedSecret: sg.EncryptedSecret, KeyVersion: kv}}
		call.body, call.recordBody = signed, signed.Redacted()
	}
	prefix := fmt.Sprintf("bustar.me-transfer.%s.%s.%s.%d", p.UserID, mint, to, req.Units)
	if call.key, err = s.settledKey(c, prefix, "transfer", mint, to); err != nil {
		return err
	}
	res, op, err := s.runChain(c, call)
	if err != nil {
		return err
	}
	if op.OK && op.Source == "live" { // 받는 쪽이 BUSTAR 투자자면 알린다(체인 성공이 기록된 뒤)
		s.notifyTransferReceived(c, ev, to, req.Units, op, whoOf(p.UserID, p.DisplayName), w.PublicKey, p.UserID)
	}
	return c.JSON(fiber.Map{"event": subEventDTO{ID: ev.ID, Code: ev.Code, Name: ev.Name, Status: statusLabeled(ev.Status)},
		"chain": chainResult(res, op), "disclosure": disclosure})
}

// notifyTransferReceived 는 받은 지갑의 주인(BUSTAR 투자자)에게 transfer.received 를 낸다. 보낸 사람은 가린 이름 · 줄인 공개키만.
func (s *server) notifyTransferReceived(c fiber.Ctx, ev *store.Event, to string, units int64, op *store.ChainOp,
	fromName, fromKey, fromUserID string) {
	owners := s.ownersOf(c.Context(), []string{to})
	uid, ok := owners[to]
	if !ok || uid == fromUserID {
		return
	}
	s.notifyUsers(c.Context(), note{userID: uid, typ: notify.TransferReceived, eventCode: ev.Code,
		vars: notify.Vars{Event: eventNameOf(ev), Units: units},
		data: map[string]any{"units": units, "from": map[string]any{"displayName": fromName, "wallet": shortKey(fromKey)},
			"mint": op.Mint, "signature": op.Signature, "explorerUrl": op.ExplorerURL, "source": op.Source}})
}

// checkTransferCaps 는 하루(KST) 보내기 상한이다 — 계정 · 전체(수수료는 authority 가 낸다).
func (s *server) checkTransferCaps(c fiber.Ctx, userID string) error {
	since := agent.DayStart(time.Now())
	reset := since.Add(24 * time.Hour)
	check := func(scope, uid string, lim int) error {
		if lim <= 0 {
			return nil
		}
		n, err := s.Store.CountUserTransfersSince(c.Context(), uid, since)
		if err != nil {
			return err
		}
		if n >= int64(lim) {
			c.Set(fiber.HeaderRetryAfter, strconv.Itoa(int(time.Until(reset).Seconds())+1))
			return limitErr("TRANSFER_LIMIT_REACHED", "오늘 보낼 수 있는 횟수를 넘었습니다(공개 데모 보호).", lim, reset, scope)
		}
		return nil
	}
	if err := check("user", userID, s.Config.Investor.UserTransferDaily); err != nil {
		return err
	}
	return check("global", "", s.Config.Investor.GlobalTransferDaily)
}
