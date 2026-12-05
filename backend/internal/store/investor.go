package store

import (
	"context"
	"errors"
	"time"

	"gorm.io/gorm"

	"github.com/karriz-dev/bustar/backend/internal/domain"
)

// ── 투자자 M4(D-30): Google 계정 · 수탁 지갑 · 데모 KYC ──────────────────

// 저장소 오류(M4).
var (
	ErrLimit  = errors.New("하루 상한에 닿음")
	ErrClosed = errors.New("마감됨")
)

// CustodialWallet 은 custodial_wallets 표 전체(비밀키 암호문 포함)다. **이 꼴은 지갑을 만들 때 넣는 데만 쓴다** —
// 읽기는 공개 칸만 담은 WalletInfo, 서명용 암호문은 CustodialSigner 한 곳에서만 읽는다.
type CustodialWallet struct {
	ID              string    `gorm:"column:id;type:uuid;primaryKey"`
	UserID          string    `gorm:"column:user_id;type:uuid"`
	PublicKey       string    `gorm:"column:public_key"`
	EncryptedSecret string    `gorm:"column:encrypted_secret"`
	KeyVersion      string    `gorm:"column:key_version"`
	Alg             string    `gorm:"column:alg"`
	WalletRef       string    `gorm:"column:wallet_ref"`
	CreatedAt       time.Time `gorm:"column:created_at"`
}

// TableName 은 표 이름이다.
func (CustodialWallet) TableName() string { return "custodial_wallets" }

// String 은 암호문을 싣지 않는다(실수로 로그에 찍혀도).
func (w CustodialWallet) String() string {
	return "CustodialWallet{" + w.PublicKey + ", secret:redacted}"
}

// WalletInfo 는 수탁 지갑의 공개 칸이다(응답 · 목록용).
type WalletInfo struct {
	UserID    string    `gorm:"column:user_id"`
	PublicKey string    `gorm:"column:public_key"`
	CreatedAt time.Time `gorm:"column:created_at"`
}

// Signer 는 게이트웨이가 사용자 서명에 쓰는 암호문 묶음이다(암호화 열쇠는 게이트웨이에만).
type Signer struct {
	WalletRef       string
	PublicKey       string
	EncryptedSecret string
	KeyVersion      string
	Alg             string
}

// String 은 암호문을 싣지 않는다.
func (s Signer) String() string { return "Signer{" + s.PublicKey + ", secret:redacted}" }

// KYCEvent 는 kyc_events 표다(덧붙이기만).
type KYCEvent struct {
	ID         string    `gorm:"column:id;type:uuid;primaryKey"`
	UserID     string    `gorm:"column:user_id;type:uuid"`
	Action     string    `gorm:"column:action"` // apply · approve · reject · revoke
	FromStatus string    `gorm:"column:from_status"`
	ToStatus   string    `gorm:"column:to_status"`
	LimitWon   int64     `gorm:"column:limit_won"`
	ActorID    *string   `gorm:"column:actor_id;type:uuid"`
	CreatedAt  time.Time `gorm:"column:created_at"`
}

// TableName 은 표 이름이다.
func (KYCEvent) TableName() string { return "kyc_events" }

// GetUser 는 계정 하나다(없으면 ErrNotFound).
func (s *Store) GetUser(ctx context.Context, id string) (*User, error) {
	db, cancel, err := s.DB(ctx)
	defer cancel()
	if err != nil {
		return nil, err
	}
	var u User
	if err := db.Where("id = ?", id).Take(&u).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, ErrNotFound
		}
		return nil, err
	}
	return &u, nil
}

// GoogleProfile 은 검증된 Google ID 토큰에서 저장하는 것(sub · 이메일 · 이름)이다. 토큰 자체는 저장하지 않는다.
type GoogleProfile struct {
	Sub   string
	Email string
	Name  string
}

// UpsertGoogleUser 는 Google sub 로 투자자 계정을 찾거나(이메일 · 이름은 새 값으로) 만든다. 새로 만들 때만
// 오늘(since 이후) 만든 Google 계정 수가 dailyLimit 이상이면 ErrLimit(0 = 상한 없음). created 는 새로 만들었는가.
func (s *Store) UpsertGoogleUser(ctx context.Context, p GoogleProfile, username string, since time.Time, dailyLimit int) (*User, bool, error) {
	db, cancel, err := s.DB(ctx)
	defer cancel()
	if err != nil {
		return nil, false, err
	}
	var out User
	created := false
	err = db.Transaction(func(tx *gorm.DB) error {
		// 같은 sub 의 동시 첫 로그인이 둘 다 만들지 않게(그리고 하루 상한 셈이 겹치지 않게) 잠근다.
		if err := tx.Exec(`SELECT pg_advisory_xact_lock(hashtext('bustar-google-signup'))`).Error; err != nil {
			return err
		}
		err := tx.Where("google_sub = ?", p.Sub).Take(&out).Error
		if err == nil {
			if out.Email != p.Email || (p.Name != "" && out.DisplayName != p.Name) {
				upd := map[string]any{"email": p.Email}
				if p.Name != "" {
					upd["display_name"] = p.Name
				}
				if err := tx.Model(&User{}).Where("id = ?", out.ID).Updates(upd).Error; err != nil {
					return err
				}
				out.Email = p.Email
				if p.Name != "" {
					out.DisplayName = p.Name
				}
			}
			return nil
		}
		if !errors.Is(err, gorm.ErrRecordNotFound) {
			return err
		}
		if dailyLimit > 0 {
			var n int64
			if err := tx.Model(&User{}).Where("auth_provider = 'google' AND created_at >= ?", since).Count(&n).Error; err != nil {
				return err
			}
			if n >= int64(dailyLimit) {
				return ErrLimit
			}
		}
		sub := p.Sub
		out = User{ID: NewID(), Username: username, DisplayName: p.Name, Role: string(domain.RoleInvestor),
			KYCStatus: string(domain.KYCNone), WalletLabel: "", PasswordHash: "", CreatedAt: time.Now().UTC(),
			AuthProvider: "google", Email: p.Email, GoogleSub: &sub}
		if out.DisplayName == "" {
			out.DisplayName = "Google 투자자"
		}
		created = true
		return tx.Create(&out).Error
	})
	if err != nil {
		return nil, false, err
	}
	return &out, created, nil
}

// WalletOf 는 계정의 수탁 지갑 공개 칸이다(없으면 ErrNotFound — 생성 대기).
func (s *Store) WalletOf(ctx context.Context, userID string) (*WalletInfo, error) {
	m, err := s.WalletsOf(ctx, []string{userID})
	if err != nil {
		return nil, err
	}
	w, ok := m[userID]
	if !ok {
		return nil, ErrNotFound
	}
	return &w, nil
}

// WalletsOf 는 여러 계정의 수탁 지갑 공개 칸을 한 번에 읽는다(암호문 칸은 고르지 않는다).
func (s *Store) WalletsOf(ctx context.Context, userIDs []string) (map[string]WalletInfo, error) {
	out := map[string]WalletInfo{}
	if len(userIDs) == 0 {
		return out, nil
	}
	db, cancel, err := s.DB(ctx)
	defer cancel()
	if err != nil {
		return nil, err
	}
	var rows []WalletInfo
	if err := db.Table("custodial_wallets").Select("user_id, public_key, created_at").
		Where("user_id IN ?", userIDs).Scan(&rows).Error; err != nil {
		return nil, err
	}
	for _, r := range rows {
		out[r.UserID] = r
	}
	return out, nil
}

// CountWalletsSince 는 since 이후 만든 수탁 지갑 수다(하루 생성 상한).
func (s *Store) CountWalletsSince(ctx context.Context, since time.Time) (int64, error) {
	db, cancel, err := s.DB(ctx)
	defer cancel()
	if err != nil {
		return 0, err
	}
	var n int64
	err = db.Model(&CustodialWallet{}).Where("created_at >= ?", since).Count(&n).Error
	return n, err
}

// InsertCustodialWallet 은 게이트웨이가 만든 지갑을 넣는다. 이미 그 계정의 지갑이 있으면 ErrDuplicate.
func (s *Store) InsertCustodialWallet(ctx context.Context, w *CustodialWallet) error {
	db, cancel, err := s.DB(ctx)
	defer cancel()
	if err != nil {
		return err
	}
	if w.ID == "" {
		w.ID = NewID()
	}
	if w.CreatedAt.IsZero() {
		w.CreatedAt = time.Now().UTC()
	}
	err = db.Create(w).Error
	if errors.Is(err, gorm.ErrDuplicatedKey) {
		return ErrDuplicate
	}
	return err
}

// CustodialSigner 는 사용자 서명 전송에 넘길 암호문을 읽는다. **encrypted_secret 을 읽는 곳은 여기뿐이다** —
// 부르는 쪽(api.walletService.signedTransfer)은 게이트웨이 요청 본문에만 넣고 기록 · 응답 · 로그에는 싣지 않는다.
func (s *Store) CustodialSigner(ctx context.Context, userID string) (*Signer, error) {
	db, cancel, err := s.DB(ctx)
	defer cancel()
	if err != nil {
		return nil, err
	}
	var w CustodialWallet
	if err := db.Where("user_id = ?", userID).Take(&w).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, ErrNotFound
		}
		return nil, err
	}
	return &Signer{WalletRef: w.WalletRef, PublicKey: w.PublicKey, EncryptedSecret: w.EncryptedSecret, KeyVersion: w.KeyVersion, Alg: w.Alg}, nil
}

// ── KYC ──

// KYCChange 는 KYC 상태를 바꾼다(계정 줄을 잠그고 kyc_events 를 덧붙임). allowed 가 from 상태를 받지 않으면
// 바꾸지 않고 (지금 상태, false). to == from 이면 기록 없이 (from, false).
func (s *Store) KYCChange(ctx context.Context, userID, action string, to domain.KYCStatus, allowed func(from domain.KYCStatus) bool,
	actorID string, limitWon int64) (*User, bool, error) {
	db, cancel, err := s.DB(ctx)
	defer cancel()
	if err != nil {
		return nil, false, err
	}
	var u User
	changed := false
	err = db.Transaction(func(tx *gorm.DB) error {
		if err := tx.Raw(`SELECT * FROM users WHERE id = ? FOR UPDATE`, userID).Scan(&u).Error; err != nil {
			return err
		}
		if u.ID == "" {
			return ErrNotFound
		}
		from := domain.KYCStatus(u.KYCStatus)
		if from == to || !allowed(from) {
			return nil
		}
		if err := tx.Model(&User{}).Where("id = ?", userID).Update("kyc_status", string(to)).Error; err != nil {
			return err
		}
		var actor *string
		if actorID != "" {
			actor = &actorID
		}
		if err := tx.Create(&KYCEvent{ID: NewID(), UserID: userID, Action: action, FromStatus: string(from), ToStatus: string(to),
			LimitWon: limitWon, ActorID: actor, CreatedAt: time.Now().UTC()}).Error; err != nil {
			return err
		}
		u.KYCStatus, changed = string(to), true
		return nil
	})
	if err != nil {
		return nil, false, err
	}
	return &u, changed, nil
}

// KYCTimes 는 계정의 마지막 신청 · 결정(승인 · 철회) 시각이다.
type KYCTimes struct {
	UserID    string     `gorm:"column:user_id"`
	AppliedAt *time.Time `gorm:"column:applied_at"`
	DecidedAt *time.Time `gorm:"column:decided_at"`
	DecidedBy *string    `gorm:"column:decided_by"`
	LimitWon  int64      `gorm:"column:limit_won"`
}

// KYCTimesOf 는 여러 계정의 KYC 시각을 한 번에 읽는다.
func (s *Store) KYCTimesOf(ctx context.Context, userIDs []string) (map[string]KYCTimes, error) {
	out := map[string]KYCTimes{}
	if len(userIDs) == 0 {
		return out, nil
	}
	db, cancel, err := s.DB(ctx)
	defer cancel()
	if err != nil {
		return nil, err
	}
	var rows []KYCTimes
	err = db.Raw(`SELECT u.id AS user_id,
			(SELECT max(created_at) FROM kyc_events k WHERE k.user_id = u.id AND k.action = 'apply') AS applied_at,
			d.created_at AS decided_at, d.actor_id AS decided_by, COALESCE(d.limit_won, 0) AS limit_won
		FROM users u
		LEFT JOIN LATERAL (SELECT created_at, actor_id, limit_won FROM kyc_events k
			WHERE k.user_id = u.id AND k.action IN ('approve', 'reject', 'revoke') ORDER BY created_at DESC, id DESC LIMIT 1) d ON true
		WHERE u.id IN ?`, userIDs).Scan(&rows).Error
	if err != nil {
		return nil, err
	}
	for _, r := range rows {
		out[r.UserID] = r
	}
	return out, nil
}

// ListInvestors 는 KYC 목록용 투자자 계정이다(status 가 비면 전체). 최근 신청 · 가입 순.
func (s *Store) ListInvestors(ctx context.Context, status string, p Page) ([]User, int64, error) {
	db, cancel, err := s.DB(ctx)
	defer cancel()
	if err != nil {
		return nil, 0, err
	}
	q := db.Model(&User{}).Where("role = ?", string(domain.RoleInvestor))
	if status != "" {
		q = q.Where("kyc_status = ?", status)
	}
	var total int64
	if err := q.Count(&total).Error; err != nil {
		return nil, 0, err
	}
	var out []User
	err = q.Order(`COALESCE((SELECT max(created_at) FROM kyc_events k WHERE k.user_id = users.id), users.created_at) DESC, users.id`).
		Limit(p.PageSize).Offset((p.Page - 1) * p.PageSize).Find(&out).Error
	return out, total, err
}

// UsersByID 는 여러 계정을 한 번에 읽는다.
func (s *Store) UsersByID(ctx context.Context, ids []string) (map[string]User, error) {
	out := map[string]User{}
	if len(ids) == 0 {
		return out, nil
	}
	db, cancel, err := s.DB(ctx)
	defer cancel()
	if err != nil {
		return nil, err
	}
	var rows []User
	if err := db.Where("id IN ?", ids).Find(&rows).Error; err != nil {
		return nil, err
	}
	for _, u := range rows {
		out[u.ID] = u
	}
	return out, nil
}
