package store

import (
	"regexp"
	"sort"
	"strings"
	"sync"
	"testing"
	"unicode"

	"gorm.io/gorm/schema"

	"github.com/karriz-dev/bustar/backend/migrations"
)

// migrationColumns 는 마이그레이션 SQL 의 CREATE TABLE 에서 표 → 칸 이름을 뽑는다.
func migrationColumns(t *testing.T) map[string][]string {
	t.Helper()
	migs, err := LoadMigrations(migrations.FS)
	if err != nil || len(migs) == 0 {
		t.Fatalf("마이그레이션을 못 읽음: %v", err)
	}
	re := regexp.MustCompile(`(?s)CREATE TABLE (\w+) \((.*?)\n\);`)
	skip := map[string]bool{"CONSTRAINT": true, "PRIMARY": true, "UNIQUE": true, "CHECK": true, "FOREIGN": true}
	out := map[string][]string{}
	for _, m := range migs {
		for _, mt := range re.FindAllStringSubmatch(m.SQL, -1) {
			table := mt[1]
			for _, line := range strings.Split(mt[2], "\n") {
				line = strings.TrimSpace(line)
				if line == "" || strings.HasPrefix(line, "--") || !unicode.IsLetter(rune(line[0])) {
					continue
				}
				name := strings.Fields(line)[0]
				if skip[strings.ToUpper(name)] {
					continue
				}
				out[table] = append(out[table], name)
			}
		}
		// ALTER TABLE … ADD COLUMN 으로 더한 칸.
		for _, mt := range alterRe.FindAllStringSubmatch(m.SQL, -1) {
			for _, ac := range addColRe.FindAllStringSubmatch(mt[2], -1) {
				out[mt[1]] = append(out[mt[1]], ac[1])
			}
		}
	}
	return out
}

var (
	alterRe  = regexp.MustCompile(`(?s)ALTER TABLE (\w+)\s(.*?);`)
	addColRe = regexp.MustCompile(`ADD COLUMN (\w+)`)
)

// GORM 모델이 마이그레이션(스키마 정본)과 같은 칸을 갖는가.
func TestModelsMatchMigrations(t *testing.T) {
	tables := migrationColumns(t)
	cache := &sync.Map{}
	for _, m := range Models() {
		s, err := schema.Parse(m, cache, schema.NamingStrategy{})
		if err != nil {
			t.Fatalf("모델 해석 실패 %T: %v", m, err)
		}
		cols, ok := tables[s.Table]
		if !ok {
			t.Errorf("모델 %T 의 표 %s 가 마이그레이션에 없다", m, s.Table)
			continue
		}
		got := append([]string{}, s.DBNames...)
		sort.Strings(got)
		want := append([]string{}, cols...)
		sort.Strings(want)
		if strings.Join(got, ",") != strings.Join(want, ",") {
			t.Errorf("표 %s 칸이 다르다\n 모델: %v\n SQL: %v", s.Table, got, want)
		}
	}
}

func TestMigrationsAreNumbered(t *testing.T) {
	migs, err := LoadMigrations(migrations.FS)
	if err != nil {
		t.Fatal(err)
	}
	re := regexp.MustCompile(`^\d{4}_[a-z0-9_]+\.sql$`)
	for i, m := range migs {
		if !re.MatchString(m.Version) {
			t.Errorf("파일 이름 %s 는 0001_이름.sql 꼴이어야 한다", m.Version)
		}
		if i > 0 && m.Version[:4] == migs[i-1].Version[:4] {
			t.Errorf("번호가 겹친다: %s · %s", migs[i-1].Version, m.Version)
		}
	}
}

func TestNewIDAndSafeError(t *testing.T) {
	re := regexp.MustCompile(`^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$`)
	seen := map[string]bool{}
	for range 100 {
		id := NewID()
		if !re.MatchString(id) || seen[id] {
			t.Fatalf("잘못된 UUID %s", id)
		}
		seen[id] = true
	}
	if SafeError(ErrUnavailable) != "unavailable" || SafeError(nil) != "" {
		t.Error("SafeError 분류")
	}
}
