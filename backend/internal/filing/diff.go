package filing

import "github.com/karriz-dev/bustar/backend/internal/score"

// ── 정정 diff(T09) — 두 판의 기재 사항 줄 · 목차 문단을 비교한다(순수 함수) ──

// Change 는 달라진 기재 사항 한 줄이다.
type Change struct {
	Key         string          `json:"key"`
	Section     string          `json:"section"`
	Label       string          `json:"label"`
	Op          string          `json:"op"` // changed · added · removed
	Before      *string         `json:"before"`
	After       *string         `json:"after"`
	BeforeValue *score.Rate     `json:"beforeValue"`
	AfterValue  *score.Rate     `json:"afterValue"`
	Source      StatementSource `json:"source"`
}

// Line 은 문단 비교의 한 줄이다.
type Line struct {
	Op   string `json:"op"` // same · removed · added
	Text string `json:"text"`
}

// SectionDiff 는 목차 한 항목의 문단 비교다.
type SectionDiff struct {
	Key          string `json:"key"`
	No           int    `json:"no"`
	Title        string `json:"title"`
	StatusBefore Status `json:"statusBefore"`
	StatusAfter  Status `json:"statusAfter"`
	Changed      bool   `json:"changed"`
	Lines        []Line `json:"lines"`
}

// DiffSummary 는 바뀐 수다.
type DiffSummary struct {
	Changed         int `json:"changed"`
	Added           int `json:"added"`
	Removed         int `json:"removed"`
	SectionsChanged int `json:"sectionsChanged"`
}

// sectionOrder 는 목차 key 의 순서다.
func sectionOrder(key string) int {
	for i, d := range Sections {
		if d.Key == key {
			return i
		}
	}
	return len(Sections)
}

// DiffStatements 는 기재 사항 줄의 차이다(달라진 줄만, 목차 순서 → to 쪽 순서).
func DiffStatements(from, to []Statement) []Change {
	before := map[string]Statement{}
	for _, s := range from {
		before[s.Key] = s
	}
	seen := map[string]bool{}
	var out []Change
	for _, a := range to {
		seen[a.Key] = true
		after := a.Text
		b, ok := before[a.Key]
		switch {
		case !ok:
			out = append(out, Change{Key: a.Key, Section: a.Section, Label: a.Label, Op: "added", After: &after,
				AfterValue: a.Value, Source: a.Source})
		case b.Text != a.Text:
			bt := b.Text
			out = append(out, Change{Key: a.Key, Section: a.Section, Label: a.Label, Op: "changed", Before: &bt, After: &after,
				BeforeValue: b.Value, AfterValue: a.Value, Source: a.Source})
		}
	}
	for _, b := range from {
		if !seen[b.Key] {
			bt := b.Text
			out = append(out, Change{Key: b.Key, Section: b.Section, Label: b.Label, Op: "removed", Before: &bt,
				BeforeValue: b.Value, Source: b.Source})
		}
	}
	// 목차 순서(안정 정렬 — 같은 목차 안에서는 위 순서).
	for i := 1; i < len(out); i++ {
		for j := i; j > 0 && sectionOrder(out[j].Section) < sectionOrder(out[j-1].Section); j-- {
			out[j], out[j-1] = out[j-1], out[j]
		}
	}
	return out
}

// DiffLines 는 문단 목록 둘의 차이다(최장 공통 부분열 — 같은 문단은 same).
func DiffLines(a, b []string) []Line {
	n, m := len(a), len(b)
	lcs := make([][]int, n+1)
	for i := range lcs {
		lcs[i] = make([]int, m+1)
	}
	for i := n - 1; i >= 0; i-- {
		for j := m - 1; j >= 0; j-- {
			if a[i] == b[j] {
				lcs[i][j] = lcs[i+1][j+1] + 1
			} else {
				lcs[i][j] = max(lcs[i+1][j], lcs[i][j+1])
			}
		}
	}
	out := []Line{}
	i, j := 0, 0
	for i < n && j < m {
		switch {
		case a[i] == b[j]:
			out = append(out, Line{Op: "same", Text: a[i]})
			i++
			j++
		case lcs[i+1][j] >= lcs[i][j+1]:
			out = append(out, Line{Op: "removed", Text: a[i]})
			i++
		default:
			out = append(out, Line{Op: "added", Text: b[j]})
			j++
		}
	}
	for ; i < n; i++ {
		out = append(out, Line{Op: "removed", Text: a[i]})
	}
	for ; j < m; j++ {
		out = append(out, Line{Op: "added", Text: b[j]})
	}
	return out
}

// DiffSections 는 목차 항목별 문단 비교다(목차 순서).
func DiffSections(from, to []Section) []SectionDiff {
	byKey := func(ss []Section) map[string]Section {
		m := map[string]Section{}
		for _, s := range ss {
			m[s.Key] = s
		}
		return m
	}
	fa, ta := byKey(from), byKey(to)
	out := make([]SectionDiff, 0, len(Sections))
	for _, d := range Sections {
		a, b := fa[d.Key], ta[d.Key]
		lines := DiffLines(a.Paragraphs, b.Paragraphs)
		changed := a.Status.Code != b.Status.Code
		for _, l := range lines {
			if l.Op != "same" {
				changed = true
			}
		}
		out = append(out, SectionDiff{Key: d.Key, No: d.No, Title: d.Title, StatusBefore: a.Status, StatusAfter: b.Status,
			Changed: changed, Lines: lines})
	}
	return out
}

// Summarize 는 바뀐 수를 센다.
func Summarize(changes []Change, secs []SectionDiff) DiffSummary {
	var s DiffSummary
	for _, c := range changes {
		switch c.Op {
		case "changed":
			s.Changed++
		case "added":
			s.Added++
		case "removed":
			s.Removed++
		}
	}
	for _, d := range secs {
		if d.Changed {
			s.SectionsChanged++
		}
	}
	return s
}
