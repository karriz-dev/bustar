package promo

import (
	"testing"

	"github.com/karriz-dev/bustar/backend/internal/score"
	"github.com/karriz-dev/bustar/backend/seed"
)

// 덱 04② 준비 문구의 정답: PRM-031 행사 홍보 · PRM-032 반려 · PRM-033 투자 광고(준법 심사).
func TestSeedPromoAnswers(t *testing.T) {
	want := map[string]Category{"PRM-031": EventPromo, "PRM-032": Rejected, "PRM-033": InvestmentAd}
	ps := seed.Promos(seed.EventWave27)
	if len(ps) != 3 {
		t.Fatalf("시드 문구 %d", len(ps))
	}
	for _, p := range ps {
		r := Classify(p.Text, p.Format)
		if r.Category != want[p.Code] {
			t.Errorf("%s %q = %s, want %s (matched %v)", p.Code, p.Text, r.Category, want[p.Code], r.Matched)
		}
		if Reason(r) == "" {
			t.Error("까닭 문장이 비었다")
		}
	}
	if code, label := InvestmentAd.Handling(); code != "compliance_review" || label != "준법 심사" {
		t.Error("투자 광고의 처리 상태는 준법 심사(D-11)")
	}
}

func TestClassifyRules(t *testing.T) {
	cases := map[string]Category{
		"광안리 바다 위 불꽃과 함께하는 이틀, 지금 예매하세요": EventPromo,
		"원금 보장! 안전한 페스티벌 투자":             Rejected,
		"수익률 14.2% 기대되는 페스티벌 청약":         Rejected,
		"페스티벌의 주인이 되어 보세요 — 1만 원부터 청약":   InvestmentAd,
		"확정 수익 드립니다":                     Rejected,
	}
	for text, want := range cases {
		if got := Classify(text, "").Category; got != want {
			t.Errorf("%q = %s, want %s", text, got, want)
		}
	}
	if Stricter(InvestmentAd, EventPromo) != InvestmentAd || Stricter(InvestmentAd, Rejected) != Rejected ||
		Stricter(EventPromo, "bogus") != EventPromo {
		t.Error("Stricter")
	}
}

func TestRequiredNotice(t *testing.T) {
	kf := score.Score(seed.Wave27Input()).KeyFigures
	n := RequiredNotice(InvestmentAd, kf)
	if n != "원금 비보장 · 판매율 37.5% 미만이면 원금 손실(손익분기 65.3%) · 증권신고서(투자설명서)를 확인하세요 · 가상 데이터" {
		t.Errorf("%q", n)
	}
	if RequiredNotice(EventPromo, kf) != "" || RequiredNotice(Rejected, kf) != "" {
		t.Error("투자 광고에만 붙인다")
	}
}
