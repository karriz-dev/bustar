package filing

import (
	"strings"
	"testing"
)

func ptr[T any](v T) *T { return &v }

// 덱 04① 정정 diff: 발행사 원안(95%, 손실 문구 없음) → STAR 초안(M1 85% · 37.5% · 65.3%).
func TestWave27OriginalToDraftDiff(t *testing.T) {
	in, kf := wave27Structured()
	orig := Facts{ConflictDisclosed: ptr(false), SalesAssumptionBp: ptr(int64(9500)), LossStartStated: ptr(false)}
	draft := orig.DraftFacts()
	if draft.SalesAssumptionBp != nil || draft.LossStartStated != nil {
		t.Fatal("STAR 초안은 원안의 판매율 가정 · 손실 문구 값을 이어받지 않는다")
	}

	ro := Evaluate(in, kf, orig)
	failed := map[string]bool{}
	for _, c := range ro.Checks {
		if !c.OK {
			failed[c.Key] = true
		}
	}
	if len(failed) != 3 || !failed["conflictDisclosure"] || !failed["lossStartStated"] || !failed["salesAssumptionBasis"] {
		t.Fatalf("원안 점검 실패 %v", failed)
	}
	rd := Evaluate(in, kf, draft)
	if rd.Summary.Failed != 1 || len(rd.Checks) != 8 {
		t.Fatalf("STAR 초안 점검 %+v (%d개)", rd.Summary, len(rd.Checks))
	}

	changes := DiffStatements(Statements(in, kf, orig), Statements(in, kf, draft))
	if len(changes) != 2 {
		t.Fatalf("changes %d: %+v", len(changes), changes)
	}
	sa, ls := changes[0], changes[1]
	if sa.Key != "salesAssumption" || sa.Op != "changed" || *sa.Before != "기본 판매율 가정 95%" ||
		*sa.After != "기본 판매율 가정 85%(근거: 전년 동급 행사 판매율 85%)" || sa.AfterValue.Bp != 8500 {
		t.Errorf("판매율 가정 %+v", sa)
	}
	if ls.Key != "lossStart" || ls.Op != "added" || ls.Before != nil ||
		*ls.After != "판매율 37.5% 미만이면 투자자 원금 손실이 시작됩니다(손익분기 판매율 65.3%)." {
		t.Errorf("손실 문구 %+v", ls)
	}

	// 원안 문단은 95% 를 말하고 손실 문구가 없다.
	os := OriginalSections(EventInfo{Code: "WAVE-27", Name: "광안리", VenueName: "해변"}, in, kf, orig)
	sum := strings.Join(os[0].Paragraphs, "\n")
	if !strings.Contains(sum, "95%") || strings.Contains(sum, "37.5%") || os[0].Origin != "issuer" || os[0].Status.Code != StatusCheck {
		t.Errorf("원안 요약 %+v", os[0])
	}

	// 이해상충 기재(v2 → v3) 는 한 줄 added.
	fixed := Facts{ConflictDisclosed: ptr(true)}
	c2 := DiffStatements(Statements(in, kf, draft), Statements(in, kf, fixed))
	if len(c2) != 1 || c2[0].Key != "conflictSubordination" || c2[0].Op != "added" {
		t.Errorf("v2 → v3 %+v", c2)
	}
}

func TestDiffLines(t *testing.T) {
	got := DiffLines([]string{"a", "b", "c"}, []string{"x", "a", "c", "d"})
	ops := []string{}
	for _, l := range got {
		ops = append(ops, l.Op+":"+l.Text)
	}
	if strings.Join(ops, ",") != "added:x,same:a,removed:b,same:c,added:d" {
		t.Errorf("%v", ops)
	}
}
