package api

import (
	"bufio"
	"encoding/json"
	"io"
	"log/slog"
	"net"
	"strings"
	"testing"
	"time"

	"github.com/karriz-dev/bustar/backend/internal/notify"
	"github.com/karriz-dev/bustar/backend/internal/store"
	"github.com/karriz-dev/bustar/backend/seed"
)

// sseEvent 는 시험용으로 읽은 SSE 한 건(주석이면 comment).
type sseEvent struct {
	id, event, data, comment string
	at                       time.Time
}

// readSSE 는 SSE 를 건 단위로 읽어 ch 로 보낸다(빈 줄에서 한 건).
func readSSE(r io.Reader, ch chan<- sseEvent) {
	defer close(ch)
	br := bufio.NewReader(r)
	var cur sseEvent
	for {
		line, err := br.ReadString('\n')
		if err != nil {
			return
		}
		line = strings.TrimRight(line, "\n")
		switch {
		case line == "":
			cur.at = time.Now()
			ch <- cur
			cur = sseEvent{}
		case strings.HasPrefix(line, ":"):
			cur.comment = strings.TrimSpace(line[1:])
		case strings.HasPrefix(line, "id: "):
			cur.id = line[4:]
		case strings.HasPrefix(line, "event: "):
			cur.event = line[7:]
		case strings.HasPrefix(line, "data: "):
			cur.data = line[6:]
		}
	}
}

func nextSSE(t *testing.T, ch <-chan sseEvent, within time.Duration) sseEvent {
	t.Helper()
	select {
	case e, ok := <-ch:
		if !ok {
			t.Fatal("스트림이 끝났다")
		}
		return e
	case <-time.After(within):
		t.Fatalf("%s 안에 다음 건이 오지 않았다", within)
	}
	return sseEvent{}
}

func runStream(t *testing.T, st *sseStream) <-chan sseEvent {
	t.Helper()
	pr, pw := io.Pipe()
	ch := make(chan sseEvent, 32)
	go readSSE(pr, ch)
	go func() {
		bw := bufio.NewWriter(pw)
		st.run(bw)
		_ = pw.Close()
	}()
	return ch
}

// 스트림 쓰기: ready → 다시 보내기 → 새 알림(id · event · data 한 줄) → ping 주석 → 수명이 끝나면 bye.
// 다시 보낸 것과 겹친 알림(id ≤ after)은 거른다.
func TestSSEStreamFrames(t *testing.T) {
	hub := notify.NewHub(5, 10, 8)
	sub, _ := hub.Subscribe("u1", notify.KindInvestor)
	link, code := "/wallet", "WAVE-27"
	replay := store.Notification{ID: 41, UserID: "u1", Type: "kyc.verified", Title: "KYC 승인", Body: "본문", Link: &link,
		Data: store.JSONB(`{"kycStatus":"verified"}`), CreatedAt: time.Date(2026, 12, 6, 1, 2, 3, 0, time.UTC)}
	ready, _ := json.Marshal(map[string]any{"unread": 3, "serverTime": time.Now().UTC()})
	st := &sseStream{hub: hub, sub: sub, frames: [][]byte{sseFrame(0, "ready", ready), notificationFrame(replay)}, after: 41,
		ping: 60 * time.Millisecond, lifetime: 400 * time.Millisecond, log: slog.New(slog.NewTextHandler(io.Discard, nil))}
	ch := runStream(t, st)

	e := nextSSE(t, ch, time.Second)
	if e.event != "ready" || e.id != "" || !strings.Contains(e.data, `"unread":3`) || !strings.Contains(e.data, `"serverTime"`) {
		t.Fatalf("ready = %+v", e)
	}
	e = nextSSE(t, ch, time.Second)
	if e.event != "notification" || e.id != "41" {
		t.Fatalf("다시 보내기 = %+v", e)
	}
	var n map[string]any
	if err := json.Unmarshal([]byte(e.data), &n); err != nil {
		t.Fatalf("data 가 JSON 한 줄이 아니다: %s", e.data)
	}
	if n["id"] != "41" || n["type"] != "kyc.verified" || n["link"] != "/wallet" || n["eventCode"] != nil || n["readAt"] != nil {
		t.Errorf("Notification = %v", n)
	}
	if d := n["data"].(map[string]any); d["kycStatus"] != "verified" {
		t.Errorf("data = %v", d)
	}

	// 겹친 id 41 은 거르고, 42 는 바로 온다(버퍼링 없이).
	hub.Publish("u1", notify.Message{ID: 41, Event: "notification", Data: []byte(`{"id":"41"}`)})
	sent := time.Now()
	hub.Publish("u1", notify.Message{ID: 42, Event: "notification", Data: []byte(`{"id":"42","eventCode":"` + code + `"}`)})
	for {
		e = nextSSE(t, ch, time.Second)
		if e.comment == "ping" {
			continue
		}
		break
	}
	if e.id != "42" || e.event != "notification" || !strings.Contains(e.data, code) {
		t.Fatalf("새 알림 = %+v", e)
	}
	if lag := e.at.Sub(sent); lag > 200*time.Millisecond {
		t.Errorf("알림이 늦다: %s", lag)
	}
	// ping 주석은 간격대로.
	var pings []time.Time
	for {
		e = nextSSE(t, ch, time.Second)
		if e.comment == "ping" {
			pings = append(pings, e.at)
			continue
		}
		break
	}
	if len(pings) < 3 {
		t.Errorf("ping %d번(60ms 간격, 수명 400ms)", len(pings))
	}
	if e.event != "bye" || e.data != `{"reason":"lifetime"}` {
		t.Fatalf("수명 끝 = %+v", e)
	}
	if _, ok := <-ch; ok {
		t.Error("bye 뒤에 스트림이 닫혀야")
	}
	if hub.Total() != 0 {
		t.Errorf("끝난 뒤 구독이 남음: %d", hub.Total())
	}
}

// 서버 종료(허브 Close) · 느린 구독자(허브가 끊음)는 bye 에 까닭을 싣고 닫는다. 콘솔 ops 는 id 줄이 없다.
func TestSSEStreamByeReasons(t *testing.T) {
	log := slog.New(slog.NewTextHandler(io.Discard, nil))
	hub := notify.NewHub(5, 10, 1)
	sub, _ := hub.Subscribe("op", notify.KindOps)
	ch := runStream(t, &sseStream{hub: hub, sub: sub, frames: [][]byte{sseFrame(0, "ready", []byte(`{"unread":0}`))},
		ping: time.Hour, lifetime: time.Hour, log: log})
	if e := nextSSE(t, ch, time.Second); e.event != "ready" {
		t.Fatalf("ready = %+v", e)
	}
	hub.PublishOps(notify.Message{Event: "ops", Data: []byte(`{"topic":"kyc","action":"applied"}`)})
	if e := nextSSE(t, ch, time.Second); e.event != "ops" || e.id != "" || !strings.Contains(e.data, `"applied"`) {
		t.Fatalf("ops = %+v", e)
	}
	hub.Close()
	if e := nextSSE(t, ch, time.Second); e.event != "bye" || e.data != `{"reason":"shutdown"}` {
		t.Fatalf("종료 = %+v", e)
	}

	// 느린 구독자: 쓰기가 막힌 사이 버퍼(1)가 넘치면 허브가 끊는다 → 풀리면 bye slow.
	hub2 := notify.NewHub(5, 10, 1)
	sub2, _ := hub2.Subscribe("u", notify.KindInvestor)
	pr, pw := io.Pipe()
	done := make(chan struct{})
	go func() {
		(&sseStream{hub: hub2, sub: sub2, frames: [][]byte{sseFrame(0, "ready", []byte(`{}`))}, ping: time.Hour,
			lifetime: time.Hour, log: log}).run(bufio.NewWriter(pw))
		_ = pw.Close()
		close(done)
	}()
	for i := range 5 { // 아무도 읽지 않아 ready 쓰기에서 막힌 동안 보낸다
		hub2.Publish("u", notify.Message{ID: int64(i + 1), Event: "notification", Data: []byte(`{}`)})
	}
	if hub2.Count("u") != 0 {
		t.Fatal("버퍼가 찬 구독자는 허브에서 빠져야")
	}
	ch2 := make(chan sseEvent, 16)
	go readSSE(pr, ch2)
	var last sseEvent
	for e := range ch2 {
		last = e
	}
	<-done
	if last.event != "bye" || last.data != `{"reason":"slow"}` {
		t.Errorf("느린 구독자 마지막 = %+v", last)
	}
}

func TestSSEFrameFormat(t *testing.T) {
	if got := string(sseFrame(7, "notification", []byte(`{"a":1}`))); got != "id: 7\nevent: notification\ndata: {\"a\":1}\n\n" {
		t.Errorf("frame = %q", got)
	}
	if got := string(sseFrame(0, "ops", []byte(`{}`))); got != "event: ops\ndata: {}\n\n" {
		t.Errorf("ops frame = %q", got)
	}
	if string(pingFrame) != ": ping\n\n" {
		t.Errorf("ping = %q", pingFrame)
	}
}

// 연결이 닫히면(프록시가 끊음) ping 을 기다리지 않고 바로 구독을 뺀다 — 닫힌 연결에는 bye 도 쓰지 않는다.
func TestSSEStreamClientGone(t *testing.T) {
	hub := notify.NewHub(5, 10, 8)
	sub, _ := hub.Subscribe("u1", notify.KindInvestor)
	other, _ := hub.Subscribe("u1", notify.KindInvestor) // 살아 있는 다른 탭 — 건드리지 않는다
	serverSide, clientSide := net.Pipe()
	st := &sseStream{hub: hub, sub: sub, frames: [][]byte{sseFrame(0, "ready", []byte(`{}`))}, ping: time.Hour,
		lifetime: time.Hour, log: slog.New(slog.NewTextHandler(io.Discard, nil)), conn: serverSide}
	ch := runStream(t, st)
	if e := nextSSE(t, ch, time.Second); e.event != "ready" {
		t.Fatalf("ready = %+v", e)
	}
	start := time.Now()
	_ = clientSide.Close()
	var last sseEvent
	for e := range ch {
		last = e
	}
	if took := time.Since(start); took > time.Second {
		t.Errorf("닫힘을 늦게 알아챔: %s", took)
	}
	if last.event == "bye" {
		t.Errorf("닫힌 연결에 bye: %+v", last)
	}
	if sub.Reason() != notify.ReasonGone || hub.Count("u1") != 1 {
		t.Errorf("reason=%s count=%d", sub.Reason(), hub.Count("u1"))
	}
	select {
	case <-other.Done():
		t.Error("살아 있는 연결이 끊김")
	default:
	}
}

// 계정당 상한: 공개 데모 계정(시드)은 크게, Google 계정은 기본값. 전체 상한은 같다.
func TestStreamUserLimit(t *testing.T) {
	s := &server{hub: notify.NewHub(5, 500, 64)}
	s.Config.Stream.PerDemo = 50
	for _, id := range seed.SeedUserIDs() {
		if got := s.streamUserLimit(id); got != 50 {
			t.Errorf("데모 계정 %s = %d", id, got)
		}
	}
	if got := s.streamUserLimit("7f9c2b1e-0000-4000-8000-0000000000aa"); got != 5 {
		t.Errorf("Google 계정 = %d", got)
	}
	s.Config.Stream.PerDemo = 0 // 설정이 없으면 기본값
	if got := s.streamUserLimit(seed.UserInvestorA); got != 5 {
		t.Errorf("설정 없음 = %d", got)
	}
}
