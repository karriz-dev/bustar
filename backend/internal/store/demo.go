package store

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"time"

	"gorm.io/gorm"

	"github.com/karriz-dev/bustar/backend/internal/score"
	"github.com/karriz-dev/bustar/backend/seed"
)

// HashInput 은 채점 입력의 해시다(같은 입력인지 가리는 데 쓴다).
func HashInput(in score.Input) string {
	b, _ := json.Marshal(in) // 구조체 칸 순서가 고정이라 결정적이다
	sum := sha256.Sum256(b)
	return hex.EncodeToString(sum[:])
}

// NewScoreRun 은 채점 결과로 기록 한 줄을 만든다(저장은 InsertScoreRun).
func NewScoreRun(eventID, kind string, inputVersion int, in score.Input, reinf *score.Reinforcement, res score.Result, actorID *string) (*ScoreRun, error) {
	resultJSON, err := json.Marshal(res)
	if err != nil {
		return nil, err
	}
	rj := JSONB("{}")
	if reinf != nil {
		b, err := json.Marshal(reinf)
		if err != nil {
			return nil, err
		}
		rj = b
	}
	return &ScoreRun{
		ID: NewID(), EventID: eventID, Kind: kind, InputVersion: inputVersion, InputHash: HashInput(in),
		RulesVersion: res.RulesVersion, Total: res.Total, Verdict: res.Verdict.Code,
		Reinforcement: rj, Result: resultJSON, CreatedBy: actorID, CreatedAt: time.Now().UTC(),
	}, nil
}

// SeedDemo 는 데모 계정과 시드 종목을 넣는다. reset 이면 모든 종목(과 연쇄로 전이 · 채점 · 신고서 기록)을
// 지우고 시드로 다시 넣는다. 계정 · 세션은 지우지 않는다(로그인이 끊기지 않게). 체인 호출 기록은 남고
// 종목과의 연결만 끊긴다(다음 발행은 새 mint). preset 은 시작 상태(seed.Preset, 빈 값 = 기본).
// passwordHash 는 데모 계정 공통 비밀번호의 해시다.
func SeedDemo(ctx context.Context, db *gorm.DB, passwordHash string, reset bool, preset seed.Preset) (int, error) {
	ctx, cancel := context.WithTimeout(ctx, 30*time.Second)
	defer cancel()
	events, ok := seed.EventsFor(preset)
	if !ok {
		return 0, ErrUnknownPreset
	}
	inserted := 0
	err := db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		for _, u := range seed.Users() {
			if err := tx.Exec(`INSERT INTO users (id, username, display_name, role, kyc_status, wallet_label, password_hash, auth_provider, email)
				VALUES (?, ?, ?, ?, ?, ?, ?, 'password', '')
				ON CONFLICT (id) DO UPDATE SET username = EXCLUDED.username, display_name = EXCLUDED.display_name,
					role = EXCLUDED.role, kyc_status = EXCLUDED.kyc_status, wallet_label = EXCLUDED.wallet_label,
					password_hash = EXCLUDED.password_hash, auth_provider = 'password', email = ''`,
				u.ID, u.Username, u.DisplayName, string(u.Role), string(u.KYC), u.WalletLabel, passwordHash).Error; err != nil {
				return err
			}
		}
		if reset {
			// 종목과 그에 딸린 것(청약 · 배정 · 공유 링크 · 가상 예매 …)은 연쇄로 지운다. Google 계정 · 수탁 지갑 · 그 KYC 는
			// 남긴다(api.md §7). 데모 계정의 KYC 기록만 지워 시드 값(A · B 완료, X 비인가)과 맞춘다.
			if err := tx.Exec(`DELETE FROM events`).Error; err != nil {
				return err
			}
			if err := tx.Exec(`DELETE FROM kyc_events WHERE user_id IN ?`, seed.SeedUserIDs()).Error; err != nil {
				return err
			}
			// 알림(api.md §5.8): 데모 계정 것만 지운다 — Google 계정의 알림은 계정 · 지갑 · KYC 처럼 남긴다.
			if err := tx.Exec(`DELETE FROM notifications WHERE user_id IN ?`, seed.SeedUserIDs()).Error; err != nil {
				return err
			}
		}
		operator := seed.UserOperator
		base := time.Now().UTC()
		for i, e := range events {
			input, err := json.Marshal(e.Input)
			if err != nil {
				return err
			}
			starts, ends, liq := e.StartsOn, e.EndsOn, e.LiquidationOn
			now := base.Add(-time.Duration(i) * time.Second) // 목록(최근 것부터)에서 시드 순서대로 — WAVE-27 이 맨 위
			version := max(e.InputVersion, 1)
			ev := Event{
				ID: e.ID, Code: e.Code, Name: e.Name, Scene: e.Scene, VenueName: e.VenueName,
				StartsOn: &starts, EndsOn: &ends, LiquidationOn: &liq, Summary: e.Summary,
				Status: string(e.Status), Input: input, InputVersion: version, IsSeed: true, CreatedBy: &operator,
				CreatedAt: now, UpdatedAt: now,
			}
			res := tx.Exec(`INSERT INTO events (id, code, name, scene, venue_name, starts_on, ends_on, liquidation_on,
					summary, status, input, input_version, is_seed, created_by, created_at, updated_at)
				VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT DO NOTHING`,
				ev.ID, ev.Code, ev.Name, ev.Scene, ev.VenueName, ev.StartsOn, ev.EndsOn, ev.LiquidationOn,
				ev.Summary, ev.Status, ev.Input, ev.InputVersion, ev.IsSeed, ev.CreatedBy, ev.CreatedAt, ev.UpdatedAt)
			if res.Error != nil {
				return res.Error
			}
			if res.RowsAffected == 0 {
				continue // 이미 있음(리셋이 아닌 기동)
			}
			inserted++
			if err := tx.Create(&EventTransition{EventID: ev.ID, Action: "seed", FromStatus: "", ToStatus: ev.Status,
				ActorID: &operator, CreatedAt: now}).Error; err != nil {
				return err
			}
			for k, pr := range seed.Promos(ev.ID) {
				if err := tx.Create(&Promo{ID: NewID(), EventID: ev.ID, Code: pr.Code, Format: pr.Format, Text: pr.Text,
					IsSeed: true, CreatedBy: &operator, CreatedAt: now.Add(time.Duration(k) * time.Millisecond)}).Error; err != nil {
					return err
				}
			}
			if len(e.SeedSubscriptions) > 0 {
				if err := InsertSeedSubscriptions(tx, ev.ID, seedSubs(e.SeedSubscriptions, e.Input.UnitPrice)); err != nil {
					return err
				}
			}
			for j, r := range e.Runs {
				run, err := NewScoreRun(ev.ID, r.Kind, r.InputVersion, r.Input, r.Reinforcement, score.Score(r.Input), &operator)
				if err != nil {
					return err
				}
				run.CreatedAt = now.Add(time.Duration(j+1) * time.Millisecond) // 순서대로(마지막이 최신)
				if err := InsertScoreRun(tx, run); err != nil {
					return err
				}
			}
		}
		return nil
	})
	return inserted, err
}

// seedSubs 는 시드 청약을 표 줄로 바꾼다.
func seedSubs(in []seed.SubscriptionSeed, unitPrice int64) []Subscription {
	out := make([]Subscription, 0, len(in))
	for _, s := range in {
		out = append(out, Subscription{UserID: s.UserID, Units: s.Units, Amount: s.Units * unitPrice})
	}
	return out
}

// SeedSubscriptionsFor 는 시드 종목의 청약을 열 때 넣을 시드 청약이다(없으면 nil).
func SeedSubscriptionsFor(eventID string, unitPrice int64) []Subscription {
	return seedSubs(seed.Subscriptions(eventID), unitPrice)
}

// ErrUnknownPreset 은 모르는 시작 상태 이름이다.
var ErrUnknownPreset = errors.New("모르는 시작 상태")

// ResetDemo 는 데모를 시드 상태(preset, 빈 값 = 기본)로 되돌린다.
func (s *Store) ResetDemo(ctx context.Context, passwordHash string, preset seed.Preset) (int, error) {
	db, cancel, err := s.DB(ctx)
	defer cancel()
	if err != nil {
		return 0, err
	}
	return SeedDemo(ctx, db, passwordHash, true, preset)
}
