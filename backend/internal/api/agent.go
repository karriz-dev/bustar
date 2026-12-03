package api

import (
	"bytes"
	"net/http"
	"strconv"
	"time"

	"github.com/gofiber/fiber/v3"
	"github.com/gofiber/fiber/v3/middleware/requestid"

	"github.com/karriz-dev/bustar/backend/internal/agent"
	"github.com/karriz-dev/bustar/backend/seed"
)

// aiLimitError 는 하루 상한에 닿았을 때의 429 다. 오류 꼴(§1.5)을 지키고, 대체 응답 본문은 details.fallback 에 싣는다.
func aiLimitError(c fiber.Ctx, lim *agent.Limit, fallback any) error {
	if secs := int(time.Until(lim.ResetAt).Seconds()); secs > 0 {
		c.Set(fiber.HeaderRetryAfter, strconv.Itoa(secs))
	}
	msg := "오늘 이 계정의 STAR Agent 호출 한도에 닿았습니다. 규칙 기반 대체 응답을 보여 줍니다."
	if lim.Scope == "global" {
		msg = "오늘 STAR Agent 전체 호출 한도에 닿았습니다. 규칙 기반 대체 응답을 보여 줍니다."
	}
	return &Error{Status: http.StatusTooManyRequests, Code: "AI_LIMIT_REACHED", Message: msg,
		Details: map[string]any{"scope": lim.Scope, "limit": lim.Limit, "used": lim.Used, "resetAt": lim.ResetAt,
			"fallback": fallback}}
}

func caller(c fiber.Ctx) agent.Caller {
	return agent.Caller{UserID: PrincipalFrom(c).UserID, RequestID: requestid.FromContext(c)}
}

type probeRequest struct {
	EventID string `json:"eventId"`
}

type probeResponse struct {
	Event      eventRef          `json:"event"`
	Output     agent.ProbeOutput `json:"output"`
	Agent      agent.Meta        `json:"agent"`
	Disclosure Disclosure        `json:"disclosure"`
}

type eventRef struct {
	ID   string `json:"id"`
	Code string `json:"code"`
}

var sceneNames = map[string]string{"FESTIVAL": "축제", "STAGE": "공연", "POP_UP": "팝업"}

// aiProbe 는 POST /api/v1/admin/ai/probe — STAR Agent 연결 확인(운영자). 행사 소개를 한 문장으로 줄인다.
// 본문(선택): {"eventId": "..."} — 없으면 WAVE-27.
func (s *server) aiProbe(c fiber.Ctx) error {
	var req probeRequest
	if len(bytes.TrimSpace(c.Body())) > 0 {
		if err := decodeJSON(c, &req); err != nil {
			return err
		}
	}
	if req.EventID == "" {
		req.EventID = seed.EventWave27
	}
	if !uuidRe.MatchString(req.EventID) {
		return errEventNotFound
	}
	ev, err := s.loadEventByID(c, req.EventID)
	if err != nil {
		return err
	}
	out, meta, lim, err := agent.Probe(c.Context(), s.Agent, caller(c), agent.ProbeInput{
		Code: ev.Code, Name: ev.Name, SceneName: sceneNames[ev.Scene], VenueName: ev.VenueName, Summary: ev.Summary,
	})
	if err != nil {
		return err
	}
	c.Set(fiber.HeaderCacheControl, "no-store")
	body := probeResponse{Event: eventRef{ID: ev.ID, Code: ev.Code}, Output: out, Agent: meta, Disclosure: disclosure}
	if lim != nil {
		return aiLimitError(c, lim, body)
	}
	return c.JSON(body)
}

// aiUsage 는 GET /api/v1/admin/ai/usage — 오늘(KST) STAR Agent 사용량 · 상한(운영자).
func (s *server) aiUsage(c fiber.Ctx) error {
	day := agent.DayStart(time.Now())
	rows, cacheEntries, err := s.Store.AIUsageSince(c.Context(), day.UTC())
	if err != nil {
		return err
	}
	var tot struct {
		Requests     int   `json:"requests"`
		Attempts     int   `json:"attempts"`
		Live         int   `json:"live"`
		Cache        int   `json:"cache"`
		Fallback     int   `json:"fallback"`
		InputTokens  int64 `json:"inputTokens"`
		OutputTokens int64 `json:"outputTokens"`
	}
	for _, r := range rows {
		tot.Requests += r.Requests
		tot.Attempts += r.Attempts
		tot.Live += r.Live
		tot.Cache += r.Cache
		tot.Fallback += r.Fallback
		tot.InputTokens += r.InputTokens
		tot.OutputTokens += r.OutputTokens
	}
	userDaily, globalDaily := s.Agent.Limits()
	c.Set(fiber.HeaderCacheControl, "no-store")
	return c.JSON(fiber.Map{
		"day": day.Format(time.DateOnly), "dayStartsAt": day.UTC(), "resetAt": day.Add(24 * time.Hour).UTC(),
		"configured": s.Agent.Configured(), "model": s.Agent.Model(), "cacheOnly": s.Agent.CacheOnly(),
		"limits":       fiber.Map{"userDaily": userDaily, "globalDaily": globalDaily},
		"totals":       tot,
		"byUser":       rows,
		"cacheEntries": cacheEntries,
	})
}
