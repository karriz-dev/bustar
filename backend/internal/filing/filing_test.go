package filing

import (
	"strings"
	"testing"

	"github.com/karriz-dev/bustar/backend/internal/score"
)

// WAVE-27 구조 설계 확정 판(기본 보강 적용).
func wave27Structured() (score.Input, score.KeyFigures) {
	in := score.Input{
		ProjectCost: 750_000_000, TicketCapacity: 16_000, TicketPrice: 45_000, SponsorRevenue: 200_000_000,
		FnbMdRevenue: 80_000_000, BaseSellThroughBp: 8500, PrevYearSellThroughBp: 8500,
		UnitPrice: 10_000, Units: 40_000, SubordinatedAmount: 200_000_000, SponsorPrepayAmount: 150_000_000,
		SponsorPrepayConfirmed: true, InvestorProfitShareBp: 4000, RainInsurance: true, MilestoneDrawdown: true,
		ThirdPartyCustody: true, PrincipalFirst: true, SalesDataLinked: true, TermMonths: 4, SettlementProcedure: true,
		Venue: score.VenueOutdoor, EventDays: 2, HeadlinerConfirmed: false, IssuerPriorEditions: 2,
		ArtistContractSigned: true, VenueContractSigned: true, SponsorTier: score.SponsorGeneral,
		BrokerStatus: score.PartyNegotiating, TrusteeStatus: score.PartyNegotiating,
		ConflictDisclosed: false, PerksSeparated: true, ReferralTicketOnly: true, RiskDisclosureWritten: true,
		Recurring: true, LocalTourismLinked: true,
	}
	return in, score.Score(in).KeyFigures
}

// 덱 04①: 작성완료 5 · 확인필요 1 · 근거첨부 1 · 누락 1(이해상충 · 발행인 후순위). 필수 점검은 하나만 걸린다.
func TestWave27Sections(t *testing.T) {
	in, kf := wave27Structured()
	r := Evaluate(in, kf, Facts{})
	want := map[string]StatusCode{"summaryRisk": StatusDone, "offering": StatusDone, "businessDistribution": StatusDone,
		"investmentRisk": StatusCheck, "businessReality": StatusEvidence, "custody": StatusDone,
		"conflictSubordination": StatusMissing, "disclosureSettlement": StatusDone}
	if len(r.Sections) != 8 {
		t.Fatalf("목차 %d개", len(r.Sections))
	}
	for i, s := range r.Sections {
		if s.No != i+1 || s.Status.Code != want[s.Key] || s.Status.Label == "" {
			t.Errorf("%d %s = %+v, want %s", i+1, s.Key, s.Status, want[s.Key])
		}
	}
	if r.Summary != (Summary{Sections: 8, Done: 5, Check: 1, Evidence: 1, Missing: 1, Failed: 1}) {
		t.Errorf("summary = %+v", r.Summary)
	}
	var failed []string
	for _, c := range r.Checks {
		if !c.OK {
			failed = append(failed, c.Key)
			if c.Fix == nil || c.Fix.Field != "facts.conflictDisclosed" || c.Section != "conflictSubordination" {
				t.Errorf("fix = %+v", c)
			}
		} else if c.Fix != nil {
			t.Errorf("통과한 점검에 fix 가 있다: %+v", c)
		}
	}
	if strings.Join(failed, ",") != "conflictDisclosure" {
		t.Errorf("걸린 점검 = %v", failed)
	}
	// R2.2: 후순위 · 이해상충을 기재하면 누락이 사라진다(점수 입력은 그대로).
	yes := true
	r2 := Evaluate(in, kf, Facts{ConflictDisclosed: &yes})
	if r2.Summary.Missing != 0 || r2.Summary.Failed != 0 || r2.Summary.Done != 6 {
		t.Errorf("기재 뒤 = %+v", r2.Summary)
	}
	// 기재 사항은 이전 판에서 이어받는다.
	if m := (Facts{}).Merge(Facts{ConflictDisclosed: &yes}); m.ConflictDisclosed == nil || !*m.ConflictDisclosed {
		t.Error("Merge")
	}
	if m := (Facts{ConflictDisclosed: &yes}).Merge(Facts{}); m.ConflictDisclosed == nil {
		t.Error("빈 기재 사항이 이전 값을 지웠다")
	}
}

// R1.6: 요약 첫 문단에 M1 의 손실 시작 37.5% · 손익분기 65.3% · 후순위 2억이 같은 값으로.
func TestKeyRiskLineAndTemplates(t *testing.T) {
	in, kf := wave27Structured()
	line := KeyRiskLine(in, kf)
	for _, w := range []string{"원금이 보장되지 않는", "판매율 37.5% 미만", "손익분기 판매율 65.3%", "200,000,000원(2억 원)"} {
		if !strings.Contains(line, w) {
			t.Errorf("요약 첫 문단에 %q 가 없다: %s", w, line)
		}
	}
	tpl := Templates(EventInfo{Code: "WAVE-27", Name: "광안리", VenueName: "해변", LiquidationOn: "2027-09-22"}, in, kf, Facts{})
	if _, has := tpl["conflictSubordination"]; has {
		t.Error("누락 항목에 문단이 있다")
	}
	if len(tpl) != 7 || !strings.Contains(tpl["summaryRisk"][0], "+14.2%") || !strings.Contains(tpl["offering"][0], "400,000,000원(4억 원)") {
		t.Errorf("문단 = %v", tpl)
	}
	for k, ps := range tpl {
		for _, p := range ps {
			if strings.Contains(p, "보장합니다") || strings.Contains(p, "확정 수익") {
				t.Errorf("%s 에 금지 표현: %s", k, p)
			}
		}
	}
}

func TestWonEok(t *testing.T) {
	cases := map[int64]string{750_000_000: "750,000,000원(7.5억 원)", 80_000_000: "80,000,000원(0.8억 원)",
		45_000: "45,000원", 200_000_000: "200,000,000원(2억 원)", 125_000_000: "125,000,000원(1.25억 원)", 0: "0원"}
	for v, want := range cases {
		if got := Won(v); got != want {
			t.Errorf("Won(%d) = %s, want %s", v, got, want)
		}
	}
}
