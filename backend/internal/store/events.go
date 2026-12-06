package store

import (
	"context"
	"errors"
	"time"

	"gorm.io/gorm"
	"gorm.io/gorm/clause"

	"github.com/karriz-dev/bustar/backend/internal/domain"
)

// Page 는 쪽 나눔이다.
type Page struct {
	Page     int
	PageSize int
}

// ListEvents 는 종목 목록(최근 것부터)과 전체 수를 돌려준다.
func (s *Store) ListEvents(ctx context.Context, p Page) ([]Event, int64, error) {
	db, cancel, err := s.DB(ctx)
	defer cancel()
	if err != nil {
		return nil, 0, err
	}
	var total int64
	if err := db.Model(&Event{}).Count(&total).Error; err != nil {
		return nil, 0, err
	}
	var out []Event
	err = db.Order("created_at DESC, id").Limit(p.PageSize).Offset((p.Page - 1) * p.PageSize).Find(&out).Error
	return out, total, err
}

// GetEvent 는 종목 하나를 돌려준다.
func (s *Store) GetEvent(ctx context.Context, id string) (*Event, error) {
	db, cancel, err := s.DB(ctx)
	defer cancel()
	if err != nil {
		return nil, err
	}
	var ev Event
	if err := db.Where("id = ?", id).Take(&ev).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, ErrNotFound
		}
		return nil, err
	}
	return &ev, nil
}

// GetEventByCode 는 종목 코드(예: WAVE-27)로 종목 하나를 돌려준다.
func (s *Store) GetEventByCode(ctx context.Context, code string) (*Event, error) {
	db, cancel, err := s.DB(ctx)
	defer cancel()
	if err != nil {
		return nil, err
	}
	var ev Event
	if err := db.Where("code = ?", code).Take(&ev).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, ErrNotFound
		}
		return nil, err
	}
	return &ev, nil
}

// CreateEvent 는 종목을 등록하고 전이 기록(register)을 남긴다.
func (s *Store) CreateEvent(ctx context.Context, ev *Event, actorID string) error {
	db, cancel, err := s.DB(ctx)
	defer cancel()
	if err != nil {
		return err
	}
	now := time.Now().UTC()
	ev.ID, ev.Status, ev.InputVersion = NewID(), string(domain.StatusRegistered), 1
	ev.CreatedAt, ev.UpdatedAt, ev.CreatedBy = now, now, &actorID
	err = db.Transaction(func(tx *gorm.DB) error {
		if err := tx.Create(ev).Error; err != nil {
			return err
		}
		return tx.Create(&EventTransition{EventID: ev.ID, Action: "register", FromStatus: "", ToStatus: ev.Status,
			ActorID: &actorID, CreatedAt: now}).Error
	})
	if errors.Is(err, gorm.ErrDuplicatedKey) {
		return ErrDuplicate
	}
	return err
}

// TransitionFunc 는 전이 안에서 종목을 바꾸거나 기록을 더하는 일이다(같은 트랜잭션).
// ev 의 칸을 바꾸면 저장된다. Status 는 바꾸지 않는다.
type TransitionFunc func(tx *gorm.DB, ev *Event) error

// Transition 은 종목 줄을 잠그고 domain 전이 표로 다음 상태를 정한 뒤, fn 을 부르고,
// 상태 · 전이 기록을 남긴다. 허용되지 않은 전이는 *domain.TransitionError.
func (s *Store) Transition(ctx context.Context, eventID string, action domain.Action, actorID string, fn TransitionFunc) (*Event, error) {
	db, cancel, err := s.DB(ctx)
	defer cancel()
	if err != nil {
		return nil, err
	}
	var out Event
	err = db.Transaction(func(tx *gorm.DB) error {
		ev, err := lockEvent(tx, eventID)
		if err != nil {
			return err
		}
		next, err := domain.Next(domain.Status(ev.Status), action)
		if err != nil {
			return err
		}
		if fn != nil {
			if err := fn(tx, ev); err != nil {
				return err
			}
		}
		if err := applyTransition(tx, ev, action, next, actorID); err != nil {
			return err
		}
		out = *ev
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &out, nil
}

// lockEvent 는 tx 안에서 종목 줄을 잠그고 읽는다.
func lockEvent(tx *gorm.DB, eventID string) (*Event, error) {
	var ev Event
	if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).Where("id = ?", eventID).Take(&ev).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, ErrNotFound
		}
		return nil, err
	}
	return &ev, nil
}

// applyTransition 은 잠근 종목의 상태를 next 로 바꾸고(입력 · 입력 판도 저장) 전이 기록을 덧붙인다.
func applyTransition(tx *gorm.DB, ev *Event, action domain.Action, next domain.Status, actorID string) error {
	from := ev.Status
	now := time.Now().UTC()
	ev.Status, ev.UpdatedAt = string(next), now
	if err := tx.Model(&Event{}).Where("id = ?", ev.ID).Updates(map[string]any{
		"status": ev.Status, "input": ev.Input, "input_version": ev.InputVersion, "updated_at": now,
	}).Error; err != nil {
		return err
	}
	return tx.Create(&EventTransition{EventID: ev.ID, Action: string(action), FromStatus: from,
		ToStatus: ev.Status, ActorID: &actorID, CreatedAt: now}).Error
}

// InsertScoreRun 은 채점 기록을 덧붙인다(tx 안에서).
func InsertScoreRun(tx *gorm.DB, run *ScoreRun) error {
	if run.ID == "" {
		run.ID = NewID()
	}
	if run.CreatedAt.IsZero() {
		run.CreatedAt = time.Now().UTC()
	}
	if len(run.Reinforcement) == 0 {
		run.Reinforcement = JSONB("{}")
	}
	return tx.Create(run).Error
}

// LatestScoreRun 은 종목의 마지막 채점 기록이다(kind 가 비면 종류 무관). 없으면 ErrNotFound.
func (s *Store) LatestScoreRun(ctx context.Context, eventID, kind string) (*ScoreRun, error) {
	db, cancel, err := s.DB(ctx)
	defer cancel()
	if err != nil {
		return nil, err
	}
	q := db.Where("event_id = ?", eventID)
	if kind != "" {
		q = q.Where("kind = ?", kind)
	}
	var run ScoreRun
	if err := q.Order("created_at DESC, id DESC").Take(&run).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, ErrNotFound
		}
		return nil, err
	}
	return &run, nil
}

// ScoreSummary 는 목록에 싣는 마지막 채점 요약이다.
type ScoreSummary struct {
	EventID      string    `gorm:"column:event_id"`
	Kind         string    `gorm:"column:kind"`
	Total        int       `gorm:"column:total"`
	Verdict      string    `gorm:"column:verdict"`
	InputVersion int       `gorm:"column:input_version"`
	CreatedAt    time.Time `gorm:"column:created_at"`
}

// LatestScoreSummaries 는 여러 종목의 마지막 채점 요약을 한 번에 읽는다(N+1 방지).
func (s *Store) LatestScoreSummaries(ctx context.Context, eventIDs []string) (map[string]ScoreSummary, error) {
	out := map[string]ScoreSummary{}
	if len(eventIDs) == 0 {
		return out, nil
	}
	db, cancel, err := s.DB(ctx)
	defer cancel()
	if err != nil {
		return nil, err
	}
	var rows []ScoreSummary
	err = db.Raw(`SELECT DISTINCT ON (event_id) event_id, kind, total, verdict, input_version, created_at
		FROM score_runs WHERE event_id IN ? ORDER BY event_id, created_at DESC, id DESC`, eventIDs).Scan(&rows).Error
	if err != nil {
		return nil, err
	}
	for _, r := range rows {
		out[r.EventID] = r
	}
	return out, nil
}

// LastTransitionActor 는 그 종목에서 action 을 마지막으로 한 사람이다(없으면 ErrNotFound). Maker/Checker 확인용.
func (s *Store) LastTransitionActor(ctx context.Context, tx *gorm.DB, eventID string, action domain.Action) (string, error) {
	var t EventTransition
	err := tx.WithContext(ctx).Where("event_id = ? AND action = ?", eventID, string(action)).Order("id DESC").Take(&t).Error
	if errors.Is(err, gorm.ErrRecordNotFound) || (err == nil && t.ActorID == nil) {
		return "", ErrNotFound
	}
	if err != nil {
		return "", err
	}
	return *t.ActorID, nil
}

// ApprovalTrail 은 종목의 마지막 승인 전이와 그 전의 마지막 광고 심사로 보냄 전이다(Maker/Checker 기록).
// 승인 전이가 없으면(시드 시작 상태 등) ErrNotFound. 보냄 전이가 없으면 submit 은 nil.
func (s *Store) ApprovalTrail(ctx context.Context, eventID string) (approve *EventTransition, submit *EventTransition, err error) {
	db, cancel, err := s.DB(ctx)
	defer cancel()
	if err != nil {
		return nil, nil, err
	}
	var a EventTransition
	err = db.Where("event_id = ? AND action = ?", eventID, string(domain.ActionApprove)).Order("id DESC").Take(&a).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		return nil, nil, ErrNotFound
	}
	if err != nil {
		return nil, nil, err
	}
	var sb EventTransition
	err = db.Where("event_id = ? AND action = ? AND id < ?", eventID, string(domain.ActionSubmitAds), a.ID).Order("id DESC").Take(&sb).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		return &a, nil, nil
	}
	if err != nil {
		return nil, nil, err
	}
	return &a, &sb, nil
}

// SeedTransition 은 종목의 마지막 시드 전이(데모 시작 상태로 만든 기록)다.
func (s *Store) SeedTransition(ctx context.Context, eventID string) (*EventTransition, error) {
	db, cancel, err := s.DB(ctx)
	defer cancel()
	if err != nil {
		return nil, err
	}
	var t EventTransition
	err = db.Where("event_id = ? AND action = ?", eventID, "seed").Order("id DESC").Take(&t).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		return nil, ErrNotFound
	}
	if err != nil {
		return nil, err
	}
	return &t, nil
}
