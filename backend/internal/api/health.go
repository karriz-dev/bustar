package api

import (
	"time"

	"github.com/gofiber/fiber/v3"

	"github.com/karriz-dev/bustar/backend/internal/score"
)

type healthDB struct {
	Status            string `json:"status"` // up · down · unconfigured
	LatencyMs         *int64 `json:"latencyMs"`
	MigrationsApplied int    `json:"migrationsApplied"`
	LastError         string `json:"lastError,omitempty"` // 분류만(network · timeout · auth …)
}

type healthResponse struct {
	Status        string    `json:"status"` // ok · degraded
	Service       string    `json:"service"`
	Version       string    `json:"version"`
	Time          time.Time `json:"time"`
	UptimeSeconds int64     `json:"uptimeSeconds"`
	Demo          bool      `json:"demo"`
	DB            healthDB  `json:"db"`
	AI            struct {
		Configured bool   `json:"configured"`
		Model      string `json:"model"`
		CacheOnly  bool   `json:"cacheOnly"`
	} `json:"ai"`
	RulesVersion string `json:"rulesVersion"`
}

// health 는 GET /api/v1/health — 인증 없이, DB 가 없어도 200 으로 답하고 DB 상태를 싣는다.
func (s *server) health(c fiber.Ctx) error {
	info := s.Store.Info()
	r := healthResponse{
		Status: "ok", Service: "bustar-api", Version: s.Config.Version, Time: time.Now().UTC(),
		UptimeSeconds: int64(time.Since(s.Started).Seconds()), Demo: s.Config.Demo, RulesVersion: score.RulesVersion,
	}
	r.AI.Configured, r.AI.Model, r.AI.CacheOnly = s.Agent.Configured(), s.Agent.Model(), s.Agent.CacheOnly()
	r.DB.MigrationsApplied = info.MigrationsApplied
	switch {
	case !info.Configured:
		r.DB.Status = "unconfigured"
	case !info.Ready:
		r.DB.Status, r.DB.LastError = "down", info.LastError
	default:
		if lat, err := s.Store.Ping(c.Context()); err != nil {
			r.DB.Status = "down"
		} else {
			ms := lat.Milliseconds()
			r.DB.Status, r.DB.LatencyMs = "up", &ms
		}
	}
	if r.DB.Status != "up" {
		r.Status = "degraded"
	}
	c.Set(fiber.HeaderCacheControl, "no-store")
	return c.JSON(r)
}
