package api

import (
	"time"

	"github.com/gofiber/fiber/v3"

	"github.com/karriz-dev/bustar/backend/internal/domain"
	"github.com/karriz-dev/bustar/backend/internal/festival"
	"github.com/karriz-dev/bustar/backend/internal/score"
	"github.com/karriz-dev/bustar/backend/internal/settle"
	"github.com/karriz-dev/bustar/backend/internal/store"
)

// ── 내 계좌(api.md §5.9) — GET /me/portfolio ──
//
// 증권사 앱의 "내 계좌" 처럼 총자산 · 손익 · 수익률 · 종목별 평가를 서버가 다 계산해 준다(화면은 다시 계산하지 않는다).
// 평가는 시장 가격이 아니다: 발행 전은 원금, 발행 뒤는 지금 판매율로 계산한 예상 분배금(종목 화면 §5.6 의 구간과 같은
// 규칙 — score.RowAt), 정산 뒤는 정산 원장의 1주당 분배금, 분배를 받았으면 받은 금액. 돈은 원 정수, 수익률은 표시용
// 퍼센트(소수 첫째 자리 — score.NewRate 한 곳에서 반올림).

const portfolioBasisNote = "평가금액은 발행 전에는 원금, 발행 뒤에는 각 종목의 지금 판매율로 계산한 예상 분배금, " +
	"정산 뒤에는 실제 분배금입니다(시장 가격이 아닙니다) · 가상 데이터 · 원금 비보장"

// 보유 상태(투자자 쪽에서 본 단계).
const (
	pfSubscribed = "subscribed" // 청약 접수 — 배정 전
	pfAllocated  = "allocated"  // 배정 확정 — 토큰이 아직 지갑에 없음
	pfIssued     = "issued"     // 발행 · 토큰 보유
	pfOperating  = "operating"  // 운영(매출 연동)
	pfSettled    = "settled"    // 정산(분배 전이면 holdings, 분배를 받았으면 closed)
	pfClosed     = "closed"     // 분배 · 소각 끝
)

// 평가 기준.
const (
	basisPrincipal = "principal"
	basisProjected = "projected"
	basisSettled   = "settled"
)

type pfCashDTO struct {
	VKRW   int64  `json:"vkrw"`
	Stale  bool   `json:"stale"`
	Source string `json:"source"` // chain · ledger(체인을 읽지 못했거나 지갑이 아직 없음)
}

type pfSummaryDTO struct {
	TotalAsset          int64     `json:"totalAsset"`
	Cash                pfCashDTO `json:"cash"`
	Principal           int64     `json:"principal"`
	Evaluation          int64     `json:"evaluation"`
	UnrealizedPnl       int64     `json:"unrealizedPnl"`
	UnrealizedRate      float64   `json:"unrealizedRate"`
	RealizedPnl         int64     `json:"realizedPnl"`
	TotalPnl            int64     `json:"totalPnl"`
	TotalRate           float64   `json:"totalRate"`
	PendingSubscription int64     `json:"pendingSubscription"`
	BasisNote           string    `json:"basisNote"`
}

type pfValuationDTO struct {
	Basis     string     `json:"basis"`
	PerUnit   int64      `json:"perUnit"`
	Amount    int64      `json:"amount"`
	SalesRate *float64   `json:"salesRate"`
	SalesAsOf *time.Time `json:"salesAsOf"`
	Zone      *string    `json:"zone"`
}

type pfRiskDTO struct {
	BreakEven    *float64 `json:"breakEven"`
	LossStart    *float64 `json:"lossStart"`
	JuniorAmount *int64   `json:"juniorAmount,omitempty"` // 축제(v7): 금융사 후순위(먼저 손실 흡수, api.md §0.11)
	Tranche      string   `json:"tranche,omitempty"`      // 축제(v7): "관객 선순위"
}

// pfCityReturnDTO 는 "내가 키운 내년 축제" — 부산시 환원(로열티 + 초과이익 기금)이다.
type pfCityReturnDTO struct {
	Royalty int64  `json:"royalty"`
	Fund    int64  `json:"fund"`
	Total   int64  `json:"total"`
	Basis   string `json:"basis"` // projected · settled
	Note    string `json:"note"`
}

type pfFestivalDTO struct {
	Tranche    festival.KeyLabel   `json:"tranche"`
	CityReturn *pfCityReturnDTO    `json:"cityReturn"`
	NextRound  *festival.NextRound `json:"nextRound"`
}

type pfHoldingDTO struct {
	EventID               string         `json:"eventId"`
	EventCode             string         `json:"eventCode"`
	EventName             string         `json:"eventName"`
	Status                string         `json:"status"`
	Units                 int64          `json:"units"`
	UnitPrice             int64          `json:"unitPrice"`
	Principal             int64          `json:"principal"`
	Valuation             pfValuationDTO `json:"valuation"`
	Pnl                   int64          `json:"pnl"`
	Rate                  float64        `json:"rate"`
	DistributionsReceived int64          `json:"distributionsReceived"`
	Risk                  *pfRiskDTO     `json:"risk"`
	Festival              *pfFestivalDTO `json:"festival"` // 축제(v7) 종목만(api.md §0.11) — 예전 종목 null
}

type portfolioDTO struct {
	AsOf       time.Time      `json:"asOf"`
	Summary    pfSummaryDTO   `json:"summary"`
	Holdings   []pfHoldingDTO `json:"holdings"`
	Closed     []pfHoldingDTO `json:"closed"`
	Disclosure Disclosure     `json:"disclosure"`
}

// pctOf 는 손익 ÷ 원금을 표시용 퍼센트로(원금 0 이면 0).
func pctOf(pnl, principal int64) float64 {
	if principal <= 0 {
		return 0
	}
	return score.NewRate(pnl, principal).Pct
}

func thresholdPct(t *score.Threshold) *float64 {
	if t == nil || !t.Exists {
		return nil
	}
	v := t.SellThrough.Pct
	return &v
}

// myPortfolio 는 GET /api/v1/me/portfolio — 투자자. 지갑 잔고 · 보유 주수는 GET /me/wallet 과 같은 읽기(walletSnapshot).
func (s *server) myPortfolio(c fiber.Ctx) error {
	ws, err := s.walletSnapshot(c, PrincipalFrom(c).UserID)
	if err != nil {
		return err
	}
	views, err := s.subscriptionViews(c.Context(), ws.subs)
	if err != nil {
		return err
	}
	subsOf := map[string][]subscriptionDTO{}
	for _, v := range views {
		subsOf[v.Event.ID] = append(subsOf[v.Event.ID], v)
	}
	distOf := map[string]myDistributionDTO{}
	for _, d := range ws.dists {
		distOf[d.Event.ID] = d
	}
	out := portfolioDTO{AsOf: time.Now().UTC(), Holdings: []pfHoldingDTO{}, Closed: []pfHoldingDTO{}, Disclosure: disclosure}
	for i := range ws.evs {
		ev := &ws.evs[i]
		in, err := decodeInput(ev)
		if err != nil {
			return err
		}
		var dist *myDistributionDTO
		if d, ok := distOf[ev.ID]; ok {
			dist = &d
		}
		h, closed, ok := portfolioRow(ev, in, ws, ws.holdings[i].Units, subsOf[ev.ID], dist)
		if !ok {
			continue
		}
		if closed {
			out.Closed = append(out.Closed, h)
		} else {
			out.Holdings = append(out.Holdings, h)
		}
	}
	out.Summary = portfolioSummary(ws.bal, out.Holdings, out.Closed)
	c.Set(fiber.HeaderCacheControl, "no-store")
	return c.JSON(out)
}

// portfolioRow 는 종목 하나의 보유 줄이다. closed = 분배를 받았거나 소각이 끝난 종목(실현 손익). ok=false 면 싣지 않는다
// (보유 0주 · 전액 환급).
func portfolioRow(ev *store.Event, in score.Input, ws *walletSnap, walletUnits int64, subs []subscriptionDTO,
	dist *myDistributionDTO) (pfHoldingDTO, bool, bool) {
	st := domain.Status(ev.Status)
	h := pfHoldingDTO{EventID: ev.ID, EventCode: ev.Code, EventName: ev.Name, UnitPrice: in.UnitPrice}
	run := runPtr(ws.x.runs, ev.ID)
	if m := publicMetrics(ev, in, run); m.Disclosed {
		h.Risk = &pfRiskDTO{BreakEven: thresholdPct(m.BreakEven), LossStart: thresholdPct(m.LossStart)}
		if f := in.Festival; f != nil {
			j := f.Junior()
			h.Risk.JuniorAmount, h.Risk.Tranche = &j, "관객 선순위"
		}
	}
	if in.IsFestival() {
		h.Festival = festivalHolding(ev, in, ws.x, st)
	}
	// 청약 · 배정(발행 전에 쓰는 값, 발행 뒤에는 아직 지갑에 안 들어온 배정분).
	var applied, appliedAmount, allocated, undelivered int64
	pending := false
	for _, sb := range subs {
		if sb.Allocation == nil {
			pending = true
			applied += sb.Units
			appliedAmount += sb.Amount
			continue
		}
		allocated += sb.Allocation.Units
		if sb.Token == nil {
			undelivered += sb.Allocation.Units
		}
	}
	principalRow := func(status string, units, principal int64) (pfHoldingDTO, bool, bool) {
		if units <= 0 {
			return h, false, false
		}
		h.Status, h.Units, h.Principal = status, units, principal
		h.Valuation = pfValuationDTO{Basis: basisPrincipal, PerUnit: in.UnitPrice, Amount: principal}
		return h, false, true
	}
	switch st {
	case domain.StatusApproved, domain.StatusSubscription:
		if pending {
			return principalRow(pfSubscribed, applied, appliedAmount)
		}
		return principalRow(pfAllocated, allocated, allocated*in.UnitPrice)
	case domain.StatusIssued, domain.StatusOperating:
		if walletUnits <= 0 {
			return principalRow(pfAllocated, undelivered, undelivered*in.UnitPrice)
		}
		units := walletUnits + undelivered
		h.Status, h.Units, h.Principal = pfIssued, units, units*in.UnitPrice
		if st == domain.StatusOperating {
			h.Status = pfOperating
		}
		h.Valuation = projectedValuation(in, ws.x.sales[ev.ID], units)
	case domain.StatusSettled, domain.StatusDistributed, domain.StatusClosed:
		units := walletUnits
		if st == domain.StatusClosed {
			units = max(ws.ledger[ev.ID], 0) // 소각 뒤 체인은 0 — 소각 전 원장 주수
		}
		if dist != nil {
			units = dist.Units // 분배를 받은 주수
		}
		if units <= 0 {
			return h, false, false
		}
		h.Status, h.Units, h.Principal = pfSettled, units, units*in.UnitPrice
		h.Valuation = settledValuation(in, ws.x, ev.ID, units)
		closed := dist != nil || st == domain.StatusClosed
		if dist != nil {
			h.DistributionsReceived = dist.Amount
			h.Valuation.PerUnit, h.Valuation.Amount = dist.PerUnitPayout, dist.Amount
		}
		if st == domain.StatusClosed {
			h.Status = pfClosed
		}
		h.Pnl = h.Valuation.Amount - h.Principal
		h.Rate = pctOf(h.Pnl, h.Principal)
		return h, closed, true
	default:
		return h, false, false
	}
	h.Pnl = h.Valuation.Amount - h.Principal
	h.Rate = pctOf(h.Pnl, h.Principal)
	return h, false, true
}

// projectedValuation 은 지금 판매율(원장)을 판매율 시뮬에 넣은 1주당 예상 분배금이다 — 종목 화면의 구간과 같은 행(score.RowAt).
// 원장이 아직 없으면 원금.
func projectedValuation(in score.Input, rows []store.SalesEntry, units int64) pfValuationDTO {
	if len(rows) == 0 || in.Units <= 0 {
		return pfValuationDTO{Basis: basisPrincipal, PerUnit: in.UnitPrice, Amount: units * in.UnitPrice}
	}
	t := settle.Sum(in, toSettleEntries(rows))
	row := score.RowAt(in, t.SellThrough.Bp)
	per := row.InvestorPayout / in.Units // 원 단위 버림(정산과 같은 방식)
	rate, at, zone := t.SellThrough.Pct, rows[len(rows)-1].CreatedAt, string(row.Zone)
	return pfValuationDTO{Basis: basisProjected, PerUnit: per, Amount: per * units, SalesRate: &rate, SalesAsOf: &at, Zone: &zone}
}

// festivalHolding 은 보유 줄의 축제 칸이다: 부산시 환원(정산 전 지금 판매율 예상 · 정산 뒤 정산 값) · 다음 회차 우선
// 청약권(정산 · 분배 · 종료 뒤, 표시만).
func festivalHolding(ev *store.Event, in score.Input, x publicExtras, st domain.Status) *pfFestivalDTO {
	out := &pfFestivalDTO{Tranche: festival.KeyLabel{Key: "senior", Label: "관객 선순위"}}
	d := festival.Dates{StartsOn: ev.StartsOn, EndsOn: ev.EndsOn}
	if stl, ok := x.settlements[ev.ID]; ok {
		if sd, err := decodeSettlement(&stl); err == nil && sd.Waterfall != nil {
			c := sd.Waterfall.City
			out.CityReturn = &pfCityReturnDTO{Royalty: c.Royalty, Fund: c.Fund, Total: c.Total, Basis: basisSettled, Note: c.Note}
		}
	}
	if rows := x.sales[ev.ID]; out.CityReturn == nil && len(rows) > 0 {
		// 예상 = 지금 판매율의 시뮬 행(평가금액과 같은 행 — 확장 존 수익도 그 판매율로 본다)
		t := settle.Sum(in, toSettleEntries(rows))
		if fr := score.RowAt(in, t.SellThrough.Bp).Festival; fr != nil {
			out.CityReturn = &pfCityReturnDTO{Royalty: fr.City.Royalty, Fund: fr.City.Fund, Total: fr.City.Total, Basis: basisProjected,
				Note: festival.CityNote(fr.City, d)}
		}
	}
	if st == domain.StatusSettled || st == domain.StatusDistributed || st == domain.StatusClosed {
		if p := profileOf(ev); p != nil {
			nr := p.NextRound
			out.NextRound = &nr
		}
	}
	return out
}

// settledValuation 은 정산 원장의 1주당 분배금이다(정산 기록이 없으면 지금 판매율 예상).
func settledValuation(in score.Input, x publicExtras, eventID string, units int64) pfValuationDTO {
	stl, ok := x.settlements[eventID]
	if !ok {
		return projectedValuation(in, x.sales[eventID], units)
	}
	d, err := decodeSettlement(&stl)
	if err != nil {
		return projectedValuation(in, x.sales[eventID], units)
	}
	rate, zone := d.Ledger.SellThrough.Pct, string(d.Zone)
	at := stl.CreatedAt
	if rows := x.sales[eventID]; len(rows) > 0 {
		at = rows[len(rows)-1].CreatedAt
	}
	per := d.Investor.PerUnitPayout
	return pfValuationDTO{Basis: basisSettled, PerUnit: per, Amount: per * units, SalesRate: &rate, SalesAsOf: &at, Zone: &zone}
}

// portfolioSummary 는 합계다: 원금 · 평가는 배정 확정 뒤 보유(holdings 중 subscribed 아닌 것), 청약 중은 배정 전 청약,
// 실현 손익은 closed. 총자산 = 예수금(vKRW) + 평가 + 청약 중.
func portfolioSummary(bal balancesDTO, holdings, closed []pfHoldingDTO) pfSummaryDTO {
	sum := pfSummaryDTO{BasisNote: portfolioBasisNote,
		Cash: pfCashDTO{VKRW: bal.VKRW.Amount, Stale: bal.Stale || bal.Error != nil, Source: bal.Source}}
	for _, h := range holdings {
		if h.Status == pfSubscribed {
			sum.PendingSubscription += h.Principal
			continue
		}
		sum.Principal += h.Principal
		sum.Evaluation += h.Valuation.Amount
	}
	var closedPrincipal int64
	for _, h := range closed {
		closedPrincipal += h.Principal
		sum.RealizedPnl += h.Pnl
	}
	sum.UnrealizedPnl = sum.Evaluation - sum.Principal
	sum.UnrealizedRate = pctOf(sum.UnrealizedPnl, sum.Principal)
	sum.TotalPnl = sum.UnrealizedPnl + sum.RealizedPnl
	sum.TotalRate = pctOf(sum.TotalPnl, sum.Principal+closedPrincipal)
	sum.TotalAsset = sum.Cash.VKRW + sum.Evaluation + sum.PendingSubscription
	return sum
}
