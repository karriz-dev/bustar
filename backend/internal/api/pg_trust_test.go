package api

import (
	"fmt"
	"testing"
	"time"

	"github.com/karriz-dev/bustar/backend/internal/store"
	"github.com/karriz-dev/bustar/backend/seed"
)

// 실제 PG(D-49): 청약금 → 배정(신탁 승인) → 금융사 출자 → 발행 → 인출 M1~M4(SPC → 신탁) → 판매 85% → 정산 요청(SPC) →
// 확정(신탁) → 분배 → 소각. 신탁 원장이 끝전 90,739 로 맞고 A 는 50주 × 11,848 = 592,400.
func TestPGTrustDrawdownsAndSettlement(t *testing.T) {
	a, _, db := pgApp(t)
	op, br, tr, is, ta := a.login("operator"), a.login("broker"), a.login("trustee"), a.login("issuer"), a.login("investor-a")
	if st, m, _ := a.do("POST", "/api/v1/admin/demo/reset", `{"preset":"subscription"}`, op); st != 200 {
		t.Fatalf("리셋 = %d %v", st, m)
	}
	_, w, _ := a.do("GET", "/api/v1/public/events/BRF-27", "", "")
	id := w["id"].(string)
	trust := func() map[string]any {
		t.Helper()
		st, m, _ := a.do("GET", "/api/v1/events/"+id+"/trust", "", br)
		if st != 200 {
			t.Fatalf("trust = %d %v", st, m)
		}
		return m
	}
	if st, _, _ := a.do("GET", "/api/v1/events/"+id+"/trust", "", ta); st != 403 {
		t.Errorf("투자자 trust = %d", st)
	}
	m := trust()
	if m["balance"] != float64(650_000) || mapOf(m["stage"])["code"] != "subscribing" || len(m["entries"].([]any)) != 1 ||
		mapOf(m["account"])["trustee"] != "신탁사 A (가상)" || mapOf(m["account"])["mock"] != true {
		t.Fatalf("subscription 프리셋 원장 = %v", m)
	}
	if acts := mapOf(m["event"])["allowedActions"].([]any); !containsAny(acts, "allocation_approve") || !containsAny(acts, "allocation_request") {
		t.Errorf("청약 allowedActions = %v", acts)
	}
	// 이름(D-49): 데모 계정 · 역할 이름.
	_, me, _ := a.do("GET", "/api/v1/auth/me", "", is)
	if u := mapOf(me["user"]); u["roleLabel"] != "발행인(SPC)" || u["displayName"] != "발행인(SPC) · 삼락글로벌스테이지(가상)" {
		t.Errorf("issuer 이름 = %v", u)
	}

	// 배정: 증권사 요청 → 신탁 승인. 가상 청약 몫이 끝수를 받아 16억이 다 모인다.
	if st, m, _ := a.do("POST", "/api/v1/events/"+id+"/allocation/request", "", br); st != 201 && st != 200 {
		t.Fatalf("배정 요청 = %d %v", st, m)
	}
	if st, m, _ := a.do("POST", "/api/v1/events/"+id+"/allocation/approve", "", tr); st != 200 && st != 201 {
		t.Fatalf("배정 승인 = %d %v", st, m)
	}
	m = trust()
	sum := mapOf(m["summary"])
	if m["balance"] != float64(2_432_000_000) || sum["refunds"] != float64(480_000_000) || sum["juniorIn"] != float64(832_000_000) ||
		mapOf(m["stage"])["code"] != "funded" || mapOf(m["checks"].([]any)[0])["ok"] != true {
		t.Fatalf("배정 뒤 원장 = %v / %v", m["summary"], m["checks"])
	}
	if dd := mapOf(m["drawdowns"].([]any)[0]); mapOf(dd["status"])["code"] != "locked" || dd["amount"] != float64(80_000_000) {
		t.Errorf("발행 전 m1 = %v", dd)
	}
	ev3 := `{"milestone":"m1","evidence":["allocationConfirmed","juniorDeposited","issuanceContract"]}`
	if st, m, _ := a.do("POST", "/api/v1/events/"+id+"/drawdowns", ev3, is); st != 409 || errorOf(t, m) != "STATE_CONFLICT" {
		t.Errorf("발행 전 인출 = %d %v", st, m)
	}
	if st, m, _ := a.do("POST", "/api/v1/events/"+id+"/issue", "", op); st != 200 {
		t.Fatalf("발행 = %d %v", st, m)
	}
	if st, m, _ := a.do("POST", "/api/v1/events/"+id+"/allocation/deliver", "", op); st != 200 {
		t.Fatalf("배정분 전송 = %d %v", st, m)
	}

	// 인출 규칙.
	path := "/api/v1/events/" + id + "/drawdowns"
	if st, m, _ := a.do("POST", path, `{"milestone":"m2","evidence":["headlinerContract","insurancePolicy","disclosureFiled"]}`, is); st != 409 ||
		errorOf(t, m) != "MILESTONE_ORDER" || mapOf(m["error"].(map[string]any)["details"])["next"] != "m1" {
		t.Errorf("m2 먼저 = %d %v", st, m)
	}
	if st, _, _ := a.do("POST", path, ev3, tr); st != 403 {
		t.Errorf("신탁 인출 요청 = %d", st)
	}
	if st, m, _ := a.do("POST", path, `{"milestone":"m1","evidence":["allocationConfirmed"]}`, is); st != 422 || errorOf(t, m) != "VALIDATION_FAILED" {
		t.Errorf("근거 빠짐 = %d %v", st, m)
	}
	if st, m, _ := a.do("POST", path+"/m1/approve", "", tr); st != 409 || errorOf(t, m) != "DRAWDOWN_NOT_REQUESTED" {
		t.Errorf("요청 전 승인 = %d %v", st, m)
	}
	st, m, _ := a.do("POST", path, ev3, is)
	if d := mapOf(m["drawdown"]); st != 201 || mapOf(d["status"])["code"] != "requested" || mapOf(mapOf(d["request"])["by"])["roleLabel"] != "발행인(SPC)" ||
		mapOf(m["trust"])["balance"] != float64(2_432_000_000) {
		t.Fatalf("m1 요청 = %d %v", st, m)
	}
	if st, m, _ := a.do("POST", path, ev3, is); st != 409 || errorOf(t, m) != "MILESTONE_ORDER" {
		t.Errorf("m1 두 번 = %d %v", st, m)
	}
	if st, _, _ := a.do("POST", path+"/m1/approve", "", is); st != 403 {
		t.Errorf("SPC 인출 승인 = %d", st)
	}
	st, m, _ = a.do("POST", path+"/m1/approve", "", tr)
	if d := mapOf(m["drawdown"]); st != 200 || mapOf(d["status"])["code"] != "approved" || mapOf(d["coSign"])["confirmed"] != true ||
		mapOf(m["trust"])["balance"] != float64(2_352_000_000) {
		t.Fatalf("m1 승인 = %d %v", st, m)
	}
	if st, m, _ := a.do("POST", path+"/m1/approve", "", tr); st != 409 || errorOf(t, m) != "MILESTONE_ORDER" {
		t.Errorf("m1 두 번 승인 = %d %v", st, m)
	}
	// Maker/Checker: 같은 사람이 요청한 인출(시험용으로 직접 넣음)은 승인 409.
	req := &store.DrawdownRequest{ID: store.NewID(), EventID: id, Milestone: "m2", Amount: 817_000_000, Evidence: []byte(`[]`),
		RequestedBy: seed.UserTrustee, CreatedAt: time.Now().UTC()}
	if err := db.Create(req).Error; err != nil {
		t.Fatal(err)
	}
	if st, m, _ := a.do("POST", path+"/m2/approve", "", tr); st != 409 || errorOf(t, m) != "MAKER_CHECKER" {
		t.Errorf("같은 사람 승인 = %d %v", st, m)
	}
	if err := db.Exec(`UPDATE drawdown_requests SET amount = 1 WHERE id = ?`, req.ID).Error; err == nil {
		t.Error("drawdown_requests 를 고쳤다")
	}
	db.Exec(`DELETE FROM drawdown_requests WHERE id = ?`, req.ID)
	// 남은 M2~M4.
	for _, x := range []struct{ m, ev string }{
		{"m2", `"headlinerContract","insurancePolicy","disclosureFiled"`},
		{"m3", `"salesOpen","stageContract"`},
		{"m4", `"artistArrival","siteInspection"`},
	} {
		if st, m, _ := a.do("POST", path, fmt.Sprintf(`{"milestone":%q,"evidence":[%s]}`, x.m, x.ev), is); st != 201 {
			t.Fatalf("%s 요청 = %d %v", x.m, st, m)
		}
		if st, m, _ := a.do("POST", path+"/"+x.m+"/approve", "", tr); st != 200 {
			t.Fatalf("%s 승인 = %d %v", x.m, st, m)
		}
	}
	m = trust()
	if m["balance"] != float64(0) || mapOf(m["stage"])["code"] != "drawn" || mapOf(m["checks"].([]any)[1])["ok"] != true ||
		mapOf(m["summary"])["drawn"] != float64(2_432_000_000) {
		t.Fatalf("인출 뒤 = %v / %v", m["summary"], m["checks"])
	}

	// 판매 85% → 매출금 집계 32.80억.
	if st, m, _ := a.do("POST", "/api/v1/events/"+id+"/sales/batch", `{"batches":4}`, op); st != 200 {
		t.Fatalf("판매 = %d %v", st, m)
	}
	m = trust()
	if m["balance"] != float64(3_279_647_727) || mapOf(m["stage"])["code"] != "collecting" || mapOf(m["checks"].([]any)[2])["ok"] != true {
		t.Fatalf("판매 뒤 = %v / %v", m["summary"], m["checks"])
	}
	if acts := mapOf(m["event"])["allowedActions"].([]any); !containsAny(acts, "settlement_request") || !containsAny(acts, "settle") ||
		!containsAny(acts, "drawdown_request") {
		t.Errorf("운영 allowedActions = %v", acts)
	}

	// 정산: Maker/Checker(같은 사람 요청 — 직접 넣음) 409 → 지우고 SPC 요청 → 신탁 확정.
	sr := &store.SettlementRequest{ID: store.NewID(), EventID: id, Evidence: []byte(`[]`), RequestedBy: seed.UserTrustee, CreatedAt: time.Now().UTC()}
	if err := db.Create(sr).Error; err != nil {
		t.Fatal(err)
	}
	if st, m, _ := a.do("POST", "/api/v1/events/"+id+"/settle", "", tr); st != 409 || errorOf(t, m) != "MAKER_CHECKER" {
		t.Errorf("같은 사람 정산 확정 = %d %v", st, m)
	}
	db.Exec(`DELETE FROM settlement_requests WHERE id = ?`, sr.ID)
	st, m, _ = a.do("POST", "/api/v1/events/"+id+"/settlement/request", "", is)
	if r := mapOf(m["settlementRequest"]); st != 201 || len(r["evidence"].([]any)) != 3 || r["confirmed"] != false {
		t.Fatalf("정산 요청 = %d %v", st, m)
	}
	m = trust() // 확정 전 미리보기(신탁이 보고 확정)
	if pv := mapOf(m["settlementPreview"]); pv == nil || mapOf(pv["investor"])["perUnitPayout"] != float64(11_848) ||
		mapOf(mapOf(pv["waterfall"])["city"])["total"] != float64(213_541_477) || mapOf(pv["request"])["confirmed"] != false {
		t.Fatalf("정산 미리보기 = %v", m["settlementPreview"])
	}
	st, m, _ = a.do("POST", "/api/v1/events/"+id+"/settle", "", tr)
	if st != 200 || statusOf(m) != "settled" || mapOf(mapOf(mapOf(m["settlement"])["investor"]))["perUnitPayout"] != float64(11_848) {
		t.Fatalf("정산 확정 = %d %v", st, m)
	}
	m = trust()
	if sm := mapOf(m["summary"]); m["settlementPreview"] != nil || sm["totalIn"].(float64)-sm["totalOut"].(float64) != m["balance"] {
		t.Errorf("확정 뒤 미리보기 · totalIn/Out = %v / %v", m["settlementPreview"], sm)
	}
	if m["balance"] != float64(1_895_770_739) || mapOf(m["stage"])["code"] != "settled" || mapOf(m["settlementRequest"])["confirmed"] != true ||
		mapOf(mapOf(m["settlementRequest"])["confirmedBy"])["roleLabel"] != "신탁사 A (가상)" {
		t.Fatalf("정산 뒤 = %v / %v", m["summary"], m["settlementRequest"])
	}

	// 분배 → A 50주 × 11,848 = 592,400 → 원장 끝전 90,739, 대사 모두 ok.
	st, m, _ = a.do("POST", "/api/v1/events/"+id+"/distribute", "", op)
	if st != 200 || statusOf(m) != "distributed" {
		t.Fatalf("분배 = %d %v", st, m)
	}
	found := false
	for _, h := range mapOf(m["distribution"])["holders"].([]any) {
		if mapOf(h)["units"] == float64(50) && mapOf(h)["amount"] == float64(592_400) {
			found = true
		}
	}
	if !found {
		t.Errorf("A 분배 = %v", mapOf(m["distribution"])["holders"])
	}
	if st, m, _ := a.do("POST", "/api/v1/events/"+id+"/close", "", op); st != 200 || statusOf(m) != "closed" {
		t.Fatalf("소각 = %d %v", st, m)
	}
	m = trust()
	if m["balance"] != float64(90_739) || mapOf(m["stage"])["code"] != "closed" {
		t.Fatalf("청산 뒤 = %v", m["summary"])
	}
	for _, c := range m["checks"].([]any) {
		if mapOf(c)["ok"] != true {
			t.Errorf("대사 %v", c)
		}
	}
	for _, e := range m["entries"].([]any) {
		if mapOf(e)["balance"].(float64) < 0 {
			t.Errorf("음수 잔액 %v", e)
		}
	}

	// 리셋(default): 새 표도 비워진다(ON DELETE CASCADE).
	if st, _, _ := a.do("POST", "/api/v1/admin/demo/reset", `{"preset":"default"}`, op); st != 200 {
		t.Fatal("리셋 default")
	}
	var n int64
	db.Raw(`SELECT (SELECT count(*) FROM drawdown_requests) + (SELECT count(*) FROM drawdown_approvals) + (SELECT count(*) FROM settlement_requests)`).Scan(&n)
	if n != 0 {
		t.Errorf("리셋 뒤 신탁 기록 %d", n)
	}
	if m = trust(); mapOf(m["stage"])["code"] != "empty" || len(m["entries"].([]any)) != 0 {
		t.Errorf("default 원장 = %v", m)
	}
}

func containsAny(xs []any, s string) bool {
	for _, x := range xs {
		if x == s {
			return true
		}
	}
	return false
}
