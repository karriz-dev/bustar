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
	"github.com/karriz-dev/bustar/backend/internal/filing"
	"github.com/karriz-dev/bustar/backend/internal/score"
	"github.com/karriz-dev/bustar/backend/internal/store"
)

// ── T08 증권신고서 목차 · 누락 점검(api.md §6.5) ─────────

type filingDTO struct {
	Version    int              `json:"version"`
	ScoreRunID string           `json:"scoreRunId"`
	CreatedAt  time.Time        `json:"createdAt"`
	CreatedBy  *string          `json:"createdBy"`
	Facts      filing.Facts     `json:"facts"`
	Sections   []filing.Section `json:"sections"`
	Checks     []filing.Check   `json:"checks"`
	Summary    filing.Summary   `json:"summary"`
}

type filingResponse struct {
	Event      labeledEvent `json:"event"`
	Filing     filingDTO    `json:"filing"`
	Agent      agent.Meta   `json:"agent"`
	Disclosure Disclosure   `json:"disclosure"`
}

type filingRequest struct {
	Facts *filing.Facts `json:"facts"`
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
	return f, err
}

func filingInfo(ev *store.Event) filing.EventInfo {
	return filing.EventInfo{Code: ev.Code, Name: ev.Name, VenueName: ev.VenueName, LiquidationOn: deref(dateStr(ev.LiquidationOn))}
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
		facts = facts.Merge(*req.Facts)
	}
	rules := filing.Evaluate(in, res.KeyFigures, facts)
	fi := agent.FilingInput{Event: eventFacts(ev), Facts: agent.InputFacts(in), Input: in, KeyFigures: res.KeyFigures,
		Info: filingInfo(ev), Filing: facts, Rules: rules}
	out, meta, lim, err := agent.FilingDraft(c.Context(), s.Agent, caller(c), fi)
	if err != nil {
		return err
	}
	secs := composeSections(rules, out, filing.KeyRiskLine(in, res.KeyFigures))
	dto := filingDTO{ScoreRunID: run.ID, Facts: facts, Sections: secs, Checks: rules.Checks, Summary: rules.Summary}
	c.Set(fiber.HeaderCacheControl, "no-store")
	if lim != nil { // 하루 상한(설정했을 때만) — 기록하지 않고 대체 응답을 미리보기로 싣는다
		return aiLimitError(c, lim, filingResponse{Event: toLabeledEvent(ev), Filing: dto, Agent: meta, Disclosure: disclosure})
	}

	factsJSON, _ := json.Marshal(facts)
	secJSON, _ := json.Marshal(secs)
	chkJSON, _ := json.Marshal(rules.Checks)
	sumJSON, _ := json.Marshal(rules.Summary)
	metaJSON, _ := json.Marshal(meta)
	actor := PrincipalFrom(c).UserID
	row := &store.Filing{EventID: ev.ID, ScoreRunID: run.ID, Facts: factsJSON, Sections: secJSON, Checks: chkJSON,
		Summary: sumJSON, Agent: metaJSON, CreatedBy: &actor}
	outEv, err := s.Store.Transition(c.Context(), ev.ID, domain.ActionDraftFiling, actor, func(tx *gorm.DB, e *store.Event) error {
		if e.InputVersion != run.InputVersion { // LLM 을 기다리는 사이 구조 설계가 다시 확정됐다
			return stateConflict(domain.Status(e.Status), string(domain.ActionDraftFiling),
				"초안을 만드는 사이 구조 설계가 바뀌었습니다. 다시 시도해 주세요.")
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
	dto := filingDTO{Version: f.Version, ScoreRunID: f.ScoreRunID, CreatedAt: f.CreatedAt, CreatedBy: f.CreatedBy}
	var meta agent.Meta
	for _, p := range []struct {
		raw store.JSONB
		dst any
	}{{f.Facts, &dto.Facts}, {f.Sections, &dto.Sections}, {f.Checks, &dto.Checks}, {f.Summary, &dto.Summary}, {f.Agent, &meta}} {
		if err := json.Unmarshal(p.raw, p.dst); err != nil {
			return err
		}
	}
	return c.JSON(filingResponse{Event: toLabeledEvent(ev), Filing: dto, Agent: meta, Disclosure: disclosure})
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
