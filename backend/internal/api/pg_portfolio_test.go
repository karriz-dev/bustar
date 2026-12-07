package api

import (
	"encoding/json"
	"strings"
	"testing"
)

// 내 계좌(§5.9) — 청약 → 배정 → 발행 → 전송 → 판매 → 정산 → 분배 → 소각을 실제 PostgreSQL 로 지나며 숫자를 본다.
// BRF-27(가상, 덱 v7): 1주 1만 원 · 업그레이드권 판매율 85% → 관객 선순위 1주 11,848(+18.5%, api.md §0.2).
func TestPGPortfolio(t *testing.T) {
	a, _, _ := pgApp(t)
	op, br, tr := a.login("operator"), a.login("broker"), a.login("trustee")
	ta, tb, tx := a.login("investor-a"), a.login("investor-b"), a.login("investor-x")
	if st, m, _ := a.do("POST", "/api/v1/admin/demo/reset", `{"preset":"subscription"}`, op); st != 200 {
		t.Fatalf("리셋 = %d %v", st, m)
	}
	_, w, _ := a.do("GET", "/api/v1/public/events/BRF-27", "", "")
	id := w["id"].(string)

	type row struct {
		status, basis                                    string
		units, principal, perUnit, amount, pnl, received int64
		rate                                             float64
		zone                                             any
		salesRate                                        any
	}
	pf := func(tok string) (map[string]any, []row, []row) {
		t.Helper()
		st, m, h := a.do("GET", "/api/v1/me/portfolio", "", tok)
		if st != 200 || h.Get("Cache-Control") != "no-store" {
			t.Fatalf("portfolio = %d %v", st, m)
		}
		conv := func(list any) []row {
			var out []row
			for _, it := range list.([]any) {
				x := mapOf(it)
				v := mapOf(x["valuation"])
				r := row{status: x["status"].(string), basis: v["basis"].(string), units: int64(x["units"].(float64)),
					principal: int64(x["principal"].(float64)), perUnit: int64(v["perUnit"].(float64)),
					amount: int64(v["amount"].(float64)), pnl: int64(x["pnl"].(float64)),
					received: int64(x["distributionsReceived"].(float64)), rate: x["rate"].(float64), zone: v["zone"],
					salesRate: v["salesRate"]}
				if x["eventCode"] != "BRF-27" || x["eventId"] != id || x["unitPrice"] != float64(10_000) {
					t.Errorf("종목 칸 = %v", x)
				}
				if r.amount != r.perUnit*r.units || r.pnl != r.amount-r.principal {
					t.Errorf("줄 계산 = %+v", r)
				}
				out = append(out, r)
			}
			return out
		}
		return mapOf(m["summary"]), conv(m["holdings"]), conv(m["closed"])
	}
	num := func(m map[string]any, k string) int64 { return int64(m[k].(float64)) }
	cash := func(sum map[string]any) int64 { return int64(mapOf(sum["cash"])["vkrw"].(float64)) }
	check := func(label string, sum map[string]any, principal, eval, pending, realized int64) {
		t.Helper()
		if num(sum, "principal") != principal || num(sum, "evaluation") != eval || num(sum, "pendingSubscription") != pending ||
			num(sum, "realizedPnl") != realized || num(sum, "unrealizedPnl") != eval-principal ||
			num(sum, "totalPnl") != eval-principal+realized || num(sum, "totalAsset") != cash(sum)+eval+pending {
			t.Errorf("%s 합계 = %v", label, sum)
		}
		if !strings.Contains(sum["basisNote"].(string), "원금 비보장") {
			t.Errorf("basisNote = %v", sum["basisNote"])
		}
	}

	// 1) 청약 접수(배정 전): A 는 시드 65주 — 원금 · 평가에는 없고 청약 중에만.
	sum, hs, cl := pf(ta)
	if len(hs) != 1 || len(cl) != 0 || hs[0].status != "subscribed" || hs[0].basis != "principal" || hs[0].units != 65 ||
		hs[0].principal != 650_000 || hs[0].perUnit != 10_000 || hs[0].pnl != 0 || hs[0].zone != nil || hs[0].salesRate != nil {
		t.Fatalf("A 청약 = %+v %+v", hs, cl)
	}
	check("A 청약", sum, 0, 0, 650_000, 0)
	if st, m, _ := a.do("POST", "/api/v1/me/subscriptions", `{"eventCode":"BRF-27","units":26}`, tb); st != 201 && st != 200 {
		t.Fatalf("B 청약 = %d %v", st, m)
	}
	// 2) 배정 확정 → allocated(원금 기준). 발행 뒤 전송 전에도 allocated.
	for _, s := range []struct{ path, tok string }{
		{"/allocation/request", br}, {"/allocation/approve", tr}, {"/issue", op},
	} {
		if st, m, _ := a.do("POST", "/api/v1/events/"+id+s.path, "", s.tok); st != 200 && st != 201 {
			t.Fatalf("%s = %d %v", s.path, st, m)
		}
	}
	sum, hs, _ = pf(ta)
	if len(hs) != 1 || hs[0].status != "allocated" || hs[0].basis != "principal" || hs[0].units != 50 || hs[0].principal != 500_000 ||
		hs[0].amount != 500_000 {
		t.Fatalf("A 배정 = %+v", hs)
	}
	check("A 배정", sum, 500_000, 500_000, 0, 0)

	// 3) 배정분 전송 → issued. 판매 원장이 아직 없으면 원금 기준(판매율 · 구간 null).
	if st, m, _ := a.do("POST", "/api/v1/events/"+id+"/allocation/deliver", "", op); st != 200 {
		t.Fatalf("deliver = %d %v", st, m)
	}
	sum, hs, _ = pf(ta)
	if len(hs) != 1 || hs[0].status != "issued" || hs[0].basis != "principal" || hs[0].units != 50 || hs[0].amount != 500_000 ||
		hs[0].salesRate != nil || hs[0].zone != nil {
		t.Fatalf("A 발행 = %+v", hs)
	}
	check("A 발행", sum, 500_000, 500_000, 0, 0)

	// 판매 배치 1회 → 지금 판매율로 예상(projected) — 종목 화면(공개 §5.1 sales)의 판매율과 같은 값.
	if st, m, _ := a.do("POST", "/api/v1/events/"+id+"/sales/batch", `{"batches":1}`, op); st != 200 && st != 201 {
		t.Fatalf("판매 1 = %d %v", st, m)
	}
	_, pub, _ := a.do("GET", "/api/v1/public/events/BRF-27", "", "")
	pubRate := mapOf(mapOf(pub["sales"])["sellThrough"])["pct"]
	sum, hs, _ = pf(ta)
	if len(hs) != 1 || hs[0].basis != "projected" || hs[0].salesRate != pubRate || hs[0].zone == nil || pubRate == nil {
		t.Fatalf("A 판매 1 = %+v (공개 판매율 %v)", hs, pubRate)
	}
	t.Logf("판매 1회: 판매율 %v%% · 구간 %v · 1주 %d · 평가 %d · 손익 %d(%v%%)", pubRate, hs[0].zone, hs[0].perUnit, hs[0].amount,
		hs[0].pnl, hs[0].rate)
	check("A 판매 1", sum, 500_000, hs[0].amount, 0, 0)
	// 첫 배치 29.75% — 관객 원금 손실 구간(시뮬 행): 1주 6,951(−30.5%).
	if hs[0].perUnit != 6_951 || hs[0].zone != "loss" || hs[0].rate != -30.5 {
		t.Errorf("A 판매 1 = %+v, want 1주 6,951 · loss · −30.5%%", hs[0])
	}
	_, pm, _ := a.do("GET", "/api/v1/me/portfolio", "", ta)
	h0 := mapOf(pm["holdings"].([]any)[0])
	fest, risk := mapOf(h0["festival"]), mapOf(h0["risk"])
	if mapOf(fest["tranche"])["label"] != "관객 선순위" || mapOf(fest["cityReturn"])["basis"] != "projected" || fest["nextRound"] != nil ||
		risk["juniorAmount"] != float64(832_000_000) || risk["tranche"] != "관객 선순위" || risk["lossStart"] != 42.8 {
		t.Errorf("A 판매 1 축제 칸 = %v · risk %v", fest, risk)
	}

	// 4) A → B 5주, 판매 배치 끝(85%) → operating, 1주 11,848 예상(+18.5%).
	if st, m, _ := a.do("POST", "/api/v1/me/transfers", `{"eventCode":"BRF-27","to":"investor-b","units":5}`, ta); st != 200 {
		t.Fatalf("보내기 = %d %v", st, m)
	}
	if st, m, _ := a.do("POST", "/api/v1/events/"+id+"/sales/batch", `{"batches":3}`, op); st != 200 && st != 201 {
		t.Fatalf("판매 = %d %v", st, m)
	}
	sum, hs, _ = pf(ta)
	if len(hs) != 1 || hs[0].status != "operating" || hs[0].basis != "projected" || hs[0].units != 45 || hs[0].principal != 450_000 ||
		hs[0].perUnit != 11_848 || hs[0].amount != 533_160 || hs[0].pnl != 83_160 || hs[0].rate != 18.5 ||
		hs[0].zone != "profit" || hs[0].salesRate != 85.0 {
		t.Fatalf("A 운영 = %+v", hs)
	}
	check("A 운영", sum, 450_000, 533_160, 0, 0)
	if sum["unrealizedRate"] != 18.5 || sum["totalRate"] != 18.5 {
		t.Errorf("A 운영 수익률 = %v", sum)
	}
	bsum, bhs, _ := pf(tb)
	if len(bhs) != 1 || bhs[0].units != 25 || bhs[0].principal != 250_000 || bhs[0].amount != 296_200 {
		t.Fatalf("B 운영 = %+v", bhs)
	}
	check("B 운영", bsum, 250_000, 296_200, 0, 0)

	// 5) 정산 → settled(정산 원장의 1주당 분배금), 아직 holdings.
	if st, m, _ := a.do("POST", "/api/v1/events/"+id+"/settle", "", tr); st != 200 {
		t.Fatalf("settle = %d %v", st, m)
	}
	sum, hs, cl = pf(ta)
	if len(hs) != 1 || len(cl) != 0 || hs[0].status != "settled" || hs[0].basis != "settled" || hs[0].perUnit != 11_848 ||
		hs[0].amount != 533_160 || hs[0].received != 0 {
		t.Fatalf("A 정산 = %+v %+v", hs, cl)
	}
	check("A 정산", sum, 450_000, 533_160, 0, 0)
	_, pm, _ = a.do("GET", "/api/v1/me/portfolio", "", ta)
	fest = mapOf(mapOf(pm["holdings"].([]any)[0])["festival"])
	if cr := mapOf(fest["cityReturn"]); cr["basis"] != "settled" || cr["total"] != float64(213_541_477) || mapOf(fest["nextRound"])["code"] != "BRF-28" {
		t.Errorf("A 정산 축제 칸 = %v", fest)
	}

	// 6) 분배 → closed 로 옮겨 실현 손익. 예수금(vKRW)은 /me/wallet 과 같은 값.
	if st, m, _ := a.do("POST", "/api/v1/events/"+id+"/distribute", "", op); st != 200 {
		t.Fatalf("distribute = %d %v", st, m)
	}
	sum, hs, cl = pf(ta)
	if len(hs) != 0 || len(cl) != 1 || cl[0].status != "settled" || cl[0].basis != "settled" || cl[0].received != 533_160 ||
		cl[0].pnl != 83_160 || cl[0].rate != 18.5 {
		t.Fatalf("A 분배 = %+v %+v", hs, cl)
	}
	check("A 분배", sum, 0, 0, 0, 83_160)
	_, wal, _ := a.do("GET", "/api/v1/me/wallet", "", ta)
	if v := int64(mapOf(mapOf(wal["balances"])["vkrw"])["amount"].(float64)); v != cash(sum) || v != 533_160 {
		t.Errorf("예수금 %d · 지갑 %d", cash(sum), v)
	}
	if sum["totalRate"] != 18.5 || sum["unrealizedRate"] != 0.0 {
		t.Errorf("A 분배 수익률 = %v", sum)
	}

	// 7) 소각 → closed(status closed).
	if st, m, _ := a.do("POST", "/api/v1/events/"+id+"/close", "", op); st != 200 {
		t.Fatalf("close = %d %v", st, m)
	}
	sum, hs, cl = pf(ta)
	if len(hs) != 0 || len(cl) != 1 || cl[0].status != "closed" || cl[0].units != 45 || cl[0].received != 533_160 {
		t.Fatalf("A 소각 = %+v %+v", hs, cl)
	}
	check("A 소각", sum, 0, 0, 0, 83_160)
	if num(sum, "totalAsset") != 533_160 {
		t.Errorf("A 총자산 = %v", sum)
	}

	// X(보유 없음): 빈 계좌. 콘솔 역할은 403. 점수 · 비밀 · 메일은 없다.
	xsum, xhs, xcl := pf(tx)
	if len(xhs) != 0 || len(xcl) != 0 || num(xsum, "totalAsset") != 0 || xsum["totalRate"] != 0.0 {
		t.Errorf("X = %v %v %v", xsum, xhs, xcl)
	}
	if st, _, _ := a.do("GET", "/api/v1/me/portfolio", "", op); st != 403 {
		t.Errorf("운영자 = %d", st)
	}
	if st, _, _ := a.do("GET", "/api/v1/me/portfolio", "", ""); st != 401 {
		t.Errorf("토큰 없음 = %d", st)
	}
	_, m, _ := a.do("GET", "/api/v1/me/portfolio", "", tb)
	raw, _ := json.Marshal(m)
	for _, bad := range []string{"encryptedSecret", "ENC-SECRET", "score", "verdict", "@", "createdBy"} {
		if strings.Contains(string(raw), bad) {
			t.Errorf("응답에 %s", bad)
		}
	}
	if d := mapOf(m["disclosure"]); d["principalProtected"] != false || d["virtualData"] != true {
		t.Errorf("disclosure = %v", d)
	}
}
