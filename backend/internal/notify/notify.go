// Package notify 는 투자자 알림의 종류 · 문구 표(api.md §5.8)와 프로세스 안의 실시간 허브(SSE 구독자 목록)다.
// 웹 · DB 를 모른다 — 저장은 store, 스트림 쓰기 · 언제 내는지는 api.
package notify

import (
	"strconv"
	"strings"
)

// Type 은 알림 종류다(api.md §5.8 표).
type Type string

// 알림 종류.
const (
	KYCVerified           Type = "kyc.verified"
	KYCRejected           Type = "kyc.rejected"
	KYCRevoked            Type = "kyc.revoked"
	SubscriptionAllocated Type = "subscription.allocated" // 0주 배정(전액 환급)도 이 종류 — 본문만 다르다
	AllocationDelivered   Type = "allocation.delivered"
	DistributionPaid      Type = "distribution.paid"
	TransferReceived      Type = "transfer.received"
	HoldingBurned         Type = "holding.burned"
	WalletReady           Type = "wallet.ready"
)

// Vars 는 문구 자리에 넣을 값이다.
type Vars struct {
	Event   string // {event} 종목명
	Units   int64  // {units} 주수
	Amount  int64  // {amount} 금액(쉼표를 넣어 적는다)
	PerUnit int64  // {perUnit} 주당 금액(쉼표)
	Reason  string // {reason} 사유(끝의 마침표는 뺀다)
}

type template struct {
	title, body string
	alt         string          // alt 조건일 때의 본문(없으면 body)
	useAlt      func(Vars) bool // alt 를 쓸 조건
	link        string
}

func noReason(v Vars) bool  { return cleanReason(v.Reason) == "" }
func zeroUnits(v Vars) bool { return v.Units <= 0 }

// catalog 는 알림 문구 표다 — **문구를 고칠 곳은 여기 한 곳**(design.md 8.6 과 같게, 숫자는 천 단위 쉼표). 자리 이름:
// {event} 종목명 · {units} 주수 · {amount} 금액 · {perUnit} 주당 금액 · {reason} 사유. link 는 투자자 앱 안의 경로.
var catalog = map[Type]template{
	KYCVerified: {title: "KYC 승인", body: "이제 청약하고 토큰을 받을 수 있습니다.", link: "/wallet"},
	KYCRejected: {title: "KYC 반려", body: "사유: {reason}. 내 지갑에서 다시 신청할 수 있습니다.",
		alt: "신청이 반려되었습니다. 내 지갑에서 다시 신청할 수 있습니다.", useAlt: noReason, link: "/wallet"},
	KYCRevoked: {title: "KYC 철회", body: "허가 목록에서 빠져 다시 승인될 때까지 토큰을 보내거나 받을 수 없습니다.", link: "/wallet"},
	SubscriptionAllocated: {title: "배정 확정 · {event}", body: "{units}주가 배정되었습니다. 토큰은 발행 뒤 내 지갑으로 들어옵니다.",
		alt: "배정된 수량이 없습니다. 청약금은 환급됩니다(모의).", useAlt: zeroUnits, link: "/portfolio"},
	AllocationDelivered: {title: "토큰 도착 · {event}", body: "{units}주가 내 지갑에 들어왔습니다.", link: "/wallet"},
	DistributionPaid: {title: "분배금 도착 · {event}", body: "가상 원화 {amount} vKRW(1주당 {perUnit} vKRW)가 내 지갑에 들어왔습니다.",
		link: "/wallet"},
	TransferReceived: {title: "토큰 받음 · {event}", body: "{units}주를 받았습니다.", link: "/wallet"},
	HoldingBurned:    {title: "토큰 소각 · {event}", body: "정산 · 분배가 끝나 토큰 {units}주가 소각되었습니다.", link: "/portfolio"},
	WalletReady:      {title: "지갑 준비 완료", body: "Solana devnet 에 내 지갑이 만들어졌습니다.", link: "/wallet"},
}

// Types 는 문구 표에 있는 종류 전부다(시험 · 문서용).
func Types() []Type {
	out := make([]Type, 0, len(catalog))
	for t := range catalog {
		out = append(out, t)
	}
	return out
}

// cleanReason 은 사유의 앞뒤 공백과 끝 마침표를 뺀다(본문의 마침표와 겹치지 않게).
func cleanReason(r string) string { return strings.TrimRight(strings.TrimSpace(r), ". ") }

// Render 는 종류와 값으로 제목 · 본문 · 링크를 만든다. 모르는 종류면 ok=false.
func Render(t Type, v Vars) (title, body, link string, ok bool) {
	tp, ok := catalog[t]
	if !ok {
		return "", "", "", false
	}
	body = tp.body
	if tp.useAlt != nil && tp.useAlt(v) {
		body = tp.alt
	}
	r := strings.NewReplacer("{event}", v.Event, "{units}", Comma(v.Units), "{amount}", Comma(v.Amount),
		"{perUnit}", Comma(v.PerUnit), "{reason}", cleanReason(v.Reason))
	return r.Replace(tp.title), r.Replace(body), tp.link, true
}

// Comma 는 정수에 세 자리마다 쉼표를 넣는다(456800 → "456,800").
func Comma(v int64) string {
	neg := v < 0
	if neg {
		v = -v
	}
	s := strconv.FormatInt(v, 10)
	var b strings.Builder
	if neg {
		b.WriteByte('-')
	}
	for i := range len(s) {
		if i > 0 && (len(s)-i)%3 == 0 {
			b.WriteByte(',')
		}
		b.WriteByte(s[i])
	}
	return b.String()
}
