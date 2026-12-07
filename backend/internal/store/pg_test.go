package store

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"log/slog"
	"net/url"
	"os"
	"reflect"
	"sort"
	"strings"
	"sync"
	"testing"
	"time"

	"gorm.io/gorm"
	"gorm.io/gorm/schema"

	"github.com/karriz-dev/bustar/backend/internal/agent"
	"github.com/karriz-dev/bustar/backend/internal/domain"
	"github.com/karriz-dev/bustar/backend/internal/score"
	"github.com/karriz-dev/bustar/backend/migrations"
	"github.com/karriz-dev/bustar/backend/seed"
)

// pgStore 는 BUSTAR_TEST_DATABASE_URL 이 있을 때만 임시 스키마 위에 Store 를 띄운다.
// 시험이 끝나면 스키마를 지운다. 접속 주소는 출력하지 않는다.
func pgStore(t *testing.T) (*Store, *gorm.DB) {
	t.Helper()
	dsn := os.Getenv("BUSTAR_TEST_DATABASE_URL")
	if dsn == "" {
		t.Skip("BUSTAR_TEST_DATABASE_URL 이 없어 실제 Postgres 시험을 건너뜁니다")
	}
	ctx := context.Background()
	admin, err := open(ctx, dsn)
	if err != nil {
		t.Fatalf("시험 DB 연결 실패: %s", SafeError(err))
	}
	schemaName := "test_" + strings.ReplaceAll(NewID()[:8], "-", "")
	if err := admin.Exec(`CREATE SCHEMA ` + schemaName).Error; err != nil {
		t.Fatalf("임시 스키마 생성 실패: %s", SafeError(err))
	}
	t.Cleanup(func() {
		_ = admin.Exec(`DROP SCHEMA ` + schemaName + ` CASCADE`).Error
		if sqlDB, err := admin.DB(); err == nil {
			_ = sqlDB.Close()
		}
	})
	u, err := url.Parse(dsn)
	if err != nil {
		t.Fatal("시험 DB 주소를 해석하지 못함")
	}
	q := u.Query()
	q.Set("search_path", schemaName)
	u.RawQuery = q.Encode()

	st := New(u.String(), slog.New(slog.NewTextHandler(io.Discard, nil)))
	var db *gorm.DB
	runCtx, cancel := context.WithTimeout(ctx, 30*time.Second)
	defer cancel()
	st.Run(runCtx, func(ctx context.Context, d *gorm.DB) (int, error) {
		n, err := Migrate(ctx, d, migrations.FS)
		if err != nil {
			return n, err
		}
		_, err = SeedDemo(ctx, d, "x-not-a-real-hash", false, seed.PresetDefault)
		db = d
		return n, err
	})
	if !st.Info().Ready {
		t.Fatalf("Store 가 준비되지 않음: %s", st.Info().LastError)
	}
	t.Cleanup(st.Close)
	return st, db
}

func TestPGMigrationsMatchModels(t *testing.T) {
	st, db := pgStore(t)
	// 두 번 적용해도 그대로(이미 적용된 파일은 건너뜀).
	n, err := Migrate(context.Background(), db, migrations.FS)
	if err != nil || n != st.Info().MigrationsApplied {
		t.Fatalf("재적용 %d, %v", n, err)
	}
	cache := &sync.Map{}
	for _, m := range Models() {
		s, _ := schema.Parse(m, cache, schema.NamingStrategy{})
		var cols []string
		if err := db.Raw(`SELECT column_name FROM information_schema.columns
			WHERE table_schema = current_schema() AND table_name = ?`, s.Table).Scan(&cols).Error; err != nil {
			t.Fatal(err)
		}
		sort.Strings(cols)
		got := append([]string{}, s.DBNames...)
		sort.Strings(got)
		if strings.Join(cols, ",") != strings.Join(got, ",") {
			t.Errorf("표 %s: DB %v ≠ 모델 %v", s.Table, cols, got)
		}
	}
}

func TestPGSeedResetAndTransitions(t *testing.T) {
	st, db := pgStore(t)
	ctx := context.Background()

	ev, err := st.GetEvent(ctx, seed.EventBRF27)
	if err != nil {
		t.Fatal(err)
	}
	var in score.Input
	if err := json.Unmarshal(ev.Input, &in); err != nil {
		t.Fatal(err)
	}
	if !reflect.DeepEqual(in, seed.BRF27Input()) || ev.Status != string(domain.StatusRegistered) || ev.Code != "BRF-27" || len(ev.Profile) == 0 {
		t.Fatalf("시드 BRF-27 이 다르다: %s %s", ev.Code, ev.Status)
	}
	if b, err := st.GetEvent(ctx, seed.EventBIFF27); err != nil || b.Code != "BIFF-27" || b.Status != string(domain.StatusRegistered) {
		t.Fatalf("시드 BIFF-27 = %+v, %v", b, err)
	}
	if _, err := st.LatestScoreRun(ctx, seed.EventBRF27, ""); !errors.Is(err, ErrNotFound) {
		t.Fatalf("기본 시드(D-41 등록부터)에는 채점 기록이 없어야 한다: %v", err)
	}

	// 승인 전 발행은 거부(409 가 될 오류).
	_, err = st.Transition(ctx, seed.EventBRF27, domain.ActionIssue, seed.UserOperator, nil)
	var te *domain.TransitionError
	if !errors.As(err, &te) {
		t.Fatalf("등록 상태에서 발행이 거부되어야 한다: %v", err)
	}

	// 채점 → scored + 기록.
	out, err := st.Transition(ctx, seed.EventBRF27, domain.ActionScore, seed.UserIssuer, func(tx *gorm.DB, e *Event) error {
		run, err := NewScoreRun(e.ID, "base", e.InputVersion, in, nil, score.Score(in), &[]string{seed.UserIssuer}[0])
		if err != nil {
			return err
		}
		return InsertScoreRun(tx, run)
	})
	if err != nil || out.Status != string(domain.StatusScored) {
		t.Fatalf("채점 전이 = %+v, %v", out, err)
	}
	run, err := st.LatestScoreRun(ctx, seed.EventBRF27, "")
	if err != nil || run.Total != 83 || run.Verdict != "conditional" || run.RulesVersion != score.FestivalRulesVersion {
		t.Fatalf("채점 기록 = %+v, %v", run, err)
	}
	// 덧붙이는 기록은 고칠 수 없다.
	if err := db.Exec(`UPDATE score_runs SET total = 99 WHERE id = ?`, run.ID).Error; err == nil {
		t.Fatal("score_runs UPDATE 가 막혀야 한다")
	}
	sums, err := st.LatestScoreSummaries(ctx, []string{seed.EventBRF27, seed.EventBIFF27})
	if _, has := sums[seed.EventBIFF27]; err != nil || sums[seed.EventBRF27].Total != 83 || has {
		t.Fatalf("요약 = %+v, %v", sums, err)
	}

	// 리셋 → 시드 상태.
	n, err := st.ResetDemo(ctx, "x-not-a-real-hash", seed.PresetDefault)
	if err != nil || n != len(seed.Events()) {
		t.Fatalf("리셋 %d, %v", n, err)
	}
	ev, _ = st.GetEvent(ctx, seed.EventBRF27)
	if ev.Status != string(domain.StatusRegistered) {
		t.Errorf("리셋 뒤 BRF-27 상태 = %s", ev.Status)
	}
	if _, err := st.LatestScoreRun(ctx, seed.EventBRF27, ""); !errors.Is(err, ErrNotFound) {
		t.Errorf("리셋 뒤 BRF-27 채점 기록이 남았다: %v", err)
	}

	// 세션.
	sess, err := st.CreateSession(ctx, seed.UserIssuer, time.Hour)
	if err != nil {
		t.Fatal(err)
	}
	if _, u, err := st.ActiveSession(ctx, sess.ID); err != nil || u.Username != "issuer" || u.Role != "issuer" {
		t.Fatalf("세션 = %+v, %v", u, err)
	}
	if err := st.RevokeSession(ctx, sess.ID); err != nil {
		t.Fatal(err)
	}
	if _, _, err := st.ActiveSession(ctx, sess.ID); !errors.Is(err, ErrNotFound) {
		t.Errorf("로그아웃한 세션이 살아 있다: %v", err)
	}
}

func TestPGAgentStore(t *testing.T) {
	st, db := pgStore(t)
	ctx := context.Background()
	as := st.AgentStore()

	if e, err := as.CacheGet(ctx, "nope"); err != nil || e != nil {
		t.Fatalf("없는 캐시 = %+v, %v", e, err)
	}
	now := time.Now().UTC().Truncate(time.Microsecond)
	entry := agent.CacheEntry{Key: "k1", Task: "probe", PromptVersion: "probe-v1", Model: "m",
		Output: json.RawMessage(`{"sentence":"가","keywords":["나"]}`), InputTokens: 10, OutputTokens: 5, LatencyMs: 1234,
		CreatedBy: seed.UserOperator, CreatedAt: now}
	if err := as.CachePut(ctx, entry); err != nil {
		t.Fatal(err)
	}
	dup := entry
	dup.Output = json.RawMessage(`{"sentence":"다른 값","keywords":["x"]}`)
	if err := as.CachePut(ctx, dup); err != nil { // 이미 있으면 그대로
		t.Fatal(err)
	}
	got, err := as.CacheGet(ctx, "k1")
	if err != nil || got == nil || got.InputTokens != 10 || !got.CreatedAt.Equal(now) || got.CreatedBy != seed.UserOperator {
		t.Fatalf("캐시 = %+v, %v", got, err)
	}
	var out map[string]any
	if json.Unmarshal(got.Output, &out) != nil || out["sentence"] != "가" {
		t.Errorf("캐시 내용이 바뀌었다: %s", got.Output)
	}
	if err := db.Exec(`UPDATE ai_cache SET model = 'x' WHERE cache_key = 'k1'`).Error; err == nil {
		t.Error("ai_cache UPDATE 가 막혀야 한다")
	}

	for _, r := range []agent.CallRecord{
		{Task: "probe", CacheKey: "k1", UserID: seed.UserOperator, Source: agent.SourceLive, Outcome: "ok", Model: "m", Attempts: 2, InputTokens: 20, OutputTokens: 9, CreatedAt: now},
		{Task: "probe", CacheKey: "k1", UserID: seed.UserIssuer, Source: agent.SourceCache, Outcome: "cache_hit", Model: "m", CreatedAt: now},
		{Task: "probe", CacheKey: "k2", UserID: seed.UserIssuer, Source: agent.SourceLive, Outcome: "ok", Model: "m", Attempts: 1, CreatedAt: now},
		{Task: "probe", CacheKey: "k0", UserID: seed.UserIssuer, Source: agent.SourceLive, Outcome: "ok", Model: "m", Attempts: 5, CreatedAt: now.Add(-48 * time.Hour)},
		{Task: "probe", CacheKey: "k3", Source: agent.SourceFallback, Outcome: "unconfigured", Model: "m", CreatedAt: now},
	} {
		if err := as.RecordCall(ctx, r); err != nil {
			t.Fatal(err)
		}
	}
	g, u, err := as.AttemptsSince(ctx, now.Add(-time.Hour), seed.UserIssuer)
	if err != nil || g != 3 || u != 1 {
		t.Errorf("시도 수 = 전체 %d · 계정 %d, %v (want 3 · 1)", g, u, err)
	}
	if g, u, err := as.AttemptsSince(ctx, now.Add(-time.Hour), ""); err != nil || g != 3 || u != 0 {
		t.Errorf("계정 없음 = %d %d %v", g, u, err)
	}
	if err := db.Exec(`UPDATE ai_calls SET attempts = 0`).Error; err == nil {
		t.Error("ai_calls UPDATE 가 막혀야 한다")
	}
	rows, n, err := st.AIUsageSince(ctx, now.Add(-time.Hour))
	if err != nil || n != 1 || len(rows) != 3 || rows[0].Username != "operator" || rows[0].Attempts != 2 || rows[0].InputTokens != 20 {
		t.Errorf("사용량 = %+v %d %v", rows, n, err)
	}
	// 데모 리셋은 캐시 · 호출 기록을 지우지 않는다.
	if _, err := st.ResetDemo(ctx, "x-not-a-real-hash", seed.PresetDefault); err != nil {
		t.Fatal(err)
	}
	if e, _ := as.CacheGet(ctx, "k1"); e == nil {
		t.Error("리셋 뒤 캐시가 사라졌다")
	}
	if ev, err := st.GetEventByCode(ctx, "BRF-27"); err != nil || ev.ID != seed.EventBRF27 {
		t.Errorf("코드로 찾기 = %+v %v", ev, err)
	}
	if _, err := st.GetEventByCode(ctx, "NOPE-1"); !errors.Is(err, ErrNotFound) {
		t.Errorf("없는 코드 = %v", err)
	}
}
