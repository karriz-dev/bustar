package api

import (
	"context"
	"encoding/json"
	"strconv"
	"strings"
	"time"

	"github.com/gofiber/fiber/v3"

	"github.com/karriz-dev/bustar/backend/internal/domain"
	"github.com/karriz-dev/bustar/backend/internal/notify"
	"github.com/karriz-dev/bustar/backend/internal/score"
	"github.com/karriz-dev/bustar/backend/internal/store"
	"github.com/karriz-dev/bustar/backend/seed"
)

// ── 투자자 알림(api.md §5.8) · 콘솔 실시간 ──────────────────────────
//
// 규칙: 알림은 **업무 기록이 커밋된 뒤**(체인 결과가 있는 것은 chain_ops 에 성공이 기록된 뒤) 저장하고, 저장이 커밋된 뒤
// 허브로 낸다 — 롤백된 일을 알리지 않는다. 저장 · 허브가 실패해도 업무 요청은 그대로 성공(로그만).
// data 에는 화면이 쓸 숫자 · 서명 · 탐색기 링크만. 개인키 · 암호문 · 점수 · 다른 사람 이메일은 넣지 않는다(보낸 사람은 가린 값).

const (
	notifyListMax = 50  // GET /me/notifications limit 상한
	notifyReadMax = 100 // POST /me/notifications/read ids 상한
)

// note 는 낼 알림 하나다(문구는 notify 의 표에서).
type note struct {
	userID    string
	typ       notify.Type
	vars      notify.Vars
	eventCode string
	data      map[string]any
}

type notificationDTO struct {
	ID        string          `json:"id"`
	Type      string          `json:"type"`
	Title     string          `json:"title"`
	Body      string          `json:"body"`
	EventCode *string         `json:"eventCode"`
	Link      *string         `json:"link"`
	Data      json.RawMessage `json:"data"`
	CreatedAt time.Time       `json:"createdAt"`
	ReadAt    *time.Time      `json:"readAt"`
}

func toNotificationDTO(n store.Notification) notificationDTO {
	data := json.RawMessage(n.Data)
	if len(data) == 0 || string(data) == "null" {
		data = json.RawMessage("{}")
	}
	return notificationDTO{ID: strconv.FormatInt(n.ID, 10), Type: n.Type, Title: n.Title, Body: n.Body, EventCode: n.EventCode,
		Link: n.Link, Data: data, CreatedAt: n.CreatedAt.UTC(), ReadAt: n.ReadAt}
}

// notifyUsers 는 알림을 저장하고(한 문장) 허브로 낸다. 부르는 쪽은 업무 기록이 커밋된 뒤에 부른다.
func (s *server) notifyUsers(ctx context.Context, notes ...note) {
	rows := make([]store.Notification, 0, len(notes))
	for _, n := range notes {
		title, body, link, ok := notify.Render(n.typ, n.vars)
		if !ok || n.userID == "" {
			continue
		}
		data := []byte("{}")
		if len(n.data) > 0 {
			b, err := json.Marshal(n.data)
			if err != nil {
				s.Log.Error("notify: data 꼴", "type", string(n.typ))
				continue
			}
			data = b
		}
		row := store.Notification{UserID: n.userID, Type: string(n.typ), Title: title, Body: body, Data: data}
		if link != "" {
			row.Link = &link
		}
		if n.eventCode != "" {
			code := n.eventCode
			row.EventCode = &code
		}
		rows = append(rows, row)
	}
	if len(rows) == 0 {
		return
	}
	ictx, cancel := context.WithTimeout(context.WithoutCancel(ctx), 5*time.Second)
	defer cancel()
	if err := s.Store.InsertNotifications(ictx, rows); err != nil {
		s.Log.Error("notify: 저장 실패", "kind", store.SafeError(err), "count", len(rows))
		return
	}
	for _, r := range rows {
		b, err := json.Marshal(toNotificationDTO(r))
		if err != nil {
			continue
		}
		n := s.hub.Publish(r.UserID, notify.Message{ID: r.ID, Event: "notification", Data: b})
		s.Log.Info("notify", "type", r.Type, "user", r.UserID, "id", r.ID, "live", n)
	}
}

// ── 콘솔 실시간(저장 없음) ──

type opsDTO struct {
	Topic     string    `json:"topic"`
	Action    string    `json:"action"`
	EventCode *string   `json:"eventCode"`
	Summary   string    `json:"summary"`
	At        time.Time `json:"at"`
}

// 콘솔 ops 주제.
const (
	opsKYC          = "kyc"
	opsSubscription = "subscription"
	opsAllocation   = "allocation"
	opsBooking      = "booking"
	opsApproval     = "approval"
	opsChain        = "chain"
)

// publishOps 는 콘솔 구독자에게 한 줄을 낸다(저장 없음). summary 에는 가린 값만(Google 이름 · 메일은 whoOf).
func (s *server) publishOps(topic, action, eventCode, summary string) {
	if !s.hub.HasOps() {
		return
	}
	d := opsDTO{Topic: topic, Action: action, Summary: summary, At: time.Now().UTC()}
	if eventCode != "" {
		d.EventCode = &eventCode
	}
	b, err := json.Marshal(d)
	if err != nil {
		return
	}
	s.hub.PublishOps(notify.Message{Event: "ops", Data: b})
}

// whoOf 는 콘솔에 보일 이름이다 — 데모 계정은 그대로, Google 계정은 가린다(콘솔 비밀번호가 공개 — D-26).
func whoOf(userID, displayName string) string {
	if seed.IsSeedUser(userID) {
		return displayName
	}
	return maskName(displayName)
}

// shortKey 는 공개키를 앞 4 · 뒤 4 자로 줄인다(보낸 사람 표시용).
func shortKey(pk string) string {
	if len(pk) <= 10 {
		return pk
	}
	return pk[:4] + "…" + pk[len(pk)-4:]
}

// seedInvestorByRef 는 데모 투자자 지갑(이름 또는 시드 공개키)의 계정 id 다(없으면 "").
func seedInvestorByRef(ref string) string {
	for _, u := range seed.Users() {
		if u.Role == domain.RoleInvestor && u.WalletLabel != "" && (u.WalletLabel == ref || u.PublicKey == ref) {
			return u.ID
		}
	}
	return ""
}

// ownersOf 는 지갑 가리킴(데모 이름 · 공개키) → BUSTAR 투자자 계정 id 다(모르는 지갑은 빠진다).
func (s *server) ownersOf(ctx context.Context, refs []string) map[string]string {
	out := map[string]string{}
	var keys []string
	for _, r := range refs {
		if r == "" {
			continue
		}
		if id := seedInvestorByRef(r); id != "" {
			out[r] = id
			continue
		}
		if base58Re.MatchString(r) {
			keys = append(keys, r)
		}
	}
	if len(keys) > 0 {
		m, err := s.Store.UsersByPublicKeys(ctx, keys)
		if err != nil {
			s.Log.Warn("notify: 지갑 주인 찾기 실패", "kind", store.SafeError(err))
			return out
		}
		for k, id := range m {
			out[k] = id
		}
	}
	return out
}

// eventNameOf 는 알림 제목에 쓸 종목명이다.
func eventNameOf(ev *store.Event) string {
	if ev == nil {
		return ""
	}
	if ev.Name != "" {
		return ev.Name
	}
	return ev.Code
}

// ── 주소 ──

// myNotifications 는 GET /api/v1/me/notifications?limit=20&before=<id> — 최근 것부터, 쪽 나눔은 nextBefore.
func (s *server) myNotifications(c fiber.Ctx) error {
	limit := fiber.Query[int](c, "limit", 20)
	if limit < 1 || limit > notifyListMax {
		return badRequest("limit 은 1~50 으로 적어 주세요.")
	}
	var before int64
	if b := strings.TrimSpace(c.Query("before")); b != "" {
		v, err := strconv.ParseInt(b, 10, 64)
		if err != nil || v <= 0 {
			return badRequest("before 는 알림 id(양의 정수)로 적어 주세요.")
		}
		before = v
	}
	uid := PrincipalFrom(c).UserID
	rows, err := s.Store.Notifications(c.Context(), uid, before, limit+1)
	if err != nil {
		return err
	}
	var next *string
	if len(rows) > limit {
		rows = rows[:limit]
		id := strconv.FormatInt(rows[len(rows)-1].ID, 10)
		next = &id
	}
	unread, err := s.Store.UnreadNotifications(c.Context(), uid)
	if err != nil {
		return err
	}
	items := make([]notificationDTO, 0, len(rows))
	for _, r := range rows {
		items = append(items, toNotificationDTO(r))
	}
	c.Set(fiber.HeaderCacheControl, "no-store")
	return c.JSON(fiber.Map{"items": items, "unread": unread, "nextBefore": next})
}

type readNotificationsRequest struct {
	IDs []string `json:"ids"`
	All bool     `json:"all"`
}

// readNotifications 는 POST /api/v1/me/notifications/read — {"ids":[…]} 또는 {"all":true} → {"unread":N}.
func (s *server) readNotifications(c fiber.Ctx) error {
	var req readNotificationsRequest
	if err := decodeJSON(c, &req); err != nil {
		return err
	}
	if !req.All && len(req.IDs) == 0 {
		return validationErr([]score.FieldError{{Field: "ids", Message: "읽음으로 둘 알림 id 를 적거나 all 을 true 로 적어 주세요."}})
	}
	if len(req.IDs) > notifyReadMax {
		return validationErr([]score.FieldError{{Field: "ids", Message: "한 번에 100개까지 적어 주세요."}})
	}
	ids := make([]int64, 0, len(req.IDs))
	for _, raw := range req.IDs {
		v, err := strconv.ParseInt(strings.TrimSpace(raw), 10, 64)
		if err != nil || v <= 0 {
			return validationErr([]score.FieldError{{Field: "ids", Message: "알림 id 는 양의 정수 문자열입니다."}})
		}
		ids = append(ids, v)
	}
	n, err := s.Store.MarkNotificationsRead(c.Context(), PrincipalFrom(c).UserID, ids, req.All)
	if err != nil {
		return err
	}
	c.Set(fiber.HeaderCacheControl, "no-store")
	return c.JSON(fiber.Map{"unread": n})
}
