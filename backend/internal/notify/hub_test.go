package notify

import (
	"errors"
	"strings"
	"sync"
	"testing"
)

func TestHubLimits(t *testing.T) {
	h := NewHub(2, 3, 4)
	a1, err := h.Subscribe("a", KindInvestor)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := h.Subscribe("a", KindInvestor); err != nil {
		t.Fatal(err)
	}
	if _, err := h.Subscribe("a", KindOps); !errors.Is(err, ErrUserLimit) {
		t.Fatalf("계정당 3번째 = %v, ErrUserLimit 이어야", err)
	}
	if _, err := h.Subscribe("b", KindOps); err != nil {
		t.Fatal(err)
	}
	if _, err := h.Subscribe("c", KindInvestor); !errors.Is(err, ErrGlobalLimit) {
		t.Fatalf("전체 4번째 = %v, ErrGlobalLimit 이어야", err)
	}
	h.Unsubscribe(a1)
	h.Unsubscribe(a1) // 두 번 불러도 된다
	if h.Total() != 2 || h.Count("a") != 1 {
		t.Fatalf("뺀 뒤 total=%d a=%d", h.Total(), h.Count("a"))
	}
	if _, err := h.Subscribe("c", KindInvestor); err != nil {
		t.Fatalf("자리가 난 뒤 = %v", err)
	}
	select {
	case <-a1.Done():
		if a1.Reason() != ReasonClosed {
			t.Errorf("reason = %s", a1.Reason())
		}
	default:
		t.Error("Unsubscribe 뒤 Done 이 닫혀야")
	}
}

func TestHubPublishRouting(t *testing.T) {
	h := NewHub(5, 10, 4)
	inv, _ := h.Subscribe("u1", KindInvestor)
	other, _ := h.Subscribe("u2", KindInvestor)
	ops1, _ := h.Subscribe("op", KindOps)
	ops2, _ := h.Subscribe("br", KindOps)

	if n := h.Publish("u1", Message{ID: 7, Event: "notification", Data: []byte(`{}`)}); n != 1 {
		t.Fatalf("Publish u1 = %d", n)
	}
	if m := <-inv.C(); m.ID != 7 {
		t.Errorf("u1 받음 = %+v", m)
	}
	select {
	case m := <-other.C():
		t.Errorf("다른 계정이 받음: %+v", m)
	default:
	}
	if !h.HasOps() {
		t.Fatal("HasOps")
	}
	if n := h.PublishOps(Message{Event: "ops", Data: []byte(`{"topic":"kyc"}`)}); n != 2 {
		t.Fatalf("PublishOps = %d", n)
	}
	for _, s := range []*Sub{ops1, ops2} {
		if m := <-s.C(); m.Event != "ops" {
			t.Errorf("ops 받음 = %+v", m)
		}
	}
	select {
	case m := <-inv.C():
		t.Errorf("투자자 구독이 ops 를 받음: %+v", m)
	default:
	}
	// 콘솔 계정의 투자자 Publish 는 ops 구독자에게 가지 않는다.
	if n := h.Publish("op", Message{ID: 1}); n != 0 {
		t.Errorf("ops 구독자에게 notification = %d", n)
	}
}

// 느린 구독자: 버퍼가 차면 허브가 끊고(Publish 는 막히지 않는다) 다른 구독자는 그대로 받는다.
func TestHubDropsSlowSubscriber(t *testing.T) {
	h := NewHub(5, 10, 2)
	slow, _ := h.Subscribe("u1", KindInvestor)
	fast, _ := h.Subscribe("u1", KindInvestor)
	for i := range 3 {
		h.Publish("u1", Message{ID: int64(i + 1)})
		<-fast.C()
	}
	select {
	case <-slow.Done():
		if slow.Reason() != ReasonSlow {
			t.Errorf("reason = %s", slow.Reason())
		}
	default:
		t.Fatal("버퍼가 찬 구독자는 끊어야")
	}
	if h.Count("u1") != 1 {
		t.Errorf("끊은 뒤 연결 수 = %d", h.Count("u1"))
	}
	h.Unsubscribe(slow) // 끊긴 뒤 Unsubscribe 해도 까닭은 slow 그대로
	if slow.Reason() != ReasonSlow || h.Total() != 1 {
		t.Errorf("reason=%s total=%d", slow.Reason(), h.Total())
	}
}

func TestHubCloseAndConcurrency(t *testing.T) {
	h := NewHub(5, 500, 256) // 버퍼가 넉넉해 끊기는 구독자 없음
	var wg sync.WaitGroup
	subs := make(chan *Sub, 100)
	for i := range 100 {
		wg.Add(1)
		go func() {
			defer wg.Done()
			s, err := h.Subscribe("u"+string(rune('a'+i%20)), Kind(i%2))
			if err == nil {
				subs <- s
			}
			h.Publish("ua", Message{ID: int64(i)})
			h.PublishOps(Message{Event: "ops"})
		}()
	}
	wg.Wait()
	close(subs)
	if h.Total() != 100 {
		t.Fatalf("total = %d", h.Total())
	}
	h.Close()
	for s := range subs {
		<-s.Done()
		if s.Reason() != ReasonShutdown {
			t.Errorf("Close 뒤 reason = %s", s.Reason())
		}
	}
	if _, err := h.Subscribe("x", KindInvestor); !errors.Is(err, ErrClosed) {
		t.Errorf("Close 뒤 Subscribe = %v", err)
	}
	if h.Total() != 0 {
		t.Errorf("Close 뒤 total = %d", h.Total())
	}
}

func TestRenderCatalog(t *testing.T) {
	cases := []struct {
		t           Type
		v           Vars
		title, body string
		link        string
	}{
		{KYCVerified, Vars{}, "KYC 승인", "이제 청약하고 토큰을 받을 수 있습니다.", "/wallet"},
		{KYCRejected, Vars{}, "KYC 반려", "신청이 반려되었습니다. 내 지갑에서 다시 신청할 수 있습니다.", "/wallet"},
		{KYCRejected, Vars{Reason: " 서류가 흐립니다. "}, "KYC 반려", "사유: 서류가 흐립니다. 내 지갑에서 다시 신청할 수 있습니다.", "/wallet"},
		{KYCRevoked, Vars{}, "KYC 철회", "허가 목록에서 빠져 다시 승인될 때까지 토큰을 보내거나 받을 수 없습니다.", "/wallet"},
		{SubscriptionAllocated, Vars{Event: "광안 웨이브", Units: 40}, "배정 확정 · 광안 웨이브", "40주가 배정되었습니다. 토큰은 발행 뒤 내 지갑으로 들어옵니다.", "/portfolio"},
		{SubscriptionAllocated, Vars{Event: "W", Units: 0, Amount: 10000}, "배정 확정 · W", "배정된 수량이 없습니다. 청약금은 환급됩니다(모의).", "/portfolio"},
		{AllocationDelivered, Vars{Event: "W", Units: 1200}, "토큰 도착 · W", "1,200주가 내 지갑에 들어왔습니다.", "/wallet"},
		{DistributionPaid, Vars{Event: "W", Amount: 456800, PerUnit: 11420}, "분배금 도착 · W", "가상 원화 456,800 vKRW(1주당 11,420 vKRW)가 내 지갑에 들어왔습니다.", "/wallet"},
		{TransferReceived, Vars{Event: "W", Units: 5}, "토큰 받음 · W", "5주를 받았습니다.", "/wallet"},
		{HoldingBurned, Vars{Event: "W", Units: 1200}, "토큰 소각 · W", "정산 · 분배가 끝나 토큰 1,200주가 소각되었습니다.", "/portfolio"},
		{WalletReady, Vars{}, "지갑 준비 완료", "Solana devnet 에 내 지갑이 만들어졌습니다.", "/wallet"},
	}
	for _, c := range cases {
		title, body, link, ok := Render(c.t, c.v)
		if !ok || title != c.title || body != c.body || link != c.link {
			t.Errorf("%s = %q %q %q %v", c.t, title, body, link, ok)
		}
	}
	if len(Types()) != 9 {
		t.Errorf("종류 %d개 — 계약은 9개", len(Types()))
	}
	if _, _, _, ok := Render("nope", Vars{}); ok {
		t.Error("모르는 종류")
	}
	for _, ty := range Types() {
		title, body, link, _ := Render(ty, Vars{Event: "E", Units: 1, Amount: 1, PerUnit: 1})
		if strings.Contains(title+body, "{") || !strings.HasPrefix(link, "/") {
			t.Errorf("%s 자리가 남음: %q %q", ty, title, body)
		}
	}
	if Comma(-1234567) != "-1,234,567" || Comma(0) != "0" || Comma(999) != "999" {
		t.Error("Comma")
	}
}

// SubscribeLimit 은 그 계정만 상한을 바꾼다(전체 상한은 그대로). Drop 은 그 구독만 빼고 두 번 불러도 된다.
func TestHubSubscribeLimitAndDrop(t *testing.T) {
	h := NewHub(2, 4, 8)
	var demo []*Sub
	for range 3 {
		s, err := h.SubscribeLimit("demo", KindInvestor, 3)
		if err != nil {
			t.Fatal(err)
		}
		demo = append(demo, s)
	}
	if _, err := h.SubscribeLimit("demo", KindInvestor, 3); !errors.Is(err, ErrUserLimit) {
		t.Errorf("데모 4번째 = %v", err)
	}
	if _, err := h.Subscribe("google", KindInvestor); err != nil {
		t.Fatal(err)
	}
	if _, err := h.SubscribeLimit("other", KindOps, 10); !errors.Is(err, ErrGlobalLimit) {
		t.Errorf("전체 상한 = %v", err)
	}
	h.Drop(demo[0], ReasonGone)
	h.Drop(demo[0], ReasonGone)
	if h.Count("demo") != 2 || h.Total() != 3 || demo[0].Reason() != ReasonGone {
		t.Errorf("Drop 뒤 count=%d total=%d reason=%s", h.Count("demo"), h.Total(), demo[0].Reason())
	}
	select {
	case <-demo[1].Done():
		t.Error("다른 구독이 끊김")
	default:
	}
	h.Unsubscribe(demo[0]) // 이미 빠진 구독 — 아무 일 없음
	if h.Total() != 3 {
		t.Errorf("total = %d", h.Total())
	}
}
