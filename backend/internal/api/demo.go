package api

import (
	"bytes"
	"errors"

	"github.com/gofiber/fiber/v3"

	"github.com/karriz-dev/bustar/backend/internal/score"
	"github.com/karriz-dev/bustar/backend/internal/store"
	"github.com/karriz-dev/bustar/backend/seed"
)

type resetRequest struct {
	Preset string `json:"preset"`
}

// demoReset 은 POST /api/v1/admin/demo/reset — 데모 모드에서 운영자만. 종목을 시드 상태로 되돌린다.
// 본문(선택): {"preset": "default" | "scored" | "approved"}. 계정 · 세션 · STAR Agent 캐시는 그대로다.
// 체인(devnet)은 되돌리지 않는다 — 종목의 체인 기록 연결이 끊겨 다음 발행이 새 mint 를 만든다(chain-api.md §3.9).
func (s *server) demoReset(c fiber.Ctx) error {
	if !s.Config.Demo {
		return errDemoOff
	}
	var req resetRequest
	if len(bytes.TrimSpace(c.Body())) > 0 {
		if err := decodeJSON(c, &req); err != nil {
			return err
		}
	}
	if req.Preset == "" {
		req.Preset = string(seed.PresetDefault)
	}
	n, err := s.Store.ResetDemo(c.Context(), s.DemoPasswordHash, seed.Preset(req.Preset))
	if errors.Is(err, store.ErrUnknownPreset) {
		return validationErr([]score.FieldError{{Field: "preset", Message: "preset 은 default · scored · approved · subscription 중 하나로 적어 주세요."}})
	}
	if err != nil {
		return err
	}
	events, _ := seed.EventsFor(seed.Preset(req.Preset))
	codes := make([]string, 0, len(events))
	states := make([]labeled, 0, len(events))
	for _, e := range events {
		codes = append(codes, e.Code)
		states = append(states, statusLabeled(string(e.Status)))
	}
	s.Log.Info("demo reset", "by", PrincipalFrom(c).Username, "events", n, "preset", req.Preset)
	return c.JSON(fiber.Map{"ok": true, "preset": req.Preset, "events": codes, "statuses": states, "chainReset": false,
		"note": "종목 · 채점 · 신고서 기록을 시드 상태로 되돌렸습니다. 체인(devnet) 상태는 되돌리지 않습니다 — 다음 발행은 새 mint 를 만듭니다."})
}
