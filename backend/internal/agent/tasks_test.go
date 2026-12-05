package agent

import (
	"context"
	"encoding/json"
	"strings"
	"testing"

	"github.com/karriz-dev/bustar/backend/internal/filing"
	"github.com/karriz-dev/bustar/backend/internal/score"
)

func wave27Input() score.Input {
	return score.Input{
		ProjectCost: 750_000_000, TicketCapacity: 16_000, TicketPrice: 45_000, SponsorRevenue: 200_000_000,
		FnbMdRevenue: 80_000_000, BaseSellThroughBp: 8500, PrevYearSellThroughBp: 8500,
		UnitPrice: 10_000, Units: 40_000, SubordinatedAmount: 200_000_000, SponsorPrepayAmount: 150_000_000,
		InvestorProfitShareBp: 4000, MilestoneDrawdown: true, ThirdPartyCustody: true, PrincipalFirst: true,
		SalesDataLinked: true, TermMonths: 4, SettlementProcedure: true, Venue: score.VenueOutdoor, EventDays: 2,
		IssuerPriorEditions: 2, ArtistContractSigned: true, VenueContractSigned: true, SponsorTier: score.SponsorGeneral,
		BrokerStatus: score.PartyNegotiating, TrusteeStatus: score.PartyNegotiating, PerksSeparated: true,
		ReferralTicketOnly: true, RiskDisclosureWritten: true, Recurring: true, LocalTourismLinked: true,
	}
}

var waveEvent = EventFacts{Code: "WAVE-27", Name: "광안리 썸머 웨이브 페스티벌 2027", SceneName: "축제", VenueName: "광안리 해변 특설무대",
	StartsOn: "2027-08-07", EndsOn: "2027-08-08", LiquidationOn: "2027-09-22", Summary: "해변 음악 페스티벌 2일(가상 데이터)."}

func evidenceInput() EvidenceInput {
	in := wave27Input()
	ei := EvidenceInput{Event: waveEvent, Facts: InputFacts(in)}
	for _, g := range score.Score(in).Groups {
		ei.Indicators = append(ei.Indicators, g.Indicators...)
	}
	return ei
}

func llmJSON(v any) Completion {
	b, _ := json.Marshal(v)
	return Completion{Text: string(b), StopReason: "end_turn", InputTokens: 2000, OutputTokens: 900, HTTPStatus: 200}
}

// T07: 점수는 그대로, 숫자 검사에 걸린 문장 · 근거 칸이 없는 문장은 버리고, 빈 지표는 규칙 문장.
func TestEvidenceFiltersAndFills(t *testing.T) {
	ei := evidenceInput()
	if len(ei.Indicators) != 10 {
		t.Fatalf("지표 %d개", len(ei.Indicators))
	}
	resp := map[string]any{"indicators": []any{
		map[string]any{"key": "cashFlowStability", "sentences": []any{
			map[string]any{"text": "전년 동급 행사 판매율 85.0% 실적이 기본 판매율 가정의 근거입니다.", "fields": []string{"prevYearSellThroughBp", "nope"}},
			map[string]any{"text": "판매율이 92.7%까지 오를 것으로 보입니다.", "fields": []string{"baseSellThroughBp"}}, // 없는 숫자 → 버림
			map[string]any{"text": "협찬 선입금은 아직 LOI 단계입니다.", "fields": []string{}},                        // 근거 칸 없음 → 버림
		}},
		map[string]any{"key": "assetRisk", "sentences": []any{
			map[string]any{"text": "원금이 보장됩니다 — 야외 2일 행사입니다.", "fields": []string{"venue"}}, // 금지 표현 → 버림
		}},
		map[string]any{"key": "unknownKey", "sentences": []any{map[string]any{"text": "무시됩니다 이 문장은.", "fields": []string{"venue"}}}},
	}}
	llm := &fakeLLM{fn: func(int, CompletionRequest) (Completion, error) { return llmJSON(resp), nil }}
	st := newMemStore()
	s := testService(llm, st, nil)
	out, meta, lim, err := Evidence(context.Background(), s, caller("u1"), ei)
	if err != nil || lim != nil || meta.Source != SourceLive || meta.Task != "evidence" {
		t.Fatalf("%+v %v %v", meta, lim, err)
	}
	if len(out.Indicators) != 10 {
		t.Fatalf("지표 %d개", len(out.Indicators))
	}
	for i, ind := range out.Indicators {
		if ind.Key != ei.Indicators[i].Key || len(ind.Sentences) == 0 {
			t.Errorf("%d: %+v", i, ind)
		}
	}
	cf := out.Indicators[1]
	if cf.Key != "cashFlowStability" || len(cf.Sentences) != 1 || cf.Sentences[0].Origin != "llm" ||
		strings.Join(cf.Sentences[0].Fields, ",") != "prevYearSellThroughBp" {
		t.Errorf("현금흐름 = %+v", cf)
	}
	ar := out.Indicators[0]
	if ar.Key != "assetRisk" || ar.Sentences[0].Origin != "rules" || !strings.Contains(ar.Sentences[0].Text, "/4점") {
		t.Errorf("자산위험(규칙으로 채움) = %+v", ar)
	}
	// 같은 입력 → 캐시(다시 부르지 않음). 캐시 재검사에서도 origin 이 그대로.
	out2, m2, _, _ := Evidence(context.Background(), s, caller("u2"), ei)
	if m2.Source != SourceCache || llm.calls.Load() != 1 || out2.Indicators[0].Sentences[0].Origin != "rules" ||
		out2.Indicators[1].Sentences[0].Origin != "llm" {
		t.Errorf("캐시 = %+v, 호출 %d", m2, llm.calls.Load())
	}
	// GET(Peek)은 부르지 않고 캐시를 준다. 다른 입력이면 not_generated 대체 응답.
	if _, m, err := PeekEvidence(context.Background(), s, ei); err != nil || m.Source != SourceCache {
		t.Errorf("peek = %+v %v", m, err)
	}
	other := ei
	other.Event.Summary = "다른 소개."
	po, pm, err := PeekEvidence(context.Background(), s, other)
	if err != nil || pm.Source != SourceFallback || pm.FallbackReason != ReasonNotGenerated || len(po.Indicators) != 10 {
		t.Errorf("peek 없음 = %+v %v", pm, err)
	}
	if llm.calls.Load() != 1 {
		t.Errorf("peek 이 LLM 을 불렀다")
	}
	if n := len(st.records()); n != 2 {
		t.Errorf("기록 %d줄 — peek 은 기록하지 않는다", n)
	}
	// 프롬프트에는 종목 ID · 채점 기록 ID · 시각이 없다(리셋 뒤에도 같은 캐시 키).
	if p := evidencePrompt(ei); strings.Contains(p, "e0000000") || !strings.Contains(p, "[prevYearSellThroughBp]") {
		t.Errorf("프롬프트 = %s", p)
	}
}

// 키 없음 → 규칙 문장 10개(지표마다 1~2개, 출처 칸 있음).
func TestEvidenceFallback(t *testing.T) {
	out, meta, _, err := Evidence(context.Background(), testService(nil, newMemStore(), nil), caller("u"), evidenceInput())
	if err != nil || meta.Source != SourceFallback || len(out.Indicators) != 10 {
		t.Fatalf("%+v %v", meta, err)
	}
	for _, ind := range out.Indicators {
		if len(ind.Sentences) == 0 || len(ind.Sentences) > 2 {
			t.Errorf("%s 문장 %d개", ind.Key, len(ind.Sentences))
		}
		for _, s := range ind.Sentences {
			if s.Origin != "rules" || len(s.Fields) == 0 {
				t.Errorf("%s: %+v", ind.Key, s)
			}
		}
	}
}

func filingInput(conflict bool) FilingInput {
	in := score.DefaultReinforcement().Apply(wave27Input())
	kf := score.Score(in).KeyFigures
	f := filing.Facts{ConflictDisclosed: &conflict}
	return FilingInput{Event: waveEvent, Facts: InputFacts(in), Input: in, KeyFigures: kf,
		Info:   filing.EventInfo{Code: "WAVE-27", Name: waveEvent.Name, VenueName: waveEvent.VenueName, LiquidationOn: "2027-09-22"},
		Filing: f, Rules: filing.Evaluate(in, kf, f)}
}

// T08: 누락 항목에는 문단을 쓰지 않고, 숫자가 어긋난 문단은 규칙 문단으로 바뀐다.
func TestFilingDraft(t *testing.T) {
	fi := filingInput(false)
	resp := map[string]any{"sections": []any{
		map[string]any{"key": "summaryRisk", "paragraphs": []string{"이 증권은 기본 판매율 85% 가정에서 투자자 수익률 14.2%를 예상하나 원금이 보장되지 않습니다."}},
		map[string]any{"key": "offering", "paragraphs": []string{"1주 10,000원으로 40,000주, 모집 총액 4억 원을 모집하며 연 20% 수익을 기대합니다."}}, // 20 없음 → 규칙
		map[string]any{"key": "conflictSubordination", "paragraphs": []string{"이 항목은 누락 상태라 쓰지 않아야 합니다 그러니 버립니다."}},
	}}
	llm := &fakeLLM{fn: func(int, CompletionRequest) (Completion, error) { return llmJSON(resp), nil }}
	s := testService(llm, newMemStore(), nil)
	out, meta, _, err := FilingDraft(context.Background(), s, caller("u"), fi)
	if err != nil || meta.Source != SourceLive {
		t.Fatalf("%+v %v", meta, err)
	}
	if len(out.Sections) != 7 {
		t.Fatalf("문단 항목 %d개(누락 빼고 7)", len(out.Sections))
	}
	got := map[string]FilingSection{}
	for _, s := range out.Sections {
		got[s.Key] = s
	}
	if _, has := got["conflictSubordination"]; has {
		t.Error("누락 항목에 문단")
	}
	if got["summaryRisk"].Origin != "llm" || got["offering"].Origin != "rules" || got["custody"].Origin != "rules" {
		t.Errorf("origin = %+v", got)
	}
	// 기재하면 누락이 풀리고 8개 모두 문단. 프롬프트가 달라 새로 부른다.
	fi2 := filingInput(true)
	out2, _, _, _ := FilingDraft(context.Background(), s, caller("u"), fi2)
	if len(out2.Sections) != 8 || llm.calls.Load() != 2 {
		t.Errorf("기재 뒤 = %d항목, 호출 %d", len(out2.Sections), llm.calls.Load())
	}
	// 키 없음 → 규칙 문단.
	fb, m, _, _ := FilingDraft(context.Background(), testService(nil, newMemStore(), nil), caller("u"), fi)
	if m.Source != SourceFallback || len(fb.Sections) != 7 || fb.Sections[0].Origin != "rules" {
		t.Errorf("대체 = %+v %+v", m, fb)
	}
	if FilingTask().CallTimeout <= 0 || !strings.Contains(filingPrompt(fi), "원금 손실 시작: 판매율 37.5% 미만") {
		t.Error("신고서 프롬프트에 M1 손실 시작이 없다")
	}
}

func TestNumberGuard(t *testing.T) {
	allowed := numberSet("판매율 85.0% · 사업비 750,000,000원(7.5억 원) · 2027-08-07")
	for txt, want := range map[string]bool{
		"판매율 85%":      true,
		"7.5억 원":       true,
		"750,000,000원": true,
		"8월 7일":        true,
		"판매율 86%":      false,
		"수익 14.2%":     false,
		"숫자 없는 문장입니다.": true,
	} {
		if got := numbersAllowed(txt, allowed); got != want {
			t.Errorf("%q = %v, want %v", txt, got, want)
		}
	}
	if !forbiddenRe.MatchString("확정 수익을 드립니다") || forbiddenRe.MatchString("원금이 보장되지 않습니다") {
		t.Error("금지 표현")
	}
}
