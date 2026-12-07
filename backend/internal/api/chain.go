package api

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"slices"
	"strconv"
	"time"

	"github.com/gofiber/fiber/v3"
	"github.com/gofiber/fiber/v3/middleware/requestid"

	"github.com/karriz-dev/bustar/backend/internal/chain"
	"github.com/karriz-dev/bustar/backend/internal/domain"
	"github.com/karriz-dev/bustar/backend/internal/score"
	"github.com/karriz-dev/bustar/backend/internal/store"
)

// ── 체인(STAR Launch) — 게이트웨이 경유(docs/chain-api.md §3), 운영자 전용 초안(api.md §5.3) ──
//
// 업무 규칙은 여기(백엔드)에: 승인 전 발행 금지(T11, 전이 표), 누구를 KYC 승인하나(KYC 완료 계정 · 발행인만),
// 원화 투자한도 → 토큰 수량 환산, 전송 수량. 체인 규칙(화이트리스트 · 동결)은 프로그램이 판정하고 그 결과를 그대로 싣는다.

// 게이트웨이가 키를 가진 지갑(§1.1) — 서명이 필요한 자리(from)는 이 이름만.
var signerWallets = []string{"issuer", "investor-a", "investor-b", "investor-x"}

// 대체 기록 장면(§3.8) — 데모 모드에서 라이브가 막혔을 때만, 요청에 적힌 경우에만 쓴다.
var replayScenes = map[string][]string{
	"security.create": {"security-create"},
	"transfer":        {"transfer-authorized", "transfer-unauthorized", "transfer-frozen", "transfer-sender-not-whitelisted"},
	"distribution":    {"distribution"},
	"burn":            {"burn", "burn-issuer-remainder"},
	// 2026-12-06(chain-api.md §3.8 다시 남긴 19장면): 배정분 일괄 전송 · 사용자 지갑 보내기(signer).
	"transfer.batch":  {"transfer-batch"},
	"wallet-transfer": {"wallet-transfer-authorized", "wallet-transfer-unauthorized"},
}

// preBurnScene 은 분배 앞 발행인 잔량 부분 소각의 대체 기록 장면이다(분배를 대체 기록으로 부를 때 함께).
const preBurnScene = "burn-issuer-remainder"

type chainErrorDTO struct {
	Layer      string `json:"layer"`
	Code       string `json:"code"`
	Message    string `json:"message"`
	Reason     string `json:"reason,omitempty"`
	CustomCode *int   `json:"customCode,omitempty"`
	HookLog    string `json:"hookLog,omitempty"`
	Preflight  bool   `json:"preflight,omitempty"`
}

type chainResultDTO struct {
	Operation   string          `json:"operation"`
	OK          bool            `json:"ok"`
	Source      string          `json:"source"` // live · replay
	Signature   string          `json:"signature"`
	ExplorerURL string          `json:"explorerUrl"`
	Commitment  string          `json:"commitment"`
	Slot        int64           `json:"slot"`
	Mint        string          `json:"mint"`
	Error       *chainErrorDTO  `json:"error"`
	Repeated    bool            `json:"repeated"`
	RequestKey  string          `json:"requestKey"`
	Notice      string          `json:"notice,omitempty"` // replay 일 때 "사전 실행" 안내
	RecordedAt  string          `json:"recordedAt,omitempty"`
	Detail      json.RawMessage `json:"detail"` // security · kyc · tokenAccount · transfer(+ before · after) — 게이트웨이 꼴 그대로
}

type chainResponse struct {
	Event      labeledEvent   `json:"event"`
	Chain      chainResultDTO `json:"chain"`
	Disclosure Disclosure     `json:"disclosure"`
}

func toChainErr(e *chain.Error) *chainErrorDTO {
	if e == nil {
		return nil
	}
	return &chainErrorDTO{Layer: e.Layer, Code: e.Code, Message: e.Message, Reason: e.Reason, CustomCode: e.CustomCode,
		HookLog: e.HookLog, Preflight: e.Preflight}
}

func chainDetail(r *chain.Result) json.RawMessage {
	m := map[string]json.RawMessage{}
	for k, v := range map[string]json.RawMessage{"security": r.Security, "kyc": r.KYC, "tokenAccount": r.TokenAccount,
		"transfer": r.Transfer, "before": r.Before, "after": r.After, "distribution": r.Distribution, "burn": r.Burn} {
		if len(v) > 0 && string(v) != "null" {
			m[k] = v
		}
	}
	b, _ := json.Marshal(m)
	return b
}

// chainCall 은 게이트웨이 쓰기 한 번 + 기록이다. 라이브가 막히고(닿지 못함 · 5xx) 데모 모드이고 replayScene 이
// 있으면 대체 기록을 쓴다(source: replay). 게이트웨이 4xx 는 502 CHAIN_FAILED.
type chainCall struct {
	ev          *store.Event
	operation   string // security.create · kyc.approve · kyc.revoke · token-account.open · transfer
	path        string
	key         string
	body        any
	mint        string
	wallet      string
	replayScene string
	replayOnly  bool // 라이브를 부를 수 없는 경우(앞선 읽기가 실패) — 대체 기록만(데모 모드 · replayScene 필수)
	recordBody  any  // 기록(chain_ops.request)에 남길 본문 — 비면 body. 수탁 지갑 서명 전송은 암호문을 뺀 본문
}

func (s *server) runChain(c fiber.Ctx, cc chainCall) (*chain.Result, *store.ChainOp, error) {
	if !s.Chain.Configured() {
		return nil, nil, errChainDown
	}
	start := time.Now()
	// 화면이 끊겨도 체인 쓰기는 끝까지(같은 키라 다시 불러도 안전) — 다만 한 요청의 체인 대기 총합(예산)을 넘기지 않는다.
	ctx, cancel := s.chainCtx(c)
	defer cancel()
	recCtx, recCancel := context.WithTimeout(context.WithoutCancel(c.Context()), 10*time.Second) // 기록은 예산과 따로
	defer recCancel()
	var res *chain.Result
	err := chain.ErrUnreachable
	if !cc.replayOnly {
		res, err = s.Chain.Write(ctx, cc.path, cc.key, cc.body)
	}
	live := err == nil && res != nil && res.HTTPStatus < 500
	if !live && cc.replayScene != "" && s.Config.Demo {
		if rep, rerr := s.Chain.Replay(ctx, cc.replayScene); rerr == nil && rep.HTTPStatus == http.StatusOK && rep.Source == "replay" {
			s.Log.Warn("chain: 라이브 실패 — 대체 기록 사용", "requestId", requestid.FromContext(c), "operation", cc.operation,
				"scene", cc.replayScene)
			res, err = rep, nil
		}
	}
	rec := cc.body
	if cc.recordBody != nil {
		rec = cc.recordBody
	}
	reqJSON, _ := json.Marshal(rec)
	actor := PrincipalFrom(c).UserID
	op := &store.ChainOp{EventID: &cc.ev.ID, EventCode: cc.ev.Code, Operation: cc.operation, IdempotencyKey: cc.key,
		Request: reqJSON, Source: "none", Mint: cc.mint, Wallet: cc.wallet, RequestedBy: &actor,
		RequestID: requestid.FromContext(c), LatencyMs: time.Since(start).Milliseconds()}
	if res != nil {
		op.HTTPStatus, op.Attempts, op.OK = res.HTTPStatus, max(res.Attempts, 1), res.OK && res.HTTPStatus == http.StatusOK
		if res.Source == "live" || res.Source == "replay" {
			op.Source = res.Source
		}
		if res.HTTPStatus != http.StatusOK {
			op.Source = "none"
		}
		op.Signature, op.ExplorerURL, op.Commitment, op.Slot = res.Signature, res.ExplorerURL, res.Commitment, res.Slot
		sigs, _ := json.Marshal(res.Signatures())
		op.Signatures, op.Response = sigs, store.JSONB(res.Raw)
		if m := res.Mint(); m != "" {
			op.Mint = m
		}
		if res.Error != nil {
			op.ErrorLayer, op.ErrorCode, op.ErrorMessage = res.Error.Layer, res.Error.Code, res.Error.Message
		}
		if res.Idempotency != nil {
			op.Repeated = res.Idempotency.Repeated
		}
	} else {
		op.ErrorLayer, op.ErrorCode, op.ErrorMessage = "gateway", "UNREACHABLE", "게이트웨이에 닿지 못함"
	}
	timedOut := errors.Is(ctx.Err(), context.DeadlineExceeded) && (res == nil || res.HTTPStatus != http.StatusOK)
	if timedOut {
		op.ErrorLayer, op.ErrorCode, op.ErrorMessage = "gateway", "TIMEOUT", "요청 예산 안에 응답을 받지 못함"
	}
	if rerr := s.Store.RecordChainOp(recCtx, op); rerr != nil {
		// 기록이 실패해도 체인 결과는 돌려준다(같은 키로 다시 부르면 게이트웨이가 같은 결과를 준다).
		s.Log.Error("chain: 기록 실패", "requestId", op.RequestID, "operation", cc.operation, "kind", store.SafeError(rerr))
	}
	s.Log.Info("chain call", "requestId", op.RequestID, "operation", cc.operation, "status", op.HTTPStatus, "ok", op.OK,
		"source", op.Source, "signature", op.Signature, "errorCode", op.ErrorCode, "attempts", op.Attempts, "ms", op.LatencyMs)
	s.publishOps(opsChain, cc.operation, cc.ev.Code, chainOpsSummary(op))
	if timedOut {
		e := *errChainTimeout
		e.Details = map[string]any{"requestKey": cc.key}
		return res, op, &e
	}
	if res == nil {
		return nil, op, errChainDown
	}
	if res.HTTPStatus != http.StatusOK {
		e := res.Error
		if e == nil {
			e = &chain.Error{Layer: "gateway", Code: "HTTP_" + strconv.Itoa(res.HTTPStatus)}
		}
		status := http.StatusBadGateway
		if res.HTTPStatus >= 500 {
			status = http.StatusServiceUnavailable
		}
		details := map[string]any{"layer": e.Layer, "code": e.Code, "message": e.Message, "gatewayStatus": res.HTTPStatus,
			"requestKey": cc.key}
		if e.CustomCode != nil {
			details["customCode"] = *e.CustomCode
		}
		return res, op, &Error{Status: status, Code: "CHAIN_FAILED", Message: "체인 게이트웨이가 요청을 처리하지 못했습니다.",
			Details: details}
	}
	return res, op, nil
}

func chainResult(res *chain.Result, op *store.ChainOp) chainResultDTO {
	return chainResultDTO{Operation: op.Operation, OK: op.OK, Source: op.Source, Signature: res.Signature,
		ExplorerURL: res.ExplorerURL, Commitment: res.Commitment, Slot: res.Slot, Mint: op.Mint, Error: toChainErr(res.Error),
		Repeated: op.Repeated, RequestKey: op.IdempotencyKey, Notice: res.Notice, RecordedAt: res.RecordedAt, Detail: chainDetail(res)}
}

func (s *server) checkReplay(operation, scene string) error {
	if scene == "" {
		return nil
	}
	if !s.Config.Demo || !slices.Contains(replayScenes[operation], scene) {
		return validationErr([]score.FieldError{{Field: "replayScene", Message: "이 작업에 쓸 수 없는 대체 기록 장면입니다(데모 모드에서만)."}})
	}
	return nil
}

// eventMint 는 종목의 지금 mint 다. 체인 작업을 할 수 없는 상태면 409.
func (s *server) eventMint(c fiber.Ctx, ev *store.Event, action string) (string, error) {
	st := domain.Status(ev.Status)
	if !domain.ChainActive(st) {
		return "", stateConflict(st, action, "발행(mint) 뒤에만 할 수 있는 일입니다. 지금 상태: "+st.Label()+".")
	}
	op, err := s.Store.EventMint(c.Context(), ev.ID)
	if errors.Is(err, store.ErrNotFound) {
		return "", stateConflict(st, action, "이 종목의 mint 기록이 없습니다.")
	}
	if err != nil {
		return "", err
	}
	return op.Mint, nil
}

// settledKey 는 회차 번호가 붙은 멱등 키다 — 체인이 결론을 낸 같은 작업이 n 번 있으면 n+1 회차.
// 끊긴 호출(503 등)은 결론이 아니라 같은 키로 이어 한다.
func (s *server) settledKey(c fiber.Ctx, prefix, operation, mint, wallet string) (string, error) {
	n, err := s.Store.CountSettledChainOps(c.Context(), operation, mint, wallet)
	if err != nil {
		return "", err
	}
	return fmt.Sprintf("%s.%d", prefix, n+1), nil
}

type issueRequest struct {
	ReplayScene string `json:"replayScene"`
}

// issueEvent 는 POST /api/v1/events/:id/issue — 승인된 종목의 mint 발행(S7), 운영자. 승인 전이면 게이트웨이를
// 부르지 않고 409(T11). 성공하면 상태 승인 → 발행. 멱등 키는 종목 · 데모 회차(리셋 시각)마다 하나라 같은 회차에서
// 다시 불러도 mint 는 하나다(chain-api.md §3.6 · §3.9).
func (s *server) issueEvent(c fiber.Ctx) error {
	ev, err := s.loadEvent(c)
	if err != nil {
		return err
	}
	var req issueRequest
	if len(bytes.TrimSpace(c.Body())) > 0 {
		if err := decodeJSON(c, &req); err != nil {
			return err
		}
	}
	if _, err := domain.Next(domain.Status(ev.Status), domain.ActionIssue); err != nil {
		return err // 승인 전 발행 거부
	}
	if domain.Status(ev.Status) == domain.StatusSubscription { // 청약 · 배정 → 발행은 배정 확정(Checker) 뒤에만
		st, err := s.Store.AllocationStates(c.Context(), []string{ev.ID})
		if err != nil {
			return err
		}
		if st[ev.ID].Approval == nil {
			return errAllocNotConfirmed
		}
	}
	if err := s.checkReplay("security.create", req.ReplayScene); err != nil {
		return err
	}
	in, err := decodeInput(ev)
	if err != nil {
		return err
	}
	if in.IsFestival() { // 발행 게이트(api.md §0.6) — 구조 설계에서 막지만 방어로 한 번 더
		if g := score.GateFor(score.BreakEvenOf(in)); !g.Passed {
			return gateFailed(g, "")
		}
	}
	var res *chain.Result
	var op *store.ChainOp
	if prev, err := s.Store.EventMint(c.Context(), ev.ID); err == nil {
		// 지난번에 mint 는 됐는데 상태 전이가 안 된 경우 — 다시 만들지 않는다.
		op = prev
		res = &chain.Result{OK: true, Source: prev.Source, Signature: prev.Signature, ExplorerURL: prev.ExplorerURL,
			Commitment: prev.Commitment, Slot: prev.Slot, Raw: json.RawMessage(prev.Response)}
		_ = json.Unmarshal(prev.Response, res)
	} else if !errors.Is(err, store.ErrNotFound) {
		return err
	} else {
		uri := "https://bustar.carl-lee.dev/disclosures/" + ev.Code
		body := chain.SecurityRequest{
			Symbol: ev.Code, Name: chain.TruncateBytes(ev.Code+" "+ev.Name, 128), URI: uri,
			AdditionalMetadata: map[string]string{"disclosure": uri, "notice": "가상 데이터 · 모의 연동 · 원금 비보장 (devnet 시연)",
				"unit": fmt.Sprintf("1 token = 1주 = %s원", commaInt(in.UnitPrice))},
			Decimals: 0, Supply: strconv.FormatInt(in.Units, 10), Issuer: "issuer",
		}
		key := fmt.Sprintf("bustar.issue.%s.%d", ev.ID, ev.CreatedAt.UnixMilli()) // 리셋마다 새 키 → 새 mint
		res, op, err = s.runChain(c, chainCall{ev: ev, operation: "security.create", path: chain.PathSecurities, key: key,
			body: body, wallet: "issuer", replayScene: req.ReplayScene})
		if err != nil {
			return err
		}
	}
	out := ev
	var prep *prepareDTO
	if op.OK && op.Mint != "" {
		out, err = s.Store.Transition(c.Context(), ev.ID, domain.ActionIssue, PrincipalFrom(c).UserID, nil)
		if err != nil {
			return err
		}
		if op.Source == "live" {
			prep = s.prepareUnauthorized(c, out, op.Mint)
		}
	}
	return c.JSON(issueResponse{Event: toLabeledEvent(out), Chain: chainResult(res, op), Prepare: prep, Disclosure: disclosure})
}

// unauthorizedWallet 은 Transfer Hook 거부 시연용 비인가 지갑이다(동결은 풀고 화이트리스트 밖).
const unauthorizedWallet = "investor-x"

type prepareDTO struct {
	Wallet string          `json:"wallet"`
	Status labeled         `json:"status"` // done · already · failed · skipped
	Note   string          `json:"note"`
	Chain  *chainResultDTO `json:"chain"`
}

type issueResponse struct {
	Event      labeledEvent   `json:"event"`
	Chain      chainResultDTO `json:"chain"`
	Prepare    *prepareDTO    `json:"prepare"` // 발행 뒤 시연 준비(investor-x 토큰 계정 열기 + 동결 해제), live 발행만
	Disclosure Disclosure     `json:"disclosure"`
}

// prepareUnauthorized 는 새 mint 에 investor-x 의 토큰 계정을 열고 동결만 푼다(화이트리스트에는 넣지 않음) — 그래야
// "보내기 → X" 가 첫 시도부터 Token-2022(동결) 가 아니라 Transfer Hook(6001) 에서 거부된다. STAR Launch 의 "시연 준비"
// 단계와 같은 작업 · 같은 멱등 키라 이미 했으면 건너뛴다. 실패해도 발행은 그대로(그 단계를 수동으로 다시 누르면 된다).
func (s *server) prepareUnauthorized(c fiber.Ctx, ev *store.Event, mint string) *prepareDTO {
	p := &prepareDTO{Wallet: unauthorizedWallet}
	if prev, err := s.Store.LatestChainOp(c.Context(), ev.ID, "token-account.open", unauthorizedWallet, true); err == nil && prev.Mint == mint {
		_, r := opResult(prev)
		p.Status, p.Note, p.Chain = labeled{Code: "already", Label: "이미 준비됨"}, "investor-x 토큰 계정이 이미 열려 있습니다.", &r
		return p
	}
	if s.chainRemaining(c) < 20*time.Second {
		p.Status, p.Note = labeled{Code: "skipped", Label: "건너뜀"}, "요청 시간 예산이 모자라 시연 준비를 건너뛰었습니다 — STAR Launch 에서 그 단계를 눌러 주세요."
		return p
	}
	op := "token-account.open"
	key, err := s.settledKey(c, fmt.Sprintf("bustar.%s.%s.%s", op, mint, unauthorizedWallet), op, mint, unauthorizedWallet)
	if err == nil {
		var res *chain.Result
		var rec *store.ChainOp
		res, rec, err = s.runChain(c, chainCall{ev: ev, operation: op, path: chain.PathTokenAccounts, key: key,
			body: chain.TokenAccountRequest{Mint: mint, Wallet: unauthorizedWallet, Thaw: true}, mint: mint, wallet: unauthorizedWallet})
		if err == nil {
			r := chainResult(res, rec)
			p.Chain = &r
			if rec.OK {
				p.Status, p.Note = labeled{Code: "done", Label: "준비됨"}, "investor-x 토큰 계정을 열고 동결만 풀었습니다(화이트리스트 밖 — Hook 거부 시연용)."
			} else {
				p.Status, p.Note = labeled{Code: "failed", Label: "실패"}, "체인이 시연 준비를 거부했습니다 — STAR Launch 에서 그 단계를 다시 눌러 주세요."
			}
			return p
		}
	}
	s.Log.Warn("issue: 시연 준비 실패", "event", ev.Code, "kind", store.SafeError(err))
	p.Status, p.Note = labeled{Code: "failed", Label: "실패"}, "시연 준비(investor-x 계정 열기)를 하지 못했습니다 — STAR Launch 에서 그 단계를 다시 눌러 주세요."
	return p
}

func commaInt(v int64) string {
	s := strconv.FormatInt(v, 10)
	var b []byte
	for i := range len(s) {
		if i > 0 && (len(s)-i)%3 == 0 {
			b = append(b, ',')
		}
		b = append(b, s[i])
	}
	return string(b)
}

type kycRequest struct {
	Wallet   string `json:"wallet"`
	Action   string `json:"action"`   // approve · revoke
	LimitWon *int64 `json:"limitWon"` // approve: 원화 투자한도(0 = 없음) → 토큰 수량으로 환산
	Freeze   bool   `json:"freeze"`   // revoke: 토큰 계정도 다시 동결
}

// chainKYC 는 POST /api/v1/events/:id/chain/kyc — 종목(mint)의 KYC 승인(동결 해제 + 화이트리스트) · 철회, 운영자.
// KYC 완료 계정(투자자 A · B)과 발행인 지갑만 승인한다 — 비인가(투자자 X)는 422.
func (s *server) chainKYC(c fiber.Ctx) error {
	ev, err := s.loadEvent(c)
	if err != nil {
		return err
	}
	var req kycRequest
	if err := decodeJSON(c, &req); err != nil {
		return err
	}
	if req.Action != "approve" && req.Action != "revoke" {
		return validationErr([]score.FieldError{{Field: "action", Message: "action 은 approve 또는 revoke 로 적어 주세요."}})
	}
	u, err := s.Store.FindUserByWallet(c.Context(), req.Wallet)
	if errors.Is(err, store.ErrNotFound) {
		return validationErr([]score.FieldError{{Field: "wallet", Message: "모르는 지갑입니다(issuer · investor-a · investor-b · investor-x)."}})
	}
	if err != nil {
		return err
	}
	if req.Action == "approve" && u.KYCStatus != string(domain.KYCVerified) && u.Role != string(domain.RoleIssuer) {
		return validationErr([]score.FieldError{{Field: "wallet", Message: "KYC 완료가 아닌 지갑은 화이트리스트에 넣지 않습니다(비인가 투자자)."}})
	}
	mint, err := s.eventMint(c, ev, "chain_kyc_"+req.Action)
	if err != nil {
		return err
	}
	in, err := decodeInput(ev)
	if err != nil {
		return err
	}
	op, path := "kyc."+req.Action, chain.PathKYCApprove
	body := chain.KYCRequest{Mint: mint, Wallet: req.Wallet}
	if req.Action == "approve" {
		var units int64
		if req.LimitWon != nil {
			if *req.LimitWon < 0 {
				return validationErr([]score.FieldError{{Field: "limitWon", Message: "투자한도는 0원(없음) 이상으로 적어 주세요."}})
			}
			units = *req.LimitWon / in.UnitPrice // 원화 한도 → 토큰 수량(1주 단위 버림)
		}
		body.MaxBalance = &units
	} else {
		path = chain.PathKYCRevoke
		body.Freeze = &req.Freeze
	}
	key, err := s.settledKey(c, fmt.Sprintf("bustar.%s.%s.%s", op, mint, req.Wallet), op, mint, req.Wallet)
	if err != nil {
		return err
	}
	res, rec, err := s.runChain(c, chainCall{ev: ev, operation: op, path: path, key: key, body: body, mint: mint, wallet: req.Wallet})
	if err != nil {
		return err
	}
	return c.JSON(chainResponse{Event: toLabeledEvent(ev), Chain: chainResult(res, rec), Disclosure: disclosure})
}

type tokenAccountRequest struct {
	Wallet string `json:"wallet"`
	Thaw   bool   `json:"thaw"`
}

// chainTokenAccount 는 POST /api/v1/events/:id/chain/token-accounts — 토큰 계정 열기(+ 동결만 해제), 운영자.
// "Transfer Hook 이 거부" 장면 준비용(investor-x: 동결은 풀렸지만 화이트리스트 밖). 화이트리스트는 건드리지 않는다.
func (s *server) chainTokenAccount(c fiber.Ctx) error {
	ev, err := s.loadEvent(c)
	if err != nil {
		return err
	}
	var req tokenAccountRequest
	if err := decodeJSON(c, &req); err != nil {
		return err
	}
	if !slices.Contains(signerWallets, req.Wallet) {
		return validationErr([]score.FieldError{{Field: "wallet", Message: "issuer · investor-a · investor-b · investor-x 중 하나로 적어 주세요."}})
	}
	mint, err := s.eventMint(c, ev, "chain_token_account")
	if err != nil {
		return err
	}
	op := "token-account.open"
	key, err := s.settledKey(c, fmt.Sprintf("bustar.%s.%s.%s", op, mint, req.Wallet), op, mint, req.Wallet)
	if err != nil {
		return err
	}
	res, rec, err := s.runChain(c, chainCall{ev: ev, operation: op, path: chain.PathTokenAccounts, key: key,
		body: chain.TokenAccountRequest{Mint: mint, Wallet: req.Wallet, Thaw: req.Thaw}, mint: mint, wallet: req.Wallet})
	if err != nil {
		return err
	}
	return c.JSON(chainResponse{Event: toLabeledEvent(ev), Chain: chainResult(res, rec), Disclosure: disclosure})
}

type transferRequest struct {
	From        string `json:"from"`
	To          string `json:"to"`
	Amount      int64  `json:"amount"`
	ReplayScene string `json:"replayScene"`
}

// chainTransfer 는 POST /api/v1/events/:id/chain/transfers — 토큰 전송(S7), 운영자. 비인가 전송도 막지 않고 보낸다 —
// 거부는 체인(Transfer Hook · Token-2022)이 하고, 그 결과(서명 · layer · code)를 200 으로 싣는다(chain.ok:false).
func (s *server) chainTransfer(c fiber.Ctx) error {
	ev, err := s.loadEvent(c)
	if err != nil {
		return err
	}
	var req transferRequest
	if err := decodeJSON(c, &req); err != nil {
		return err
	}
	var errs []score.FieldError
	if !slices.Contains(signerWallets, req.From) {
		errs = append(errs, score.FieldError{Field: "from", Message: "보내는 지갑은 issuer · investor-a · investor-b · investor-x 중 하나입니다."})
	}
	if !slices.Contains(signerWallets, req.To) || req.To == req.From {
		errs = append(errs, score.FieldError{Field: "to", Message: "받는 지갑은 보내는 지갑과 다른 데모 지갑이어야 합니다."})
	}
	in, err := decodeInput(ev)
	if err != nil {
		return err
	}
	if req.Amount < 1 || req.Amount > in.Units {
		errs = append(errs, score.FieldError{Field: "amount", Message: fmt.Sprintf("수량은 1주에서 %d주 사이로 적어 주세요.", in.Units)})
	}
	if len(errs) > 0 {
		return validationErr(errs)
	}
	if err := s.checkReplay("transfer", req.ReplayScene); err != nil {
		return err
	}
	mint, err := s.eventMint(c, ev, "chain_transfer")
	if err != nil {
		return err
	}
	op := "transfer"
	prefix := fmt.Sprintf("bustar.transfer.%s.%s.%s.%d", mint, req.From, req.To, req.Amount)
	key, err := s.settledKey(c, prefix, op, mint, req.To)
	if err != nil {
		return err
	}
	body := chain.TransferRequest{Mint: mint, From: req.From, To: req.To, Amount: strconv.FormatInt(req.Amount, 10), CreateRecipientAccount: true}
	res, rec, err := s.runChain(c, chainCall{ev: ev, operation: op, path: chain.PathTransfers, key: key, body: body,
		mint: mint, wallet: req.To, replayScene: req.ReplayScene})
	if err != nil {
		return err
	}
	if rec.OK && rec.Source == "live" { // 운영자 수동 전송(S7)도 받는 데모 투자자에게 알린다
		fromName, fromKey, fromID := "발행인(데모)", "", ""
		if su := seedInvestorByRef(req.From); su != "" {
			if u, ok := seedUser(su); ok {
				fromName, fromKey, fromID = u.DisplayName, u.PublicKey, u.ID
			}
		}
		s.notifyTransferReceived(c, ev, req.To, req.Amount, rec, fromName, fromKey, fromID)
	}
	return c.JSON(chainResponse{Event: toLabeledEvent(ev), Chain: chainResult(res, rec), Disclosure: disclosure})
}

type chainOpDTO struct {
	ID          string         `json:"id"`
	Operation   string         `json:"operation"`
	OK          bool           `json:"ok"`
	Source      string         `json:"source"`
	HTTPStatus  int            `json:"httpStatus"`
	Mint        string         `json:"mint"`
	Wallet      string         `json:"wallet"`
	Signature   string         `json:"signature"`
	ExplorerURL string         `json:"explorerUrl"`
	Commitment  string         `json:"commitment"`
	Slot        int64          `json:"slot"`
	Error       *chainErrorDTO `json:"error"`
	Repeated    bool           `json:"repeated"`
	RequestKey  string         `json:"requestKey"`
	Attempts    int            `json:"attempts"`
	CreatedAt   time.Time      `json:"createdAt"`
}

func toChainOpDTO(op store.ChainOp) chainOpDTO {
	d := chainOpDTO{ID: op.ID, Operation: op.Operation, OK: op.OK, Source: op.Source, HTTPStatus: op.HTTPStatus, Mint: op.Mint,
		Wallet: op.Wallet, Signature: op.Signature, ExplorerURL: op.ExplorerURL, Commitment: op.Commitment, Slot: op.Slot,
		Repeated: op.Repeated, RequestKey: op.IdempotencyKey, Attempts: op.Attempts, CreatedAt: op.CreatedAt}
	if op.ErrorCode != "" {
		d.Error = &chainErrorDTO{Layer: op.ErrorLayer, Code: op.ErrorCode, Message: op.ErrorMessage}
		// 프로그램 오류 번호(예: Hook 6001) · 까닭 · Hook 로그는 기록에 남긴 게이트웨이 응답(chain_ops.response)에서 —
		// 화면을 새로 열어도 호출 응답(§5.4)과 같은 칸이 보이게.
		var raw struct {
			Error *chain.Error `json:"error"`
		}
		if len(op.Response) > 0 && json.Unmarshal(op.Response, &raw) == nil && raw.Error != nil && raw.Error.Code == op.ErrorCode {
			d.Error.Reason, d.Error.CustomCode, d.Error.HookLog, d.Error.Preflight = raw.Error.Reason, raw.Error.CustomCode,
				raw.Error.HookLog, raw.Error.Preflight
		}
	}
	return d
}

// eventChain 은 GET /api/v1/events/:id/chain?page=&pageSize= — 종목의 mint 와 체인 호출 기록(최근 것부터), 콘솔 역할.
func (s *server) eventChain(c fiber.Ctx) error {
	ev, err := s.loadEvent(c)
	if err != nil {
		return err
	}
	page := fiber.Query[int](c, "page", 1)
	size := fiber.Query[int](c, "pageSize", 20)
	if page < 1 || size < 1 || size > 100 {
		return badRequest("page 는 1 이상, pageSize 는 1~100 으로 적어 주세요.")
	}
	var mint any
	if op, err := s.Store.EventMint(c.Context(), ev.ID); err == nil {
		mint = fiber.Map{"address": op.Mint, "explorerUrl": "https://explorer.solana.com/address/" + op.Mint + "?cluster=devnet",
			"signature": op.Signature, "source": op.Source, "createdAt": op.CreatedAt}
	} else if !errors.Is(err, store.ErrNotFound) {
		return err
	}
	ops, total, err := s.Store.ChainOps(c.Context(), ev.ID, store.Page{Page: page, PageSize: size})
	if err != nil {
		return err
	}
	items := make([]chainOpDTO, 0, len(ops))
	for _, op := range ops {
		items = append(items, toChainOpDTO(op))
	}
	return c.JSON(fiber.Map{"event": toLabeledEvent(ev), "cluster": "devnet", "mint": mint, "items": items,
		"page": page, "pageSize": size, "total": total, "disclosure": disclosure})
}

// chainStatus 는 GET /api/v1/admin/chain/status — 게이트웨이 연결 확인(운영자). health(토큰 없이) + status(지갑 공개키 ·
// 잔액 · Hook 프로그램 — 공개 정보). 게이트웨이 응답을 그대로 싣는다.
func (s *server) chainStatus(c fiber.Ctx) error {
	out := fiber.Map{"configured": s.Chain.Configured(), "reachable": false, "health": nil, "status": nil}
	if !s.Chain.Configured() {
		return c.JSON(out)
	}
	bctx, bcancel := s.chainCtx(c)
	defer bcancel()
	ctx, cancel := context.WithTimeout(bctx, 20*time.Second)
	defer cancel()
	if st, body, err := s.Chain.Get(ctx, "/v1/health"); err == nil {
		out["reachable"], out["health"] = st == http.StatusOK, body
	}
	if st, body, err := s.Chain.Get(ctx, "/v1/status"); err == nil {
		out["statusHttp"], out["status"] = st, body
	}
	c.Set(fiber.HeaderCacheControl, "no-store")
	return c.JSON(out)
}

// chainOpLabels 는 콘솔 ops 요약에 쓸 체인 작업 이름이다.
var chainOpLabels = map[string]string{"security.create": "발행(mint)", "kyc.approve": "KYC 승인(화이트리스트)",
	"kyc.revoke": "KYC 철회", "token-account.open": "토큰 계정 열기", "transfer": "전송", "distribution": "분배", "burn": "소각"}

// chainOpsSummary 는 체인 호출 한 번의 콘솔 요약이다(지갑 · 이름은 싣지 않는다).
func chainOpsSummary(op *store.ChainOp) string {
	label := chainOpLabels[op.Operation]
	if label == "" {
		label = op.Operation
	}
	src := map[string]string{"live": "devnet", "replay": "사전 실행"}[op.Source]
	switch {
	case op.OK:
		return fmt.Sprintf("%s · %s 성공(%s)", op.EventCode, label, src)
	case op.HTTPStatus == http.StatusOK:
		return fmt.Sprintf("%s · %s 체인 거부(%s %s)", op.EventCode, label, op.ErrorLayer, op.ErrorCode)
	default:
		return fmt.Sprintf("%s · %s 실패(%s) — 다시 시도할 수 있습니다", op.EventCode, label, op.ErrorCode)
	}
}
