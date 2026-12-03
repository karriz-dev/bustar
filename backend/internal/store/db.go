// Package store 는 GORM 모델 · 저장소 · 트랜잭션이다. 스키마의 정본은 migrations/*.sql 이고
// AutoMigrate 는 쓰지 않는다.
package store

import (
	"context"
	"crypto/rand"
	"errors"
	"fmt"
	"log/slog"
	"net"
	"strings"
	"sync"
	"sync/atomic"
	"time"

	"github.com/jackc/pgx/v5/pgconn"
	"gorm.io/driver/postgres"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

// 저장소 오류.
var (
	ErrUnavailable = errors.New("데이터베이스에 연결되어 있지 않습니다")
	ErrNotFound    = errors.New("찾을 수 없습니다")
	ErrDuplicate   = errors.New("이미 있습니다")
)

// QueryTimeout 은 DB 호출 한 번의 시간 제한이다.
const QueryTimeout = 5 * time.Second

// Store 는 DB 연결을 들고 있다. DB 가 없어도 만들어지고, 붙으면 마이그레이션 · 시드 뒤에 Ready 가 된다.
type Store struct {
	dsn  string
	log  *slog.Logger
	db   atomic.Pointer[gorm.DB]
	mu   sync.Mutex
	info atomic.Pointer[Info]
}

// Info 는 health 에 싣는 DB 상태다(주소 · 계정은 싣지 않는다).
type Info struct {
	Configured        bool      `json:"configured"`
	Ready             bool      `json:"ready"`
	MigrationsApplied int       `json:"migrationsApplied"`
	LastError         string    `json:"lastError,omitempty"` // 분류만(network · timeout · auth · pg:SQLSTATE)
	ReadySince        time.Time `json:"readySince,omitzero"`
}

// New 는 Store 를 만든다(아직 연결하지 않는다).
func New(dsn string, log *slog.Logger) *Store {
	s := &Store{dsn: dsn, log: log}
	s.info.Store(&Info{Configured: dsn != ""})
	return s
}

// Info 는 지금 상태다.
func (s *Store) Info() Info { return *s.info.Load() }

func (s *Store) setInfo(f func(*Info)) {
	s.mu.Lock()
	defer s.mu.Unlock()
	cur := *s.info.Load()
	f(&cur)
	s.info.Store(&cur)
}

// Run 은 연결될 때까지 다시 시도하고, 붙으면 onReady(마이그레이션 · 시드)를 부른 뒤 Ready 로 둔다.
// ctx 가 끝나면 멈춘다. 따로 고루틴으로 부른다.
func (s *Store) Run(ctx context.Context, onReady func(context.Context, *gorm.DB) (int, error)) {
	if s.dsn == "" {
		s.log.Warn("db: DATABASE_URL 이 없어 DB 없이 동작합니다")
		return
	}
	backoff := 2 * time.Second
	for {
		db, err := open(ctx, s.dsn)
		if err == nil {
			var applied int
			applied, err = onReady(ctx, db)
			if err == nil {
				s.db.Store(db)
				s.setInfo(func(i *Info) {
					i.Ready, i.MigrationsApplied, i.LastError, i.ReadySince = true, applied, "", time.Now().UTC()
				})
				s.log.Info("db: ready", "migrations", applied)
				return
			}
			if sqlDB, e := db.DB(); e == nil {
				_ = sqlDB.Close()
			}
		}
		kind := SafeError(err)
		s.setInfo(func(i *Info) { i.LastError = kind })
		s.log.Warn("db: 연결 · 준비 실패, 다시 시도합니다", "kind", kind, "retryIn", backoff.String())
		select {
		case <-ctx.Done():
			return
		case <-time.After(backoff):
		}
		backoff = min(backoff*2, 30*time.Second)
	}
}

func open(ctx context.Context, dsn string) (*gorm.DB, error) {
	db, err := gorm.Open(postgres.Open(dsn), &gorm.Config{
		Logger:                 logger.Default.LogMode(logger.Silent), // SQL · 값을 로그에 싣지 않는다
		TranslateError:         true,
		SkipDefaultTransaction: true,
		NowFunc:                func() time.Time { return time.Now().UTC() },
	})
	if err != nil {
		return nil, err
	}
	sqlDB, err := db.DB()
	if err != nil {
		return nil, err
	}
	sqlDB.SetMaxOpenConns(10)
	sqlDB.SetMaxIdleConns(5)
	sqlDB.SetConnMaxLifetime(30 * time.Minute)
	pctx, cancel := context.WithTimeout(ctx, QueryTimeout)
	defer cancel()
	if err := sqlDB.PingContext(pctx); err != nil {
		_ = sqlDB.Close()
		return nil, err
	}
	return db, nil
}

// DB 는 시간 제한을 건 세션을 돌려준다. 연결 전이면 ErrUnavailable. cancel 을 꼭 부른다.
func (s *Store) DB(ctx context.Context) (*gorm.DB, context.CancelFunc, error) {
	db := s.db.Load()
	if db == nil {
		return nil, func() {}, ErrUnavailable
	}
	ctx, cancel := context.WithTimeout(ctx, QueryTimeout)
	return db.WithContext(ctx), cancel, nil
}

// Ping 은 DB 왕복 시간을 잰다.
func (s *Store) Ping(ctx context.Context) (time.Duration, error) {
	db := s.db.Load()
	if db == nil {
		return 0, ErrUnavailable
	}
	sqlDB, err := db.DB()
	if err != nil {
		return 0, err
	}
	ctx, cancel := context.WithTimeout(ctx, time.Second)
	defer cancel()
	start := time.Now()
	err = sqlDB.PingContext(ctx)
	return time.Since(start), err
}

// Close 는 연결을 닫는다.
func (s *Store) Close() {
	if db := s.db.Load(); db != nil {
		if sqlDB, err := db.DB(); err == nil {
			_ = sqlDB.Close()
		}
	}
}

// SafeError 는 DB 오류를 로그에 남겨도 되는 분류로 바꾼다(주소 · 계정 · SQL · 값을 싣지 않는다).
func SafeError(err error) string {
	if err == nil {
		return ""
	}
	var pgErr *pgconn.PgError
	if errors.As(err, &pgErr) {
		if pgErr.Code == "28P01" || pgErr.Code == "28000" {
			return "auth"
		}
		return "pg:" + pgErr.Code
	}
	var netErr net.Error
	switch {
	case errors.Is(err, context.DeadlineExceeded):
		return "timeout"
	case errors.Is(err, context.Canceled):
		return "canceled"
	case errors.As(err, &netErr):
		if netErr.Timeout() {
			return "timeout"
		}
		return "network"
	case errors.Is(err, ErrUnavailable):
		return "unavailable"
	case errors.Is(err, gorm.ErrRecordNotFound), errors.Is(err, ErrNotFound):
		return "not_found"
	case errors.Is(err, gorm.ErrDuplicatedKey):
		return "duplicate"
	}
	var connErr *pgconn.ConnectError
	if errors.As(err, &connErr) {
		return "connect"
	}
	return fmt.Sprintf("other:%T", err)
}

// SafeDetail 은 로그에 남겨도 되는 오류 설명이다. PG 서버 오류는 SQLSTATE 와 문장(접속 정보 없음),
// DB · 네트워크와 무관한 오류는 그 문장, 연결 · 네트워크 오류는 빈 문자열(주소가 섞일 수 있어서).
func SafeDetail(err error) string {
	if err == nil {
		return ""
	}
	var pgErr *pgconn.PgError
	if errors.As(err, &pgErr) {
		return pgErr.Code + " " + pgErr.Message
	}
	if strings.HasPrefix(SafeError(err), "other:") {
		return err.Error()
	}
	return ""
}

// NewID 는 UUID v4 를 만든다.
func NewID() string {
	var b [16]byte
	if _, err := rand.Read(b[:]); err != nil {
		panic(err) // crypto/rand 는 실패하지 않는다(Go 1.24+)
	}
	b[6] = b[6]&0x0f | 0x40
	b[8] = b[8]&0x3f | 0x80
	return fmt.Sprintf("%x-%x-%x-%x-%x", b[0:4], b[4:6], b[6:8], b[8:10], b[10:16])
}
