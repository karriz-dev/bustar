package store

import (
	"context"
	"errors"
	"time"

	"gorm.io/gorm"
)

// ChainOp 은 chain_ops 표다(체인 게이트웨이 호출 한 번 = 한 줄, 덧붙이기만).
type ChainOp struct {
	ID             string    `gorm:"column:id;type:uuid;primaryKey"`
	EventID        *string   `gorm:"column:event_id;type:uuid"`
	EventCode      string    `gorm:"column:event_code"`
	Operation      string    `gorm:"column:operation"`
	IdempotencyKey string    `gorm:"column:idempotency_key"`
	Request        JSONB     `gorm:"column:request"`
	HTTPStatus     int       `gorm:"column:http_status"`
	Attempts       int       `gorm:"column:attempts"`
	OK             bool      `gorm:"column:ok"`
	Source         string    `gorm:"column:source"` // live · replay · none(체인에 가지 않음)
	Mint           string    `gorm:"column:mint"`
	Wallet         string    `gorm:"column:wallet"`
	Signature      string    `gorm:"column:signature"`
	Signatures     JSONB     `gorm:"column:signatures"`
	ExplorerURL    string    `gorm:"column:explorer_url"`
	Commitment     string    `gorm:"column:commitment"`
	Slot           int64     `gorm:"column:slot"`
	ErrorLayer     string    `gorm:"column:error_layer"`
	ErrorCode      string    `gorm:"column:error_code"`
	ErrorMessage   string    `gorm:"column:error_message"`
	Repeated       bool      `gorm:"column:repeated"`
	Response       JSONB     `gorm:"column:response"`
	RequestedBy    *string   `gorm:"column:requested_by;type:uuid"`
	RequestID      string    `gorm:"column:request_id"`
	LatencyMs      int64     `gorm:"column:latency_ms"`
	CreatedAt      time.Time `gorm:"column:created_at"`
}

// TableName 은 표 이름이다.
func (ChainOp) TableName() string { return "chain_ops" }

// RecordChainOp 은 호출 결과를 덧붙인다.
func (s *Store) RecordChainOp(ctx context.Context, op *ChainOp) error {
	db, cancel, err := s.DB(ctx)
	defer cancel()
	if err != nil {
		return err
	}
	if op.ID == "" {
		op.ID = NewID()
	}
	if op.CreatedAt.IsZero() {
		op.CreatedAt = time.Now().UTC()
	}
	for _, j := range []*JSONB{&op.Request, &op.Response} {
		if len(*j) == 0 {
			*j = JSONB("{}")
		}
	}
	if len(op.Signatures) == 0 {
		op.Signatures = JSONB("[]")
	}
	return db.Create(op).Error
}

// EventMint 는 종목의 지금 mint 다(이 종목으로 성공한 마지막 발행 기록). 없으면 ErrNotFound.
// 데모 리셋 뒤에는 연결이 끊겨(event_id NULL) 없다 — 다음 발행이 새 mint 를 만든다(chain-api.md §3.9).
func (s *Store) EventMint(ctx context.Context, eventID string) (*ChainOp, error) {
	db, cancel, err := s.DB(ctx)
	defer cancel()
	if err != nil {
		return nil, err
	}
	var op ChainOp
	err = db.Where("event_id = ? AND operation = ? AND ok AND mint <> ''", eventID, "security.create").
		Order("created_at DESC, id DESC").Take(&op).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		return nil, ErrNotFound
	}
	return &op, err
}

// ChainOps 는 종목의 체인 호출 기록(최근 것부터)과 전체 수다.
func (s *Store) ChainOps(ctx context.Context, eventID string, p Page) ([]ChainOp, int64, error) {
	db, cancel, err := s.DB(ctx)
	defer cancel()
	if err != nil {
		return nil, 0, err
	}
	var total int64
	if err := db.Model(&ChainOp{}).Where("event_id = ?", eventID).Count(&total).Error; err != nil {
		return nil, 0, err
	}
	var out []ChainOp
	err = db.Where("event_id = ?", eventID).Order("created_at DESC, id DESC").
		Limit(p.PageSize).Offset((p.Page - 1) * p.PageSize).Find(&out).Error
	return out, total, err
}

// CountSettledChainOps 는 같은 작업 · mint · 지갑으로 체인이 결론을 낸(HTTP 200) 호출 수다.
// 멱등 키의 회차 번호에 쓴다 — 결론이 난 호출 뒤에는 새 키, 끊긴(503 등) 호출은 같은 키로 이어 한다.
func (s *Store) CountSettledChainOps(ctx context.Context, operation, mint, wallet string) (int64, error) {
	db, cancel, err := s.DB(ctx)
	defer cancel()
	if err != nil {
		return 0, err
	}
	var n int64
	err = db.Model(&ChainOp{}).Where("operation = ? AND mint = ? AND wallet = ? AND http_status = 200 AND source = 'live'",
		operation, mint, wallet).Count(&n).Error
	return n, err
}
