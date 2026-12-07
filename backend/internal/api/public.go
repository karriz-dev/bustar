package api

import (
	"encoding/json"
	"errors"
	"strings"
	"time"

	"github.com/gofiber/fiber/v3"

	"github.com/karriz-dev/bustar/backend/internal/domain"
	"github.com/karriz-dev/bustar/backend/internal/festival"
	"github.com/karriz-dev/bustar/backend/internal/score"
	"github.com/karriz-dev/bustar/backend/internal/store"
)

// publicEventDTO 는 로그인 없이 읽는 종목 꼴이다(투자자 웹뷰 · 공유 링크).
// 인증된 Event(§4.3)에서 내부 칸을 뺀 허용 목록이다 — 칸을 더할 때는 여기에 하나씩 적는다(api.md §5.1).
// 뺀 칸: input(채점 입력 — 협상 중 상태 · 내부 판단), latestScore(내부 심사 점수 · 판정 — D-25 투자자 앱에 안 보임),
// allowedActions(콘솔 업무 흐름), inputVersion · isSeed(내부 관리 값).
type publicEventDTO struct {
	ID            string               `json:"id"`
	Code          string               `json:"code"`
	Name          string               `json:"name"`
	Scene         string               `json:"scene"`
	VenueName     string               `json:"venueName"`
	StartsOn      *string              `json:"startsOn"`
	EndsOn        *string              `json:"endsOn"`
	LiquidationOn *string              `json:"liquidationOn"`
	Summary       string               `json:"summary"`
	Status        labeled              `json:"status"`
	Offering      offeringDTO          `json:"offering"`
	Metrics       publicMetricsDTO     `json:"metrics"`
	Sales         *publicSalesDTO      `json:"sales"`      // 승인 뒤 · 매출 원장이 있을 때만(S8, 가상)
	Settlement    *publicSettlementDTO `json:"settlement"` // 정산 뒤에만(S9)
	Booking       bookingDTO           `json:"booking"`    // 가상 예매(모의, 승인 여부 무관 — §5.3.7)
	Festival      *festival.View       `json:"festival"`   // 축제(v7) 종목 설명 · 모집 구조(api.md §0.4) — 예전 종목 null
	Disclosure    Disclosure           `json:"disclosure"`
	CreatedAt     time.Time            `json:"createdAt"`
	UpdatedAt     time.Time            `json:"updatedAt"`
}

// publicMetricsDTO 는 공개 종목의 투자 정보(위험 숫자 · 수익률)다(D-24).
//
//   - 승인(⑤) 전: {disclosed:false, notice:"증권신고서와 함께 공시", reason:"before_approval"} 만 — 값 칸은 null 이
//     아니라 아예 없다.
//   - 승인 뒤: disclosed:true 와 값. 값은 저장된 M1 채점 기록(구조 설계 확정 판)의 핵심값 그대로이고, 판매율별 행은
//     그 판의 입력으로 룰 엔진이 계산한다(화면은 다시 계산하지 않는다).
//   - STAR Score(점수 · 판정 · 지표)는 싣지 않는다(D-25).
type publicMetricsDTO struct {
	Disclosed           bool              `json:"disclosed"`
	Notice              string            `json:"notice"`
	Reason              string            `json:"reason,omitempty"` // before_approval · not_available (disclosed:false 일 때)
	AsOf                *time.Time        `json:"asOf,omitempty"`   // 근거 채점 기록 시각
	BaseSellThrough     *score.Rate       `json:"baseSellThrough,omitempty"`
	BaseReturn          *score.Rate       `json:"baseReturn,omitempty"`
	BreakEven           *score.Threshold  `json:"breakEven,omitempty"`
	LossStart           *score.Threshold  `json:"lossStart,omitempty"`
	SubordinatedAmount  *int64            `json:"subordinatedAmount,omitempty"`
	InvestorProfitShare *score.Rate       `json:"investorProfitShare,omitempty"`
	Sensitivity         []publicSensitive `json:"sensitivity,omitempty"`
}

// publicSensitive 는 판매율 민감도 한 행이다(덱 05A 표 — 100 · 기본 · 60 · 30%).
type publicSensitive struct {
	SellThrough     score.Rate `json:"sellThrough"`
	TotalRevenue    int64      `json:"totalRevenue"`
	OperatingProfit int64      `json:"operatingProfit"`
	InvestorReturn  score.Rate `json:"investorReturn"`
	Zone            score.Zone `json:"zone"`
	IsBase          bool       `json:"isBase"`
}

const (
	noticeBeforeApproval = "증권신고서와 함께 공시"
	noticeDisclosed      = "승인된 증권신고서의 값입니다 · 가상 데이터 · 원금 비보장"
	noticeNotAvailable   = "공시 준비 중"
)

// publicMetrics 는 종목 상태로 투자 정보를 실을지 정하고(domain), 실으면 저장된 채점 기록에서 값을 읽는다.
// run 은 그 종목의 마지막 채점 기록(없으면 nil).
func publicMetrics(ev *store.Event, in score.Input, run *store.ScoreRun) publicMetricsDTO {
	if !domain.InvestmentInfoDisclosed(domain.Status(ev.Status)) {
		return publicMetricsDTO{Disclosed: false, Notice: noticeBeforeApproval, Reason: "before_approval"}
	}
	na := publicMetricsDTO{Disclosed: false, Notice: noticeNotAvailable, Reason: "not_available"}
	// 승인 뒤에는 입력이 바뀌지 않는다 — 마지막 기록이 지금 입력 판의 것이어야 한다.
	if run == nil || run.InputVersion != ev.InputVersion || run.InputHash != store.HashInput(in) {
		return na
	}
	var res score.Result
	if err := json.Unmarshal(run.Result, &res); err != nil {
		return na
	}
	kf := res.KeyFigures
	sim := score.Simulate(in, 2500)
	rows := make([]publicSensitive, 0, len(sim.Sensitivity))
	for _, r := range sim.Sensitivity {
		rows = append(rows, publicSensitive{SellThrough: r.SellThrough, TotalRevenue: r.TotalRevenue,
			OperatingProfit: r.OperatingProfit, InvestorReturn: r.InvestorReturn, Zone: r.Zone,
			IsBase: r.SellThrough.Bp == in.BaseSellThroughBp})
	}
	asOf, sub, share := run.CreatedAt.UTC(), in.SubordinatedAmount, score.RateFromBp(in.InvestorProfitShareBp)
	return publicMetricsDTO{
		Disclosed: true, Notice: noticeDisclosed, AsOf: &asOf,
		BaseSellThrough: &kf.BaseSellThrough, BaseReturn: &kf.BaseReturn, BreakEven: &kf.BreakEven, LossStart: &kf.LossStart,
		SubordinatedAmount: &sub, InvestorProfitShare: &share, Sensitivity: rows,
	}
}

// publicExtras 는 공개 종목에 싣는 원장 · 정산 기록이다(투자 정보를 싣는 종목만 한 번에 읽는다).
type publicExtras struct {
	runs        map[string]store.ScoreRun
	sales       map[string][]store.SalesEntry
	settlements map[string]store.Settlement
}

func toPublicEventDTO(ev *store.Event, x publicExtras) (publicEventDTO, error) {
	in, err := decodeInput(ev)
	if err != nil {
		return publicEventDTO{}, err
	}
	run := runPtr(x.runs, ev.ID)
	var sales *publicSalesDTO
	var stl *publicSettlementDTO
	if domain.InvestmentInfoDisclosed(domain.Status(ev.Status)) && run != nil {
		if rows := x.sales[ev.ID]; len(rows) > 0 {
			var res score.Result
			if json.Unmarshal(run.Result, &res) == nil {
				sales = toPublicSales(buildSales(in, res.KeyFigures, rows))
			}
		}
		if st, ok := x.settlements[ev.ID]; ok {
			stl = toPublicSettlement(&st)
		}
	}
	return publicEventDTO{
		Sales: sales, Settlement: stl,
		ID: ev.ID, Code: ev.Code, Name: ev.Name, Scene: ev.Scene, VenueName: ev.VenueName,
		StartsOn: dateStr(ev.StartsOn), EndsOn: dateStr(ev.EndsOn), LiquidationOn: dateStr(ev.LiquidationOn),
		Summary: ev.Summary, Status: statusLabeled(ev.Status),
		Offering:   offeringDTO{UnitPrice: in.UnitPrice, Units: in.Units, Amount: in.Offering()},
		Metrics:    publicMetrics(ev, in, run),
		Booking:    bookingOf(ev, in),
		Festival:   publicFestivalView(ev, in),
		Disclosure: disclosure, CreatedAt: ev.CreatedAt, UpdatedAt: ev.UpdatedAt,
	}, nil
}

// publicFestivalView 는 공개 종목의 festival 이다 — 승인 전에는 투자 숫자를 지운다(D-24, festival.View.Redact).
func publicFestivalView(ev *store.Event, in score.Input) *festival.View {
	v := festivalView(ev, in)
	if !domain.InvestmentInfoDisclosed(domain.Status(ev.Status)) {
		v.Redact()
	}
	return v
}

func disclosedIDs(evs []store.Event) []string {
	var ids []string
	for i := range evs {
		if domain.InvestmentInfoDisclosed(domain.Status(evs[i].Status)) {
			ids = append(ids, evs[i].ID)
		}
	}
	return ids
}

// publicExtrasFor 는 채점 기록 · 원장 · 정산을 종목 묶음으로 한 번씩 읽는다(N+1 없음).
func (s *server) publicExtrasFor(c fiber.Ctx, evs []store.Event) (publicExtras, error) {
	ids := disclosedIDs(evs)
	var x publicExtras
	var err error
	if x.runs, err = s.Store.LatestScoreRuns(c.Context(), ids); err != nil {
		return x, err
	}
	if x.sales, err = s.Store.SalesEntriesFor(c.Context(), ids); err != nil {
		return x, err
	}
	x.settlements, err = s.Store.SettlementsFor(c.Context(), ids)
	return x, err
}

func runPtr(m map[string]store.ScoreRun, id string) *store.ScoreRun {
	if r, ok := m[id]; ok {
		return &r
	}
	return nil
}

// publicCache 는 공개 응답의 캐시 머리다. 상태가 데모 중에 바뀌므로 매번 확인하게 한다.
const publicCache = "no-cache"

// publicListEvents 는 GET /api/v1/public/events?page=&pageSize= — 로그인 없음, IP 당 횟수 제한.
func (s *server) publicListEvents(c fiber.Ctx) error {
	page := fiber.Query[int](c, "page", 1)
	size := fiber.Query[int](c, "pageSize", 20)
	if page < 1 || size < 1 || size > 100 {
		return badRequest("page 는 1 이상, pageSize 는 1~100 으로 적어 주세요.")
	}
	evs, total, err := s.Store.ListEvents(c.Context(), store.Page{Page: page, PageSize: size})
	if err != nil {
		return err
	}
	x, err := s.publicExtrasFor(c, evs)
	if err != nil {
		return err
	}
	items := make([]publicEventDTO, 0, len(evs))
	for i := range evs {
		d, err := toPublicEventDTO(&evs[i], x)
		if err != nil {
			return err
		}
		items = append(items, d)
	}
	c.Set(fiber.HeaderCacheControl, publicCache)
	return c.JSON(fiber.Map{"items": items, "page": page, "pageSize": size, "total": total})
}

// publicGetEvent 는 GET /api/v1/public/events/:code — 종목 코드(예: BRF-27, 대소문자 무관)로 하나.
func (s *server) publicGetEvent(c fiber.Ctx) error {
	code := strings.ToUpper(strings.TrimSpace(c.Params("code")))
	if !codeRe.MatchString(code) {
		return errEventNotFound
	}
	ev, err := s.Store.GetEventByCode(c.Context(), code)
	if errors.Is(err, store.ErrNotFound) {
		return errEventNotFound
	}
	if err != nil {
		return err
	}
	x, err := s.publicExtrasFor(c, []store.Event{*ev})
	if err != nil {
		return err
	}
	d, err := toPublicEventDTO(ev, x)
	if err != nil {
		return err
	}
	c.Set(fiber.HeaderCacheControl, publicCache)
	return c.JSON(d)
}
