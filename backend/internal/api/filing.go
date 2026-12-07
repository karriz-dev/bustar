package api

import (
	"bytes"
	"encoding/json"
	"errors"
	"time"

	"github.com/gofiber/fiber/v3"
	"gorm.io/gorm"

	"github.com/karriz-dev/bustar/backend/internal/agent"
	"github.com/karriz-dev/bustar/backend/internal/domain"
	"github.com/karriz-dev/bustar/backend/internal/festival"
	"github.com/karriz-dev/bustar/backend/internal/filing"
	"github.com/karriz-dev/bustar/backend/internal/score"
	"github.com/karriz-dev/bustar/backend/internal/store"
	"github.com/karriz-dev/bustar/backend/seed"
)

// ── T08 증권신고서 목차 · 누락 점검(api.md §6.5) ─────────

type filingDTO struct {
	Version    int                `json:"version"`
	Kind       string             `json:"kind"`      // draft · issuer_original
	KindLabel  string             `json:"kindLabel"` // STAR Agent 초안 · 발행인(SPC) 원안
	ScoreRunID string             `json:"scoreRunId"`
	CreatedAt  time.Time          `json:"createdAt"`
	CreatedBy  *string            `json:"createdBy"`
	Facts      filing.Facts       `json:"facts"`
	Sections   []filing.Section   `json:"sections"`
	Checks     []filing.Check     `json:"checks"`
	Summary    filing.Summary     `json:"summary"`
	Statements []filing.Statement `json:"statements"`
	// Annex 는 가상 발행인 정보 · 재무제표 부록이다(축제 종목, api.md §0.12) — 근거 입력에서 계산(저장 안 함). 예전 종목 null.
	Annex *festival.Annex `json:"annex"`
}

const (
	kindDraft          = "draft"
	kindIssuerOriginal = "issuer_original"
)

func kindLabel(k string) string {
	if k == kindIssuerOriginal {
		return "발행인(SPC) 원안"
	}
	return "STAR Agent 초안"
}

type filingResponse struct {
	Event      labeledEvent `json:"event"`
	Filing     filingDTO    `json:"filing"`
	Agent      agent.Meta   `json:"agent"`
	Disclosure Disclosure   `json:"disclosure"`
}

// filingRequest 의 facts 는 이해상충 기재만 받는다(판매율 가정 · 손실 문구는 STAR 초안이 M1 값으로 쓴다 — 다른 칸은 400).
type filingRequest struct {
	Facts *struct {
		ConflictDisclosed *bool `json:"conflictDisclosed"`
	} `json:"facts"`
}

// structuredRun 은 구조 설계 확정 채점 기록(지금 입력 판)이다 — 신고서의 수치 근거(R1.6).
func (s *server) structuredRun(c fiber.Ctx, ev *store.Event) (*store.ScoreRun, score.Result, error) {
	run, err := s.Store.LatestScoreRun(c.Context(), ev.ID, "structured")
	if errors.Is(err, store.ErrNotFound) || (err == nil && run.InputVersion != ev.InputVersion) {
		return nil, score.Result{}, stateConflict(domain.Status(ev.Status), string(domain.ActionDraftFiling),
			"구조 설계를 먼저 확정해 주세요(신고서 수치는 구조 설계 확정 채점 기록에서 읽습니다).")
	}
	if err != nil {
		return nil, score.Result{}, err
	}
	var res score.Result
	if err := json.Unmarshal(run.Result, &res); err != nil {
		return nil, score.Result{}, err
	}
	return run, res, nil
}

func (s *server) latestFacts(c fiber.Ctx, eventID string) (filing.Facts, error) {
	var f filing.Facts
	prev, err := s.Store.GetFiling(c.Context(), eventID, 0)
	if errors.Is(err, store.ErrNotFound) {
		return f, nil
	}
	if err != nil {
		return f, err
	}
	err = json.Unmarshal(prev.Facts, &f)
	return f.DraftFacts(), err // STAR 초안은 이해상충 기재만 이어받는다(원안의 판매율 가정 · 손실 문구는 정정 대상)
}

// hasFiling 은 종목에 신고서 판이 하나라도 있는가.
func (s *server) hasFiling(c fiber.Ctx, eventID string) (bool, error) {
	_, err := s.Store.GetFiling(c.Context(), eventID, 0)
	if errors.Is(err, store.ErrNotFound) {
		return false, nil
	}
	return err == nil, err
}

// issuerOriginalRow 는 시드 종목의 발행사 원안 판(LLM 없음 — 규칙 문단)이다. 원안이 없는 종목이면 nil.
func issuerOriginalRow(ev *store.Event, in score.Input, run *store.ScoreRun, kf score.KeyFigures) (*store.Filing, error) {
	orig, ok := seed.IssuerFilingOriginal(ev.ID)
	if !ok || !ev.IsSeed {
		return nil, nil
	}
	f := filing.Facts{ConflictDisclosed: &orig.ConflictDisclosed, SalesAssumptionBp: &orig.SalesAssumptionBp,
		LossStartStated: &orig.LossStartStated}
	rules := filing.Evaluate(in, kf, f)
	secs := filing.OriginalSections(filingInfo(ev), in, kf, f)
	meta := agent.Meta{Source: agent.SourceFallback, FallbackReason: "issuer_original", Task: "filing", Model: "rules",
		PromptVersion: "issuer-original-v1", GeneratedAt: time.Now().UTC()}
	var err error
	row := &store.Filing{EventID: ev.ID, ScoreRunID: run.ID, Kind: kindIssuerOriginal, CreatedBy: &seedIssuer}
	for _, p := range []struct {
		dst *store.JSONB
		v   any
	}{{&row.Facts, f}, {&row.Sections, secs}, {&row.Checks, rules.Checks}, {&row.Summary, rules.Summary}, {&row.Agent, meta},
		{&row.Statements, filing.Statements(in, kf, f)}} {
		if *p.dst, err = json.Marshal(p.v); err != nil {
			return nil, err
		}
	}
	return row, nil
}

var seedIssuer = seed.UserIssuer

func filingInfo(ev *store.Event) filing.EventInfo {
	info := filing.EventInfo{Code: ev.Code, Name: ev.Name, VenueName: ev.VenueName, LiquidationOn: deref(dateStr(ev.LiquidationOn))}
	if p := profileOf(ev); p != nil {
		for _, r := range p.RiskCases {
			if r.Kind == "fact" { // 실제 있었던 일만(기상 취소는 실제 사례가 없어 일반 위험 — 신고서 본문 문장에 이미 있음)
				info.RiskNotes = append(info.RiskNotes, r.Text)
			}
		}
	}
	return info
}

// composeSections 는 규칙 평가(상태 · 출처)에 문단을 붙인다. 요약정보 첫 문단은 늘 규칙 문장(손실 시작 판매율).
func composeSections(rules filing.Result, out agent.FilingOutput, keyRisk string) []filing.Section {
	byKey := map[string]agent.FilingSection{}
	for _, s := range out.Sections {
		byKey[s.Key] = s
	}
	secs := make([]filing.Section, 0, len(rules.Sections))
	for _, s := range rules.Sections {
		if s.Status.Code != filing.StatusMissing {
			if got, ok := byKey[s.Key]; ok {
				s.Paragraphs, s.Origin = append([]string{}, got.Paragraphs...), got.Origin
			}
			if s.Key == "summaryRisk" {
				s.Paragraphs = append([]string{keyRisk}, s.Paragraphs...)
			}
		}
		secs = append(secs, s)
	}
	return secs
}

// draftFiling 은 POST /api/v1/events/:id/filing/draft — 목차 8개 + 문단(LLM) + 점검표(규칙)를 새 판으로 기록한다.
// 상태 구조 설계 · 신고서 작성 → 신고서 작성. 본문(선택): {"facts": {"conflictDisclosed": true}} — 빠진 칸은 이전 판 값.
func (s *server) draftFiling(c fiber.Ctx) error {
	ev, err := s.loadEvent(c)
	if err != nil {
		return err
	}
	// LLM 을 부르기 전에 상태부터 본다(승인 뒤 · 구조 설계 전은 409).
	if _, err := domain.Next(domain.Status(ev.Status), domain.ActionDraftFiling); err != nil {
		return err
	}
	var req filingRequest
	if len(bytes.TrimSpace(c.Body())) > 0 {
		if err := decodeJSON(c, &req); err != nil {
			return err
		}
	}
	run, res, err := s.structuredRun(c, ev)
	if err != nil {
		return err
	}
	in, err := decodeInput(ev)
	if err != nil {
		return err
	}
	facts, err := s.latestFacts(c, ev.ID)
	if err != nil {
		return err
	}
	if req.Facts != nil {
		facts = facts.Merge(filing.Facts{ConflictDisclosed: req.Facts.ConflictDisclosed})
	}
	// 시드 종목의 첫 초안: 발행사 원안(v1)을 먼저 남기고 STAR 초안이 그것을 정정한다(정정 diff, T09).
	var original *store.Filing
	if has, err := s.hasFiling(c, ev.ID); err != nil {
		return err
	} else if !has {
		if original, err = issuerOriginalRow(ev, in, run, res.KeyFigures); err != nil {
			return err
		}
	}
	rules := filing.Evaluate(in, res.KeyFigures, facts)
	fi := agent.FilingInput{Event: eventFacts(ev), Facts: agent.InputFacts(in), Input: in, KeyFigures: res.KeyFigures,
		Info: filingInfo(ev), Filing: facts, Rules: rules}
	out, meta, lim, err := agent.FilingDraft(c.Context(), s.Agent, caller(c), fi)
	if err != nil {
		return err
	}
	secs := composeSections(rules, out, filing.KeyRiskLine(in, res.KeyFigures))
	stmts := filing.Statements(in, res.KeyFigures, facts)
	dto := filingDTO{Kind: kindDraft, KindLabel: kindLabel(kindDraft), ScoreRunID: run.ID, Facts: facts, Sections: secs,
		Checks: rules.Checks, Summary: rules.Summary, Statements: stmts, Annex: annexOf(ev, in)}
	c.Set(fiber.HeaderCacheControl, "no-store")
	if lim != nil { // 하루 상한(설정했을 때만) — 기록하지 않고 대체 응답을 미리보기로 싣는다
		return aiLimitError(c, lim, filingResponse{Event: toLabeledEvent(ev), Filing: dto, Agent: meta, Disclosure: disclosure})
	}

	factsJSON, _ := json.Marshal(facts)
	secJSON, _ := json.Marshal(secs)
	chkJSON, _ := json.Marshal(rules.Checks)
	sumJSON, _ := json.Marshal(rules.Summary)
	metaJSON, _ := json.Marshal(meta)
	stmtJSON, _ := json.Marshal(stmts)
	actor := PrincipalFrom(c).UserID
	row := &store.Filing{EventID: ev.ID, ScoreRunID: run.ID, Kind: kindDraft, Facts: factsJSON, Sections: secJSON, Checks: chkJSON,
		Summary: sumJSON, Agent: metaJSON, Statements: stmtJSON, CreatedBy: &actor}
	outEv, err := s.Store.Transition(c.Context(), ev.ID, domain.ActionDraftFiling, actor, func(tx *gorm.DB, e *store.Event) error {
		if e.InputVersion != run.InputVersion { // LLM 을 기다리는 사이 구조 설계가 다시 확정됐다
			return stateConflict(domain.Status(e.Status), string(domain.ActionDraftFiling),
				"초안을 만드는 사이 구조 설계가 바뀌었습니다. 다시 시도해 주세요.")
		}
		if original != nil {
			if err := store.InsertFiling(tx, original); err != nil {
				return err
			}
		}
		return store.InsertFiling(tx, row)
	})
	if err != nil {
		return err
	}
	dto.Version, dto.CreatedAt, dto.CreatedBy = row.Version, row.CreatedAt, row.CreatedBy
	return c.JSON(filingResponse{Event: toLabeledEvent(outEv), Filing: dto, Agent: meta, Disclosure: disclosure})
}

// getFiling 은 GET /api/v1/events/:id/filing?version= — 마지막(또는 지정한) 판. LLM 없음.
func (s *server) getFiling(c fiber.Ctx) error {
	ev, err := s.loadEvent(c)
	if err != nil {
		return err
	}
	version := fiber.Query[int](c, "version", 0)
	if version < 0 {
		return badRequest("version 은 1 이상으로 적어 주세요.")
	}
	f, err := s.Store.GetFiling(c.Context(), ev.ID, version)
	if errors.Is(err, store.ErrNotFound) {
		return errFilingNotFound
	}
	if err != nil {
		return err
	}
	dto, meta, err := toFilingDTO(f)
	if err != nil {
		return err
	}
	if dto.Annex, err = s.filingAnnex(c, ev, f.ScoreRunID); err != nil {
		return err
	}
	return c.JSON(filingResponse{Event: toLabeledEvent(ev), Filing: dto, Agent: meta, Disclosure: disclosure})
}

// annexOf 는 입력(구조 설계 확정 판)으로 신고서 부록을 만든다(축제 종목이 아니면 nil).
func annexOf(ev *store.Event, in score.Input) *festival.Annex {
	return festival.BuildAnnex(profileOf(ev), in, festival.Dates{StartsOn: ev.StartsOn, EndsOn: ev.EndsOn})
}

// filingAnnex 는 신고서 판의 부록이다 — 그 판의 근거 채점 기록이 지금 입력 판의 것일 때만(입력이 바뀐 옛 판은 nil).
func (s *server) filingAnnex(c fiber.Ctx, ev *store.Event, runID string) (*festival.Annex, error) {
	if len(ev.Profile) == 0 {
		return nil, nil
	}
	run, err := s.Store.GetScoreRun(c.Context(), ev.ID, runID)
	if errors.Is(err, store.ErrNotFound) {
		return nil, nil
	}
	if err != nil || run.InputVersion != ev.InputVersion {
		return nil, err
	}
	in, err := decodeInput(ev)
	if err != nil {
		return nil, err
	}
	return annexOf(ev, in), nil
}

func toFilingDTO(f *store.Filing) (filingDTO, agent.Meta, error) {
	kind := f.Kind
	if kind == "" {
		kind = kindDraft
	}
	dto := filingDTO{Version: f.Version, Kind: kind, KindLabel: kindLabel(kind), ScoreRunID: f.ScoreRunID, CreatedAt: f.CreatedAt,
		CreatedBy: f.CreatedBy, Statements: []filing.Statement{}}
	var meta agent.Meta
	for _, p := range []struct {
		raw store.JSONB
		dst any
	}{{f.Facts, &dto.Facts}, {f.Sections, &dto.Sections}, {f.Checks, &dto.Checks}, {f.Summary, &dto.Summary}, {f.Agent, &meta},
		{f.Statements, &dto.Statements}} {
		if len(p.raw) == 0 {
			continue
		}
		if err := json.Unmarshal(p.raw, p.dst); err != nil {
			return dto, meta, err
		}
	}
	if dto.Statements == nil {
		dto.Statements = []filing.Statement{}
	}
	return dto, meta, nil
}

// ── T09 정정 diff(api.md §6.6) ─────────────────────────────

type diffSide struct {
	Version   int            `json:"version"`
	Kind      string         `json:"kind"`
	KindLabel string         `json:"kindLabel"`
	CreatedAt time.Time      `json:"createdAt"`
	Summary   filing.Summary `json:"summary"`
}

type diffBasis struct {
	RunID               string          `json:"runId"`
	Kind                string          `json:"kind"`
	BaseSellThrough     score.Rate      `json:"baseSellThrough"`
	PrevYearSellThrough *score.Rate     `json:"prevYearSellThrough"`
	BreakEven           score.Threshold `json:"breakEven"`
	LossStart           score.Threshold `json:"lossStart"`
}

// filingDiff 는 GET /api/v1/events/:id/filing/diff?from=&to= — 두 판의 기재 사항 줄 · 목차 문단 비교(LLM 없음).
// to 생략 = 마지막 판, from 생략 = to − 1. 85% · 37.5% · 65.3% 는 to 판의 근거 채점 기록(저장된 M1 결과)에서 읽는다.
func (s *server) filingDiff(c fiber.Ctx) error {
	ev, err := s.loadEvent(c)
	if err != nil {
		return err
	}
	from, to := fiber.Query[int](c, "from", 0), fiber.Query[int](c, "to", 0)
	if from < 0 || to < 0 {
		return badRequest("from · to 는 1 이상으로 적어 주세요.")
	}
	tf, err := s.Store.GetFiling(c.Context(), ev.ID, to)
	if errors.Is(err, store.ErrNotFound) {
		return errFilingNotFound
	}
	if err != nil {
		return err
	}
	if from == 0 {
		from = tf.Version - 1
	}
	if from >= tf.Version {
		return badRequest("from 은 to 보다 앞선 판이어야 합니다.")
	}
	if from < 1 {
		return errFilingNotFound
	}
	ff, err := s.Store.GetFiling(c.Context(), ev.ID, from)
	if errors.Is(err, store.ErrNotFound) {
		return errFilingNotFound
	}
	if err != nil {
		return err
	}
	a, _, err := toFilingDTO(ff)
	if err != nil {
		return err
	}
	b, _, err := toFilingDTO(tf)
	if err != nil {
		return err
	}
	run, err := s.Store.GetScoreRun(c.Context(), ev.ID, tf.ScoreRunID)
	if err != nil {
		return err
	}
	var res score.Result
	if err := json.Unmarshal(run.Result, &res); err != nil {
		return err
	}
	in, err := decodeInput(ev)
	if err != nil {
		return err
	}
	basis := diffBasis{RunID: run.ID, Kind: run.Kind, BaseSellThrough: res.KeyFigures.BaseSellThrough,
		BreakEven: res.KeyFigures.BreakEven, LossStart: res.KeyFigures.LossStart}
	if in.PrevYearSellThroughBp > 0 {
		r := score.RateFromBp(in.PrevYearSellThroughBp)
		basis.PrevYearSellThrough = &r
	}
	changes := filing.DiffStatements(a.Statements, b.Statements)
	if changes == nil {
		changes = []filing.Change{}
	}
	secs := filing.DiffSections(a.Sections, b.Sections)
	return c.JSON(fiber.Map{"event": toLabeledEvent(ev),
		"from":  diffSide{Version: a.Version, Kind: a.Kind, KindLabel: a.KindLabel, CreatedAt: a.CreatedAt, Summary: a.Summary},
		"to":    diffSide{Version: b.Version, Kind: b.Kind, KindLabel: b.KindLabel, CreatedAt: b.CreatedAt, Summary: b.Summary},
		"basis": basis, "changes": changes, "sections": secs, "summary": filing.Summarize(changes, secs),
		"disclosure": disclosure})
}

type checksResponse struct {
	Event      labeledEvent     `json:"event"`
	Basis      checksBasis      `json:"basis"`
	Facts      filing.Facts     `json:"facts"`
	Checks     []filing.Check   `json:"checks"`
	Sections   []filing.Section `json:"sections"` // 상태 · 출처만(문단 없음)
	Summary    filing.Summary   `json:"summary"`
	Disclosure Disclosure       `json:"disclosure"`
}

type checksBasis struct {
	RunID        string `json:"runId"`
	Kind         string `json:"kind"`
	InputVersion int    `json:"inputVersion"`
	Stale        bool   `json:"stale"`
}

// filingChecks 는 GET /api/v1/events/:id/filing/checks — 필수 기재 점검표(규칙만, LLM 없음).
// 근거: 구조 설계 확정 기록(없으면 마지막 채점 기록), 기재 사항은 마지막 신고서 판.
func (s *server) filingChecks(c fiber.Ctx) error {
	ev, err := s.loadEvent(c)
	if err != nil {
		return err
	}
	run, err := s.Store.LatestScoreRun(c.Context(), ev.ID, "structured")
	if errors.Is(err, store.ErrNotFound) {
		run, err = s.Store.LatestScoreRun(c.Context(), ev.ID, "")
	}
	if errors.Is(err, store.ErrNotFound) {
		return errScoreNotFound
	}
	if err != nil {
		return err
	}
	var res score.Result
	if err := json.Unmarshal(run.Result, &res); err != nil {
		return err
	}
	in, err := decodeInput(ev)
	if err != nil {
		return err
	}
	facts, err := s.latestFacts(c, ev.ID)
	if err != nil {
		return err
	}
	rules := filing.Evaluate(in, res.KeyFigures, facts)
	return c.JSON(checksResponse{Event: toLabeledEvent(ev),
		Basis: checksBasis{RunID: run.ID, Kind: run.Kind, InputVersion: run.InputVersion, Stale: run.InputVersion != ev.InputVersion},
		Facts: facts, Checks: rules.Checks, Sections: rules.Sections, Summary: rules.Summary, Disclosure: disclosure})
}
