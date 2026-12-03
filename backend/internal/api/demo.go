package api

import (
	"github.com/gofiber/fiber/v3"

	"github.com/karriz-dev/bustar/backend/seed"
)

// demoReset 은 POST /api/v1/admin/demo/reset — 데모 모드에서 운영자만. 종목을 시드 상태로 되돌린다.
// 계정 · 세션은 그대로다. 체인 쪽 상태는 되돌리지 않는다(docs/chain-api.md 와 맞출 일).
func (s *server) demoReset(c fiber.Ctx) error {
	if !s.Config.Demo {
		return errDemoOff
	}
	n, err := s.Store.ResetDemo(c.Context(), s.DemoPasswordHash)
	if err != nil {
		return err
	}
	codes := make([]string, 0, len(seed.Events()))
	for _, e := range seed.Events() {
		codes = append(codes, e.Code)
	}
	s.Log.Info("demo reset", "by", PrincipalFrom(c).Username, "events", n)
	return c.JSON(fiber.Map{"ok": true, "events": codes, "chainReset": false,
		"note": "종목 · 채점 기록을 시드 상태로 되돌렸습니다. 체인(devnet) 상태는 되돌리지 않습니다."})
}
