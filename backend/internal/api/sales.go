package api

import (
	"bytes"
	"encoding/json"
	"errors"
	"time"

	"github.com/gofiber/fiber/v3"

	"github.com/karriz-dev/bustar/backend/internal/domain"
	"github.com/karriz-dev/bustar/backend/internal/score"
	"github.com/karriz-dev/bustar/backend/internal/settle"
	"github.com/karriz-dev/bustar/backend/internal/store"
)

// ── S8 매출 연동 · 판매율 공시(api.md §5.6) — 가상 판매 배치(모의 연동) ──

const noticeSales = "가상 예매 데이터 · 모의 연동"

type revenueDTO struct {
	Ticket  int64 `json:"ticket"`
	Sponsor int64 `json:"sponsor"`
	FnbMd   int64 `json:"fnbMd"`
	Total   int64 `json:"total"`
}

type sponsorDTO struct {
	Confirmed int64 `json:"confirmed"`
	Target    int64 `json:"target"`
}

type nextBatchDTO struct {
	BatchNo     int        `json:"batchNo"`
	Label       string     `json:"label"`
	SellThrough score.Rate `json:"sellThrough"`
}

type salesHistoryDTO struct {
	BatchNo      int        `json:"batchNo"`
	Label        string     `json:"label"`
	At           time.Time  `json:"at"`
	TicketsSold  int64      `json:"ticketsSold"`
	SellThrough  score.Rate `json:"sellThrough"`
	RevenueTotal int64      `json:"revenueTotal"`
}

// salesFestivalDTO 는 축제(v7) 종목의 회수재원 계산이다(api.md §0.8) — 원장에 들어온 것 기준(확장 존 수익은
// D-DAY 배치에 들어온다). 구간(zone)은 예전처럼 지금 판매율의 시뮬 행.
type salesFestivalDTO struct {
	GrossSales    int64      `json:"grossSales"`
	Vat           int64      `json:"vat"`
	NetSales      int64      `json:"netSales"`
	PlatformFee   int64      `json:"platformFee"`
	Royalty       int64      `json:"royalty"`
	ZoneIncome    int64      `json:"zoneIncome"`
	RecoveryPool  int64      `json:"recoveryPool"`
	Capex         int64      `json:"capex"`
	SeniorCovered score.Rate `json:"seniorCovered"` // 회수재원 ÷ 관객 선순위(최대 100%)
}

// productOf 는 판매율의 대상이다(축제 종목 = 업그레이드권).
func productOf(in score.Input) labeled {
	if in.IsFestival() {
		return labeled{"upgrade_pass", "업그레이드권"}
	}
	return labeled{"ticket", "티켓"}
}

type salesDTO struct {
	Virtual         bool              `json:"virtual"`
	Notice          string            `json:"notice"`
	Product         labeled           `json:"product"`
	Festival        *salesFestivalDTO `json:"festival"`
	AsOf            *time.Time        `json:"asOf"`
	TicketCapacity  int64             `json:"ticketCapacity"`
	TicketsSold     int64             `json:"ticketsSold"`
	SellThrough     score.Rate        `json:"sellThrough"`
	BaseSellThrough score.Rate        `json:"baseSellThrough"`
	BreakEven       score.Threshold   `json:"breakEven"`
	LossStart       score.Threshold   `json:"lossStart"`
	Zone            score.Zone        `json:"zone"`
	Revenue         revenueDTO        `json:"revenue"`
	Sponsor         sponsorDTO        `json:"sponsor"`
	BatchesDone     int               `json:"batchesDone"`
	BatchesTotal    int               `json:"batchesTotal"`
	NextBatch       *nextBatchDTO     `json:"nextBatch"`
	Complete        bool              `json:"complete"`
	History         []salesHistoryDTO `json:"history"`
}

type ledgerDTO struct {
	BatchNo   int       `json:"batchNo"`
	EntryNo   int       `json:"entryNo"`
	Channel   labeled   `json:"channel"`
	Label     string    `json:"label"`
	Quantity  int64     `json:"quantity"`
	Amount    int64     `json:"amount"`
	CreatedAt time.Time `json:"createdAt"`
}

func toSettleEntries(rows []store.SalesEntry) []settle.Entry {
	out := make([]settle.Entry, 0, len(rows))
	for _, r := range rows {
		out = append(out, settle.Entry{BatchNo: r.BatchNo, EntryNo: r.EntryNo, Channel: settle.Channel(r.Channel), Label: r.Label,
			Quantity: r.Quantity, Amount: r.Amount})
	}
	return out
}

// buildSales 는 원장(배치 · 줄 순서)에서 판매율 꼴을 만든다. kf 는 승인된(구조 설계 확정) 채점 기록의 핵심값.
func buildSales(in score.Input, kf score.KeyFigures, rows []store.SalesEntry) salesDTO {
	plan := settle.Plan(in)
	entries := toSettleEntries(rows)
	t := settle.Sum(in, entries)
	d := salesDTO{Virtual: true, Notice: noticeSales, Product: productOf(in), TicketCapacity: in.TicketCapacity, TicketsSold: t.TicketsSold,
		SellThrough: t.SellThrough, BaseSellThrough: kf.BaseSellThrough, BreakEven: kf.BreakEven, LossStart: kf.LossStart,
		Zone:    score.RowAt(in, t.SellThrough.Bp).Zone,
		Revenue: revenueDTO{Ticket: t.Ticket, Sponsor: t.Sponsor, FnbMd: t.FnbMd, Total: t.Total},
		Sponsor: sponsorDTO{Confirmed: t.Sponsor, Target: in.SponsorRevenue}, BatchesDone: t.BatchesDone, BatchesTotal: len(plan),
		History: []salesHistoryDTO{}}
	if f := in.Festival; f != nil {
		fr := f.FromSales(t.TicketsSold, t.Ticket, t.ZoneFnb, t.ZoneMd, in.UnitPrice)
		covered := score.RateFromBp(score.BpOne)
		if senior := f.Senior(); senior > 0 && fr.RecoveryPool < senior {
			covered = score.NewRate(max(fr.RecoveryPool, 0), senior)
		}
		d.Festival = &salesFestivalDTO{GrossSales: fr.GrossSales, Vat: fr.Vat, NetSales: fr.NetSales, PlatformFee: fr.PlatformFee,
			Royalty: fr.Royalty, ZoneIncome: fr.ZoneIncome(), RecoveryPool: fr.RecoveryPool, Capex: fr.Capex, SeniorCovered: covered}
	}
	if b, ok := settle.Next(in, t.BatchesDone); ok {
		d.NextBatch = &nextBatchDTO{BatchNo: b.No, Label: b.Label, SellThrough: b.SellThrough}
	} else {
		d.Complete = true
	}
	// 배치마다 누적(원장 순서가 배치 오름차순).
	for i := 0; i < len(rows); {
		j := i
		for j < len(rows) && rows[j].BatchNo == rows[i].BatchNo {
			j++
		}
		cum := settle.Sum(in, entries[:j])
		label := ""
		if n := rows[i].BatchNo; n >= 1 && n <= len(plan) {
			label = plan[n-1].Label
		}
		d.History = append(d.History, salesHistoryDTO{BatchNo: rows[i].BatchNo, Label: label, At: rows[j-1].CreatedAt,
			TicketsSold: cum.TicketsSold, SellThrough: cum.SellThrough, RevenueTotal: cum.Total})
		i = j
	}
	if len(rows) > 0 {
		at := rows[len(rows)-1].CreatedAt
		d.AsOf = &at
	}
	return d
}

func toLedger(in score.Input, rows []store.SalesEntry) []ledgerDTO {
	out := make([]ledgerDTO, 0, len(rows))
	for _, r := range rows {
		ch := settle.Channel(r.Channel)
		out = append(out, ledgerDTO{BatchNo: r.BatchNo, EntryNo: r.EntryNo, Channel: labeled{string(ch), ch.LabelFor(in)}, Label: r.Label,
			Quantity: r.Quantity, Amount: r.Amount, CreatedAt: r.CreatedAt})
	}
	return out
}

// approvedKeyFigures 는 구조 설계 확정 채점 기록의 핵심값이다(승인된 값 — 65.3% · 37.5% 선).
func (s *server) approvedKeyFigures(c fiber.Ctx, ev *store.Event) (score.KeyFigures, *store.ScoreRun, error) {
	run, err := s.Store.LatestScoreRun(c.Context(), ev.ID, "structured")
	if errors.Is(err, store.ErrNotFound) {
		run, err = s.Store.LatestScoreRun(c.Context(), ev.ID, "")
	}
	if errors.Is(err, store.ErrNotFound) {
		return score.KeyFigures{}, nil, errScoreNotFound
	}
	if err != nil {
		return score.KeyFigures{}, nil, err
	}
	var res score.Result
	if err := json.Unmarshal(run.Result, &res); err != nil {
		return score.KeyFigures{}, nil, err
	}
	return res.KeyFigures, run, nil
}

func (s *server) salesResponse(c fiber.Ctx, ev *store.Event) (fiber.Map, error) {
	in, err := decodeInput(ev)
	if err != nil {
		return nil, err
	}
	kf, _, err := s.approvedKeyFigures(c, ev)
	if err != nil {
		return nil, err
	}
	rows, err := s.Store.SalesEntries(c.Context(), ev.ID)
	if err != nil {
		return nil, err
	}
	return fiber.Map{"event": toLabeledEvent(ev), "sales": buildSales(in, kf, rows), "ledger": toLedger(in, rows),
		"disclosure": disclosure}, nil
}

// getSales 는 GET /api/v1/events/:id/sales — 원장 · 판매율(가상).
func (s *server) getSales(c fiber.Ctx) error {
	ev, err := s.loadEvent(c)
	if err != nil {
		return err
	}
	body, err := s.salesResponse(c, ev)
	if err != nil {
		return err
	}
	c.Set(fiber.HeaderCacheControl, "no-store")
	return c.JSON(body)
}

type salesBatchRequest struct {
	Batches *int `json:"batches"`
}

type addedBatchDTO struct {
	BatchNo int         `json:"batchNo"`
	Label   string      `json:"label"`
	Entries []ledgerDTO `json:"entries"`
}

// salesBatch 는 POST /api/v1/events/:id/sales/batch — 가상 판매 배치(운영자). 발행 상태면 발행 → 운영
// 전이를 같은 트랜잭션에서 기록한다(배정은 시드 · 모의).
func (s *server) salesBatch(c fiber.Ctx) error {
	ev, err := s.loadEvent(c)
	if err != nil {
		return err
	}
	var req salesBatchRequest
	if len(bytes.TrimSpace(c.Body())) > 0 {
		if err := decodeJSON(c, &req); err != nil {
			return err
		}
	}
	n := 1
	if req.Batches != nil {
		n = *req.Batches
	}
	if n < 1 || n > 4 {
		return validationErr([]score.FieldError{{Field: "batches", Message: "batches 는 1~4 로 적어 주세요."}})
	}
	if st := domain.Status(ev.Status); !domain.SalesOpen(st) {
		return stateConflict(st, "sales_batch", "가상 판매 배치는 발행 뒤(발행 · 운영 상태)에만 돌립니다. 지금 상태: "+st.Label()+".")
	}
	out, added, err := s.Store.AppendSales(c.Context(), ev.ID, PrincipalFrom(c).UserID,
		func(e *store.Event, existing []store.SalesEntry) ([]store.SalesEntry, error) {
			in, err := decodeInput(e)
			if err != nil {
				return nil, err
			}
			t := settle.Sum(in, toSettleEntries(existing))
			var rows []store.SalesEntry
			sold := t.TicketsSold
			for k := 0; k < n; k++ {
				b, ok := settle.Next(in, t.BatchesDone+k)
				if !ok {
					break
				}
				for _, en := range settle.BatchEntries(in, b, sold) {
					rows = append(rows, store.SalesEntry{BatchNo: en.BatchNo, EntryNo: en.EntryNo, Channel: string(en.Channel),
						Label: en.Label, Quantity: en.Quantity, Amount: en.Amount})
				}
				sold = b.CumTickets
			}
			if len(rows) == 0 {
				return nil, stateConflict(domain.Status(e.Status), "sales_batch", "가상 판매 배치가 모두 끝났습니다. 정산으로 넘어가 주세요.")
			}
			return rows, nil
		})
	if err != nil {
		return err
	}
	body, err := s.salesResponse(c, out)
	if err != nil {
		return err
	}
	in, _ := decodeInput(out)
	plan := settle.Plan(in)
	var batches []addedBatchDTO
	for _, l := range toLedger(in, added) {
		if len(batches) == 0 || batches[len(batches)-1].BatchNo != l.BatchNo {
			label := ""
			if l.BatchNo >= 1 && l.BatchNo <= len(plan) {
				label = plan[l.BatchNo-1].Label
			}
			batches = append(batches, addedBatchDTO{BatchNo: l.BatchNo, Label: label})
		}
		batches[len(batches)-1].Entries = append(batches[len(batches)-1].Entries, l)
	}
	body["added"] = batches
	s.Log.Info("sales batch", "event", out.Code, "by", PrincipalFrom(c).Username, "batches", len(batches))
	c.Set(fiber.HeaderCacheControl, "no-store")
	return c.JSON(body)
}

// ── 공개 종목(§5.1)의 sales · settlement ──

type publicSalesHistory struct {
	BatchNo     int        `json:"batchNo"`
	Label       string     `json:"label"`
	At          time.Time  `json:"at"`
	SellThrough score.Rate `json:"sellThrough"`
}

type publicSalesDTO struct {
	Virtual        bool                 `json:"virtual"`
	Notice         string               `json:"notice"`
	AsOf           *time.Time           `json:"asOf"`
	SellThrough    score.Rate           `json:"sellThrough"`
	TicketsSold    int64                `json:"ticketsSold"`
	TicketCapacity int64                `json:"ticketCapacity"`
	BreakEven      score.Threshold      `json:"breakEven"`
	LossStart      score.Threshold      `json:"lossStart"` // 관객 원금 손실 시작(막대 위 두 번째 기준선, api.md §0.8)
	Product        labeled              `json:"product"`
	Sponsor        sponsorDTO           `json:"sponsor"`
	History        []publicSalesHistory `json:"history"`
}

func toPublicSales(d salesDTO) *publicSalesDTO {
	h := make([]publicSalesHistory, 0, len(d.History))
	for _, x := range d.History {
		h = append(h, publicSalesHistory{BatchNo: x.BatchNo, Label: x.Label, At: x.At, SellThrough: x.SellThrough})
	}
	return &publicSalesDTO{Virtual: true, Notice: d.Notice, AsOf: d.AsOf, SellThrough: d.SellThrough, TicketsSold: d.TicketsSold,
		TicketCapacity: d.TicketCapacity, BreakEven: d.BreakEven, LossStart: d.LossStart, Product: d.Product, Sponsor: d.Sponsor, History: h}
}
