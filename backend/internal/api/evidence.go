package api

import (
	"bytes"
	"encoding/json"
	"errors"

	"github.com/gofiber/fiber/v3"

	"github.com/karriz-dev/bustar/backend/internal/agent"
	"github.com/karriz-dev/bustar/backend/internal/score"
	"github.com/karriz-dev/bustar/backend/internal/store"
)

// ── T07 지표별 근거 문장(api.md §6.4) ────────────────────

type sourceDTO struct {
	Field string `json:"field"`
	Label string `json:"label"`
}

type evidenceSentenceDTO struct {
	Text    string      `json:"text"`
	Sources []sourceDTO `json:"sources"`
	Origin  string      `json:"origin"` // llm · rules
}

type evidenceIndicatorDTO struct {
	Key       string                `json:"key"`
	Name      string                `json:"name"`
	Score     int                   `json:"score"`
	Max       int                   `json:"max"`
	Sentences []evidenceSentenceDTO `json:"sentences"`
}

type evidenceResponse struct {
	Event        labeledEvent           `json:"event"`
	RunID        string                 `json:"runId"`
	Kind         string                 `json:"kind"`
	InputVersion int                    `json:"inputVersion"`
	Total        int                    `json:"total"`
	Indicators   []evidenceIndicatorDTO `json:"indicators"`
	Agent        agent.Meta             `json:"agent"`
	Disclosure   Disclosure             `json:"disclosure"`
}

func eventFacts(ev *store.Event) agent.EventFacts {
	return agent.EventFacts{Code: ev.Code, Name: ev.Name, SceneName: sceneNames[ev.Scene], VenueName: ev.VenueName,
		StartsOn: deref(dateStr(ev.StartsOn)), EndsOn: deref(dateStr(ev.EndsOn)), LiquidationOn: deref(dateStr(ev.LiquidationOn)),
		Summary: ev.Summary}
}

func deref(s *string) string {
	if s == nil {
		return ""
	}
	return *s
}

// evidenceBasis 는 근거 문장의 입력을 만든다: 채점 기록(runId 또는 마지막) + 그 기록과 같은 입력이면 입력값.
func (s *server) evidenceBasis(c fiber.Ctx, ev *store.Event, runID string) (agent.EvidenceInput, *store.ScoreRun, score.Result, error) {
	var run *store.ScoreRun
	var err error
	if runID != "" {
		if !uuidRe.MatchString(runID) {
			return agent.EvidenceInput{}, nil, score.Result{}, errScoreNotFound
		}
		run, err = s.Store.GetScoreRun(c.Context(), ev.ID, runID)
	} else {
		run, err = s.Store.LatestScoreRun(c.Context(), ev.ID, "")
	}
	if errors.Is(err, store.ErrNotFound) {
		return agent.EvidenceInput{}, nil, score.Result{}, errScoreNotFound
	}
	if err != nil {
		return agent.EvidenceInput{}, nil, score.Result{}, err
	}
	var res score.Result
	if err := json.Unmarshal(run.Result, &res); err != nil {
		return agent.EvidenceInput{}, nil, score.Result{}, err
	}
	in, err := decodeInput(ev)
	if err != nil {
		return agent.EvidenceInput{}, nil, score.Result{}, err
	}
	ei := agent.EvidenceInput{Event: eventFacts(ev)}
	if store.HashInput(in) == run.InputHash { // 채점 뒤 입력이 바뀌었으면 입력값은 싣지 않는다(채점 항목만 근거)
		ei.Facts = agent.InputFacts(in)
	}
	for _, g := range res.Groups {
		ei.Indicators = append(ei.Indicators, g.Indicators...)
	}
	return ei, run, res, nil
}

func toEvidenceResponse(ev *store.Event, run *store.ScoreRun, res score.Result, out agent.EvidenceOutput, meta agent.Meta) evidenceResponse {
	byKey := map[string]agent.EvidenceIndicator{}
	for _, ind := range out.Indicators {
		byKey[ind.Key] = ind
	}
	in, _ := decodeInput(ev) // 출처 이름만 종목 꼴(축제 · 예전)에 맞춘다 — 읽지 못하면 예전 이름
	r := evidenceResponse{Event: toLabeledEvent(ev), RunID: run.ID, Kind: run.Kind, InputVersion: run.InputVersion,
		Total: res.Total, Agent: meta, Disclosure: disclosure, Indicators: []evidenceIndicatorDTO{}}
	for _, g := range res.Groups {
		for _, ind := range g.Indicators {
			d := evidenceIndicatorDTO{Key: ind.Key, Name: ind.Name, Score: ind.Score, Max: ind.Max, Sentences: []evidenceSentenceDTO{}}
			for _, st := range byKey[ind.Key].Sentences {
				srcs := make([]sourceDTO, 0, len(st.Fields))
				for _, f := range st.Fields {
					srcs = append(srcs, sourceDTO{Field: f, Label: score.FieldLabelFor(in, f)})
				}
				d.Sentences = append(d.Sentences, evidenceSentenceDTO{Text: st.Text, Sources: srcs, Origin: st.Origin})
			}
			r.Indicators = append(r.Indicators, d)
		}
	}
	return r
}

type evidenceRequest struct {
	RunID string `json:"runId"`
}

// createEvidence 는 POST /api/v1/events/:id/score/evidence — 지표별 근거 문장(LLM 을 부를 수 있다).
// 점수는 채점 기록 그대로다.
func (s *server) createEvidence(c fiber.Ctx) error {
	ev, err := s.loadEvent(c)
	if err != nil {
		return err
	}
	var req evidenceRequest
	if len(bytes.TrimSpace(c.Body())) > 0 {
		if err := decodeJSON(c, &req); err != nil {
			return err
		}
	}
	ei, run, res, err := s.evidenceBasis(c, ev, req.RunID)
	if err != nil {
		return err
	}
	out, meta, lim, err := agent.Evidence(c.Context(), s.Agent, caller(c), ei)
	if err != nil {
		return err
	}
	c.Set(fiber.HeaderCacheControl, "no-store")
	body := toEvidenceResponse(ev, run, res, out, meta)
	if lim != nil {
		return aiLimitError(c, lim, body)
	}
	return c.JSON(body)
}

// getEvidence 는 GET /api/v1/events/:id/score/evidence?runId= — 캐시만 읽는다(LLM 을 부르지 않는다).
// 없으면 규칙 문장(agent.source: fallback, fallbackReason: not_generated).
func (s *server) getEvidence(c fiber.Ctx) error {
	ev, err := s.loadEvent(c)
	if err != nil {
		return err
	}
	ei, run, res, err := s.evidenceBasis(c, ev, c.Query("runId"))
	if err != nil {
		return err
	}
	out, meta, err := agent.PeekEvidence(c.Context(), s.Agent, ei)
	if err != nil {
		return err
	}
	c.Set(fiber.HeaderCacheControl, "no-store")
	return c.JSON(toEvidenceResponse(ev, run, res, out, meta))
}
