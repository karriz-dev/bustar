package store

import (
	"context"
	"database/sql"
	"errors"
	"time"

	"gorm.io/gorm"
)

// ── 신탁 · SPC(D-49, api.md §0.15) — 사업비 인출 · 정산 요청 기록. 신탁 원장은 저장하지 않고 기록에서 만든다 ──

// DrawdownRequest 는 drawdown_requests 표다(사업비 인출 요청 — 발행인(SPC) Maker).
type DrawdownRequest struct {
	ID          string    `gorm:"column:id;type:uuid;primaryKey"`
	EventID     string    `gorm:"column:event_id;type:uuid"`
	Milestone   string    `gorm:"column:milestone"`
	Amount      int64     `gorm:"column:amount"`
	Evidence    JSONB     `gorm:"column:evidence"`
	RequestedBy string    `gorm:"column:requested_by;type:uuid"`
	CreatedAt   time.Time `gorm:"column:created_at"`
}

// TableName 은 표 이름이다.
func (DrawdownRequest) TableName() string { return "drawdown_requests" }

// DrawdownApproval 은 drawdown_approvals 표다(사업비 인출 승인 — 신탁 Checker).
type DrawdownApproval struct {
	ID         string    `gorm:"column:id;type:uuid;primaryKey"`
	EventID    string    `gorm:"column:event_id;type:uuid"`
	RequestID  string    `gorm:"column:request_id;type:uuid"`
	ApprovedBy string    `gorm:"column:approved_by;type:uuid"`
	CreatedAt  time.Time `gorm:"column:created_at"`
}

// TableName 은 표 이름이다.
func (DrawdownApproval) TableName() string { return "drawdown_approvals" }

// SettlementRequest 는 settlement_requests 표다(정산 요청 — 발행인(SPC) Maker). 확정은 settlements 줄.
type SettlementRequest struct {
	ID          string    `gorm:"column:id;type:uuid;primaryKey"`
	EventID     string    `gorm:"column:event_id;type:uuid"`
	Evidence    JSONB     `gorm:"column:evidence"`
	RequestedBy string    `gorm:"column:requested_by;type:uuid"`
	CreatedAt   time.Time `gorm:"column:created_at"`
}

// TableName 은 표 이름이다.
func (SettlementRequest) TableName() string { return "settlement_requests" }

// Drawdown 은 마일스톤 하나의 요청 · 승인이다(승인 전이면 Approval nil).
type Drawdown struct {
	Request  DrawdownRequest
	Approval *DrawdownApproval
}

// TrustRecords 는 신탁 원장을 만드는 기록 묶음이다(한 종목, 모두 오래된 것부터).
type TrustRecords struct {
	Subscriptions     []Subscription
	AllocationRequest *AllocationRequest // 승인된 요청(없으면 마지막 요청)
	Approval          *AllocationApproval
	Drawdowns         map[string]Drawdown // milestone → 요청 · 승인
	Sales             []SalesEntry
	SettlementRequest *SettlementRequest
	Settlement        *Settlement
	Distribution      *EventTransition // distribute 전이(분배 시각 · 실행자)
	DistributionOp    *ChainOp         // 분배 체인 호출(성공) — 없으면 nil
}

// TrustRecordsTx 는 tx 안에서 종목의 신탁 원장 기록을 읽는다(표마다 한 번 — N+1 없음).
func TrustRecordsTx(tx *gorm.DB, eventID string) (*TrustRecords, error) {
	r := &TrustRecords{Drawdowns: map[string]Drawdown{}}
	if err := tx.Where("event_id = ?", eventID).Order("created_at, id").Find(&r.Subscriptions).Error; err != nil {
		return nil, err
	}
	var appr AllocationApproval
	switch err := tx.Where("event_id = ?", eventID).Take(&appr).Error; {
	case err == nil:
		r.Approval = &appr
		var req AllocationRequest
		if err := tx.Where("id = ?", appr.RequestID).Take(&req).Error; err != nil {
			return nil, err
		}
		r.AllocationRequest = &req
	case errors.Is(err, gorm.ErrRecordNotFound):
		var req AllocationRequest
		if err := tx.Where("event_id = ?", eventID).Order("version DESC").Take(&req).Error; err == nil {
			r.AllocationRequest = &req
		} else if !errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, err
		}
	default:
		return nil, err
	}
	var reqs []DrawdownRequest
	if err := tx.Where("event_id = ?", eventID).Order("created_at").Find(&reqs).Error; err != nil {
		return nil, err
	}
	var apps []DrawdownApproval
	if err := tx.Where("event_id = ?", eventID).Find(&apps).Error; err != nil {
		return nil, err
	}
	byReq := map[string]DrawdownApproval{}
	for _, a := range apps {
		byReq[a.RequestID] = a
	}
	for _, q := range reqs {
		d := Drawdown{Request: q}
		if a, ok := byReq[q.ID]; ok {
			d.Approval = &a
		}
		r.Drawdowns[q.Milestone] = d
	}
	var err error
	if r.Sales, err = SalesEntriesTx(tx, eventID); err != nil {
		return nil, err
	}
	var sr SettlementRequest
	if err := tx.Where("event_id = ?", eventID).Take(&sr).Error; err == nil {
		r.SettlementRequest = &sr
	} else if !errors.Is(err, gorm.ErrRecordNotFound) {
		return nil, err
	}
	var st Settlement
	if err := tx.Where("event_id = ?", eventID).Order("created_at DESC").Take(&st).Error; err == nil {
		r.Settlement = &st
	} else if !errors.Is(err, gorm.ErrRecordNotFound) {
		return nil, err
	}
	var tr EventTransition
	if err := tx.Where("event_id = ? AND action = ?", eventID, "distribute").Order("created_at DESC").Take(&tr).Error; err == nil {
		r.Distribution = &tr
	} else if !errors.Is(err, gorm.ErrRecordNotFound) {
		return nil, err
	}
	var op ChainOp
	if err := tx.Where("event_id = ? AND operation = ? AND ok", eventID, "distribution").Order("created_at DESC").Take(&op).Error; err == nil {
		r.DistributionOp = &op
	} else if !errors.Is(err, gorm.ErrRecordNotFound) {
		return nil, err
	}
	return r, nil
}

// TrustRecords 는 종목의 신탁 원장 기록이다(읽기 — 한 트랜잭션, 같은 시점).
func (s *Store) TrustRecords(ctx context.Context, eventID string) (*TrustRecords, error) {
	db, cancel, err := s.DB(ctx)
	defer cancel()
	if err != nil {
		return nil, err
	}
	var out *TrustRecords
	err = db.Transaction(func(tx *gorm.DB) error {
		var err error
		out, err = TrustRecordsTx(tx, eventID)
		return err
	}, &sql.TxOptions{ReadOnly: true})
	return out, err
}

// TrustFunc 는 종목 줄을 잠근 tx 안에서 기록을 보고 쓸 것을 정한다(오류면 아무것도 쓰지 않는다).
type TrustFunc func(tx *gorm.DB, ev *Event, recs *TrustRecords) error

// WithTrustLock 은 종목 줄을 잠그고(같은 종목의 인출 · 정산 요청이 겹치지 않게) 기록을 읽은 뒤 fn 을 부른다.
func (s *Store) WithTrustLock(ctx context.Context, eventID string, fn TrustFunc) (*Event, error) {
	db, cancel, err := s.DB(ctx)
	defer cancel()
	if err != nil {
		return nil, err
	}
	var out *Event
	err = db.Transaction(func(tx *gorm.DB) error {
		ev, err := lockEvent(tx, eventID)
		if err != nil {
			return err
		}
		recs, err := TrustRecordsTx(tx, eventID)
		if err != nil {
			return err
		}
		if err := fn(tx, ev, recs); err != nil {
			return err
		}
		out = ev
		return nil
	})
	return out, err
}

// SettlementRequestTx 는 tx 안에서 종목의 정산 요청과 요청한 사람이다(없으면 nil, nil).
func SettlementRequestTx(tx *gorm.DB, eventID string) (*SettlementRequest, *User, error) {
	var r SettlementRequest
	if err := tx.Where("event_id = ?", eventID).Take(&r).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, nil, nil
		}
		return nil, nil, err
	}
	var u User
	if err := tx.Where("id = ?", r.RequestedBy).Take(&u).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return &r, nil, nil
		}
		return nil, nil, err
	}
	return &r, &u, nil
}
