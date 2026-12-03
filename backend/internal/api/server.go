package api

import (
	"log/slog"
	"time"

	"github.com/gofiber/fiber/v3"
	"github.com/gofiber/fiber/v3/middleware/cors"
	"github.com/gofiber/fiber/v3/middleware/helmet"
	"github.com/gofiber/fiber/v3/middleware/limiter"
	recoverer "github.com/gofiber/fiber/v3/middleware/recover"
	"github.com/gofiber/fiber/v3/middleware/requestid"

	"github.com/karriz-dev/bustar/backend/internal/agent"
	"github.com/karriz-dev/bustar/backend/internal/config"
	"github.com/karriz-dev/bustar/backend/internal/domain"
	"github.com/karriz-dev/bustar/backend/internal/store"
)

// Deps 는 처리기가 쓰는 것들이다.
type Deps struct {
	Config config.Config
	Store  *store.Store
	Agent  *agent.Service // STAR Agent(LLM). nil 이면 키 없는 서비스로 만든다
	Log    *slog.Logger
	// DemoPasswordHash 는 데모 계정 공통 비밀번호의 해시다(리셋 때 다시 넣는다).
	DemoPasswordHash string
	Started          time.Time
}

type server struct {
	Deps
	dummyHash []byte // 없는 계정에도 비밀번호 비교 시간을 같게
}

// New 는 Fiber 앱을 만든다. 미들웨어 순서: requestid → (접근 로그) → recover → helmet → cors →
// limiter(로그인 · 공개 읽기 · AI, 키는 clientIP) → 인증 → 역할.
func New(d Deps) *fiber.App {
	if d.Agent == nil {
		d.Agent = agent.New(agent.Config{Model: d.Config.AnthropicModel, UserDaily: d.Config.AI.UserDaily,
			GlobalDaily: d.Config.AI.GlobalDaily}, nil, d.Store.AgentStore(), d.Log)
	}
	s := &server{Deps: d, dummyHash: mustHash("bustar-timing-equalizer")}
	eh := errorHandler(d.Log)
	app := fiber.New(fiber.Config{
		AppName:      "bustar-api",
		ErrorHandler: eh,
		BodyLimit:    1 << 20,
		ReadTimeout:  15 * time.Second,
		WriteTimeout: 30 * time.Second, // 처리기가 끝난 뒤 쓰기에만 걸린다(LLM 대기는 agent 의 시간 제한)
		IdleTimeout:  60 * time.Second,
		// 프록시 뒤 실제 IP(clientIP): 믿는 프록시에서 온 요청만 X-Forwarded-For 를 오른쪽부터 읽는다.
		TrustProxy:         true,
		TrustProxyConfig:   fiber.TrustProxyConfig{Proxies: d.Config.TrustedProxies},
		ProxyHeader:        fiber.HeaderXForwardedFor,
		EnableIPValidation: true,
	})

	app.Use(requestid.New())
	app.Use(accessLog(d.Log, eh))
	app.Use(recoverer.New(recoverer.Config{
		EnableStackTrace: true,
		StackTraceHandler: func(c fiber.Ctx, e any) {
			d.Log.Error("panic", "requestId", requestid.FromContext(c), "path", c.Path(), "panic", e)
		},
	}))
	app.Use(helmet.New())
	app.Use(cors.New(cors.Config{
		AllowOrigins:  d.Config.CORSOrigins,
		AllowMethods:  []string{fiber.MethodGet, fiber.MethodPost, fiber.MethodPut, fiber.MethodPatch, fiber.MethodDelete, fiber.MethodOptions},
		AllowHeaders:  []string{fiber.HeaderAuthorization, fiber.HeaderContentType, "Idempotency-Key", fiber.HeaderXRequestID},
		ExposeHeaders: []string{fiber.HeaderXRequestID, fiber.HeaderRetryAfter},
		MaxAge:        600,
	}))

	perIP := func(prefix string, max int) fiber.Handler {
		return limiter.New(limiter.Config{
			Max:          max,
			Expiration:   time.Minute,
			KeyGenerator: func(c fiber.Ctx) string { return prefix + ":" + clientIP(c) },
			LimitReached: func(fiber.Ctx) error { return errRateLimited },
		})
	}
	loginLimit := perIP("login", d.Config.LoginPerMinute)
	publicLimit := perIP("public", d.Config.PublicPerMinute)
	aiLimit := perIP("ai", max(d.Config.AI.IPPerMinute, 1))
	authn := s.authenticate()
	all := []domain.Role{domain.RoleOperator, domain.RoleIssuer, domain.RoleBroker, domain.RoleTrustee, domain.RoleInvestor}
	console := []domain.Role{domain.RoleOperator, domain.RoleIssuer, domain.RoleBroker, domain.RoleTrustee}

	v1 := app.Group("/api/v1")
	v1.Get("/health", s.health)

	v1.Post("/auth/login", loginLimit, s.login)
	v1.Get("/auth/demo-accounts", s.demoAccounts)
	v1.Post("/auth/logout", authn, s.logout)
	v1.Get("/auth/me", authn, s.me)

	v1.Get("/score/catalog", authn, requireRoles(all...), s.scoreCatalog)

	v1.Get("/events", authn, requireRoles(all...), s.listEvents)
	v1.Post("/events", authn, requireRoles(domain.RoleIssuer, domain.RoleOperator), s.createEvent)
	v1.Get("/events/:id", authn, requireRoles(all...), s.getEvent)
	v1.Put("/events/:id/input", authn, requireRoles(domain.RolesFor(domain.ActionUpdateInput)...), s.updateInput)
	v1.Post("/events/:id/score", authn, requireRoles(domain.RolesFor(domain.ActionScore)...), s.scoreEvent)
	v1.Get("/events/:id/score", authn, requireRoles(console...), s.getScore)
	v1.Post("/events/:id/score/reinforce", authn, requireRoles(console...), s.reinforce)
	v1.Post("/events/:id/structure", authn, requireRoles(domain.RolesFor(domain.ActionStructure)...), s.structure)
	v1.Get("/events/:id/simulation", authn, requireRoles(all...), s.simulation)

	v1.Post("/admin/demo/reset", authn, requireRoles(domain.RoleOperator), s.demoReset)

	// 공개 읽기(로그인 없음) — 투자자 웹뷰 · 공유 링크. 내부 칸을 뺀 꼴(public.go).
	v1.Get("/public/events", publicLimit, s.publicListEvents)
	v1.Get("/public/events/:code", publicLimit, s.publicGetEvent)

	// STAR Agent(LLM) — 로그인 · 역할 · 횟수 제한 뒤에만. LLM 을 부를 수 있는 주소는 발행사 · 운영자만(K16, D-20).
	v1.Post("/admin/ai/probe", aiLimit, authn, requireRoles(domain.RoleOperator), s.aiProbe)
	v1.Get("/admin/ai/usage", authn, requireRoles(domain.RoleOperator), s.aiUsage)
	return app
}

// accessLog 는 요청 한 줄을 남긴다(경로 · 상태 · 시간 · 요청 번호만 — 쿼리 · 머리 · 본문은 싣지 않는다).
func accessLog(log *slog.Logger, eh fiber.ErrorHandler) fiber.Handler {
	return func(c fiber.Ctx) error {
		start := time.Now()
		err := c.Next()
		if err != nil {
			// 오류 응답을 여기서 만들어 상태 코드를 기록한다(Fiber 로거 미들웨어와 같은 방식).
			if herr := eh(c, err); herr != nil {
				_ = c.SendStatus(fiber.StatusInternalServerError)
			}
		}
		log.Info("http", "requestId", requestid.FromContext(c), "method", c.Method(), "path", c.Path(),
			"status", c.Response().StatusCode(), "ms", time.Since(start).Milliseconds())
		return nil
	}
}
