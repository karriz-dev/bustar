// bustar-api — BUSTAR 백엔드.
//
// 시작 순서: 설정 → DB(뒤에서 연결 · 재시도) → 마이그레이션 → 시드(데모 모드) → 라우터.
// health 가 DB 없이도 답해야 하므로 라우터는 바로 띄우고, DB 준비는 뒤에서 이어 한다.
// DB 가 준비되기 전 DB 를 쓰는 요청은 503 DB_UNAVAILABLE.
package main

import (
	"context"
	"log/slog"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/gofiber/fiber/v3"
	"gorm.io/gorm"

	"github.com/karriz-dev/bustar/backend/internal/agent"
	"github.com/karriz-dev/bustar/backend/internal/api"
	"github.com/karriz-dev/bustar/backend/internal/config"
	"github.com/karriz-dev/bustar/backend/internal/store"
	"github.com/karriz-dev/bustar/backend/migrations"
	"github.com/karriz-dev/bustar/backend/seed"
)

func main() {
	log := slog.New(slog.NewJSONHandler(os.Stdout, &slog.HandlerOptions{Level: slog.LevelInfo}))
	cfg, err := config.Load()
	if err != nil {
		log.Error("config", "error", err.Error())
		os.Exit(1)
	}
	log.Info("starting bustar-api", "config", cfg.Summary())

	pwHash, err := api.HashPassword(cfg.DemoPassword)
	if err != nil {
		log.Error("demo password hash", "error", err.Error())
		os.Exit(1)
	}

	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGINT, syscall.SIGTERM)
	defer stop()

	st := store.New(cfg.DatabaseURL, log)
	go st.Run(ctx, func(ctx context.Context, db *gorm.DB) (int, error) {
		n, err := store.Migrate(ctx, db, migrations.FS)
		if err != nil {
			log.Error("migrate", "kind", store.SafeError(err), "detail", store.SafeDetail(err))
			return n, err
		}
		log.Info("migrate", "applied", n)
		if cfg.Demo {
			inserted, err := store.SeedDemo(ctx, db, pwHash, false, seed.PresetDefault)
			if err != nil {
				return n, err
			}
			log.Info("demo seed", "eventsInserted", inserted)
		}
		return n, nil
	})
	defer st.Close()

	// STAR Agent: 키가 없으면 llm 을 nil 로 둔다(늘 규칙 기반 대체 응답, 시작 로그 ai.configured:false).
	var llm agent.Completer
	if cfg.AnthropicKey != "" {
		llm = agent.NewAnthropic(cfg.AI.BaseURL, cfg.AnthropicKey, cfg.AI.IdleTimeout)
	}
	ag := agent.New(agent.Config{
		Model: cfg.AnthropicModel, Effort: cfg.AI.Effort, UserDaily: cfg.AI.UserDaily, GlobalDaily: cfg.AI.GlobalDaily,
		CallTimeout: cfg.AI.CallTimeout, TotalTimeout: cfg.AI.TotalTimeout, CacheOnly: cfg.AI.CacheOnly,
	}, llm, st.AgentStore(), log)

	app := api.New(api.Deps{Config: cfg, Store: st, Agent: ag, Log: log, DemoPasswordHash: pwHash, Started: time.Now()})

	errCh := make(chan error, 1)
	go func() {
		errCh <- app.Listen(cfg.Addr, fiber.ListenConfig{DisableStartupMessage: true})
	}()
	log.Info("listening", "addr", cfg.Addr)

	select {
	case <-ctx.Done():
	case err := <-errCh:
		if err != nil {
			log.Error("listen", "error", err.Error())
			os.Exit(1)
		}
	}
	shCtx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	if err := app.ShutdownWithContext(shCtx); err != nil {
		log.Error("shutdown", "error", err.Error())
	}
	log.Info("stopped")
}
