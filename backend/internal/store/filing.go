package store

import (
	"context"
	"errors"
	"time"

	"gorm.io/gorm"
)

// Filing 은 filings 표다(신고서 한 판, 덧붙이기만).
type Filing struct {
	ID         string    `gorm:"column:id;type:uuid;primaryKey"`
	EventID    string    `gorm:"column:event_id;type:uuid"`
	Version    int       `gorm:"column:version"`
	ScoreRunID string    `gorm:"column:score_run_id;type:uuid"`
	Facts      JSONB     `gorm:"column:facts"`
	Sections   JSONB     `gorm:"column:sections"`
	Checks     JSONB     `gorm:"column:checks"`
	Summary    JSONB     `gorm:"column:summary"`
	Agent      JSONB     `gorm:"column:agent"`
	Kind       string    `gorm:"column:kind"`       // draft(STAR 초안) · issuer_original(발행사 원안)
	Statements JSONB     `gorm:"column:statements"` // 기재 사항 줄(정정 diff 가 비교)
	CreatedBy  *string   `gorm:"column:created_by;type:uuid"`
	CreatedAt  time.Time `gorm:"column:created_at"`
}

// TableName 은 표 이름이다.
func (Filing) TableName() string { return "filings" }

// InsertFiling 은 새 판을 덧붙인다(tx 안 — 종목 줄을 잠근 Transition 안에서 부른다). 판 번호는 마지막 + 1.
func InsertFiling(tx *gorm.DB, f *Filing) error {
	var last int
	if err := tx.Raw(`SELECT COALESCE(MAX(version), 0) FROM filings WHERE event_id = ?`, f.EventID).Scan(&last).Error; err != nil {
		return err
	}
	f.Version = last + 1
	if f.ID == "" {
		f.ID = NewID()
	}
	if f.CreatedAt.IsZero() {
		f.CreatedAt = time.Now().UTC()
	}
	if len(f.Facts) == 0 {
		f.Facts = JSONB("{}")
	}
	if f.Kind == "" {
		f.Kind = "draft"
	}
	if len(f.Statements) == 0 {
		f.Statements = JSONB("[]")
	}
	return tx.Create(f).Error
}

// GetFiling 은 종목의 신고서 판이다. version 이 0 이면 마지막 판. 없으면 ErrNotFound.
func (s *Store) GetFiling(ctx context.Context, eventID string, version int) (*Filing, error) {
	db, cancel, err := s.DB(ctx)
	defer cancel()
	if err != nil {
		return nil, err
	}
	q := db.Where("event_id = ?", eventID)
	if version > 0 {
		q = q.Where("version = ?", version)
	}
	var f Filing
	if err := q.Order("version DESC").Take(&f).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, ErrNotFound
		}
		return nil, err
	}
	return &f, nil
}

// GetScoreRun 은 종목의 채점 기록 하나다(다른 종목의 기록이면 ErrNotFound).
func (s *Store) GetScoreRun(ctx context.Context, eventID, runID string) (*ScoreRun, error) {
	db, cancel, err := s.DB(ctx)
	defer cancel()
	if err != nil {
		return nil, err
	}
	var run ScoreRun
	if err := db.Where("id = ? AND event_id = ?", runID, eventID).Take(&run).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, ErrNotFound
		}
		return nil, err
	}
	return &run, nil
}

// LatestScoreRuns 는 여러 종목의 마지막 채점 기록(전체 줄)을 한 번에 읽는다(N+1 방지).
func (s *Store) LatestScoreRuns(ctx context.Context, eventIDs []string) (map[string]ScoreRun, error) {
	out := map[string]ScoreRun{}
	if len(eventIDs) == 0 {
		return out, nil
	}
	db, cancel, err := s.DB(ctx)
	defer cancel()
	if err != nil {
		return nil, err
	}
	var rows []ScoreRun
	err = db.Raw(`SELECT DISTINCT ON (event_id) * FROM score_runs WHERE event_id IN ?
		ORDER BY event_id, created_at DESC, id DESC`, eventIDs).Scan(&rows).Error
	if err != nil {
		return nil, err
	}
	for _, r := range rows {
		out[r.EventID] = r
	}
	return out, nil
}

// FilingAsOf 는 at 이전(같은 시각 포함)에 만든 마지막 신고서 판이다 — 승인된 판 찾기(승인 뒤에는 새 판을 만들 수 없다).
func (s *Store) FilingAsOf(ctx context.Context, eventID string, at time.Time) (*Filing, error) {
	db, cancel, err := s.DB(ctx)
	defer cancel()
	if err != nil {
		return nil, err
	}
	var f Filing
	err = db.Where("event_id = ? AND created_at <= ?", eventID, at).Order("version DESC").Take(&f).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		return nil, ErrNotFound
	}
	if err != nil {
		return nil, err
	}
	return &f, nil
}
