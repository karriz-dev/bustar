package api

import (
	"encoding/json"
	"errors"
	"net/http"
	"regexp"
	"strconv"
	"strings"
	"time"

	"github.com/gofiber/fiber/v3"
	"gorm.io/gorm"

	"github.com/karriz-dev/bustar/backend/internal/domain"
	"github.com/karriz-dev/bustar/backend/internal/festival"
	"github.com/karriz-dev/bustar/backend/internal/score"
	"github.com/karriz-dev/bustar/backend/internal/store"
)

// ── 응답 꼴 ─────────────────────────────────────────────

// Disclosure 는 종목 응답마다 싣는 규제 표시다(화면이 지우지 않는다).
type Disclosure struct {
	VirtualData        bool     `json:"virtualData"`        // 가상 데이터
	MockIntegration    bool     `json:"mockIntegration"`    // 외부 기관 모의 연동
	PrincipalProtected bool     `json:"principalProtected"` // 원금 보장 여부(늘 false)
	ReferralReward     string   `json:"referralReward"`     // 공유 보상 대상: ticket_or_visit_only
	Lines              []string `json:"lines"`
}

var disclosure = Disclosure{
	VirtualData: true, MockIntegration: true, PrincipalProtected: false, ReferralReward: "ticket_or_visit_only",
	Lines: []string{
		"화면 예시 · 가상 데이터 · 모의 연동",
		"원금이 보장되지 않습니다.",
		"공유 보상은 예매 · 방문에만 연결되며 청약 전환에는 보상이 없습니다.",
		"행사 이름은 예시이며 주최 측과 협의된 상품이 아닙니다.",
	},
}

type labeled struct {
	Code  string `json:"code"`
	Label string `json:"label"`
}

type offeringDTO struct {
	UnitPrice int64 `json:"unitPrice"`
	Units     int64 `json:"units"`
	Amount    int64 `json:"amount"`
}

type scoreSummaryDTO struct {
	Kind         string    `json:"kind"`
	Total        int       `json:"total"`
	Verdict      string    `json:"verdict"`
	InputVersion int       `json:"inputVersion"`
	Stale        bool      `json:"stale"` // 채점 뒤 입력이 바뀜
	CreatedAt    time.Time `json:"createdAt"`
}

type eventDTO struct {
	ID             string           `json:"id"`
	Code           string           `json:"code"`
	Name           string           `json:"name"`
	Scene          string           `json:"scene"`
	VenueName      string           `json:"venueName"`
	StartsOn       *string          `json:"startsOn"`
	EndsOn         *string          `json:"endsOn"`
	LiquidationOn  *string          `json:"liquidationOn"`
	Summary        string           `json:"summary"`
	Status         labeled          `json:"status"`
	AllowedActions []string         `json:"allowedActions"`
	InputVersion   int              `json:"inputVersion"`
	IsSeed         bool             `json:"isSeed"`
	Offering       offeringDTO      `json:"offering"`
	LatestScore    *scoreSummaryDTO `json:"latestScore"`
	Input          *score.Input     `json:"input,omitempty"` // 상세에서만
	Festival       *festival.View   `json:"festival"`        // 축제(v7) 종목 설명(api.md §0.4) — 예전 종목 null
	Disclosure     Disclosure       `json:"disclosure"`
	CreatedAt      time.Time        `json:"createdAt"`
	UpdatedAt      time.Time        `json:"updatedAt"`
}

func dateStr(t *time.Time) *string {
	if t == nil {
		return nil
	}
	s := t.Format(time.DateOnly)
	return &s
}

func statusLabeled(s string) labeled { return labeled{Code: s, Label: domain.Status(s).Label()} }

func decodeInput(ev *store.Event) (score.Input, error) {
	var in score.Input
	err := json.Unmarshal(ev.Input, &in)
	return in.Normalized(), err
}

// profileOf 는 종목의 축제 프로필이다(없거나 읽지 못하면 nil).
func profileOf(ev *store.Event) *festival.Profile {
	if len(ev.Profile) == 0 || string(ev.Profile) == "null" {
		return nil
	}
	var p festival.Profile
	if err := json.Unmarshal(ev.Profile, &p); err != nil {
		return nil
	}
	return &p
}

// festivalView 는 Event.festival 이다(api.md §0.4).
func festivalView(ev *store.Event, in score.Input) *festival.View {
	return festival.BuildView(profileOf(ev), in, festival.Dates{StartsOn: ev.StartsOn, EndsOn: ev.EndsOn}, ev.Status)
}

func toEventDTO(ev *store.Event, sum *store.ScoreSummary, withInput bool) (eventDTO, error) {
	in, err := decodeInput(ev)
	if err != nil {
		return eventDTO{}, err
	}
	actions := eventActions(ev, in.IsFestival())
	d := eventDTO{
		ID: ev.ID, Code: ev.Code, Name: ev.Name, Scene: ev.Scene, VenueName: ev.VenueName,
		StartsOn: dateStr(ev.StartsOn), EndsOn: dateStr(ev.EndsOn), LiquidationOn: dateStr(ev.LiquidationOn),
		Summary: ev.Summary, Status: statusLabeled(ev.Status), AllowedActions: actions,
		InputVersion: ev.InputVersion, IsSeed: ev.IsSeed,
		Offering:   offeringDTO{UnitPrice: in.UnitPrice, Units: in.Units, Amount: in.Offering()},
		Festival:   festivalView(ev, in),
		Disclosure: disclosure, CreatedAt: ev.CreatedAt, UpdatedAt: ev.UpdatedAt,
	}
	if sum != nil {
		d.LatestScore = &scoreSummaryDTO{Kind: sum.Kind, Total: sum.Total, Verdict: sum.Verdict,
			InputVersion: sum.InputVersion, Stale: sum.InputVersion != ev.InputVersion, CreatedAt: sum.CreatedAt}
	}
	if withInput {
		d.Input = &in
	}
	return d, nil
}

// ── 목록 · 상세 · 등록 · 입력 수정 ───────────────────────

// listEvents 는 GET /api/v1/events?page=&pageSize=.
func (s *server) listEvents(c fiber.Ctx) error {
	page := fiber.Query[int](c, "page", 1)
	size := fiber.Query[int](c, "pageSize", 20)
	if page < 1 || size < 1 || size > 100 {
		return badRequest("page 는 1 이상, pageSize 는 1~100 으로 적어 주세요.")
	}
	evs, total, err := s.Store.ListEvents(c.Context(), store.Page{Page: page, PageSize: size})
	if err != nil {
		return err
	}
	ids := make([]string, len(evs))
	for i := range evs {
		ids[i] = evs[i].ID
	}
	sums, err := s.Store.LatestScoreSummaries(c.Context(), ids)
	if err != nil {
		return err
	}
	items := make([]eventDTO, 0, len(evs))
	for i := range evs {
		var sum *store.ScoreSummary
		if v, ok := sums[evs[i].ID]; ok {
			sum = &v
		}
		d, err := toEventDTO(&evs[i], sum, false)
		if err != nil {
			return err
		}
		items = append(items, d)
	}
	return c.JSON(fiber.Map{"items": items, "page": page, "pageSize": size, "total": total})
}

func (s *server) loadEvent(c fiber.Ctx) (*store.Event, error) {
	return s.loadEventByID(c, c.Params("id"))
}

func (s *server) loadEventByID(c fiber.Ctx, id string) (*store.Event, error) {
	if !uuidRe.MatchString(id) {
		return nil, errEventNotFound
	}
	ev, err := s.Store.GetEvent(c.Context(), id)
	if errors.Is(err, store.ErrNotFound) {
		return nil, errEventNotFound
	}
	return ev, err
}

var uuidRe = regexp.MustCompile(`^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$`)

func (s *server) eventResponse(c fiber.Ctx, ev *store.Event) (eventDTO, error) {
	sums, err := s.Store.LatestScoreSummaries(c.Context(), []string{ev.ID})
	if err != nil {
		return eventDTO{}, err
	}
	var sum *store.ScoreSummary
	if v, ok := sums[ev.ID]; ok {
		sum = &v
	}
	return toEventDTO(ev, sum, true)
}

// getEvent 는 GET /api/v1/events/:id.
func (s *server) getEvent(c fiber.Ctx) error {
	ev, err := s.loadEvent(c)
	if err != nil {
		return err
	}
	d, err := s.eventResponse(c, ev)
	if err != nil {
		return err
	}
	return c.JSON(d)
}

type createEventRequest struct {
	Code          string      `json:"code"`
	Name          string      `json:"name"`
	Scene         string      `json:"scene"`
	VenueName     string      `json:"venueName"`
	StartsOn      *string     `json:"startsOn"`
	EndsOn        *string     `json:"endsOn"`
	LiquidationOn *string     `json:"liquidationOn"`
	Summary       string      `json:"summary"`
	Input         score.Input `json:"input"`
}

var codeRe = regexp.MustCompile(`^[A-Z0-9][A-Z0-9-]{1,31}$`)

func parseDate(field string, v *string, errs *[]score.FieldError) *time.Time {
	if v == nil || *v == "" {
		return nil
	}
	t, err := time.Parse(time.DateOnly, *v)
	if err != nil {
		*errs = append(*errs, score.FieldError{Field: field, Message: "날짜는 2027-08-07 꼴로 적어 주세요."})
		return nil
	}
	return &t
}

// createEvent 는 POST /api/v1/events — 행사 등록(S1).
func (s *server) createEvent(c fiber.Ctx) error {
	var req createEventRequest
	if err := decodeJSON(c, &req); err != nil {
		return err
	}
	var errs []score.FieldError
	req.Code, req.Name = strings.TrimSpace(req.Code), strings.TrimSpace(req.Name)
	if !codeRe.MatchString(req.Code) {
		errs = append(errs, score.FieldError{Field: "code", Message: "종목 코드는 영문 대문자 · 숫자 · 하이픈 2~32자로 적어 주세요(예: WAVE-28)."})
	}
	if req.Name == "" || len([]rune(req.Name)) > 100 {
		errs = append(errs, score.FieldError{Field: "name", Message: "행사 이름을 100자 이내로 적어 주세요."})
	}
	switch req.Scene {
	case "FESTIVAL", "STAGE", "POP_UP":
	default:
		errs = append(errs, score.FieldError{Field: "scene", Message: "장면은 FESTIVAL · STAGE · POP_UP 중 하나로 적어 주세요."})
	}
	if len([]rune(req.VenueName)) > 100 || len([]rune(req.Summary)) > 1000 {
		errs = append(errs, score.FieldError{Field: "summary", Message: "장소는 100자, 소개는 1000자 이내로 적어 주세요."})
	}
	starts := parseDate("startsOn", req.StartsOn, &errs)
	ends := parseDate("endsOn", req.EndsOn, &errs)
	liq := parseDate("liquidationOn", req.LiquidationOn, &errs)
	for _, fe := range req.Input.Validate() {
		errs = append(errs, score.FieldError{Field: "input." + fe.Field, Message: fe.Message})
	}
	if len(errs) > 0 {
		return validationErr(errs)
	}
	input, err := json.Marshal(req.Input.Normalized())
	if err != nil {
		return err
	}
	p := PrincipalFrom(c)
	ev := &store.Event{Code: req.Code, Name: req.Name, Scene: req.Scene, VenueName: req.VenueName,
		StartsOn: starts, EndsOn: ends, LiquidationOn: liq, Summary: req.Summary, Input: input}
	if err := s.Store.CreateEvent(c.Context(), ev, p.UserID); err != nil {
		return err
	}
	d, err := toEventDTO(ev, nil, true)
	if err != nil {
		return err
	}
	return c.Status(http.StatusCreated).JSON(d)
}

// updateInput 은 PUT /api/v1/events/:id/input — 채점 입력 전체를 바꾼다. 상태는 '등록'으로 돌아가고
// inputVersion 이 오른다(이전 채점은 stale).
func (s *server) updateInput(c fiber.Ctx) error {
	ev, err := s.loadEvent(c)
	if err != nil {
		return err
	}
	var in score.Input
	if err := decodeJSON(c, &in); err != nil {
		return err
	}
	if errs := in.Validate(); errs != nil {
		return validationErr(errs)
	}
	raw, err := json.Marshal(in.Normalized())
	if err != nil {
		return err
	}
	out, err := s.Store.Transition(c.Context(), ev.ID, domain.ActionUpdateInput, PrincipalFrom(c).UserID,
		func(_ *gorm.DB, e *store.Event) error {
			e.Input, e.InputVersion = raw, e.InputVersion+1
			return nil
		})
	if err != nil {
		return err
	}
	d, err := s.eventResponse(c, out)
	if err != nil {
		return err
	}
	return c.JSON(d)
}

// ── 채점 · 보강 · 구조 설계 · 시뮬레이션 ─────────────────

type scoreRunDTO struct {
	ID            string               `json:"id"`
	EventID       string               `json:"eventId"`
	Kind          string               `json:"kind"`
	InputVersion  int                  `json:"inputVersion"`
	InputHash     string               `json:"inputHash"`
	Stale         bool                 `json:"stale"`
	Reinforcement *score.Reinforcement `json:"reinforcement,omitempty"`
	CreatedBy     *string              `json:"createdBy"`
	CreatedAt     time.Time            `json:"createdAt"`
}

type scoreResponse struct {
	Event      labeledEvent `json:"event"`
	Run        scoreRunDTO  `json:"run"`
	Result     score.Result `json:"result"`
	Source     string       `json:"source"` // rules — 점수는 룰 엔진만 낸다
	Disclosure Disclosure   `json:"disclosure"`
}

type labeledEvent struct {
	ID             string   `json:"id"`
	Code           string   `json:"code"`
	Status         labeled  `json:"status"`
	InputVersion   int      `json:"inputVersion"`
	AllowedActions []string `json:"allowedActions"`
}

func toLabeledEvent(ev *store.Event) labeledEvent {
	in, err := decodeInput(ev)
	actions := eventActions(ev, err == nil && in.IsFestival())
	return labeledEvent{ID: ev.ID, Code: ev.Code, Status: statusLabeled(ev.Status), InputVersion: ev.InputVersion, AllowedActions: actions}
}

// eventActions 는 allowedActions 다 — 지금 상태의 전이 + 상태를 바꾸지 않는 Maker/Checker 단계(api.md §1.7 · §0.15).
func eventActions(ev *store.Event, festival bool) []string {
	actions := []string{}
	for _, a := range domain.AllowedWithSteps(domain.Status(ev.Status), festival) {
		actions = append(actions, string(a))
	}
	return actions
}

func toScoreResponse(ev *store.Event, run *store.ScoreRun) (scoreResponse, error) {
	var res score.Result
	if err := json.Unmarshal(run.Result, &res); err != nil {
		return scoreResponse{}, err
	}
	dto := scoreRunDTO{ID: run.ID, EventID: run.EventID, Kind: run.Kind, InputVersion: run.InputVersion,
		InputHash: run.InputHash, Stale: run.InputVersion != ev.InputVersion, CreatedBy: run.CreatedBy, CreatedAt: run.CreatedAt}
	if len(run.Reinforcement) > 0 && string(run.Reinforcement) != "{}" {
		var r score.Reinforcement
		if err := json.Unmarshal(run.Reinforcement, &r); err == nil {
			dto.Reinforcement = &r
		}
	}
	return scoreResponse{Event: toLabeledEvent(ev), Run: dto, Result: res, Source: "rules", Disclosure: disclosure}, nil
}

// scoreEvent 는 POST /api/v1/events/:id/score — 저장된 입력으로 채점하고 기록을 남긴다(상태 → 채점).
func (s *server) scoreEvent(c fiber.Ctx) error {
	ev, err := s.loadEvent(c)
	if err != nil {
		return err
	}
	actor := PrincipalFrom(c).UserID
	var run *store.ScoreRun
	out, err := s.Store.Transition(c.Context(), ev.ID, domain.ActionScore, actor, func(tx *gorm.DB, e *store.Event) error {
		in, err := decodeInput(e)
		if err != nil {
			return err
		}
		if errs := in.Validate(); errs != nil {
			return validationErr(errs)
		}
		run, err = store.NewScoreRun(e.ID, "base", e.InputVersion, in, nil, score.Score(in), &actor)
		if err != nil {
			return err
		}
		return store.InsertScoreRun(tx, run)
	})
	if err != nil {
		return err
	}
	resp, err := toScoreResponse(out, run)
	if err != nil {
		return err
	}
	return c.JSON(resp)
}

// getScore 는 GET /api/v1/events/:id/score?kind=base|structured — 마지막 채점 기록.
func (s *server) getScore(c fiber.Ctx) error {
	ev, err := s.loadEvent(c)
	if err != nil {
		return err
	}
	kind := c.Query("kind")
	if kind != "" && kind != "base" && kind != "structured" {
		return badRequest("kind 는 base 또는 structured 로 적어 주세요.")
	}
	run, err := s.Store.LatestScoreRun(c.Context(), ev.ID, kind)
	if errors.Is(err, store.ErrNotFound) {
		return errScoreNotFound
	}
	if err != nil {
		return err
	}
	resp, err := toScoreResponse(ev, run)
	if err != nil {
		return err
	}
	return c.JSON(resp)
}

type reinforceResponse struct {
	Event      labeledEvent     `json:"event"`
	Comparison score.Comparison `json:"comparison"`
	Source     string           `json:"source"`
	Disclosure Disclosure       `json:"disclosure"`
}

// readReinforcement 는 보강 토글 · 프리셋 본문을 읽는다. 본문이 비면 예전 종목은 덱 04① 기본 보강, 축제 종목은
// emptyPreset(재채점 비교 = conservative, 구조 설계 = base).
func readReinforcement(c fiber.Ctx, in score.Input, emptyPreset string) (score.Reinforcement, error) {
	var r score.Reinforcement
	if len(strings.TrimSpace(string(c.Body()))) == 0 {
		if in.IsFestival() {
			return score.Reinforcement{Preset: emptyPreset}, nil
		}
		return score.DefaultReinforcement(), nil
	}
	if err := decodeJSON(c, &r); err != nil {
		return r, err
	}
	if r.SubordinatedAmount != nil && (*r.SubordinatedAmount < 0 || *r.SubordinatedAmount > 1_000_000_000_000) {
		return r, validationErr([]score.FieldError{{Field: "subordinatedAmount", Message: "후순위 자기투자는 0원에서 1조 원 사이로 적어 주세요."}})
	}
	if r.Preset != "" {
		if _, ok := score.FindPreset(r.Preset); !ok {
			return r, validationErr([]score.FieldError{{Field: "preset", Message: "프리셋은 base · conservative · optimistic 중 하나로 적어 주세요."}})
		}
		if !in.IsFestival() {
			return r, validationErr([]score.FieldError{{Field: "preset", Message: "프리셋은 축제(덱 v7) 종목에만 쓸 수 있습니다."}})
		}
		if r.HasToggles() {
			return r, validationErr([]score.FieldError{{Field: "preset", Message: "프리셋과 보강 토글을 함께 보낼 수 없습니다."}})
		}
	} else if in.IsFestival() && !r.HasToggles() {
		r.Preset = emptyPreset
	}
	return r, nil
}

// reinforce 는 POST /api/v1/events/:id/score/reinforce — 보강 토글을 적용해 다시 채점한 비교(저장 안 함).
// 본문이 비면 덱 04① 기본 보강(우천 취소보험 + 협찬 선입금 확정).
func (s *server) reinforce(c fiber.Ctx) error {
	ev, err := s.loadEvent(c)
	if err != nil {
		return err
	}
	in, err := decodeInput(ev)
	if err != nil {
		return err
	}
	r, err := readReinforcement(c, in, score.PresetConservative)
	if err != nil {
		return err
	}
	if errs := in.Validate(); errs != nil {
		return validationErr(errs)
	}
	return c.JSON(reinforceResponse{Event: toLabeledEvent(ev), Comparison: score.Reinforce(in, r), Source: "rules", Disclosure: disclosure})
}

// structure 는 POST /api/v1/events/:id/structure — 보강 토글을 입력에 적용해 확정하고 채점 기록(structured)을
// 남긴다(상태 → 구조 설계). 본문이 비면 덱 04① 기본 보강.
func (s *server) structure(c fiber.Ctx) error {
	ev, err := s.loadEvent(c)
	if err != nil {
		return err
	}
	cur, err := decodeInput(ev)
	if err != nil {
		return err
	}
	r, err := readReinforcement(c, cur, score.PresetBase)
	if err != nil {
		return err
	}
	actor := PrincipalFrom(c).UserID
	var run *store.ScoreRun
	out, err := s.Store.Transition(c.Context(), ev.ID, domain.ActionStructure, actor, func(tx *gorm.DB, e *store.Event) error {
		in, err := decodeInput(e)
		if err != nil {
			return err
		}
		next := r.Apply(in).Normalized()
		if errs := next.Validate(); errs != nil {
			return validationErr(errs)
		}
		res := score.Score(next)
		if next.IsFestival() && !res.Gate.Passed {
			return gateFailed(res.Gate, r.Preset) // 발행 게이트(덱 12장) — 이 라인업으로는 발행하지 않는다
		}
		raw, err := json.Marshal(next)
		if err != nil {
			return err
		}
		e.Input, e.InputVersion = raw, e.InputVersion+1
		run, err = store.NewScoreRun(e.ID, "structured", e.InputVersion, next, &r, res, &actor)
		if err != nil {
			return err
		}
		return store.InsertScoreRun(tx, run)
	})
	if err != nil {
		return err
	}
	resp, err := toScoreResponse(out, run)
	if err != nil {
		return err
	}
	return c.JSON(resp)
}

type simulationResponse struct {
	Event        labeledEvent     `json:"event"`
	InputVersion int              `json:"inputVersion"`
	Simulation   score.Simulation `json:"simulation"`
	Disclosure   Disclosure       `json:"disclosure"`
}

// simulation 은 GET /api/v1/events/:id/simulation?stepBp=100 — 판매율 슬라이더용 일괄 계산.
// 투자자 역할은 승인(⑤) 뒤 종목만 받는다 — 승인 전 위험 숫자는 투자자에게 숨긴다(D-24, K23).
func (s *server) simulation(c fiber.Ctx) error {
	ev, err := s.loadEvent(c)
	if err != nil {
		return err
	}
	if p := PrincipalFrom(c); p.Role == domain.RoleInvestor && !domain.InvestmentInfoDisclosed(domain.Status(ev.Status)) {
		return errNotDisclosed
	}
	step := fiber.Query[int](c, "stepBp", 100)
	if step < 10 || step > 2500 {
		return badRequest("stepBp 는 10(0.1%)~2500(25%) 사이로 적어 주세요.")
	}
	at := int64(-1)
	if v := c.Query("at"); v != "" {
		n, err := strconv.ParseInt(v, 10, 64)
		if err != nil || n < 0 || n > score.BpOne {
			return badRequest("at 은 0~10000(bp) 사이로 적어 주세요.")
		}
		at = n
	}
	investor := PrincipalFrom(c).Role == domain.RoleInvestor
	presetCode := c.Query("preset")
	if presetCode != "" && investor {
		return badRequest("투자자는 승인된 입력의 시뮬레이션만 볼 수 있습니다(preset 없이).")
	}
	in, err := decodeInput(ev)
	if err != nil {
		return err
	}
	if errs := in.Validate(); errs != nil {
		return validationErr(errs)
	}
	preset := score.PresetDef{Code: score.PresetBase, Label: "기본"}
	if presetCode != "" {
		p, ok := score.FindPreset(presetCode)
		if !ok {
			return badRequest("preset 은 base · conservative · optimistic 중 하나로 적어 주세요.")
		}
		if !in.IsFestival() {
			return badRequest("preset 은 축제(덱 v7) 종목에만 쓸 수 있습니다.")
		}
		preset = p
		in, _ = p.Apply(in)
	}
	sim := score.SimulateAt(in, int64(step), at)
	if sim.Festival != nil {
		sim.Festival.Preset = score.Labeled{Code: preset.Code, Label: preset.Label}
		if investor {
			sim.Festival.Presets = []score.PresetSummary{}
		}
	}
	return c.JSON(simulationResponse{Event: toLabeledEvent(ev), InputVersion: ev.InputVersion,
		Simulation: sim, Disclosure: disclosure})
}

type presetDTO struct {
	Code        string           `json:"code"`
	Label       string           `json:"label"`
	Description string           `json:"description"`
	Overrides   map[string]int64 `json:"overrides"`
	Capex       int64            `json:"capex"`
	Senior      int64            `json:"senior"`
	Junior      int64            `json:"junior"`
	BreakEven   score.Threshold  `json:"breakEven"`
	LossStart   score.Threshold  `json:"lossStart"`
	Gate        score.Gate       `json:"gate"`
	Score       presetScoreDTO   `json:"score"`
	Base        score.Row        `json:"base"`
}

type presetScoreDTO struct {
	Total   int           `json:"total"`
	Verdict score.Verdict `json:"verdict"`
}

// presets 는 GET /api/v1/events/:id/presets — 기본 · 보수 · 낙관의 게이트 · 점수 · 기준선(저장 안 함, api.md §0.6).
func (s *server) presets(c fiber.Ctx) error {
	ev, err := s.loadEvent(c)
	if err != nil {
		return err
	}
	in, err := decodeInput(ev)
	if err != nil {
		return err
	}
	if !in.IsFestival() {
		e := stateConflict(domain.Status(ev.Status), "presets", "프리셋은 축제(덱 v7) 종목에만 있습니다.")
		if m, ok := e.Details.(map[string]any); ok {
			m["reason"] = "not_festival"
		}
		return e
	}
	if errs := in.Validate(); errs != nil {
		return validationErr(errs)
	}
	out := []presetDTO{}
	for _, p := range score.PresetDefs {
		pin, ov := p.Apply(in)
		res := score.Score(pin)
		overrides := map[string]int64{}
		for _, o := range ov {
			overrides[o.Field] = o.Value
		}
		base := score.RowAt(pin, pin.BaseSellThroughBp)
		base.Markers = append(base.Markers, score.MarkerBase)
		out = append(out, presetDTO{Code: p.Code, Label: p.Label, Description: score.Description(pin), Overrides: overrides,
			Capex: pin.ProjectCost, Senior: pin.Festival.Senior(), Junior: pin.Festival.Junior(),
			BreakEven: res.KeyFigures.BreakEven, LossStart: res.KeyFigures.LossStart, Gate: res.Gate,
			Score: presetScoreDTO{Total: res.Total, Verdict: res.Verdict}, Base: base})
	}
	return c.JSON(fiber.Map{"event": toLabeledEvent(ev), "current": score.PresetBase, "presets": out,
		"source": "rules", "disclosure": disclosure})
}

// scoreCatalog 는 GET /api/v1/score/catalog — 묶음 · 지표 · 만점 · 판정 구간 · 규칙 판.
func (s *server) scoreCatalog(c fiber.Ctx) error {
	return c.JSON(score.Catalog())
}
