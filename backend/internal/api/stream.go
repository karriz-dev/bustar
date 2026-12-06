package api

import (
	"bufio"
	"bytes"
	"encoding/json"
	"errors"
	"log/slog"
	"net"
	"net/http"
	"slices"
	"strconv"
	"strings"
	"time"

	"github.com/gofiber/fiber/v3"
	"github.com/gofiber/fiber/v3/middleware/requestid"

	"github.com/karriz-dev/bustar/backend/internal/notify"
	"github.com/karriz-dev/bustar/backend/internal/store"
	"github.com/karriz-dev/bustar/backend/seed"
)

// ── 실시간 스트림(SSE, api.md §5.8) — GET /me/stream(투자자) · GET /admin/stream(콘솔) ──
//
// 브라우저는 EventSource 가 아니라 fetch 스트림으로 읽는다(Authorization: Bearer). 처리기는 구독 · 첫 읽기(읽지 않은 수 ·
// Last-Event-ID 다시 보내기)를 끝내고 SendStreamWriter 로 돌아간다 — 그 뒤 쓰기는 fasthttp 의 따로 된 고루틴에서
// 일어나므로 fiber.Ctx 를 만지지 않는다. 쓰기 · Flush 오류(클라이언트가 끊음)면 그 자리에서 끝내고 구독을 뺀다.
// 서버 종료 때는 허브가 모든 구독을 끊어(event: bye) graceful shutdown 이 막히지 않는다.

const (
	streamReplayMax       = 50 // Last-Event-ID 다시 보내기 상한
	defaultStreamPing     = 20 * time.Second
	defaultStreamLifetime = 15 * time.Minute
	streamRetryAfter      = "60"
)

var pingFrame = []byte(": ping\n\n")

// sseFrame 은 SSE 한 건이다(data 는 JSON 한 줄 — json.Marshal 은 줄바꿈을 그대로 쓰지 않는다).
func sseFrame(id int64, event string, data []byte) []byte {
	var b bytes.Buffer
	if id > 0 {
		b.WriteString("id: ")
		b.WriteString(strconv.FormatInt(id, 10))
		b.WriteByte('\n')
	}
	b.WriteString("event: ")
	b.WriteString(event)
	b.WriteString("\ndata: ")
	b.Write(data)
	b.WriteString("\n\n")
	return b.Bytes()
}

func notificationFrame(n store.Notification) []byte {
	b, _ := json.Marshal(toNotificationDTO(n))
	return sseFrame(n.ID, "notification", b)
}

func byeFrame(reason string) []byte {
	b, _ := json.Marshal(map[string]string{"reason": reason})
	return sseFrame(0, "bye", b)
}

func (s *server) streamTimes() (ping, lifetime time.Duration) {
	ping, lifetime = s.Config.Stream.Ping, s.Config.Stream.Lifetime
	if ping <= 0 {
		ping = defaultStreamPing
	}
	if lifetime <= 0 {
		lifetime = defaultStreamLifetime
	}
	return ping, lifetime
}

// streamUserLimit 은 그 계정의 동시 연결 상한이다: 공개 데모 계정(시드 — 투자자 A · B · X, 콘솔 데모 계정)은 여럿이 같은
// 계정을 쓰므로 크게(BUSTAR_STREAM_PER_DEMO_USER, 기본 50), Google 계정은 BUSTAR_STREAM_PER_USER(기본 5).
func (s *server) streamUserLimit(userID string) int {
	perUser, _ := s.hub.Limits()
	if slices.Contains(seed.SeedUserIDs(), userID) && s.Config.Stream.PerDemo > 0 {
		return s.Config.Stream.PerDemo
	}
	return perUser
}

// streamErr 는 구독 실패를 오류 꼴(§1.5)로 바꾼다 — 상한은 429 STREAM_LIMIT.
func (s *server) streamErr(c fiber.Ctx, err error, perUser int) error {
	_, total := s.hub.Limits()
	switch {
	case errors.Is(err, notify.ErrUserLimit):
		c.Set(fiber.HeaderRetryAfter, streamRetryAfter)
		return &Error{Status: http.StatusTooManyRequests, Code: "STREAM_LIMIT",
			Message: "이 계정의 실시간 연결이 너무 많습니다. 다른 탭을 닫거나 잠시 뒤 다시 시도해 주세요.",
			Details: map[string]any{"scope": "user", "limit": perUser}}
	case errors.Is(err, notify.ErrGlobalLimit):
		c.Set(fiber.HeaderRetryAfter, streamRetryAfter)
		return &Error{Status: http.StatusTooManyRequests, Code: "STREAM_LIMIT",
			Message: "지금 실시간 연결이 많습니다. 잠시 뒤 다시 시도해 주세요(공개 데모 보호).",
			Details: map[string]any{"scope": "global", "limit": total}}
	case errors.Is(err, notify.ErrClosed):
		return newErr(http.StatusServiceUnavailable, "UNAVAILABLE", "서버가 다시 시작하는 중입니다. 잠시 뒤 다시 시도해 주세요.")
	}
	return err
}

// lastEventID 는 요청 머리 Last-Event-ID(알림 id)다.
func lastEventID(c fiber.Ctx) (int64, bool) {
	raw := strings.TrimSpace(c.Get("Last-Event-ID"))
	if raw == "" {
		return 0, false
	}
	v, err := strconv.ParseInt(raw, 10, 64)
	if err != nil || v < 0 {
		return 0, false
	}
	return v, true
}

// openStream 은 GET /api/v1/me/stream(KindInvestor) · /api/v1/admin/stream(KindOps).
func (s *server) openStream(kind notify.Kind) fiber.Handler {
	return func(c fiber.Ctx) error {
		p := PrincipalFrom(c)
		limit := s.streamUserLimit(p.UserID)
		sub, err := s.hub.SubscribeLimit(p.UserID, kind, limit)
		if err != nil {
			return s.streamErr(c, err, limit)
		}
		started := false
		defer func() {
			if !started {
				s.hub.Unsubscribe(sub)
			}
		}()
		// 구독을 먼저 하고 DB 를 읽는다 — 그 사이 커밋된 알림은 버퍼에 쌓이고, 다시 보낸 것과 겹치면 id 로 거른다.
		var unread, after int64
		var frames [][]byte
		if kind == notify.KindInvestor {
			if unread, err = s.Store.UnreadNotifications(c.Context(), p.UserID); err != nil {
				return err
			}
			if last, ok := lastEventID(c); ok {
				after = last
				rows, err := s.Store.NotificationsAfter(c.Context(), p.UserID, last, streamReplayMax)
				if err != nil {
					return err
				}
				for _, r := range rows {
					frames = append(frames, notificationFrame(r))
					after = max(after, r.ID)
				}
			}
		}
		ready, _ := json.Marshal(map[string]any{"unread": unread, "serverTime": time.Now().UTC()})
		frames = append([][]byte{sseFrame(0, "ready", ready)}, frames...)

		ping, lifetime := s.streamTimes()
		c.Set(fiber.HeaderContentType, "text/event-stream")
		c.Set(fiber.HeaderCacheControl, "no-store")
		c.Set("X-Accel-Buffering", "no") // nginx 버퍼링 끔(이 응답만)
		// 서버 WriteTimeout(30초)이 스트림을 끊지 않게 이 연결의 쓰기 마감을 수명 + 여유로 둔다(처리기가 정하면 fasthttp 가
		// 덮어쓰지 않는다). 읽지 않는 클라이언트도 이 시각에는 끊긴다.
		_ = c.RequestCtx().SetWriteDeadline(time.Now().Add(lifetime + 2*ping))
		// 끊김을 바로 알아채기: 스트림 응답은 Connection: close 라 이 연결에서 다음 요청을 읽지 않는다 — 그동안 연결을 한
		// 바이트씩 읽어 EOF(프록시 · 클라이언트가 닫음)면 구독을 바로 뺀다(쓰기 실패를 기다리면 ping 두세 번 ≈ 60초).
		// 서버 ReadTimeout(15초)이 읽기를 끊지 않게 읽기 마감을 푼다. 스트림이 끝나면 fasthttp 가 연결을 닫아 읽기도 끝난다.
		c.RequestCtx().SetConnectionClose()
		var conn net.Conn
		if c.RequestCtx().SetReadDeadline(time.Time{}) == nil {
			conn = c.RequestCtx().Conn()
		}
		st := &sseStream{hub: s.hub, sub: sub, frames: frames, after: after, ping: ping, lifetime: lifetime, log: s.Log,
			requestID: requestid.FromContext(c), replayed: len(frames) - 1, conn: conn}
		s.Log.Info("stream open", "kind", kind.String(), "user", p.UserID, "requestId", st.requestID,
			"replayed", st.replayed, "active", s.hub.Total())
		started = true
		return c.SendStreamWriter(st.run)
	}
}

// sseStream 은 연결 하나의 쓰기 고루틴이다(fiber.Ctx 를 쓰지 않는다).
type sseStream struct {
	hub       *notify.Hub
	sub       *notify.Sub
	frames    [][]byte // ready + 다시 보낼 알림
	after     int64    // 이 id 이하의 알림은 이미 보냈다(다시 보내기와 겹침 거르기)
	ping      time.Duration
	lifetime  time.Duration
	log       *slog.Logger
	requestID string
	replayed  int
	conn      net.Conn // 닫힘 감지용(없으면 쓰기 실패로만 안다)
}

// watchClose 는 연결이 닫히면(EOF · 오류) 구독을 허브에서 바로 뺀다 — 자리를 돌려주고 쓰기 고루틴을 깨운다.
// 클라이언트가 보낸 바이트(있을 수 없지만)는 버린다. 살아 있는 연결은 건드리지 않는다.
func (st *sseStream) watchClose() {
	buf := make([]byte, 1)
	for {
		if _, err := st.conn.Read(buf); err != nil {
			st.hub.Drop(st.sub, notify.ReasonGone)
			return
		}
	}
}

func (st *sseStream) run(w *bufio.Writer) {
	start := time.Now()
	reason, sent := "client_gone", 0
	defer func() {
		if r := recover(); r != nil {
			reason = "panic"
			st.log.Error("stream panic", "requestId", st.requestID, "panic", r)
		}
		st.hub.Unsubscribe(st.sub)
		st.log.Info("stream closed", "kind", st.sub.Kind.String(), "user", st.sub.UserID, "requestId", st.requestID,
			"reason", reason, "sent", sent, "seconds", int(time.Since(start).Seconds()))
	}()
	if st.conn != nil {
		go st.watchClose()
	}
	write := func(b []byte) bool {
		if _, err := w.Write(b); err != nil {
			return false
		}
		return w.Flush() == nil
	}
	for _, f := range st.frames {
		if !write(f) {
			return
		}
		sent++
	}
	ping := time.NewTicker(st.ping)
	defer ping.Stop()
	life := time.NewTimer(st.lifetime)
	defer life.Stop()
	for {
		select {
		case m := <-st.sub.C():
			if m.ID > 0 && m.ID <= st.after {
				continue // 다시 보내기로 이미 보냄
			}
			if !write(sseFrame(m.ID, m.Event, m.Data)) {
				return
			}
			sent++
		case <-ping.C:
			if !write(pingFrame) {
				return
			}
		case <-life.C:
			reason = "lifetime"
			write(byeFrame(reason))
			return
		case <-st.sub.Done():
			reason = st.sub.Reason()
			if reason != notify.ReasonGone { // 닫힌 연결에는 쓰지 않는다
				write(byeFrame(reason))
			}
			return
		}
	}
}
