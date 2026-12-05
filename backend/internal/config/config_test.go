package config

import (
	"fmt"
	"strings"
	"testing"
)

// D-20: 하루 상한 자리는 남기고 비었거나 0 · 음수면 상한 없음(0). 숫자를 넣으면 그 값.
func TestAILimitsDefaultUnlimited(t *testing.T) {
	t.Setenv("BUSTAR_JWT_SECRET", strings.Repeat("s", 40))
	cases := []struct {
		v    string
		want int
	}{{"", 0}, {"0", 0}, {"-5", 0}, {"abc", 0}, {"7", 7}, {" 20 ", 20}}
	for _, c := range cases {
		t.Setenv("BUSTAR_AI_USER_DAILY_LIMIT", c.v)
		t.Setenv("BUSTAR_AI_GLOBAL_DAILY_LIMIT", c.v)
		cfg, err := Load()
		if err != nil {
			t.Fatal(err)
		}
		if cfg.AI.UserDaily != c.want || cfg.AI.GlobalDaily != c.want {
			t.Errorf("%q → %d · %d, want %d", c.v, cfg.AI.UserDaily, cfg.AI.GlobalDaily, c.want)
		}
	}
}

// 비밀값(DB 주소 · JWT · API 키 · 게이트웨이 토큰)은 시작 로그 요약에 없다 — 있는지 여부만.
func TestSummaryHasNoSecrets(t *testing.T) {
	secrets := map[string]string{
		"BUSTAR_JWT_SECRET":  "jwt-SECRET-0123456789-0123456789-xyz",
		"DATABASE_URL":       "postgres://u:" + "DBPASS@h/db",
		"ANTHROPIC_API_KEY":  "sk-ant-SECRETKEY",
		"BUSTAR_CHAIN_TOKEN": "CHAINTOKEN0123456789abcdef",
	}
	for k, v := range secrets {
		t.Setenv(k, v)
	}
	cfg, err := Load()
	if err != nil {
		t.Fatal(err)
	}
	out := fmt.Sprintf("%v", cfg.Summary())
	for _, v := range secrets {
		if strings.Contains(out, v) {
			t.Errorf("요약에 비밀값이 있다")
		}
	}
	if !strings.Contains(out, "configured:true") {
		t.Errorf("설정 여부가 없다: %s", out)
	}
	if cfg.ChainToken == "" || cfg.ChainTimeout.Seconds() < 120 {
		t.Errorf("체인 설정 = %v", cfg.ChainTimeout)
	}
}
