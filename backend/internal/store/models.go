package store

import (
	"database/sql/driver"
	"errors"
	"time"
)

// JSONB 는 jsonb 칸이다(원본 바이트를 그대로 든다).
type JSONB []byte

// Value 는 DB 에 넣을 값이다.
func (j JSONB) Value() (driver.Value, error) {
	if len(j) == 0 {
		return "null", nil
	}
	return string(j), nil
}

// Scan 은 DB 에서 읽는다.
func (j *JSONB) Scan(src any) error {
	switch v := src.(type) {
	case nil:
		*j = nil
	case []byte:
		*j = append((*j)[:0], v...)
	case string:
		*j = JSONB(v)
	default:
		return errors.New("jsonb: 알 수 없는 형식")
	}
	return nil
}

// GormDataType 은 GORM 형식 이름이다.
func (JSONB) GormDataType() string { return "jsonb" }

// User 는 users 표다.
type User struct {
	ID           string    `gorm:"column:id;type:uuid;primaryKey"`
	Username     string    `gorm:"column:username"`
	DisplayName  string    `gorm:"column:display_name"`
	Role         string    `gorm:"column:role"`
	KYCStatus    string    `gorm:"column:kyc_status"`
	WalletLabel  string    `gorm:"column:wallet_label"`
	PasswordHash string    `gorm:"column:password_hash"`
	CreatedAt    time.Time `gorm:"column:created_at"`
	AuthProvider string    `gorm:"column:auth_provider"` // password · google
	Email        string    `gorm:"column:email"`
	GoogleSub    *string   `gorm:"column:google_sub"`
}

// TableName 은 표 이름이다.
func (User) TableName() string { return "users" }

// Session 은 sessions 표다(로그인 한 번 = 한 줄, 로그아웃 시 revoked_at).
type Session struct {
	ID        string     `gorm:"column:id;type:uuid;primaryKey"`
	UserID    string     `gorm:"column:user_id;type:uuid"`
	CreatedAt time.Time  `gorm:"column:created_at"`
	ExpiresAt time.Time  `gorm:"column:expires_at"`
	RevokedAt *time.Time `gorm:"column:revoked_at"`
}

// TableName 은 표 이름이다.
func (Session) TableName() string { return "sessions" }

// Event 는 events 표다(행사 1건 = 증권 1종목).
type Event struct {
	ID            string     `gorm:"column:id;type:uuid;primaryKey"`
	Code          string     `gorm:"column:code"`
	Name          string     `gorm:"column:name"`
	Scene         string     `gorm:"column:scene"`
	VenueName     string     `gorm:"column:venue_name"`
	StartsOn      *time.Time `gorm:"column:starts_on;type:date"`
	EndsOn        *time.Time `gorm:"column:ends_on;type:date"`
	LiquidationOn *time.Time `gorm:"column:liquidation_on;type:date"`
	Summary       string     `gorm:"column:summary"`
	Status        string     `gorm:"column:status"`
	Input         JSONB      `gorm:"column:input"`
	InputVersion  int        `gorm:"column:input_version"`
	IsSeed        bool       `gorm:"column:is_seed"`
	CreatedBy     *string    `gorm:"column:created_by;type:uuid"`
	CreatedAt     time.Time  `gorm:"column:created_at"`
	UpdatedAt     time.Time  `gorm:"column:updated_at"`
	Profile       JSONB      `gorm:"column:profile"` // 0008 — 축제 종목 설명(internal/festival.Profile), 예전 종목 NULL
}

// TableName 은 표 이름이다.
func (Event) TableName() string { return "events" }

// EventTransition 은 event_transitions 표다(덧붙이기만).
type EventTransition struct {
	ID         int64     `gorm:"column:id;primaryKey;autoIncrement"`
	EventID    string    `gorm:"column:event_id;type:uuid"`
	Action     string    `gorm:"column:action"`
	FromStatus string    `gorm:"column:from_status"`
	ToStatus   string    `gorm:"column:to_status"`
	ActorID    *string   `gorm:"column:actor_id;type:uuid"`
	CreatedAt  time.Time `gorm:"column:created_at"`
}

// TableName 은 표 이름이다.
func (EventTransition) TableName() string { return "event_transitions" }

// ScoreRun 은 score_runs 표다(채점 한 번 = 한 줄, 덧붙이기만).
type ScoreRun struct {
	ID            string    `gorm:"column:id;type:uuid;primaryKey"`
	EventID       string    `gorm:"column:event_id;type:uuid"`
	Kind          string    `gorm:"column:kind"` // base · structured
	InputVersion  int       `gorm:"column:input_version"`
	InputHash     string    `gorm:"column:input_hash"`
	RulesVersion  string    `gorm:"column:rules_version"`
	Total         int       `gorm:"column:total"`
	Verdict       string    `gorm:"column:verdict"`
	Reinforcement JSONB     `gorm:"column:reinforcement"`
	Result        JSONB     `gorm:"column:result"`
	CreatedBy     *string   `gorm:"column:created_by;type:uuid"`
	CreatedAt     time.Time `gorm:"column:created_at"`
}

// TableName 은 표 이름이다.
func (ScoreRun) TableName() string { return "score_runs" }

// Models 는 마이그레이션과 맞는지 시험이 보는 모델 목록이다.
func Models() []any {
	return []any{&User{}, &Session{}, &Event{}, &EventTransition{}, &ScoreRun{}, &AICache{}, &AICall{}, &Filing{}, &ChainOp{},
		&Promo{}, &AdReview{}, &SalesEntry{}, &Settlement{}, &CustodialWallet{}, &KYCEvent{}, &Subscription{},
		&AllocationRequest{}, &AllocationApproval{}, &ShareLink{}, &Booking{}, &Notification{},
		&DrawdownRequest{}, &DrawdownApproval{}, &SettlementRequest{}}
}
