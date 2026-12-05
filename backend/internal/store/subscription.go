package store

import (
	"context"
	"errors"
	"time"

	"gorm.io/gorm"

	"github.com/karriz-dev/bustar/backend/internal/domain"
)

// ── 청약 · 배정(Maker/Checker) · 공유 링크 · 가상 예매 ──────────────────

// Subscription 은 subscriptions 표다(종목 · 계정마다 한 건, 덧붙이기만).
type Subscription struct {
	ID        string    `gorm:"column:id;type:uuid;primaryKey"`
	EventID   string    `gorm:"column:event_id;type:uuid"`
	UserID    string    `gorm:"column:user_id;type:uuid"`
	Units     int64     `gorm:"column:units"`
	Amount    int64     `gorm:"column:amount"`
	IsSeed    bool      `gorm:"column:is_seed"`
	CreatedAt time.Time `gorm:"column:created_at"`
}

// TableName 은 표 이름이다.
func (Subscription) TableName() string { return "subscriptions" }

// AllocationRequest 는 allocation_requests 표다(배정 요청 — Maker). Result 는 alloc.Result 의 JSON.
type AllocationRequest struct {
	ID          string    `gorm:"column:id;type:uuid;primaryKey"`
	EventID     string    `gorm:"column:event_id;type:uuid"`
	Version     int       `gorm:"column:version"`
	Offered     int64     `gorm:"column:offered"`
	Total       int64     `gorm:"column:total"`
	Allocated   int64     `gorm:"column:allocated"`
	Result      JSONB     `gorm:"column:result"`
	RequestedBy string    `gorm:"column:requested_by;type:uuid"`
	CreatedAt   time.Time `gorm:"column:created_at"`
}

// TableName 은 표 이름이다.
func (AllocationRequest) TableName() string { return "allocation_requests" }

// AllocationApproval 은 allocation_approvals 표다(배정 확정 — Checker, 종목당 한 번).
type AllocationApproval struct {
	ID         string    `gorm:"column:id;type:uuid;primaryKey"`
	EventID    string    `gorm:"column:event_id;type:uuid"`
	RequestID  string    `gorm:"column:request_id;type:uuid"`
	ApprovedBy string    `gorm:"column:approved_by;type:uuid"`
	CreatedAt  time.Time `gorm:"column:created_at"`
}

// TableName 은 표 이름이다.
func (AllocationApproval) TableName() string { return "allocation_approvals" }

// ShareLink 는 share_links 표다.
type ShareLink struct {
	ID        string    `gorm:"column:id;type:uuid;primaryKey"`
	Code      string    `gorm:"column:code"`
	EventID   string    `gorm:"column:event_id;type:uuid"`
	UserID    string    `gorm:"column:user_id;type:uuid"`
	CreatedAt time.Time `gorm:"column:created_at"`
}

// TableName 은 표 이름이다.
func (ShareLink) TableName() string { return "share_links" }

// Booking 은 bookings 표다(가상 예매).
type Booking struct {
	ID          string    `gorm:"column:id;type:uuid;primaryKey"`
	EventID     string    `gorm:"column:event_id;type:uuid"`
	ShareLinkID *string   `gorm:"column:share_link_id;type:uuid"`
	Quantity    int       `gorm:"column:quantity"`
	Amount      int64     `gorm:"column:amount"`
	CreatedAt   time.Time `gorm:"column:created_at"`
}

// TableName 은 표 이름이다.
func (Booking) TableName() string { return "bookings" }

// SubscribeCheck 는 잠근 종목 · 지금 배정 요청 유무를 보고 청약을 받을지 정한다(nil 이면 받음).
type SubscribeCheck func(ev *Event, requested bool) error

// InsertSubscription 은 종목 줄을 잠그고 check 를 통과하면 청약을 넣는다. 같은 계정 · 종목이 있으면 ErrDuplicate.
func (s *Store) InsertSubscription(ctx context.Context, sub *Subscription, check SubscribeCheck) error {
	db, cancel, err := s.DB(ctx)
	defer cancel()
	if err != nil {
		return err
	}
	err = db.Transaction(func(tx *gorm.DB) error {
		ev, err := lockEvent(tx, sub.EventID)
		if err != nil {
			return err
		}
		var n int64
		if err := tx.Model(&AllocationRequest{}).Where("event_id = ?", ev.ID).Count(&n).Error; err != nil {
			return err
		}
		if err := check(ev, n > 0); err != nil {
			return err
		}
		var dup int64
		if err := tx.Model(&Subscription{}).Where("event_id = ? AND user_id = ?", sub.EventID, sub.UserID).Count(&dup).Error; err != nil {
			return err
		}
		if dup > 0 {
			return ErrDuplicate
		}
		if sub.ID == "" {
			sub.ID = NewID()
		}
		if sub.CreatedAt.IsZero() {
			sub.CreatedAt = time.Now().UTC()
		}
		return tx.Create(sub).Error
	})
	if errors.Is(err, gorm.ErrDuplicatedKey) {
		return ErrDuplicate
	}
	return err
}

// InsertSeedSubscriptions 는 tx 안에서 시드 청약을 넣는다(청약 열기 · 리셋 프리셋).
func InsertSeedSubscriptions(tx *gorm.DB, eventID string, subs []Subscription) error {
	now := time.Now().UTC()
	for i := range subs {
		subs[i].ID, subs[i].EventID, subs[i].IsSeed = NewID(), eventID, true
		subs[i].CreatedAt = now.Add(time.Duration(i) * time.Microsecond)
		if err := tx.Create(&subs[i]).Error; err != nil {
			return err
		}
	}
	return nil
}

// EventSubscriptions 는 종목의 청약 전부다(청약 시각 순). 종목당 수십 건 이하(데모).
func (s *Store) EventSubscriptions(ctx context.Context, eventID string) ([]Subscription, error) {
	db, cancel, err := s.DB(ctx)
	defer cancel()
	if err != nil {
		return nil, err
	}
	var out []Subscription
	err = db.Where("event_id = ?", eventID).Order("created_at, id").Find(&out).Error
	return out, err
}

// UserSubscriptions 는 계정의 청약(최근 것부터)과 전체 수다.
func (s *Store) UserSubscriptions(ctx context.Context, userID string, p Page) ([]Subscription, int64, error) {
	db, cancel, err := s.DB(ctx)
	defer cancel()
	if err != nil {
		return nil, 0, err
	}
	var total int64
	if err := db.Model(&Subscription{}).Where("user_id = ?", userID).Count(&total).Error; err != nil {
		return nil, 0, err
	}
	var out []Subscription
	q := db.Where("user_id = ?", userID).Order("created_at DESC, id")
	if p.PageSize > 0 {
		q = q.Limit(p.PageSize).Offset((p.Page - 1) * p.PageSize)
	}
	err = q.Find(&out).Error
	return out, total, err
}

// EventsByID 는 여러 종목을 한 번에 읽는다.
func (s *Store) EventsByID(ctx context.Context, ids []string) (map[string]Event, error) {
	out := map[string]Event{}
	if len(ids) == 0 {
		return out, nil
	}
	db, cancel, err := s.DB(ctx)
	defer cancel()
	if err != nil {
		return nil, err
	}
	var rows []Event
	if err := db.Where("id IN ?", ids).Find(&rows).Error; err != nil {
		return nil, err
	}
	for _, e := range rows {
		out[e.ID] = e
	}
	return out, nil
}

// AllocationState 는 종목의 마지막 배정 요청과 확정이다(없으면 nil).
type AllocationState struct {
	Request  *AllocationRequest
	Approval *AllocationApproval
}

// AllocationStates 는 여러 종목의 배정 상태를 한 번에 읽는다.
func (s *Store) AllocationStates(ctx context.Context, eventIDs []string) (map[string]AllocationState, error) {
	out := map[string]AllocationState{}
	if len(eventIDs) == 0 {
		return out, nil
	}
	db, cancel, err := s.DB(ctx)
	defer cancel()
	if err != nil {
		return nil, err
	}
	var reqs []AllocationRequest
	if err := db.Raw(`SELECT DISTINCT ON (event_id) * FROM allocation_requests WHERE event_id IN ?
		ORDER BY event_id, version DESC`, eventIDs).Scan(&reqs).Error; err != nil {
		return nil, err
	}
	var apps []AllocationApproval
	if err := db.Where("event_id IN ?", eventIDs).Find(&apps).Error; err != nil {
		return nil, err
	}
	for i := range reqs {
		st := out[reqs[i].EventID]
		st.Request = &reqs[i]
		out[reqs[i].EventID] = st
	}
	for i := range apps {
		st := out[apps[i].EventID]
		st.Approval = &apps[i]
		out[apps[i].EventID] = st
	}
	return out, nil
}

// AllocationRequestByID 는 배정 요청 하나다.
func (s *Store) AllocationRequestByID(ctx context.Context, id string) (*AllocationRequest, error) {
	db, cancel, err := s.DB(ctx)
	defer cancel()
	if err != nil {
		return nil, err
	}
	var r AllocationRequest
	if err := db.Where("id = ?", id).Take(&r).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, ErrNotFound
		}
		return nil, err
	}
	return &r, nil
}

// RequestFunc 는 잠근 종목 · 지금 청약 · 확정 여부를 보고 새 배정 요청 줄을 만든다(Version · ID 는 저장소가 채움).
type RequestFunc func(ev *Event, subs []Subscription, approved bool) (*AllocationRequest, error)

// RequestAllocation 은 종목 줄을 잠그고 fn 이 만든 배정 요청을 새 판으로 덧붙인다.
func (s *Store) RequestAllocation(ctx context.Context, eventID string, fn RequestFunc) (*AllocationRequest, error) {
	db, cancel, err := s.DB(ctx)
	defer cancel()
	if err != nil {
		return nil, err
	}
	var out *AllocationRequest
	err = db.Transaction(func(tx *gorm.DB) error {
		ev, err := lockEvent(tx, eventID)
		if err != nil {
			return err
		}
		var subs []Subscription
		if err := tx.Where("event_id = ?", eventID).Order("created_at, id").Find(&subs).Error; err != nil {
			return err
		}
		var approved int64
		if err := tx.Model(&AllocationApproval{}).Where("event_id = ?", eventID).Count(&approved).Error; err != nil {
			return err
		}
		r, err := fn(ev, subs, approved > 0)
		if err != nil {
			return err
		}
		var maxV int
		if err := tx.Raw(`SELECT COALESCE(max(version), 0) FROM allocation_requests WHERE event_id = ?`, eventID).Scan(&maxV).Error; err != nil {
			return err
		}
		r.ID, r.EventID, r.Version, r.CreatedAt = NewID(), eventID, maxV+1, time.Now().UTC()
		if err := tx.Create(r).Error; err != nil {
			return err
		}
		out = r
		return nil
	})
	return out, err
}

// ApproveFunc 는 잠근 종목과 마지막 요청(없으면 nil)을 보고 확정해도 되는지 정한다.
type ApproveFunc func(ev *Event, req *AllocationRequest, approved bool) error

// ApproveAllocation 은 종목 줄을 잠그고 마지막 배정 요청을 확정한다.
func (s *Store) ApproveAllocation(ctx context.Context, eventID, actorID string, check ApproveFunc) (*AllocationApproval, error) {
	db, cancel, err := s.DB(ctx)
	defer cancel()
	if err != nil {
		return nil, err
	}
	var out *AllocationApproval
	err = db.Transaction(func(tx *gorm.DB) error {
		ev, err := lockEvent(tx, eventID)
		if err != nil {
			return err
		}
		var req *AllocationRequest
		var r AllocationRequest
		if err := tx.Where("event_id = ?", eventID).Order("version DESC").Take(&r).Error; err == nil {
			req = &r
		} else if !errors.Is(err, gorm.ErrRecordNotFound) {
			return err
		}
		var approved int64
		if err := tx.Model(&AllocationApproval{}).Where("event_id = ?", eventID).Count(&approved).Error; err != nil {
			return err
		}
		if err := check(ev, req, approved > 0); err != nil {
			return err
		}
		a := &AllocationApproval{ID: NewID(), EventID: eventID, RequestID: req.ID, ApprovedBy: actorID, CreatedAt: time.Now().UTC()}
		if err := tx.Create(a).Error; err != nil {
			return err
		}
		out = a
		return nil
	})
	return out, err
}

// EventChainOpsByKeyPrefix 는 종목의 체인 호출 중 멱등 키가 prefix 로 시작하는 것(오래된 것부터)이다.
func (s *Store) EventChainOpsByKeyPrefix(ctx context.Context, eventID, prefix string) ([]ChainOp, error) {
	db, cancel, err := s.DB(ctx)
	defer cancel()
	if err != nil {
		return nil, err
	}
	var out []ChainOp
	err = db.Where("event_id = ? AND starts_with(idempotency_key, ?)", eventID, prefix).
		Order("created_at, id").Find(&out).Error
	return out, err
}

// ChainOpsForEvents 는 여러 종목의 끝난(ok) 체인 호출 중 operation 의 것(오래된 것부터)이다.
func (s *Store) ChainOpsForEvents(ctx context.Context, eventIDs []string, operations []string) ([]ChainOp, error) {
	if len(eventIDs) == 0 {
		return nil, nil
	}
	db, cancel, err := s.DB(ctx)
	defer cancel()
	if err != nil {
		return nil, err
	}
	var out []ChainOp
	err = db.Where("event_id IN ? AND operation IN ? AND ok", eventIDs, operations).Order("created_at, id").Find(&out).Error
	return out, err
}

// CountUserTransfersSince 는 since 이후 투자자 역할이 부른 전송 수다(userID 가 비면 투자자 전체). 하루 상한용.
func (s *Store) CountUserTransfersSince(ctx context.Context, userID string, since time.Time) (int64, error) {
	db, cancel, err := s.DB(ctx)
	defer cancel()
	if err != nil {
		return 0, err
	}
	q := db.Model(&ChainOp{}).Joins("JOIN users u ON u.id = chain_ops.requested_by").
		Where("chain_ops.operation = 'transfer' AND u.role = ? AND chain_ops.created_at >= ?", string(domain.RoleInvestor), since)
	if userID != "" {
		q = q.Where("chain_ops.requested_by = ?", userID)
	}
	var n int64
	err = q.Count(&n).Error
	return n, err
}

// ── 공유 링크 · 가상 예매 ──

// ShareLinkFor 는 계정 · 종목의 공유 링크를 찾거나 만든다(created 는 새로 만들었는가).
func (s *Store) ShareLinkFor(ctx context.Context, eventID, userID, code string) (*ShareLink, bool, error) {
	db, cancel, err := s.DB(ctx)
	defer cancel()
	if err != nil {
		return nil, false, err
	}
	var l ShareLink
	if err := db.Where("event_id = ? AND user_id = ?", eventID, userID).Take(&l).Error; err == nil {
		return &l, false, nil
	} else if !errors.Is(err, gorm.ErrRecordNotFound) {
		return nil, false, err
	}
	l = ShareLink{ID: NewID(), Code: code, EventID: eventID, UserID: userID, CreatedAt: time.Now().UTC()}
	if err := db.Create(&l).Error; err != nil {
		if errors.Is(err, gorm.ErrDuplicatedKey) { // 동시에 만든 경우 — 있는 것을 준다
			var again ShareLink
			if e2 := db.Where("event_id = ? AND user_id = ?", eventID, userID).Take(&again).Error; e2 == nil {
				return &again, false, nil
			}
		}
		return nil, false, err
	}
	return &l, true, nil
}

// ShareStats 는 공유 링크 하나의 예매 집계다.
type ShareStats struct {
	ShareLinkID string `gorm:"column:share_link_id"`
	Bookings    int64  `gorm:"column:bookings"`
	Tickets     int64  `gorm:"column:tickets"`
}

// ShareLinksOf 는 계정의 공유 링크(최근 것부터)와 링크별 예매 집계다.
func (s *Store) ShareLinksOf(ctx context.Context, userID string) ([]ShareLink, map[string]ShareStats, error) {
	db, cancel, err := s.DB(ctx)
	defer cancel()
	if err != nil {
		return nil, nil, err
	}
	var links []ShareLink
	if err := db.Where("user_id = ?", userID).Order("created_at DESC, id").Find(&links).Error; err != nil {
		return nil, nil, err
	}
	stats, err := shareStats(db, links)
	return links, stats, err
}

func shareStats(db *gorm.DB, links []ShareLink) (map[string]ShareStats, error) {
	out := map[string]ShareStats{}
	if len(links) == 0 {
		return out, nil
	}
	ids := make([]string, 0, len(links))
	for _, l := range links {
		ids = append(ids, l.ID)
	}
	var rows []ShareStats
	if err := db.Raw(`SELECT share_link_id, count(*) AS bookings, COALESCE(sum(quantity), 0) AS tickets
		FROM bookings WHERE share_link_id IN ? GROUP BY share_link_id`, ids).Scan(&rows).Error; err != nil {
		return nil, err
	}
	for _, r := range rows {
		out[r.ShareLinkID] = r
	}
	return out, nil
}

// ShareLinkStats 는 링크 하나의 집계다.
func (s *Store) ShareLinkStats(ctx context.Context, l *ShareLink) (ShareStats, error) {
	db, cancel, err := s.DB(ctx)
	defer cancel()
	if err != nil {
		return ShareStats{}, err
	}
	m, err := shareStats(db, []ShareLink{*l})
	return m[l.ID], err
}

// ShareLinkByCode 는 코드로 공유 링크를 찾는다(없으면 ErrNotFound).
func (s *Store) ShareLinkByCode(ctx context.Context, code string) (*ShareLink, error) {
	db, cancel, err := s.DB(ctx)
	defer cancel()
	if err != nil {
		return nil, err
	}
	var l ShareLink
	if err := db.Where("code = ?", code).Take(&l).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, ErrNotFound
		}
		return nil, err
	}
	return &l, nil
}

// InsertBooking 은 가상 예매를 덧붙인다.
func (s *Store) InsertBooking(ctx context.Context, b *Booking) error {
	db, cancel, err := s.DB(ctx)
	defer cancel()
	if err != nil {
		return err
	}
	if b.ID == "" {
		b.ID = NewID()
	}
	if b.CreatedAt.IsZero() {
		b.CreatedAt = time.Now().UTC()
	}
	return db.Create(b).Error
}

// Promotion 은 종목의 홍보 지표다(R4.6).
type Promotion struct {
	ShareLinks      int64 `gorm:"column:share_links"`
	Bookings        int64 `gorm:"column:bookings"`
	Tickets         int64 `gorm:"column:tickets"`
	ViaShare        int64 `gorm:"column:via_share"`
	ViaShareTickets int64 `gorm:"column:via_share_tickets"`
	Subscribers     int64 `gorm:"column:subscribers"`
}

// PromotionOf 는 종목의 홍보 지표를 한 번에 읽는다.
func (s *Store) PromotionOf(ctx context.Context, eventID string) (Promotion, error) {
	db, cancel, err := s.DB(ctx)
	defer cancel()
	if err != nil {
		return Promotion{}, err
	}
	var p Promotion
	err = db.Raw(`SELECT
			(SELECT count(*) FROM share_links WHERE event_id = @id) AS share_links,
			(SELECT count(*) FROM bookings WHERE event_id = @id) AS bookings,
			(SELECT COALESCE(sum(quantity), 0) FROM bookings WHERE event_id = @id) AS tickets,
			(SELECT count(*) FROM bookings WHERE event_id = @id AND share_link_id IS NOT NULL) AS via_share,
			(SELECT COALESCE(sum(quantity), 0) FROM bookings WHERE event_id = @id AND share_link_id IS NOT NULL) AS via_share_tickets,
			(SELECT count(*) FROM subscriptions WHERE event_id = @id) AS subscribers`,
		map[string]any{"id": eventID}).Scan(&p).Error
	return p, err
}

// WalletTransfers 는 지갑(이름 · 공개키 어느 쪽으로 불렀든)이 받거나 보낸 성공 전송 기록이다(지금 종목만, 오래된 것부터).
// 받은 것은 wallet 칸(= to), 보낸 것은 request 의 from 으로 가른다.
func (s *Store) WalletTransfers(ctx context.Context, refs []string) ([]ChainOp, error) {
	if len(refs) == 0 {
		return nil, nil
	}
	db, cancel, err := s.DB(ctx)
	defer cancel()
	if err != nil {
		return nil, err
	}
	var out []ChainOp
	err = db.Where("event_id IS NOT NULL AND operation = 'transfer' AND ok AND (wallet IN ? OR request->>'from' IN ?)", refs, refs).
		Order("created_at, id").Limit(1000).Find(&out).Error
	return out, err
}
