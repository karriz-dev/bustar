package store

import (
	"context"
	"time"
)

// ── 투자자 알림(api.md §5.8) — 저장 + SSE ──

// Notification 은 notifications 표다(읽음 read_at 만 바뀐다).
type Notification struct {
	ID        int64      `gorm:"column:id;primaryKey;autoIncrement"`
	UserID    string     `gorm:"column:user_id;type:uuid"`
	Type      string     `gorm:"column:type"`
	Title     string     `gorm:"column:title"`
	Body      string     `gorm:"column:body"`
	EventCode *string    `gorm:"column:event_code"`
	Link      *string    `gorm:"column:link"`
	Data      JSONB      `gorm:"column:data"`
	CreatedAt time.Time  `gorm:"column:created_at"`
	ReadAt    *time.Time `gorm:"column:read_at"`
}

// TableName 은 표 이름이다.
func (Notification) TableName() string { return "notifications" }

// InsertNotifications 는 알림들을 한 문장으로 넣고 id 를 채운다(부르는 쪽이 이 뒤에 허브로 낸다 — 커밋 뒤에만 알린다).
func (s *Store) InsertNotifications(ctx context.Context, ns []Notification) error {
	if len(ns) == 0 {
		return nil
	}
	db, cancel, err := s.DB(ctx)
	defer cancel()
	if err != nil {
		return err
	}
	now := time.Now().UTC()
	for i := range ns {
		if ns[i].CreatedAt.IsZero() {
			ns[i].CreatedAt = now
		}
		if len(ns[i].Data) == 0 {
			ns[i].Data = JSONB("{}")
		}
	}
	return db.Create(&ns).Error
}

// Notifications 는 계정의 알림을 최근 것부터 limit 개 읽는다(before > 0 이면 그보다 작은 id 만 — 쪽 나눔).
func (s *Store) Notifications(ctx context.Context, userID string, before int64, limit int) ([]Notification, error) {
	db, cancel, err := s.DB(ctx)
	defer cancel()
	if err != nil {
		return nil, err
	}
	q := db.Where("user_id = ?", userID)
	if before > 0 {
		q = q.Where("id < ?", before)
	}
	var out []Notification
	err = q.Order("id DESC").Limit(limit).Find(&out).Error
	return out, err
}

// NotificationsAfter 는 after 보다 큰 id 의 알림 중 **최근 limit 개를 오래된 것부터** 돌려준다(SSE Last-Event-ID 다시 보내기).
func (s *Store) NotificationsAfter(ctx context.Context, userID string, after int64, limit int) ([]Notification, error) {
	db, cancel, err := s.DB(ctx)
	defer cancel()
	if err != nil {
		return nil, err
	}
	var out []Notification
	if err := db.Where("user_id = ? AND id > ?", userID, after).Order("id DESC").Limit(limit).Find(&out).Error; err != nil {
		return nil, err
	}
	for i, j := 0, len(out)-1; i < j; i, j = i+1, j-1 {
		out[i], out[j] = out[j], out[i]
	}
	return out, nil
}

// UnreadNotifications 는 읽지 않은 알림 수다.
func (s *Store) UnreadNotifications(ctx context.Context, userID string) (int64, error) {
	db, cancel, err := s.DB(ctx)
	defer cancel()
	if err != nil {
		return 0, err
	}
	var n int64
	err = db.Model(&Notification{}).Where("user_id = ? AND read_at IS NULL", userID).Count(&n).Error
	return n, err
}

// MarkNotificationsRead 는 계정의 알림을 읽음으로 둔다(all 이면 전부, 아니면 ids 중 그 계정 것만). 남은 읽지 않은 수를 돌려준다.
func (s *Store) MarkNotificationsRead(ctx context.Context, userID string, ids []int64, all bool) (int64, error) {
	db, cancel, err := s.DB(ctx)
	defer cancel()
	if err != nil {
		return 0, err
	}
	q := db.Model(&Notification{}).Where("user_id = ? AND read_at IS NULL", userID)
	if !all {
		if len(ids) == 0 {
			return s.UnreadNotifications(ctx, userID)
		}
		q = q.Where("id IN ?", ids)
	}
	if err := q.Update("read_at", time.Now().UTC()).Error; err != nil {
		return 0, err
	}
	var n int64
	err = db.Model(&Notification{}).Where("user_id = ? AND read_at IS NULL", userID).Count(&n).Error
	return n, err
}

// UsersByPublicKeys 는 수탁 지갑 공개키 → 계정 id 다(알림 받을 사람 찾기 — 데모 이름 지갑은 부르는 쪽이 시드로 찾는다).
func (s *Store) UsersByPublicKeys(ctx context.Context, keys []string) (map[string]string, error) {
	out := map[string]string{}
	if len(keys) == 0 {
		return out, nil
	}
	db, cancel, err := s.DB(ctx)
	defer cancel()
	if err != nil {
		return nil, err
	}
	var rows []struct {
		UserID    string `gorm:"column:user_id"`
		PublicKey string `gorm:"column:public_key"`
	}
	if err := db.Table("custodial_wallets").Select("user_id, public_key").Where("public_key IN ?", keys).Scan(&rows).Error; err != nil {
		return nil, err
	}
	for _, r := range rows {
		out[r.PublicKey] = r.UserID
	}
	return out, nil
}
