package store

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"fmt"
	"io/fs"
	"sort"
	"strings"
	"time"

	"gorm.io/gorm"
)

// Migration 은 SQL 파일 하나다.
type Migration struct {
	Version  string // 파일 이름(예: 0001_init.sql)
	SQL      string
	Checksum string
}

// LoadMigrations 는 fsys 의 *.sql 을 이름순으로 읽는다.
func LoadMigrations(fsys fs.FS) ([]Migration, error) {
	names, err := fs.Glob(fsys, "*.sql")
	if err != nil {
		return nil, err
	}
	sort.Strings(names)
	out := make([]Migration, 0, len(names))
	for _, n := range names {
		b, err := fs.ReadFile(fsys, n)
		if err != nil {
			return nil, err
		}
		sum := sha256.Sum256(b)
		out = append(out, Migration{Version: n, SQL: string(b), Checksum: hex.EncodeToString(sum[:])})
	}
	return out, nil
}

type appliedRow struct {
	Version  string
	Checksum string
}

// Migrate 는 적용 기록 표(schema_migrations)를 보고 아직 안 한 파일을 순서대로 적용한다.
// 한 트랜잭션 안에서 advisory lock 을 잡아 동시에 두 번 돌지 않게 한다. 이미 적용한 파일의
// 체크섬이 바뀌었으면 오류(적용한 파일은 고치지 않는다). 적용된 파일 수를 돌려준다.
func Migrate(ctx context.Context, db *gorm.DB, fsys fs.FS) (int, error) {
	migs, err := LoadMigrations(fsys)
	if err != nil {
		return 0, err
	}
	ctx, cancel := context.WithTimeout(ctx, time.Minute)
	defer cancel()
	total := 0
	err = db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		if err := tx.Exec(`SELECT pg_advisory_xact_lock(hashtext('bustar-migrations'))`).Error; err != nil {
			return err
		}
		if err := tx.Exec(`CREATE TABLE IF NOT EXISTS schema_migrations (
			version    text        PRIMARY KEY,
			checksum   text        NOT NULL,
			applied_at timestamptz NOT NULL DEFAULT now()
		)`).Error; err != nil {
			return err
		}
		var rows []appliedRow
		if err := tx.Raw(`SELECT version, checksum FROM schema_migrations`).Scan(&rows).Error; err != nil {
			return err
		}
		done := map[string]string{}
		for _, r := range rows {
			done[r.Version] = r.Checksum
		}
		for _, m := range migs {
			if sum, ok := done[m.Version]; ok {
				if sum != m.Checksum {
					return fmt.Errorf("마이그레이션 %s 가 적용된 뒤 바뀌었습니다(체크섬 다름) — 새 번호의 파일로 고치세요", m.Version)
				}
				total++
				continue
			}
			if strings.TrimSpace(m.SQL) == "" {
				return fmt.Errorf("마이그레이션 %s 가 비어 있습니다", m.Version)
			}
			if err := tx.Exec(m.SQL).Error; err != nil { // 인자 없는 Exec = 단순 프로토콜(여러 문장 가능)
				return fmt.Errorf("마이그레이션 %s 적용 실패: %w", m.Version, err)
			}
			if err := tx.Exec(`INSERT INTO schema_migrations (version, checksum) VALUES (?, ?)`, m.Version, m.Checksum).Error; err != nil {
				return err
			}
			total++
		}
		return nil
	})
	return total, err
}
