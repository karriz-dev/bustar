package api

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"net/url"
	"strconv"
	"time"

	"github.com/gofiber/fiber/v3"
	"gorm.io/gorm"

	"github.com/karriz-dev/bustar/backend/internal/chain"
	"github.com/karriz-dev/bustar/backend/internal/domain"
	"github.com/karriz-dev/bustar/backend/internal/festival"
	"github.com/karriz-dev/bustar/backend/internal/notify"
	"github.com/karriz-dev/bustar/backend/internal/score"
	"github.com/karriz-dev/bustar/backend/internal/settle"
	"github.com/karriz-dev/bustar/backend/internal/store"
)

// ── S9 정산 · 분배 · 소각(api.md §5.7) ─────────────────────
//
// 업무 규칙(누구 몫을 체인에서 분배하나 · 소각 순서)은 여기, 계산은 internal/settle(시뮬과 같은 배분 계산).
// 체인 결과는 chain_ops 에 덧붙이고 §5.4 chain 꼴로 돌려준다.

var errSettlementNotFound = newErr(http.StatusNotFound, "SETTLEMENT_NOT_FOUND", "아직 정산하지 않았습니다.")

const (
	noticeSettlement = "가상 매출 원장 · 모의 연동 · 원금 비보장"
	issuerWallet     = "issuer"
	burnAllWallet    = "" // 전량 소각 기록의 wallet 칸(발행인 잔량 소각 = "issuer")
)

type settleLedgerDTO struct {
	Entries        int        `json:"entries"`
	Batches        int        `json:"batches"`
	TicketsSold    int64      `json:"ticketsSold"`
	TicketCapacity int64      `json:"ticketCapacity"`
	SellThrough    score.Rate `json:"sellThrough"`
}

type subordinatedDTO struct {
	Amount   int64 `json:"amount"`
	Absorbed int64 `json:"absorbed"`
}

type investorDTO struct {
	Units         int64      `json:"units"`
	Principal     int64      `json:"principal"`
	ProfitShare   score.Rate `json:"profitShare"`
	Profit        int64      `json:"profit"`
	Payout        int64      `json:"payout"`
	Return        score.Rate `json:"return"`
	PerUnitPayout int64      `json:"perUnitPayout"`
	Dust          int64      `json:"dust"`
}

type settleCheckDTO struct {
	SimulationSellThrough    score.Rate `json:"simulationSellThrough"`
	SimulationInvestorPayout int64      `json:"simulationInvestorPayout"`
	MatchesSimulation        bool       `json:"matchesSimulation"`
}

type settlementDTO struct {
	ID              string          `json:"id"`
	CreatedAt       time.Time       `json:"createdAt"`
	CreatedBy       *string         `json:"createdBy"`
	Virtual         bool            `json:"virtual"`
	Notice          string          `json:"notice"`
	Ledger          settleLedgerDTO `json:"ledger"`
	Revenue         revenueDTO      `json:"revenue"`
	ProjectCost     int64           `json:"projectCost"`
	OperatingProfit int64           `json:"operatingProfit"`
	Subordinated    subordinatedDTO `json:"subordinated"`
	Investor        investorDTO     `json:"investor"`
	Zone            score.Zone      `json:"zone"`
	Check           settleCheckDTO  `json:"check"`
	// Waterfall 은 축제(v7) 종목의 워터폴 정산이다(api.md §0.9). 예전 종목 null.
	Waterfall *festival.SettlementWaterfall `json:"waterfall"`
	// Request 는 발행인(SPC)의 정산 요청(Maker), ConfirmedBy 는 확정한 신탁(Checker)이다(D-49, §0.15.4). 요청 미리보기면 nil.
	Request     *settlementRequestDTO `json:"request"`
	ConfirmedBy *roleRefDTO           `json:"confirmedBy"`
}

// computeSettlement 는 판매 원장 합계로 정산을 계산한다(저장 안 함 — 확정 · 요청 미리보기가 같이 쓴다).
func computeSettlement(e *store.Event, in score.Input, t settle.Totals) settlementDTO {
	r := settle.Settle(in, t)
	dto := toSettlementDTO(in, r)
	if r.Festival != nil {
		dto.Waterfall = festival.BuildWaterfall(profileOf(e), in, *r.Festival, festival.Dates{StartsOn: e.StartsOn, EndsOn: e.EndsOn})
	}
	return dto
}

func toSettlementDTO(in score.Input, r settle.Settlement) settlementDTO {
	t := r.Totals
	return settlementDTO{Virtual: true, Notice: noticeSettlement,
		Ledger: settleLedgerDTO{Entries: t.Entries, Batches: t.BatchesDone, TicketsSold: t.TicketsSold, TicketCapacity: in.TicketCapacity,
			SellThrough: t.SellThrough},
		Revenue:     revenueDTO{Ticket: t.Ticket, Sponsor: t.Sponsor, FnbMd: t.FnbMd, Total: t.Total},
		ProjectCost: r.ProjectCost, OperatingProfit: r.OperatingProfit,
		Subordinated: subordinatedDTO{Amount: r.SubordinatedAmount, Absorbed: r.SubordinatedAbsorbed},
		Investor: investorDTO{Units: r.Units, Principal: r.Principal, ProfitShare: r.ProfitShare, Profit: r.InvestorProfit,
			Payout: r.InvestorPayout, Return: r.InvestorReturn, PerUnitPayout: r.PerUnitPayout, Dust: r.Dust},
		Zone: r.Zone,
		Check: settleCheckDTO{SimulationSellThrough: r.SimulationSellThrough, SimulationInvestorPayout: r.SimulationInvestorPayout,
			MatchesSimulation: r.MatchesSimulation},
	}
}

func decodeSettlement(st *store.Settlement) (settlementDTO, error) {
	var d settlementDTO
	err := json.Unmarshal(st.Summary, &d)
	return d, err
}

// settleEvent 는 POST /api/v1/events/:id/settle — 정산 확정(신탁 = Checker, D-49): 운영 → 정산. 발행인(SPC)의
// 정산 요청(Maker)이 있어야 하고(없으면 409 SETTLEMENT_NOT_REQUESTED) 요청한 사람과 달라야 한다(409 MAKER_CHECKER).
func (s *server) settleEvent(c fiber.Ctx) error {
	ev, err := s.loadEvent(c)
	if err != nil {
		return err
	}
	if _, err := domain.Next(domain.Status(ev.Status), domain.ActionSettle); err != nil {
		return err
	}
	actor := PrincipalFrom(c).UserID
	var dto settlementDTO
	out, err := s.Store.Transition(c.Context(), ev.ID, domain.ActionSettle, actor, func(tx *gorm.DB, e *store.Event) error {
		in, err := decodeInput(e)
		if err != nil {
			return err
		}
		rows, err := store.SalesEntriesTx(tx, e.ID)
		if err != nil {
			return err
		}
		t := settle.Sum(in, toSettleEntries(rows))
		if _, more := settle.Next(in, t.BatchesDone); more {
			return stateConflict(domain.Status(e.Status), string(domain.ActionSettle),
				fmt.Sprintf("가상 판매 배치를 모두 돌려야 정산합니다(%d/%d).", t.BatchesDone, len(settle.Plan(in))))
		}
		req, requester, err := store.SettlementRequestTx(tx, e.ID)
		if err != nil {
			return err
		}
		if req == nil {
			return errSettlementNotReqested
		}
		if req.RequestedBy == actor {
			return errSettleMakerChecker
		}
		dto = computeSettlement(e, in, t)
		row := &store.Settlement{ID: store.NewID(), EventID: e.ID, TotalRevenue: t.Total, ProjectCost: dto.ProjectCost,
			OperatingProfit: dto.OperatingProfit, InvestorPayout: dto.Investor.Payout, Units: dto.Investor.Units, PerUnitPayout: dto.Investor.PerUnitPayout,
			CreatedBy: &actor, CreatedAt: time.Now().UTC()}
		dto.ID, dto.CreatedAt, dto.CreatedBy = row.ID, row.CreatedAt, row.CreatedBy
		me := &roleRefDTO{Role: string(PrincipalFrom(c).Role), RoleLabel: PrincipalFrom(c).Role.Label()}
		at := row.CreatedAt
		dto.ConfirmedBy = me
		dto.Request = &settlementRequestDTO{RequestedAt: req.CreatedAt.UTC(), Evidence: []evidenceCheckDTO{}, Confirmed: true, ConfirmedAt: &at, ConfirmedBy: me}
		if requester != nil {
			dto.Request.RequestedBy = &roleRefDTO{Role: requester.Role, RoleLabel: domain.Role(requester.Role).Label()}
		}
		_ = json.Unmarshal(req.Evidence, &dto.Request.Evidence)
		if row.Summary, err = json.Marshal(dto); err != nil {
			return err
		}
		return store.InsertSettlement(tx, row)
	})
	if err != nil {
		return err
	}
	s.Log.Info("settle", "event", out.Code, "by", PrincipalFrom(c).Username, "payout", dto.Investor.Payout,
		"perUnit", dto.Investor.PerUnitPayout, "matchesSimulation", dto.Check.MatchesSimulation)
	return c.JSON(fiber.Map{"event": toLabeledEvent(out), "settlement": dto, "disclosure": disclosure})
}

// ── 분배 ──

type payoutTokenDTO struct {
	Symbol  string `json:"symbol"`
	Virtual bool   `json:"virtual"`
	Note    string `json:"note"`
}

type distHolderDTO struct {
	Label       string `json:"label"`
	Wallet      string `json:"wallet"`
	Units       int64  `json:"units"`
	Amount      int64  `json:"amount"`
	Signature   string `json:"signature"`
	ExplorerURL string `json:"explorerUrl"`
}

type offChainDTO struct {
	Units  int64  `json:"units"`
	Amount int64  `json:"amount"`
	Note   string `json:"note"`
}

type distributionDTO struct {
	Address       string          `json:"address"`
	ExplorerURL   string          `json:"explorerUrl"`
	Complete      bool            `json:"complete"`
	PayoutToken   payoutTokenDTO  `json:"payoutToken"`
	PerUnitPayout int64           `json:"perUnitPayout"`
	TotalAmount   int64           `json:"totalAmount"`
	OnChainUnits  int64           `json:"onChainUnits"`
	Holders       []distHolderDTO `json:"holders"`
	OffChain      offChainDTO     `json:"offChain"`
	Dust          int64           `json:"dust"`
	Source        string          `json:"source"`
	// LedgerPayments 는 체인 밖 지급 기록(금융사 · 운영사 · 부산시, 모의)이다 — 정산 워터폴에서 읽는다(api.md §0.9).
	LedgerPayments []festival.LedgerPayment `json:"ledgerPayments"`
}

// gwDistribution 은 게이트웨이 응답의 distribution 칸(필요한 것만, chain-api.md §3.5).
type gwDistribution struct {
	Complete    bool   `json:"complete"`
	Address     string `json:"address"`
	ExplorerURL string `json:"explorerUrl"`
	TotalAmount string `json:"totalAmount"`
	Dust        string `json:"dust"`
	Holders     []struct {
		Label       string `json:"label"`
		Wallet      string `json:"wallet"`
		Balance     string `json:"balance"`
		Amount      string `json:"amount"`
		Signature   string `json:"signature"`
		ExplorerURL string `json:"explorerUrl"`
	} `json:"holders"`
}

func atoi64(s string) int64 {
	v, _ := strconv.ParseInt(s, 10, 64)
	return v
}

func buildDistribution(raw json.RawMessage, source string, sd settlementDTO) (*distributionDTO, error) {
	var g gwDistribution
	if len(raw) == 0 || string(raw) == "null" {
		return nil, errors.New("분배 응답에 distribution 이 없음")
	}
	if err := json.Unmarshal(raw, &g); err != nil {
		return nil, err
	}
	d := &distributionDTO{Address: g.Address, ExplorerURL: g.ExplorerURL, Complete: g.Complete,
		PayoutToken:   payoutTokenDTO{Symbol: "vKRW", Virtual: true, Note: "가상 원화(vKRW) — 실제 원화 아님 · devnet"},
		PerUnitPayout: sd.Investor.PerUnitPayout, TotalAmount: atoi64(g.TotalAmount), Dust: atoi64(g.Dust), Source: source,
		Holders: []distHolderDTO{}}
	for _, h := range g.Holders {
		u := atoi64(h.Balance)
		d.OnChainUnits += u
		d.Holders = append(d.Holders, distHolderDTO{Label: h.Label, Wallet: h.Wallet, Units: u, Amount: atoi64(h.Amount),
			Signature: h.Signature, ExplorerURL: h.ExplorerURL})
	}
	off := max(sd.Investor.Units-d.OnChainUnits, 0)
	d.OffChain = offChainDTO{Units: off, Amount: off * sd.Investor.PerUnitPayout, Note: "devnet 데모 지갑 밖 배정분 — 계좌부 · 신탁 지급(모의)"}
	d.LedgerPayments = festival.LedgerPayments(sd.Waterfall)
	return d, nil
}

// readHolders 는 게이트웨이에서 지금 보유자를 읽는다.
func (s *server) readHolders(c fiber.Ctx, mint string) (*chain.Holders, error) {
	if !s.Chain.Configured() {
		return nil, errChainDown
	}
	bctx, bcancel := s.chainCtx(c)
	defer bcancel()
	ctx, cancel := context.WithTimeout(bctx, 30*time.Second)
	defer cancel()
	status, raw, err := s.Chain.Get(ctx, "/v1/securities/"+url.PathEscape(mint)+"/holders")
	if err != nil {
		if errors.Is(bctx.Err(), context.DeadlineExceeded) {
			return nil, errChainTimeout
		}
		return nil, errChainDown
	}
	var h chain.Holders
	if status != http.StatusOK || json.Unmarshal(raw, &h) != nil || !h.OK {
		code := "HTTP_" + strconv.Itoa(status)
		if h.Error != nil {
			code = h.Error.Code
		}
		return nil, &Error{Status: http.StatusBadGateway, Code: "CHAIN_FAILED", Message: "체인 보유자를 읽지 못했습니다.",
			Details: map[string]any{"layer": "gateway", "code": code, "gatewayStatus": status}}
	}
	return &h, nil
}

type chainActionRequest struct {
	ReplayScene string `json:"replayScene"`
}

func decodeChainAction(c fiber.Ctx) (chainActionRequest, error) {
	var req chainActionRequest
	if len(bytes.TrimSpace(c.Body())) > 0 {
		if err := decodeJSON(c, &req); err != nil {
			return req, err
		}
	}
	return req, nil
}

// distributeEvent 는 POST /api/v1/events/:id/distribute — 정산 → 분배(운영자). 보유자 읽기 → 발행인 잔량 부분 소각 →
// 분배(1주당 배분액 × 체인에 남은 투자자 보유 수량). 체인이 거부하면 상태는 정산 그대로.
func (s *server) distributeEvent(c fiber.Ctx) error {
	ev, err := s.loadEvent(c)
	if err != nil {
		return err
	}
	req, err := decodeChainAction(c)
	if err != nil {
		return err
	}
	if _, err := domain.Next(domain.Status(ev.Status), domain.ActionDistribute); err != nil {
		return err
	}
	if err := s.checkReplay("distribution", req.ReplayScene); err != nil {
		return err
	}
	st, err := s.Store.GetSettlement(c.Context(), ev.ID)
	if errors.Is(err, store.ErrNotFound) {
		return errSettlementNotFound
	}
	if err != nil {
		return err
	}
	sd, err := decodeSettlement(st)
	if err != nil {
		return err
	}
	mint, err := s.eventMint(c, ev, string(domain.ActionDistribute))
	if err != nil {
		return err
	}

	var preBurn *chainResultDTO
	call := chainCall{ev: ev, operation: "distribution", path: chain.PathDistributions, mint: mint, replayScene: req.ReplayScene}
	holders, herr := s.readHolders(c, mint)
	switch {
	case herr != nil && (req.ReplayScene == "" || !s.Config.Demo):
		return herr
	case herr != nil: // 게이트웨이가 막힘 — 대체 기록만(라이브 쓰기를 하지 않는다)
		pres, pop, perr := s.runChain(c, chainCall{ev: ev, operation: "burn", path: chain.PathBurns, key: "bustar.preburn.replay." + mint,
			mint: mint, wallet: issuerWallet, body: chain.BurnRequest{Mint: mint}, replayScene: preBurnScene, replayOnly: true})
		if perr == nil {
			r := chainResult(pres, pop)
			preBurn = &r
		}
		call.replayOnly, call.key = true, "bustar.dist.replay."+mint
		call.body = chain.DistributionRequest{Mint: mint, TotalAmount: "0", Funding: "mint", PayBatchSize: 1}
	default:
		var issuerBal, investorUnits int64
		for _, h := range holders.Holders {
			b := atoi64(h.Balance)
			if h.Label == issuerWallet {
				issuerBal += b
			} else if b > 0 {
				investorUnits += b
			}
		}
		if investorUnits == 0 {
			return stateConflict(domain.Status(ev.Status), string(domain.ActionDistribute),
				"체인에 투자자 보유가 없습니다. 인가 전송(S7)으로 투자자에게 먼저 옮겨 주세요.")
		}
		if issuerBal > 0 {
			key, err := s.settledKey(c, "bustar.preburn."+mint, "burn", mint, issuerWallet)
			if err != nil {
				return err
			}
			res, op, err := s.runChain(c, chainCall{ev: ev, operation: "burn", path: chain.PathBurns, key: key, mint: mint,
				wallet: issuerWallet, body: chain.BurnRequest{Mint: mint, Burns: []chain.BurnItem{{Wallet: issuerWallet, Amount: issuerBal}}},
				replayScene: replayIf(req.ReplayScene != "", preBurnScene)})
			if err != nil {
				return err
			}
			r := chainResult(res, op)
			preBurn = &r
			if !op.OK { // 체인이 부분 소각을 거부 — 분배하지 않는다
				return c.JSON(fiber.Map{"event": toLabeledEvent(ev), "chain": r, "preBurn": preBurn, "distribution": nil,
					"disclosure": disclosure})
			}
		}
		key, err := s.settledKey(c, "bustar.dist."+mint, "distribution", mint, "")
		if err != nil {
			return err
		}
		call.key = key
		total := settle.OnChainAmount(sd.Investor.PerUnitPayout, investorUnits)
		call.body = chain.DistributionRequest{Mint: mint, TotalAmount: strconv.FormatInt(total, 10), Funding: "mint", PayBatchSize: 1}
	}
	res, op, err := s.runChain(c, call)
	if err != nil {
		return err
	}
	out := ev
	var dist *distributionDTO
	if op.OK {
		if dist, err = buildDistribution(res.Distribution, op.Source, sd); err != nil {
			return err
		}
		if out, err = s.Store.Transition(c.Context(), ev.ID, domain.ActionDistribute, PrincipalFrom(c).UserID, nil); err != nil {
			return err
		}
		if op.Source == "live" { // 대체 기록(사전 실행)은 이번에 지급한 것이 아니라 알리지 않는다
			s.notifyDistribution(c, ev, dist, mint)
		}
	}
	return c.JSON(fiber.Map{"event": toLabeledEvent(out), "chain": chainResult(res, op), "preBurn": preBurn,
		"distribution": dist, "disclosure": disclosure})
}

// ── 소각 · 종료 ──

type supplyDTO struct {
	Mint        string `json:"mint"`
	Supply      string `json:"supply"`
	ExplorerURL string `json:"explorerUrl"`
	Source      string `json:"source"`
}

type gwBurn struct {
	Mint         string `json:"mint"`
	ExplorerURL  string `json:"explorerUrl"`
	SupplyAfter  string `json:"supplyAfter"`
	Complete     bool   `json:"complete"`
	AlreadyEmpty bool   `json:"alreadyEmpty"`
}

func mintExplorer(mint string) string {
	return "https://explorer.solana.com/address/" + mint + "?cluster=devnet"
}

// supplyFromBurn 은 소각 기록의 공급량이다(대체 기록 · 다시 읽기 실패 때).
func supplyFromBurn(raw json.RawMessage, mint, source string) supplyDTO {
	var b gwBurn
	_ = json.Unmarshal(raw, &b)
	if b.Mint != "" {
		mint = b.Mint
	}
	return supplyDTO{Mint: mint, Supply: b.SupplyAfter, ExplorerURL: mintExplorer(mint), Source: source}
}

// closeEvent 는 POST /api/v1/events/:id/close — 분배 → 소각 · 종료(운영자). PermanentDelegate 전량 소각 → 공급량을
// 다시 읽어 "0" 이면 종료. 0 이 아니면 상태는 분배 그대로.
func (s *server) closeEvent(c fiber.Ctx) error {
	ev, err := s.loadEvent(c)
	if err != nil {
		return err
	}
	req, err := decodeChainAction(c)
	if err != nil {
		return err
	}
	if _, err := domain.Next(domain.Status(ev.Status), domain.ActionClose); err != nil {
		return err // 소각은 분배 뒤에만
	}
	if err := s.checkReplay("burn", req.ReplayScene); err != nil {
		return err
	}
	mint, err := s.eventMint(c, ev, string(domain.ActionClose))
	if err != nil {
		return err
	}
	key, err := s.settledKey(c, "bustar.burn."+mint, "burn", mint, burnAllWallet)
	if err != nil {
		return err
	}
	res, op, err := s.runChain(c, chainCall{ev: ev, operation: "burn", path: chain.PathBurns, key: key, mint: mint,
		wallet: burnAllWallet, body: chain.BurnRequest{Mint: mint}, replayScene: req.ReplayScene})
	if err != nil {
		return err
	}
	sup := supplyFromBurn(res.Burn, mint, op.Source)
	if op.OK && op.Source == "live" {
		bctx, bcancel := s.chainCtx(c)
		ctx, cancel := context.WithTimeout(bctx, 30*time.Second)
		status, raw, gerr := s.Chain.Get(ctx, "/v1/securities/"+url.PathEscape(mint)+"/supply")
		cancel()
		bcancel()
		var g chain.Supply
		if gerr == nil && status == http.StatusOK && json.Unmarshal(raw, &g) == nil && g.OK {
			sup = supplyDTO{Mint: mint, Supply: g.Supply, ExplorerURL: mintExplorer(mint), Source: "live"}
		}
	}
	out := ev
	if op.OK && sup.Supply == "0" {
		if out, err = s.Store.Transition(c.Context(), ev.ID, domain.ActionClose, PrincipalFrom(c).UserID, nil); err != nil {
			return err
		}
	}
	if op.OK && op.Source == "live" {
		s.notifyBurned(c, ev, res.Burn, op)
	}
	return c.JSON(fiber.Map{"event": toLabeledEvent(out), "chain": chainResult(res, op), "supply": sup, "disclosure": disclosure})
}

// ── 읽기 ──

// opResult 는 기록된 체인 호출을 응답 꼴로 되살린다.
func opResult(op *store.ChainOp) (*chain.Result, chainResultDTO) {
	res := &chain.Result{OK: op.OK, Source: op.Source, Signature: op.Signature, ExplorerURL: op.ExplorerURL,
		Commitment: op.Commitment, Slot: op.Slot}
	_ = json.Unmarshal(op.Response, res)
	res.Signature, res.ExplorerURL = op.Signature, op.ExplorerURL
	return res, chainResult(res, op)
}

func (s *server) latestOp(c fiber.Ctx, eventID, operation, wallet string) (*store.ChainOp, error) {
	op, err := s.Store.LatestChainOp(c.Context(), eventID, operation, wallet, true)
	if errors.Is(err, store.ErrNotFound) {
		return nil, nil
	}
	return op, err
}

// getSettlement 는 GET /api/v1/events/:id/settlement — 정산 · 분배 · 소각 기록(콘솔 역할).
func (s *server) getSettlement(c fiber.Ctx) error {
	ev, err := s.loadEvent(c)
	if err != nil {
		return err
	}
	st, err := s.Store.GetSettlement(c.Context(), ev.ID)
	if errors.Is(err, store.ErrNotFound) {
		return errSettlementNotFound
	}
	if err != nil {
		return err
	}
	sd, err := decodeSettlement(st)
	if err != nil {
		return err
	}
	body := fiber.Map{"event": toLabeledEvent(ev), "settlement": sd, "distribution": nil, "preBurn": nil, "burn": nil,
		"supply": nil, "disclosure": disclosure}
	if op, err := s.latestOp(c, ev.ID, "distribution", ""); err != nil {
		return err
	} else if op != nil {
		res, _ := opResult(op)
		if d, err := buildDistribution(res.Distribution, op.Source, sd); err == nil {
			body["distribution"] = d
		}
	}
	if op, err := s.latestOp(c, ev.ID, "burn", issuerWallet); err != nil {
		return err
	} else if op != nil {
		_, r := opResult(op)
		body["preBurn"] = r
	}
	if op, err := s.latestOp(c, ev.ID, "burn", burnAllWallet); err != nil {
		return err
	} else if op != nil {
		res, r := opResult(op)
		body["burn"] = r
		body["supply"] = supplyFromBurn(res.Burn, op.Mint, op.Source)
	}
	c.Set(fiber.HeaderCacheControl, "no-store")
	return c.JSON(body)
}

// ── 공개(§5.1) 정산 보고서 ──

type publicInvestorDTO struct {
	Principal     int64      `json:"principal"`
	Profit        int64      `json:"profit"`
	Payout        int64      `json:"payout"`
	Return        score.Rate `json:"return"`
	PerUnitPayout int64      `json:"perUnitPayout"`
}

type publicSettlementDTO struct {
	CreatedAt       time.Time           `json:"createdAt"`
	Notice          string              `json:"notice"`
	Revenue         revenueDTO          `json:"revenue"`
	ProjectCost     int64               `json:"projectCost"`
	OperatingProfit int64               `json:"operatingProfit"`
	Investor        publicInvestorDTO   `json:"investor"`
	Zone            score.Zone          `json:"zone"`
	Waterfall       *publicWaterfallDTO `json:"waterfall"` // 축제(v7) 종목만 — 예전 종목 null
}

// publicWaterfallDTO 는 공개 정산의 워터폴 요약이다(api.md §0.9 — 운영 세부 · 단계 금액은 콘솔만).
type publicWaterfallDTO struct {
	Model          string                  `json:"model"`
	RecoveryPool   int64                   `json:"recoveryPool"`
	BusinessProfit int64                   `json:"businessProfit"`
	Senior         festival.SeniorPayout   `json:"senior"`
	Junior         festival.JuniorPayout   `json:"junior"`
	Operator       festival.OperatorPayout `json:"operator"`
	City           festival.CityReturn     `json:"city"`
	NextRound      *festival.NextRound     `json:"nextRound"`
}

func toPublicSettlement(st *store.Settlement) *publicSettlementDTO {
	d, err := decodeSettlement(st)
	if err != nil {
		return nil
	}
	out := &publicSettlementDTO{CreatedAt: d.CreatedAt, Notice: d.Notice, Revenue: d.Revenue, ProjectCost: d.ProjectCost,
		OperatingProfit: d.OperatingProfit, Zone: d.Zone,
		Investor: publicInvestorDTO{Principal: d.Investor.Principal, Profit: d.Investor.Profit, Payout: d.Investor.Payout,
			Return: d.Investor.Return, PerUnitPayout: d.Investor.PerUnitPayout}}
	if w := d.Waterfall; w != nil {
		out.Waterfall = &publicWaterfallDTO{Model: w.Model, RecoveryPool: w.RecoveryPool, BusinessProfit: w.BusinessProfit,
			Senior: w.Senior, Junior: w.Junior, Operator: w.Operator, City: w.City, NextRound: w.NextRound}
	}
	return out
}

// replayIf 는 cond 일 때만 장면 이름을 준다.
func replayIf(cond bool, scene string) string {
	if cond {
		return scene
	}
	return ""
}

// notifyDistribution 은 분배를 받은 보유자(BUSTAR 투자자)마다 distribution.paid 를 낸다(발행인 · 모르는 지갑은 뺀다).
func (s *server) notifyDistribution(c fiber.Ctx, ev *store.Event, dist *distributionDTO, mint string) {
	if dist == nil {
		return
	}
	refs := []string{}
	for _, h := range dist.Holders {
		refs = append(refs, h.Label, h.Wallet)
	}
	owners := s.ownersOf(c.Context(), refs)
	var notes []note
	for _, h := range dist.Holders {
		if h.Label == issuerWallet || h.Amount <= 0 {
			continue
		}
		uid := owners[h.Label]
		if uid == "" {
			uid = owners[h.Wallet]
		}
		if uid == "" {
			continue
		}
		notes = append(notes, note{userID: uid, typ: notify.DistributionPaid, eventCode: ev.Code,
			vars: notify.Vars{Event: eventNameOf(ev), Amount: h.Amount, PerUnit: dist.PerUnitPayout},
			data: map[string]any{"units": h.Units, "amount": h.Amount, "perUnitPayout": dist.PerUnitPayout, "symbol": "vKRW",
				"virtual": true, "mint": mint, "distribution": dist.Address, "signature": h.Signature, "explorerUrl": h.ExplorerURL,
				"source": dist.Source}})
	}
	s.notifyUsers(c.Context(), notes...)
}

// notifyBurned 는 전량 소각에서 토큰이 소각된 보유자(BUSTAR 투자자)마다 holding.burned 를 낸다.
func (s *server) notifyBurned(c fiber.Ctx, ev *store.Event, raw json.RawMessage, op *store.ChainOp) {
	var b struct {
		Holders []struct {
			Label       *string `json:"label"`
			Wallet      string  `json:"wallet"`
			Amount      string  `json:"amount"`
			Signature   string  `json:"signature"`
			ExplorerURL string  `json:"explorerUrl"`
		} `json:"holders"`
		SupplyAfter string `json:"supplyAfter"`
	}
	if len(raw) == 0 || json.Unmarshal(raw, &b) != nil {
		return
	}
	label := func(l *string) string {
		if l == nil {
			return ""
		}
		return *l
	}
	refs := []string{}
	for _, h := range b.Holders {
		refs = append(refs, label(h.Label), h.Wallet)
	}
	owners := s.ownersOf(c.Context(), refs)
	var notes []note
	for _, h := range b.Holders {
		units := atoi64(h.Amount)
		if label(h.Label) == issuerWallet || units <= 0 {
			continue
		}
		uid := owners[label(h.Label)]
		if uid == "" {
			uid = owners[h.Wallet]
		}
		if uid == "" {
			continue
		}
		sig, ex := h.Signature, h.ExplorerURL
		if sig == "" {
			sig, ex = op.Signature, op.ExplorerURL
		}
		notes = append(notes, note{userID: uid, typ: notify.HoldingBurned, eventCode: ev.Code,
			vars: notify.Vars{Event: eventNameOf(ev), Units: units},
			data: map[string]any{"units": units, "mint": op.Mint, "supplyAfter": b.SupplyAfter, "signature": sig, "explorerUrl": ex,
				"source": op.Source}})
	}
	s.notifyUsers(c.Context(), notes...)
}
