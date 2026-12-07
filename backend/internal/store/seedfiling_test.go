package store

import (
	"strings"
	"testing"
	"time"

	"github.com/karriz-dev/bustar/backend/internal/filing"
	"github.com/karriz-dev/bustar/backend/internal/promo"
	"github.com/karriz-dev/bustar/backend/internal/score"
	"github.com/karriz-dev/bustar/backend/seed"
)

// 승인 · 청약 프리셋의 시드 신고서: v1 발행사 원안 → v2 STAR 초안(이해상충 누락 1) → v3 누락 0(승인된 판). AI 없음.
func TestSeedFilingsBRF27(t *testing.T) {
	evs, ok := seed.EventsFor(seed.PresetApproved)
	if !ok || !evs[0].WithFilings || evs[1].WithFilings {
		t.Fatalf("approved 프리셋 WithFilings = %v · %v", evs[0].WithFilings, evs[1].WithFilings)
	}
	if d, _ := seed.EventsFor(seed.PresetDefault); d[0].WithFilings {
		t.Error("default 프리셋에 신고서가 들어가면 안 된다(D-41 — 등록 단계)")
	}
	at := time.Date(2026, 12, 7, 0, 0, 0, 0, time.UTC)
	fs := SeedFilingsFor(evs[0], evs[0].Input, at)
	if len(fs) != 3 {
		t.Fatalf("판 수 = %d, want 3", len(fs))
	}
	if fs[0].Kind != FilingKindIssuerOriginal || fs[1].Kind != FilingKindDraft || fs[2].Kind != FilingKindDraft {
		t.Errorf("kind = %s · %s · %s", fs[0].Kind, fs[1].Kind, fs[2].Kind)
	}
	if fs[1].Summary.Missing != 1 || fs[2].Summary.Missing != 0 || fs[2].Summary.Failed != 0 {
		t.Errorf("누락 = v2 %+v · v3 %+v", fs[1].Summary, fs[2].Summary)
	}
	for _, f := range fs[1:] {
		if f.Agent.Source != "fallback" || f.Agent.FallbackReason != SeedFallbackReason || f.Agent.Model != "rules" {
			t.Errorf("agent = %+v", f.Agent)
		}
	}
	v3 := fs[2]
	if v3.Sections[0].Paragraphs[0] != filing.KeyRiskLine(evs[0].Input, scoreKF(evs[0])) {
		t.Errorf("요약 첫 문단 = %q", v3.Sections[0].Paragraphs[0])
	}
	all := ""
	for _, s := range v3.Sections {
		if len(s.Paragraphs) == 0 {
			t.Errorf("v3 %s 문단 없음", s.Key)
		}
		all += strings.Join(s.Paragraphs, " ")
	}
	for _, bad := range []string{"발행인 후순위 자기투자", "티켓 평균 단가", "판매 가능 티켓"} {
		if strings.Contains(all, bad) {
			t.Errorf("v3 본문에 예전 이름 %q", bad)
		}
	}
	if !strings.Contains(all, "지난 사례:") || !strings.Contains(all, "42.8%") {
		t.Error("v3 본문에 지난 사례 · 손실 시작 42.8% 가 없다")
	}

	rv := SeedAdReviewsFor(seed.EventBRF27, evs[0].Input, at)
	want := map[string]promo.Category{"PRM-031": promo.EventPromo, "PRM-032": promo.Rejected, "PRM-033": promo.InvestmentAd}
	if len(rv) != 3 {
		t.Fatalf("심사 = %d", len(rv))
	}
	for _, r := range rv {
		if r.Category != want[r.PromoCode] {
			t.Errorf("%s = %s, want %s", r.PromoCode, r.Category, want[r.PromoCode])
		}
		if (r.Category == promo.InvestmentAd) != strings.Contains(r.RequiredNotice, "42.8%") {
			t.Errorf("%s 위험 고지 = %q", r.PromoCode, r.RequiredNotice)
		}
	}
}

func scoreKF(e seed.Event) score.KeyFigures { return score.Score(e.Input).KeyFigures }
