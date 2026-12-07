package alloc

import "testing"

// 덱 04②: 초과청약 1.3배 안분 — 투자자 A 52주 → 40주(40만 원), 비율 76.9%.
func TestWave27Oversubscription(t *testing.T) {
	lines := []Line{{"a", 52}}
	v := VirtualUnits(40000, 52, 13000)
	if v != 51948 {
		t.Fatalf("가상 청약 %d", v)
	}
	r := Allocate(40000, lines, v)
	if r.Total != 52000 || !r.Prorated || r.Lines[0].Allocated != 40 {
		t.Fatalf("%+v", r)
	}
	if r.Ratio.Bp != 7692 || r.Ratio.Pct != 76.9 || r.Demand.Bp != 13000 || r.Demand.Pct != 130 {
		t.Fatalf("비율 %+v 경쟁률 %+v", r.Ratio, r.Demand)
	}
	if r.Allocated+r.VirtualAllocated+r.Unallocated != 40000 || r.Unallocated < 0 {
		t.Fatalf("합 %+v", r)
	}
}

// 새 투자자가 더해져도 가상 청약이 줄어 합계가 52,000 이라 A 는 늘 40주.
func TestVirtualAdjustsKeepsA40(t *testing.T) {
	lines := []Line{{"a", 52}, {"g", 13}, {"h", 1}}
	r := Allocate(40000, lines, VirtualUnits(40000, 66, 13000))
	if r.Total != 52000 || r.Lines[0].Allocated != 40 || r.Lines[1].Allocated != 10 || r.Lines[2].Allocated != 0 {
		t.Fatalf("%+v", r.Lines)
	}
}

func TestUndersubscribedAllocatesAsApplied(t *testing.T) {
	r := Allocate(40000, []Line{{"a", 52}, {"b", 30}}, 0)
	if r.Prorated || r.Lines[0].Allocated != 52 || r.Lines[1].Allocated != 30 || r.Unallocated != 40000-82 || r.Ratio.Bp != 10000 {
		t.Fatalf("%+v", r)
	}
	if VirtualUnits(40000, 60000, 13000) != 0 || VirtualUnits(40000, 0, 0) != 0 {
		t.Error("VirtualUnits 바닥")
	}
}

func TestRealOversubscriptionFloors(t *testing.T) {
	r := Allocate(10, []Line{{"a", 7}, {"b", 7}}, 0) // 14 > 10: floor(7×10/14) = 5
	if r.Lines[0].Allocated != 5 || r.Lines[1].Allocated != 5 || r.Unallocated != 0 {
		t.Fatalf("%+v", r)
	}
	r = Allocate(10, []Line{{"a", 3}, {"b", 3}, {"c", 6}}, 0) // 12: 2,2,5 → 남는 1
	if r.Allocated != 9 || r.Unallocated != 1 {
		t.Fatalf("%+v", r)
	}
}

// D-49: 가상 청약 몫이 버림 끝수를 받는다 — 모집 주수가 늘 다 배정된다(신탁 잔액 = 사업비).
func TestVirtualAbsorbsRemainder(t *testing.T) {
	r := Allocate(160000, []Line{{"a", 65}}, VirtualUnits(160000, 65, 13000)) // BRF-27: A 65 → 50
	if r.Lines[0].Allocated != 50 || r.Allocated+r.VirtualAllocated != 160000 || r.Unallocated != 0 {
		t.Fatalf("%+v", r)
	}
	r = Allocate(40000, []Line{{"a", 52}, {"g", 13}, {"h", 1}}, VirtualUnits(40000, 66, 13000)) // 끝수가 생기는 경우
	if r.Unallocated != 0 || r.Allocated+r.VirtualAllocated != 40000 || r.VirtualAllocated > r.Virtual {
		t.Fatalf("%+v", r)
	}
	r = Allocate(10, []Line{{"a", 3}, {"b", 3}, {"c", 6}}, 0) // 가상 없음 — 전과 같이 미배정
	if r.Unallocated != 1 {
		t.Fatalf("%+v", r)
	}
}
