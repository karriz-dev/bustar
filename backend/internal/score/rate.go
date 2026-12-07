// Package score 는 STAR Score 10지표 채점, 판매율 손익 시뮬레이션, 보강 재채점을 계산한다.
//
// 순수 함수만 둔다(표준 라이브러리만, 웹 · DB 를 모른다). 돈은 원 단위 int64, 비율은
// bp(10000 = 100%)다. 원장 계산에 부동소수를 쓰지 않는다. 화면 표시용 반올림은
// NewRate 한 곳에서만 한다.
package score

import "strconv"

// BpOne 은 100% 를 bp 로 나타낸 값이다.
const BpOne int64 = 10000

// Rate 는 비율 한 값을 두 가지 꼴로 싣는다.
//
//   - Bp: 0.01% 단위 정수(10000 = 100%). 슬라이더 위치 · 비교용.
//   - Pct: 소수 첫째 자리까지 반올림한 퍼센트(표시용). 정확한 분수에서 바로 반올림한다.
//
// 두 값 모두 정확한 분수(분자/분모)에서 각각 반올림한다(두 번 반올림하지 않는다).
type Rate struct {
	Bp  int64   `json:"bp"`
	Pct float64 `json:"pct"`
}

// NewRate 는 num/den(1 = 100%) 을 Rate 로 바꾼다. den 은 0 보다 커야 하고 |num| 은 9e14 이하(넘침 방지).
// 반올림은 0 에서 먼 쪽(half away from zero).
func NewRate(num, den int64) Rate {
	if den <= 0 {
		return Rate{}
	}
	bp := roundDiv(num*BpOne, den)
	permille := roundDiv(num*1000, den)
	return Rate{Bp: bp, Pct: float64(permille) / 10}
}

// RateFromBp 는 이미 bp 인 값을 Rate 로 바꾼다.
func RateFromBp(bp int64) Rate {
	return NewRate(bp, BpOne)
}

// roundDiv 는 num/den 을 0 에서 먼 쪽으로 반올림한다. den > 0.
func roundDiv(num, den int64) int64 {
	q, r := num/den, num%den
	if r < 0 {
		r = -r
	}
	if 2*r >= den { // r < den 이라 2*r 은 넘치지 않는다
		if num < 0 {
			return q - 1
		}
		return q + 1
	}
	return q
}

// ratio 는 정확한 분수다(den > 0). 판매율 문턱값을 bp 단위 분수로 들고 다닌다.
type ratio struct {
	num int64 // bp 단위 분자
	den int64
}

// atMostBp 는 r <= bp 인가.
func (r ratio) atMostBp(bp int64) bool { return r.num <= bp*r.den }

// rate 는 bp 단위 분수를 Rate 로 바꾼다(분자에 곱하지 않아 넘침이 없다).
func (r ratio) rate() Rate {
	return Rate{Bp: roundDiv(r.num, r.den), Pct: float64(roundDiv(r.num, r.den*10)) / 10}
}

// clamp 는 r 을 [0, 10000] bp 로 자른 정확한 분수를 돌려준다.
func (r ratio) clamp() ratio {
	if r.num < 0 {
		return ratio{0, 1}
	}
	if r.num > BpOne*r.den {
		return ratio{BpOne, 1}
	}
	return r
}

// String 은 "25%" · "18.5%" 꼴(끝의 .0 은 뺀다, 음수는 −)이다 — 규칙 문장용.
func (r Rate) String() string {
	p := r.Pct
	sign := ""
	if p < 0 {
		sign, p = "−", -p
	}
	if p == float64(int64(p)) {
		return sign + strconv.FormatInt(int64(p), 10) + "%"
	}
	return sign + strconv.FormatFloat(p, 'f', 1, 64) + "%"
}
