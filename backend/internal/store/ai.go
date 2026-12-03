package store

import (
	"context"
	"encoding/json"
	"errors"
	"time"

	"gorm.io/gorm"
	"gorm.io/gorm/clause"

	"github.com/karriz-dev/bustar/backend/internal/agent"
)

// AICache 는 ai_cache 표다(입력 해시 → 검증된 응답).
type AICache struct {
	CacheKey      string    `gorm:"column:cache_key;primaryKey"`
	Task          string    `gorm:"column:task"`
	PromptVersion string    `gorm:"column:prompt_version"`
	Model         string    `gorm:"column:model"`
	Output        JSONB     `gorm:"column:output"`
	InputTokens   int       `gorm:"column:input_tokens"`
	OutputTokens  int       `gorm:"column:output_tokens"`
	LatencyMs     int64     `gorm:"column:latency_ms"`
	CreatedBy     *string   `gorm:"column:created_by;type:uuid"`
	CreatedAt     time.Time `gorm:"column:created_at"`
}

// TableName 은 표 이름이다.
func (AICache) TableName() string { return "ai_cache" }

// AICall 은 ai_calls 표다(요청 한 번 = 한 줄, 덧붙이기만).
type AICall struct {
	ID           int64     `gorm:"column:id;primaryKey;autoIncrement"`
	Task         string    `gorm:"column:task"`
	CacheKey     string    `gorm:"column:cache_key"`
	UserID       *string   `gorm:"column:user_id;type:uuid"`
	Source       string    `gorm:"column:source"`
	Outcome      string    `gorm:"column:outcome"`
	Model        string    `gorm:"column:model"`
	Attempts     int       `gorm:"column:attempts"`
	InputTokens  int       `gorm:"column:input_tokens"`
	OutputTokens int       `gorm:"column:output_tokens"`
	LatencyMs    int64     `gorm:"column:latency_ms"`
	HTTPStatus   int       `gorm:"column:http_status"`
	RequestID    string    `gorm:"column:request_id"`
	CreatedAt    time.Time `gorm:"column:created_at"`
}

// TableName 은 표 이름이다.
func (AICall) TableName() string { return "ai_calls" }

func optUUID(s string) *string {
	if s == "" {
		return nil
	}
	return &s
}

// AgentStore 는 agent.Store 를 이 DB 로 구현한 것이다.
func (s *Store) AgentStore() agent.Store { return aiStore{s} }

type aiStore struct{ s *Store }

func (a aiStore) CacheGet(ctx context.Context, key string) (*agent.CacheEntry, error) {
	db, cancel, err := a.s.DB(ctx)
	defer cancel()
	if err != nil {
		return nil, err
	}
	var row AICache
	if err := db.Where("cache_key = ?", key).Take(&row).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, nil
		}
		return nil, err
	}
	e := &agent.CacheEntry{Key: row.CacheKey, Task: row.Task, PromptVersion: row.PromptVersion, Model: row.Model,
		Output: json.RawMessage(row.Output), InputTokens: row.InputTokens, OutputTokens: row.OutputTokens,
		LatencyMs: row.LatencyMs, CreatedAt: row.CreatedAt}
	if row.CreatedBy != nil {
		e.CreatedBy = *row.CreatedBy
	}
	return e, nil
}

func (a aiStore) CachePut(ctx context.Context, e agent.CacheEntry) error {
	db, cancel, err := a.s.DB(ctx)
	defer cancel()
	if err != nil {
		return err
	}
	row := AICache{CacheKey: e.Key, Task: e.Task, PromptVersion: e.PromptVersion, Model: e.Model, Output: JSONB(e.Output),
		InputTokens: e.InputTokens, OutputTokens: e.OutputTokens, LatencyMs: e.LatencyMs, CreatedBy: optUUID(e.CreatedBy),
		CreatedAt: e.CreatedAt}
	return db.Clauses(clause.OnConflict{DoNothing: true}).Create(&row).Error
}

func (a aiStore) RecordCall(ctx context.Context, r agent.CallRecord) error {
	db, cancel, err := a.s.DB(ctx)
	defer cancel()
	if err != nil {
		return err
	}
	return db.Create(&AICall{Task: r.Task, CacheKey: r.CacheKey, UserID: optUUID(r.UserID), Source: string(r.Source),
		Outcome: r.Outcome, Model: r.Model, Attempts: r.Attempts, InputTokens: r.InputTokens, OutputTokens: r.OutputTokens,
		LatencyMs: r.LatencyMs, HTTPStatus: r.HTTPStatus, RequestID: r.RequestID, CreatedAt: r.CreatedAt}).Error
}

func (a aiStore) AttemptsSince(ctx context.Context, since time.Time, userID string) (int, int, error) {
	db, cancel, err := a.s.DB(ctx)
	defer cancel()
	if err != nil {
		return 0, 0, err
	}
	var row struct {
		GlobalAttempts int `gorm:"column:global_attempts"`
		UserAttempts   int `gorm:"column:user_attempts"`
	}
	err = db.Raw(`SELECT COALESCE(SUM(attempts), 0) AS global_attempts,
			COALESCE(SUM(attempts) FILTER (WHERE user_id = ?), 0) AS user_attempts
		FROM ai_calls WHERE created_at >= ?`, optUUID(userID), since).Scan(&row).Error
	return row.GlobalAttempts, row.UserAttempts, err
}

// AIUsageRow 는 계정별 하루 사용량이다.
type AIUsageRow struct {
	UserID       *string `gorm:"column:user_id" json:"userId"`
	Username     string  `gorm:"column:username" json:"username"`
	Requests     int     `gorm:"column:requests" json:"requests"`
	Attempts     int     `gorm:"column:attempts" json:"attempts"`
	Live         int     `gorm:"column:live" json:"live"`
	Cache        int     `gorm:"column:cache" json:"cache"`
	Fallback     int     `gorm:"column:fallback" json:"fallback"`
	InputTokens  int64   `gorm:"column:input_tokens" json:"inputTokens"`
	OutputTokens int64   `gorm:"column:output_tokens" json:"outputTokens"`
}

// AIUsageSince 는 since 이후 계정별 사용량(실제 호출 수 많은 순)과 캐시 줄 수다.
func (s *Store) AIUsageSince(ctx context.Context, since time.Time) ([]AIUsageRow, int64, error) {
	db, cancel, err := s.DB(ctx)
	defer cancel()
	if err != nil {
		return nil, 0, err
	}
	var rows []AIUsageRow
	err = db.Raw(`SELECT c.user_id, COALESCE(u.username, '') AS username, count(*) AS requests,
			COALESCE(SUM(c.attempts), 0) AS attempts,
			count(*) FILTER (WHERE c.source = 'live') AS live,
			count(*) FILTER (WHERE c.source = 'cache') AS cache,
			count(*) FILTER (WHERE c.source = 'fallback') AS fallback,
			COALESCE(SUM(c.input_tokens), 0) AS input_tokens, COALESCE(SUM(c.output_tokens), 0) AS output_tokens
		FROM ai_calls c LEFT JOIN users u ON u.id = c.user_id
		WHERE c.created_at >= ?
		GROUP BY c.user_id, u.username ORDER BY attempts DESC, requests DESC`, since).Scan(&rows).Error
	if err != nil {
		return nil, 0, err
	}
	var n int64
	err = db.Model(&AICache{}).Count(&n).Error
	return rows, n, err
}
