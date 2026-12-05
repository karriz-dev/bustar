package store

import (
	"context"
	"errors"
	"fmt"
	"regexp"
	"strconv"
	"time"

	"gorm.io/gorm"
	"gorm.io/gorm/clause"

	"github.com/karriz-dev/bustar/backend/internal/domain"
)

// ── 홍보 문구 · 광고 심사(T10) · 매출 원장(S8) · 정산(S9) — 모두 덧붙이기만 ──

// Promo 는 promos 표다.
type Promo struct {
	ID        string    `gorm:"column:id;type:uuid;primaryKey"`
	EventID   string    `gorm:"column:event_id;type:uuid"`
	Code      string    `gorm:"column:code"`
	Format    string    `gorm:"column:format"`
	Text      string    `gorm:"column:text"`
	IsSeed    bool      `gorm:"column:is_seed"`
	CreatedBy *string   `gorm:"column:created_by;type:uuid"`
	CreatedAt time.Time `gorm:"column:created_at"`
}

// TableName 은 표 이름이다.
func (Promo) TableName() string { return "promos" }

// AdReview 는 ad_reviews 표다(심사 한 번 = 한 줄).
type AdReview struct {
	ID             string    `gorm:"column:id;type:uuid;primaryKey"`
	PromoID        string    `gorm:"column:promo_id;type:uuid"`
	EventID        string    `gorm:"column:event_id;type:uuid"`
	Category       string    `gorm:"column:category"`
	RuleCategory   string    `gorm:"column:rule_category"`
	LLMCategory    string    `gorm:"column:llm_category"`
	Reason         string    `gorm:"column:reason"`
	Matched        JSONB     `gorm:"column:matched"`
	RequiredNotice string    `gorm:"column:required_notice"`
	Suggestion     string    `gorm:"column:suggestion"`
	Agent          JSONB     `gorm:"column:agent"`
	CreatedBy      *string   `gorm:"column:created_by;type:uuid"`
	CreatedAt      time.Time `gorm:"column:created_at"`
}

// TableName 은 표 이름이다.
func (AdReview) TableName() string { return "ad_reviews" }

// SalesEntry 는 sales_ledger 표다(원장 한 줄).
type SalesEntry struct {
	ID        string    `gorm:"column:id;type:uuid;primaryKey"`
	EventID   string    `gorm:"column:event_id;type:uuid"`
	BatchNo   int       `gorm:"column:batch_no"`
	EntryNo   int       `gorm:"column:entry_no"`
	Channel   string    `gorm:"column:channel"`
	Label     string    `gorm:"column:label"`
	Quantity  int64     `gorm:"column:quantity"`
	Amount    int64     `gorm:"column:amount"`
	Source    string    `gorm:"column:source"`
	CreatedBy *string   `gorm:"column:created_by;type:uuid"`
	CreatedAt time.Time `gorm:"column:created_at"`
}

// TableName 은 표 이름이다.
func (SalesEntry) TableName() string { return "sales_ledger" }

// Settlement 는 settlements 표다(종목당 한 줄).
type Settlement struct {
	ID              string    `gorm:"column:id;type:uuid;primaryKey"`
	EventID         string    `gorm:"column:event_id;type:uuid"`
	TotalRevenue    int64     `gorm:"column:total_revenue"`
	ProjectCost     int64     `gorm:"column:project_cost"`
	OperatingProfit int64     `gorm:"column:operating_profit"`
	InvestorPayout  int64     `gorm:"column:investor_payout"`
	Units           int64     `gorm:"column:units"`
	PerUnitPayout   int64     `gorm:"column:per_unit_payout"`
	Summary         JSONB     `gorm:"column:summary"`
	CreatedBy       *string   `gorm:"column:created_by;type:uuid"`
	CreatedAt       time.Time `gorm:"column:created_at"`
}

// TableName 은 표 이름이다.
func (Settlement) TableName() string { return "settlements" }

// ── 홍보 문구 ──

// ListPromos 는 종목의 홍보 문구(코드 순)와 문구마다 마지막 심사 기록이다.
func (s *Store) ListPromos(ctx context.Context, eventID string) ([]Promo, map[string]AdReview, error) {
	db, cancel, err := s.DB(ctx)
	defer cancel()
	if err != nil {
		return nil, nil, err
	}
	var ps []Promo
	if err := db.Where("event_id = ?", eventID).Order("code").Find(&ps).Error; err != nil {
		return nil, nil, err
	}
	var rs []AdReview
	if err := db.Raw(`SELECT DISTINCT ON (promo_id) * FROM ad_reviews WHERE event_id = ?
		ORDER BY promo_id, created_at DESC, id DESC`, eventID).Scan(&rs).Error; err != nil {
		return nil, nil, err
	}
	latest := map[string]AdReview{}
	for _, r := range rs {
		latest[r.PromoID] = r
	}
	return ps, latest, nil
}

var promoCodeRe = regexp.MustCompile(`^PRM-(\d+)$`)

// AddPromo 는 새 홍보 문구를 덧붙인다(코드는 그 종목의 마지막 PRM 번호 + 1, 없으면 PRM-034). 같은 글이 이미
// 있으면 그 문구를 돌려준다(created=false).
func (s *Store) AddPromo(ctx context.Context, eventID, format, text, actorID string) (*Promo, bool, error) {
	db, cancel, err := s.DB(ctx)
	defer cancel()
	if err != nil {
		return nil, false, err
	}
	var out Promo
	created := false
	err = db.Transaction(func(tx *gorm.DB) error {
		var ev Event
		if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).Select("id").Where("id = ?", eventID).Take(&ev).Error; err != nil {
			if errors.Is(err, gorm.ErrRecordNotFound) {
				return ErrNotFound
			}
			return err
		}
		if err := tx.Where("event_id = ? AND text = ?", eventID, text).Take(&out).Error; err == nil {
			return nil
		} else if !errors.Is(err, gorm.ErrRecordNotFound) {
			return err
		}
		var codes []string
		if err := tx.Model(&Promo{}).Where("event_id = ?", eventID).Pluck("code", &codes).Error; err != nil {
			return err
		}
		next := 34
		for _, c := range codes {
			if m := promoCodeRe.FindStringSubmatch(c); m != nil {
				if n, _ := strconv.Atoi(m[1]); n >= next {
					next = n + 1
				}
			}
		}
		out = Promo{ID: NewID(), EventID: eventID, Code: fmt.Sprintf("PRM-%03d", next), Format: format, Text: text,
			CreatedBy: &actorID, CreatedAt: time.Now().UTC()}
		created = true
		return tx.Create(&out).Error
	})
	if err != nil {
		return nil, false, err
	}
	return &out, created, nil
}

// InsertAdReviews 는 심사 기록을 덧붙인다(한 트랜잭션).
func (s *Store) InsertAdReviews(ctx context.Context, rs []AdReview) error {
	if len(rs) == 0 {
		return nil
	}
	db, cancel, err := s.DB(ctx)
	defer cancel()
	if err != nil {
		return err
	}
	now := time.Now().UTC()
	for i := range rs {
		if rs[i].ID == "" {
			rs[i].ID = NewID()
		}
		if rs[i].CreatedAt.IsZero() {
			rs[i].CreatedAt = now
		}
		if len(rs[i].Matched) == 0 {
			rs[i].Matched = JSONB("[]")
		}
	}
	return db.Transaction(func(tx *gorm.DB) error { return tx.Create(&rs).Error })
}

// PendingPromoCodes 는 심사 기록이 없는 홍보 문구 코드다(tx 안 — 승인 전 확인).
func PendingPromoCodes(tx *gorm.DB, eventID string) ([]string, error) {
	var codes []string
	err := tx.Raw(`SELECT p.code FROM promos p WHERE p.event_id = ?
		AND NOT EXISTS (SELECT 1 FROM ad_reviews r WHERE r.promo_id = p.id) ORDER BY p.code`, eventID).Scan(&codes).Error
	return codes, err
}

// ── 매출 원장 ──

// SalesEntries 는 종목의 원장(배치 · 줄 순서)이다.
func (s *Store) SalesEntries(ctx context.Context, eventID string) ([]SalesEntry, error) {
	m, err := s.SalesEntriesFor(ctx, []string{eventID})
	return m[eventID], err
}

// SalesEntriesFor 는 여러 종목의 원장을 한 번에 읽는다(N+1 없음).
func (s *Store) SalesEntriesFor(ctx context.Context, eventIDs []string) (map[string][]SalesEntry, error) {
	out := map[string][]SalesEntry{}
	if len(eventIDs) == 0 {
		return out, nil
	}
	db, cancel, err := s.DB(ctx)
	defer cancel()
	if err != nil {
		return nil, err
	}
	var rows []SalesEntry
	if err := db.Where("event_id IN ?", eventIDs).Order("event_id, batch_no, entry_no").Find(&rows).Error; err != nil {
		return nil, err
	}
	for _, r := range rows {
		out[r.EventID] = append(out[r.EventID], r)
	}
	return out, nil
}

// SalesFunc 는 잠근 종목과 지금 원장을 보고 덧붙일 줄을 정한다.
type SalesFunc func(ev *Event, existing []SalesEntry) ([]SalesEntry, error)

// AppendSales 는 종목 줄을 잠그고, 발행 · 청약 상태면 청약 · 배정 → 운영 전이를 기록한 뒤(배정 결과는 시드 · 모의),
// fn 이 정한 원장 줄을 덧붙인다. 운영이 아닌 상태(그 밖)면 *domain.TransitionError.
func (s *Store) AppendSales(ctx context.Context, eventID, actorID string, fn SalesFunc) (*Event, []SalesEntry, error) {
	db, cancel, err := s.DB(ctx)
	defer cancel()
	if err != nil {
		return nil, nil, err
	}
	var out Event
	var added []SalesEntry
	err = db.Transaction(func(tx *gorm.DB) error {
		ev, err := lockEvent(tx, eventID)
		if err != nil {
			return err
		}
		for _, a := range []domain.Action{domain.ActionOpenSubscribe, domain.ActionStartOps} {
			if next, err := domain.Next(domain.Status(ev.Status), a); err == nil {
				if err := applyTransition(tx, ev, a, next, actorID); err != nil {
					return err
				}
			}
		}
		if domain.Status(ev.Status) != domain.StatusOperating {
			return &domain.TransitionError{Action: "sales_batch", From: domain.Status(ev.Status)}
		}
		var existing []SalesEntry
		if err := tx.Where("event_id = ?", eventID).Order("batch_no, entry_no").Find(&existing).Error; err != nil {
			return err
		}
		added, err = fn(ev, existing)
		if err != nil {
			return err
		}
		now := time.Now().UTC()
		for i := range added {
			added[i].ID, added[i].EventID, added[i].Source, added[i].CreatedBy = NewID(), eventID, "virtual", &actorID
			added[i].CreatedAt = now.Add(time.Duration(i) * time.Microsecond)
		}
		if len(added) > 0 {
			if err := tx.Create(&added).Error; err != nil {
				return err
			}
		}
		out = *ev
		return nil
	})
	if err != nil {
		return nil, nil, err
	}
	return &out, added, nil
}

// ── 정산 ──

// GetSettlement 는 종목의 정산 기록이다(없으면 ErrNotFound).
func (s *Store) GetSettlement(ctx context.Context, eventID string) (*Settlement, error) {
	m, err := s.SettlementsFor(ctx, []string{eventID})
	if err != nil {
		return nil, err
	}
	st, ok := m[eventID]
	if !ok {
		return nil, ErrNotFound
	}
	return &st, nil
}

// SettlementsFor 는 여러 종목의 정산 기록을 한 번에 읽는다.
func (s *Store) SettlementsFor(ctx context.Context, eventIDs []string) (map[string]Settlement, error) {
	out := map[string]Settlement{}
	if len(eventIDs) == 0 {
		return out, nil
	}
	db, cancel, err := s.DB(ctx)
	defer cancel()
	if err != nil {
		return nil, err
	}
	var rows []Settlement
	if err := db.Where("event_id IN ?", eventIDs).Find(&rows).Error; err != nil {
		return nil, err
	}
	for _, r := range rows {
		out[r.EventID] = r
	}
	return out, nil
}

// InsertSettlement 는 정산 기록을 덧붙인다(tx 안 — Transition(settle) 안에서).
func InsertSettlement(tx *gorm.DB, st *Settlement) error {
	if st.ID == "" {
		st.ID = NewID()
	}
	if st.CreatedAt.IsZero() {
		st.CreatedAt = time.Now().UTC()
	}
	return tx.Create(st).Error
}

// SalesEntriesTx 는 tx 안에서 원장을 읽는다(정산 계산용 — 종목 줄을 잠근 뒤).
func SalesEntriesTx(tx *gorm.DB, eventID string) ([]SalesEntry, error) {
	var rows []SalesEntry
	err := tx.Where("event_id = ?", eventID).Order("batch_no, entry_no").Find(&rows).Error
	return rows, err
}

// ── 체인 호출 기록 찾기 ──

// LatestChainOp 는 종목 · 작업 · 지갑의 마지막 기록이다(okOnly 면 성공만). 없으면 ErrNotFound.
func (s *Store) LatestChainOp(ctx context.Context, eventID, operation, wallet string, okOnly bool) (*ChainOp, error) {
	db, cancel, err := s.DB(ctx)
	defer cancel()
	if err != nil {
		return nil, err
	}
	q := db.Where("event_id = ? AND operation = ? AND wallet = ?", eventID, operation, wallet)
	if okOnly {
		q = q.Where("ok")
	}
	var op ChainOp
	if err := q.Order("created_at DESC, id DESC").Take(&op).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, ErrNotFound
		}
		return nil, err
	}
	return &op, nil
}
