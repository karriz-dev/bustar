// Package config 는 환경변수를 읽는다. 비밀값은 출력 · 로그에 싣지 않는다(String 은 가린다).
package config

import (
	"errors"
	"fmt"
	"net/netip"
	"os"
	"strconv"
	"strings"
	"time"
)

// Config 는 bustar-api 의 설정이다.
type Config struct {
	Addr           string        // 듣는 주소(기본 :8080)
	DatabaseURL    string        // 비밀 — 출력 금지
	JWTSecret      []byte        // 비밀 — 출력 금지
	TokenTTL       time.Duration // 토큰 유효 시간
	Demo           bool          // BUSTAR_DEMO=1 이면 시드 · 리셋 사용
	DemoPassword   string        // 데모 계정 비밀번호(공개 값으로 본다)
	AnthropicKey   string        // 비밀 — 출력 금지
	AnthropicModel string
	ChainURL       string
	ChainToken     string        // 비밀 — 출력 금지(게이트웨이 내부 토큰, Authorization: Bearer)
	ChainTimeout   time.Duration // 게이트웨이 HTTP 한 번의 시간 제한(chain-api.md §3.1: 120초 이상)
	ChainBudget    time.Duration // 한 HTTP 요청 안의 체인 대기 총합(재시도 포함) — Cloudflare 엣지 125초 아래로
	CORSOrigins    []string
	LoginPerMinute int
	Version        string

	// TrustedProxies 는 실제 IP 머리(CF-Connecting-IP · X-Forwarded-For)를 믿을 직전 상대(IP · CIDR)다.
	// 여기 없는 곳에서 온 요청은 머리를 무시하고 TCP 상대 주소를 쓴다.
	TrustedProxies  []string
	PublicPerMinute int // 공개 읽기(로그인 없음) IP 당 분당 횟수

	AI AIConfig

	Investor InvestorConfig

	Stream StreamConfig
}

// StreamConfig 는 실시간 스트림(SSE — /me/stream · /admin/stream, api.md §5.8) 설정이다. 0 이면 기본값.
type StreamConfig struct {
	PerUser   int           // 계정당 동시 연결(기본 5) — Google 계정
	PerDemo   int           // 공개 데모 계정(시드 계정 — 여럿이 같이 씀)당 동시 연결(기본 50)
	Total     int           // 전체 동시 연결(기본 500 — 두 종류 합)
	Ping      time.Duration // 주석 줄 간격(기본 20초 — Cloudflare 125초 · nginx 180초보다 짧게)
	Lifetime  time.Duration // 연결 수명(기본 15분 — 끝나면 event: bye, 클라이언트가 Last-Event-ID 로 다시 붙음)
	Buffer    int           // 구독자마다 메시지 버퍼(기본 64 — 차면 끊는다)
	PerMinute int           // 연결 시도 IP 당 분당(기본 120 — 다시 붙기 폭주 막기, 행사장 NAT 고려해 넉넉히)
}

// InvestorConfig 는 투자자 M4(D-30) 설정이다 — Google 로그인 · 수탁 지갑 · 공개 데모의 상한(SOL 이 빠지지 않게).
type InvestorConfig struct {
	GoogleClientID      string // 공개 값(Google OAuth 클라이언트 ID). 비면 Google 로그인 꺼짐
	GoogleJWKSURL       string // Google 공개키(JWKS) 주소 — 시험에서 바꾼다
	SignupPerMinute     int    // /auth/google IP 당 분당
	SignupDailyLimit    int    // 하루(KST) 새 Google 계정 상한(0 = 없음)
	WalletDailyLimit    int    // 하루(KST) 수탁 지갑 생성 상한(게이트웨이와 같게 0 = 만들지 않음)
	BookingPerMinute    int    // /public/bookings IP 당 분당
	UserTransferDaily   int    // 계정당 하루 /me/transfers 상한(0 = 없음)
	GlobalTransferDaily int    // 전체 하루 /me/transfers 상한(0 = 없음)
	ShareBaseURL        string // 공유 링크 앞부분(투자자 앱 주소)
}

// AIConfig 는 STAR Agent(Claude) 설정이다. 키는 Config.AnthropicKey.
type AIConfig struct {
	BaseURL      string        // 기본 https://api.anthropic.com (시험에서 바꾼다)
	Effort       string        // output_config.effort 기본값: low · medium · high
	UserDaily    int           // 계정당 하루(KST) 실제 호출(재시도 포함) 상한. 0 = 상한 없음(D-20)
	GlobalDaily  int           // 전체 하루(KST) 실제 호출 상한. 0 = 상한 없음(D-20)
	IPPerMinute  int           // AI 주소 IP 당 분당 요청(인증 앞 거름)
	CallTimeout  time.Duration // 시도 한 번의 시간 제한
	TotalTimeout time.Duration // 재시도 포함 요청 하나의 시간 제한
	IdleTimeout  time.Duration // 스트림에서 다음 이벤트를 기다리는 시간
	CacheOnly    bool          // true 면 실제 호출 없이 캐시 · 대체 응답만(데모 당일 고정용)
}

// 기본값.
const (
	DefaultDemoPassword = "bustar-demo-2026"
	// DefaultModel 은 D-20 "최신 Claude 하나로 시작". 2026-12-03 Anthropic 모델 개요에서 확인:
	// Claude Sonnet 5.5(claude-sonnet-5-5) — "속도와 지능의 균형", 지연 Fast.
	DefaultModel      = "claude-sonnet-5-5"
	minJWTSecretBytes = 32
)

// Load 는 환경변수에서 설정을 읽는다. JWT 서명 열쇠가 없거나 짧으면 오류다.
func Load() (Config, error) {
	c := Config{
		Addr:            env("BUSTAR_ADDR", ":8080"),
		DatabaseURL:     os.Getenv("DATABASE_URL"),
		TokenTTL:        durationEnv("BUSTAR_TOKEN_TTL", 12*time.Hour),
		Demo:            boolEnv("BUSTAR_DEMO", false),
		DemoPassword:    env("BUSTAR_DEMO_PASSWORD", DefaultDemoPassword),
		AnthropicKey:    strings.TrimSpace(os.Getenv("ANTHROPIC_API_KEY")),
		AnthropicModel:  env("BUSTAR_AI_MODEL", DefaultModel),
		ChainURL:        env("BUSTAR_CHAIN_URL", "http://bustar-chain:8090"),
		ChainToken:      strings.TrimSpace(os.Getenv("BUSTAR_CHAIN_TOKEN")),
		ChainTimeout:    durationEnv("BUSTAR_CHAIN_TIMEOUT", 150*time.Second),
		ChainBudget:     durationEnv("BUSTAR_CHAIN_REQUEST_BUDGET", 100*time.Second),
		CORSOrigins:     listEnv("BUSTAR_CORS_ORIGINS", []string{"http://localhost:3061", "http://localhost:3062", "https://bustar.carl-lee.dev", "https://bustar-admin.carl-lee.dev"}),
		LoginPerMinute:  intEnv("BUSTAR_LOGIN_PER_MINUTE", 20),
		Version:         env("BUSTAR_VERSION", "dev"),
		TrustedProxies:  listEnv("BUSTAR_TRUSTED_PROXIES", []string{"127.0.0.0/8", "::1/128"}),
		PublicPerMinute: intEnv("BUSTAR_PUBLIC_PER_MINUTE", 300),
		Investor: InvestorConfig{
			GoogleClientID:      strings.TrimSpace(os.Getenv("GOOGLE_CLIENT_ID")),
			GoogleJWKSURL:       env("BUSTAR_GOOGLE_JWKS_URL", "https://www.googleapis.com/oauth2/v3/certs"),
			SignupPerMinute:     intEnv("BUSTAR_SIGNUP_PER_MINUTE", 10),
			SignupDailyLimit:    capEnv("BUSTAR_SIGNUP_DAILY_LIMIT", 200),
			WalletDailyLimit:    capEnv("BUSTAR_WALLET_DAILY_LIMIT", 30),
			BookingPerMinute:    intEnv("BUSTAR_BOOKING_PER_MINUTE", 20),
			UserTransferDaily:   capEnv("BUSTAR_USER_TRANSFER_DAILY_LIMIT", 20),
			GlobalTransferDaily: capEnv("BUSTAR_TRANSFER_DAILY_LIMIT", 300),
			ShareBaseURL:        strings.TrimRight(env("BUSTAR_SHARE_BASE_URL", "https://bustar.carl-lee.dev"), "/"),
		},
		Stream: StreamConfig{
			PerUser:   intEnv("BUSTAR_STREAM_PER_USER", 5),
			PerDemo:   intEnv("BUSTAR_STREAM_PER_DEMO_USER", 50),
			Total:     intEnv("BUSTAR_STREAM_TOTAL", 500),
			Ping:      durationEnv("BUSTAR_STREAM_PING", 20*time.Second),
			Lifetime:  durationEnv("BUSTAR_STREAM_LIFETIME", 15*time.Minute),
			Buffer:    intEnv("BUSTAR_STREAM_BUFFER", 64),
			PerMinute: intEnv("BUSTAR_STREAM_PER_MINUTE", 120),
		},
		AI: AIConfig{
			BaseURL:      env("BUSTAR_AI_BASE_URL", "https://api.anthropic.com"),
			Effort:       env("BUSTAR_AI_EFFORT", "low"),
			UserDaily:    limitEnv("BUSTAR_AI_USER_DAILY_LIMIT"),
			GlobalDaily:  limitEnv("BUSTAR_AI_GLOBAL_DAILY_LIMIT"),
			IPPerMinute:  intEnv("BUSTAR_AI_PER_MINUTE", 30),
			CallTimeout:  durationEnv("BUSTAR_AI_CALL_TIMEOUT", 40*time.Second),
			TotalTimeout: durationEnv("BUSTAR_AI_TOTAL_TIMEOUT", 75*time.Second),
			IdleTimeout:  durationEnv("BUSTAR_AI_IDLE_TIMEOUT", 20*time.Second),
			CacheOnly:    boolEnv("BUSTAR_AI_CACHE_ONLY", false),
		},
	}
	switch c.AI.Effort {
	case "low", "medium", "high":
	default:
		return c, fmt.Errorf("BUSTAR_AI_EFFORT 는 low · medium · high 중 하나여야 합니다")
	}
	for _, p := range c.TrustedProxies {
		if err := validProxy(p); err != nil {
			return c, err
		}
	}
	secret := os.Getenv("BUSTAR_JWT_SECRET")
	if len(secret) < minJWTSecretBytes {
		return c, errors.New("BUSTAR_JWT_SECRET 가 없거나 32바이트보다 짧습니다")
	}
	c.JWTSecret = []byte(secret)
	return c, nil
}

func validProxy(p string) error {
	if strings.Contains(p, "/") {
		if _, err := netip.ParsePrefix(p); err != nil {
			return fmt.Errorf("BUSTAR_TRUSTED_PROXIES 의 %q 는 CIDR 이 아닙니다", p)
		}
		return nil
	}
	if _, err := netip.ParseAddr(p); err != nil {
		return fmt.Errorf("BUSTAR_TRUSTED_PROXIES 의 %q 는 IP 가 아닙니다", p)
	}
	return nil
}

// Summary 는 로그에 남겨도 되는 값만 돌려준다(비밀값은 있는지 여부만).
func (c Config) Summary() map[string]any {
	return map[string]any{
		"addr":     c.Addr,
		"demo":     c.Demo,
		"tokenTTL": c.TokenTTL.String(),
		"database": map[string]bool{"configured": c.DatabaseURL != ""},
		"ai": map[string]any{
			"configured": c.AnthropicKey != "", "model": c.AnthropicModel, "effort": c.AI.Effort,
			"userDaily": c.AI.UserDaily, "globalDaily": c.AI.GlobalDaily, "cacheOnly": c.AI.CacheOnly,
			"callTimeout": c.AI.CallTimeout.String(), "totalTimeout": c.AI.TotalTimeout.String(),
		},
		"chain": map[string]any{"url": c.ChainURL, "configured": c.ChainToken != "", "timeout": c.ChainTimeout.String(),
			"requestBudget": c.ChainBudget.String()},
		"investor": map[string]any{
			"google": c.Investor.GoogleClientID != "", "signupDaily": c.Investor.SignupDailyLimit,
			"walletDaily": c.Investor.WalletDailyLimit, "userTransferDaily": c.Investor.UserTransferDaily,
			"transferDaily": c.Investor.GlobalTransferDaily,
		},
		"stream": map[string]any{"perUser": c.Stream.PerUser, "perDemoUser": c.Stream.PerDemo, "total": c.Stream.Total, "ping": c.Stream.Ping.String(),
			"lifetime": c.Stream.Lifetime.String(), "perMinute": c.Stream.PerMinute},
		"corsOrigins":     c.CORSOrigins,
		"loginPerMinute":  c.LoginPerMinute,
		"publicPerMinute": c.PublicPerMinute,
		"trustedProxies":  c.TrustedProxies,
		"version":         c.Version,
	}
}

func env(k, def string) string {
	if v := strings.TrimSpace(os.Getenv(k)); v != "" {
		return v
	}
	return def
}

func boolEnv(k string, def bool) bool {
	v := strings.TrimSpace(os.Getenv(k))
	if v == "" {
		return def
	}
	b, err := strconv.ParseBool(v)
	if err != nil {
		return def
	}
	return b
}

func intEnv(k string, def int) int {
	v, err := strconv.Atoi(strings.TrimSpace(os.Getenv(k)))
	if err != nil || v <= 0 {
		return def
	}
	return v
}

// limitEnv 는 하루 상한을 읽는다. 비었거나 0 · 음수 · 숫자가 아니면 0 = 상한 없음(D-20, 2026-12-05 사용자).
// 다시 걸려면 양수만 넣는다.
func limitEnv(k string) int {
	v, err := strconv.Atoi(strings.TrimSpace(os.Getenv(k)))
	if err != nil || v <= 0 {
		return 0
	}
	return v
}

// capEnv 는 하루 상한을 읽는다. 비었거나 숫자가 아니면 def, "0" 이면 0 = 상한 없음.
func capEnv(k string, def int) int {
	v := strings.TrimSpace(os.Getenv(k))
	if v == "" {
		return def
	}
	n, err := strconv.Atoi(v)
	if err != nil || n < 0 {
		return def
	}
	return n
}

func durationEnv(k string, def time.Duration) time.Duration {
	d, err := time.ParseDuration(strings.TrimSpace(os.Getenv(k)))
	if err != nil || d <= 0 {
		return def
	}
	return d
}

func listEnv(k string, def []string) []string {
	v := strings.TrimSpace(os.Getenv(k))
	if v == "" {
		return def
	}
	var out []string
	for _, p := range strings.Split(v, ",") {
		if p = strings.TrimSpace(p); p != "" {
			out = append(out, p)
		}
	}
	return out
}
