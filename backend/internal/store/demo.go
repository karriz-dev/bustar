package store

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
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

// SeedDemo 는 데모 계정과 시드 종목을 넣는다. reset 이면 모든 종목(과 연쇄로 전이 · 채점 기록)을
// 지우고 시드로 다시 넣는다. 계정 · 세션은 지우지 않는다(로그인이 끊기지 않게).
// passwordHash 는 데모 계정 공통 비밀번호의 해시다.
func SeedDemo(ctx context.Context, db *gorm.DB, passwordHash string, reset bool) (int, error) {
	ctx, cancel := context.WithTimeout(ctx, 30*time.Second)
	defer cancel()
	inserted := 0
	err := db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		for _, u := range seed.Users() {
			if err := tx.Exec(`INSERT INTO users (id, username, display_name, role, kyc_status, wallet_label, password_hash)
				VALUES (?, ?, ?, ?, ?, ?, ?)
				ON CONFLICT (id) DO UPDATE SET username = EXCLUDED.username, display_name = EXCLUDED.display_name,
					role = EXCLUDED.role, kyc_status = EXCLUDED.kyc_status, wallet_label = EXCLUDED.wallet_label,
					password_hash = EXCLUDED.password_hash`,
				u.ID, u.Username, u.DisplayName, string(u.Role), string(u.KYC), u.WalletLabel, passwordHash).Error; err != nil {
				return err
			}
		}
		if reset {
			if err := tx.Exec(`DELETE FROM events`).Error; err != nil {
				return err
			}
		}
		operator := seed.UserOperator
		base := time.Now().UTC()
		for i, e := range seed.Events() {
			input, err := json.Marshal(e.Input)
			if err != nil {
				return err
			}
			starts, ends, liq := e.StartsOn, e.EndsOn, e.LiquidationOn
			now := base.Add(-time.Duration(i) * time.Second) // 목록(최근 것부터)에서 시드 순서대로 — WAVE-27 이 맨 위
			ev := Event{
				ID: e.ID, Code: e.Code, Name: e.Name, Scene: e.Scene, VenueName: e.VenueName,
				StartsOn: &starts, EndsOn: &ends, LiquidationOn: &liq, Summary: e.Summary,
				Status: string(e.Status), Input: input, InputVersion: 1, IsSeed: true, CreatedBy: &operator,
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
			if e.ScoreOnSeed {
				run, err := NewScoreRun(ev.ID, "base", 1, e.Input, nil, score.Score(e.Input), &operator)
				if err != nil {
					return err
				}
				if err := InsertScoreRun(tx, run); err != nil {
					return err
				}
			}
		}
		return nil
	})
	return inserted, err
}

// ResetDemo 는 데모를 시드 상태로 되돌린다.
func (s *Store) ResetDemo(ctx context.Context, passwordHash string) (int, error) {
	db, cancel, err := s.DB(ctx)
	defer cancel()
	if err != nil {
		return 0, err
	}
	return SeedDemo(ctx, db, passwordHash, true)
}
