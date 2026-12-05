package store

import (
	"context"
	"errors"
	"time"

	"gorm.io/gorm"
)

// FindUserByUsername 은 계정을 찾는다(없으면 ErrNotFound).
func (s *Store) FindUserByUsername(ctx context.Context, username string) (*User, error) {
	db, cancel, err := s.DB(ctx)
	defer cancel()
	if err != nil {
		return nil, err
	}
	var u User
	if err := db.Where("username = ?", username).Take(&u).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, ErrNotFound
		}
		return nil, err
	}
	return &u, nil
}

// CreateSession 은 로그인 세션을 만든다.
func (s *Store) CreateSession(ctx context.Context, userID string, ttl time.Duration) (*Session, error) {
	db, cancel, err := s.DB(ctx)
	defer cancel()
	if err != nil {
		return nil, err
	}
	now := time.Now().UTC()
	sess := &Session{ID: NewID(), UserID: userID, CreatedAt: now, ExpiresAt: now.Add(ttl)}
	if err := db.Create(sess).Error; err != nil {
		return nil, err
	}
	return sess, nil
}

// ActiveSession 은 살아 있는 세션과 그 계정을 돌려준다(만료 · 로그아웃 · 없음이면 ErrNotFound).
func (s *Store) ActiveSession(ctx context.Context, sessionID string) (*Session, *User, error) {
	db, cancel, err := s.DB(ctx)
	defer cancel()
	if err != nil {
		return nil, nil, err
	}
	var row struct {
		Session
		UUsername    string `gorm:"column:u_username"`
		UDisplayName string `gorm:"column:u_display_name"`
		URole        string `gorm:"column:u_role"`
		UKYCStatus   string `gorm:"column:u_kyc_status"`
		UWalletLabel string `gorm:"column:u_wallet_label"`
		UProvider    string `gorm:"column:u_auth_provider"`
		UEmail       string `gorm:"column:u_email"`
	}
	err = db.Raw(`SELECT s.id, s.user_id, s.created_at, s.expires_at, s.revoked_at,
			u.username AS u_username, u.display_name AS u_display_name, u.role AS u_role,
			u.kyc_status AS u_kyc_status, u.wallet_label AS u_wallet_label,
			u.auth_provider AS u_auth_provider, u.email AS u_email
		FROM sessions s JOIN users u ON u.id = s.user_id
		WHERE s.id = ? AND s.revoked_at IS NULL AND s.expires_at > now()`, sessionID).Scan(&row).Error
	if err != nil {
		return nil, nil, err
	}
	if row.ID == "" {
		return nil, nil, ErrNotFound
	}
	u := &User{ID: row.UserID, Username: row.UUsername, DisplayName: row.UDisplayName, Role: row.URole,
		KYCStatus: row.UKYCStatus, WalletLabel: row.UWalletLabel, AuthProvider: row.UProvider, Email: row.UEmail}
	sess := row.Session
	return &sess, u, nil
}

// RevokeSession 은 세션을 끝낸다(로그아웃).
func (s *Store) RevokeSession(ctx context.Context, sessionID string) error {
	db, cancel, err := s.DB(ctx)
	defer cancel()
	if err != nil {
		return err
	}
	return db.Model(&Session{}).Where("id = ? AND revoked_at IS NULL", sessionID).
		Update("revoked_at", time.Now().UTC()).Error
}

// FindUserByWallet 은 지갑 이름(wallet_label — chain-api.md §1.1)으로 계정을 찾는다(없으면 ErrNotFound).
func (s *Store) FindUserByWallet(ctx context.Context, label string) (*User, error) {
	if label == "" {
		return nil, ErrNotFound
	}
	db, cancel, err := s.DB(ctx)
	defer cancel()
	if err != nil {
		return nil, err
	}
	var u User
	if err := db.Where("wallet_label = ?", label).Order("id").Take(&u).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, ErrNotFound
		}
		return nil, err
	}
	return &u, nil
}
