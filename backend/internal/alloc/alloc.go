// Package alloc 는 청약 배정(안분) 계산이다 — 순수 함수, 표준 라이브러리 + score(비율 꼴)만.
//
// 규칙(api.md §5.3.4 · §5.3.5):
//   - 청약 합계 ≤ 모집 주수면 청약대로 배정한다.
//   - 넘으면 안분: 배정 = floor(청약 × 모집 주수 ÷ 청약 합계) — 1주 단위 버림. 남는 주수는 배정하지 않는다.
//   - 시드 종목은 덱 04② "초과청약 1.3배"를 재현하려고 가상 청약(다른 채널 · 모의)이 청약 합계를 모집 주수 × 목표
//     경쟁률로 맞춘다(실제 청약이 그보다 크면 0). 가상 청약 몫은 체인 밖(계좌부 · 신탁 모의)이다.
//
// 돈은 원 단위 int64. 비율은 표시용 Rate 로만 내고 배정 계산은 정수 분수로 한다.
package alloc

import "github.com/karriz-dev/bustar/backend/internal/score"

// Line 은 청약 한 건이다.
type Line struct {
	Key   string // 청약 ID
	Units int64  // 청약 주수(>= 1)
}

// LineResult 는 청약 한 건의 배정이다.
type LineResult struct {
	Key       string `json:"key"`
	Units     int64  `json:"units"`
	Allocated int64  `json:"allocated"`
}

// Result 는 배정 계산 결과다.
type Result struct {
	Offered          int64        `json:"offered"`          // 모집 주수
	Applied          int64        `json:"applied"`          // 실제 청약 합계
	Virtual          int64        `json:"virtual"`          // 가상 청약 주수(시드 종목만)
	Total            int64        `json:"total"`            // Applied + Virtual
	Prorated         bool         `json:"prorated"`         // 안분했는가(Total > Offered)
	Ratio            score.Rate   `json:"ratio"`            // 배정 비율 = Offered ÷ Total(안분 때), 아니면 100%
	Demand           score.Rate   `json:"demand"`           // 경쟁률 = Total ÷ Offered
	Lines            []LineResult `json:"lines"`            // 실제 청약 줄(입력 순서)
	Allocated        int64        `json:"allocated"`        // 실제 청약 배정 합
	VirtualAllocated int64        `json:"virtualAllocated"` // 가상 청약 배정
	Unallocated      int64        `json:"unallocated"`      // 버림으로 남은 주수
}

// VirtualUnits 는 가상 청약 주수다: 모집 주수 × targetBp ÷ 10000 − 실제 청약 합계(0 이상). targetBp <= 0 이면 0.
func VirtualUnits(offered, applied, targetBp int64) int64 {
	if targetBp <= 0 || offered <= 0 {
		return 0
	}
	return max(offered*targetBp/score.BpOne-applied, 0)
}

// Allocate 는 배정을 계산한다. offered > 0, 각 Units >= 0 이어야 한다.
func Allocate(offered int64, lines []Line, virtual int64) Result {
	r := Result{Offered: offered, Virtual: max(virtual, 0), Lines: make([]LineResult, 0, len(lines))}
	for _, l := range lines {
		r.Applied += max(l.Units, 0)
	}
	r.Total = r.Applied + r.Virtual
	r.Prorated = r.Total > offered
	share := func(u int64) int64 {
		if !r.Prorated {
			return u
		}
		return u * offered / r.Total // 1주 단위 버림
	}
	for _, l := range lines {
		a := share(max(l.Units, 0))
		r.Lines = append(r.Lines, LineResult{Key: l.Key, Units: l.Units, Allocated: a})
		r.Allocated += a
	}
	r.VirtualAllocated = share(r.Virtual)
	if r.Prorated && r.Virtual > 0 { // 가상 청약 몫(다른 채널 · 모의)이 버림 끝수를 받는다 — 모집액이 늘 다 모인다(신탁 대사, D-49)
		r.VirtualAllocated = min(offered-r.Allocated, r.Virtual)
	}
	r.Unallocated = offered - r.Allocated - r.VirtualAllocated
	if r.Prorated {
		r.Ratio = score.NewRate(offered, r.Total)
	} else {
		r.Ratio = score.RateFromBp(score.BpOne)
	}
	if offered > 0 {
		r.Demand = score.NewRate(r.Total, offered)
	}
	return r
}
