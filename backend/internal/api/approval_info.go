package api

import (
	"context"
	"errors"
	"net/http"
	"time"

	"github.com/gofiber/fiber/v3"

	"github.com/karriz-dev/bustar/backend/internal/domain"
	"github.com/karriz-dev/bustar/backend/internal/festival"
	"github.com/karriz-dev/bustar/backend/internal/filing"
	"github.com/karriz-dev/bustar/backend/internal/store"
)

// ── 승인 기록(신고서 PDF 표지) · 공개 신고서(투자자 공시) — api.md §5.2.1 · §5.1.1 ──
// 사람 이름 · 계정 id 는 싣지 않는다(역할만). 승인된 판 = 승인 시각 이전의 마지막 신고서 판(승인 뒤에는 새 판을 만들 수 없다).

var errPublicFilingNotFound = newErr(http.StatusNotFound, "FILING_NOT_FOUND", "공시된 증권신고서가 없습니다.")

type roleRefDTO struct {
	Role      string `json:"role"`
	RoleLabel string `json:"roleLabel"`
}

type approvalInfoDTO struct {
	FilingVersion *int        `json:"filingVersion"`
	ApprovedAt    time.Time   `json:"approvedAt"`
	Maker         *roleRefDTO `json:"maker"`   // 광고 심사로 보낸 쪽(Maker)
	Checker       *roleRefDTO `json:"checker"` // 승인한 쪽(Checker)
	Source        string      `json:"source"`  // workflow(콘솔에서 승인) · seed(데모 시작 상태 — Maker/Checker 기록 없음)
}

// approvalOf 는 승인 기록과 승인된 신고서 판이다. 승인 전이면 (nil, nil, nil).
func (s *server) approvalOf(ctx context.Context, ev *store.Event) (*approvalInfoDTO, *store.Filing, error) {
	if !domain.InvestmentInfoDisclosed(domain.Status(ev.Status)) {
		return nil, nil, nil
	}
	info := &approvalInfoDTO{Source: "workflow"}
	appr, submit, err := s.Store.ApprovalTrail(ctx, ev.ID)
	switch {
	case errors.Is(err, store.ErrNotFound):
		seedT, err := s.Store.SeedTransition(ctx, ev.ID)
		if errors.Is(err, store.ErrNotFound) {
			info.ApprovedAt = ev.UpdatedAt.UTC()
		} else if err != nil {
			return nil, nil, err
		} else {
			info.ApprovedAt = seedT.CreatedAt.UTC()
		}
		info.Source = "seed"
	case err != nil:
		return nil, nil, err
	default:
		info.ApprovedAt = appr.CreatedAt.UTC()
		var ids []string
		for _, t := range []*store.EventTransition{appr, submit} {
			if t != nil && t.ActorID != nil {
				ids = append(ids, *t.ActorID)
			}
		}
		users, err := s.Store.UsersByID(ctx, ids)
		if err != nil {
			return nil, nil, err
		}
		ref := func(t *store.EventTransition) *roleRefDTO {
			if t == nil || t.ActorID == nil {
				return nil
			}
			u, ok := users[*t.ActorID]
			if !ok {
				return nil
			}
			return &roleRefDTO{Role: u.Role, RoleLabel: domain.Role(u.Role).Label()}
		}
		info.Checker, info.Maker = ref(appr), ref(submit)
	}
	f, err := s.Store.FilingAsOf(ctx, ev.ID, info.ApprovedAt)
	if errors.Is(err, store.ErrNotFound) {
		return info, nil, nil
	}
	if err != nil {
		return nil, nil, err
	}
	v := f.Version
	info.FilingVersion = &v
	return info, f, nil
}

// getApproval 은 GET /api/v1/events/:id/approval — 콘솔 역할. 승인 전이면 approval: null.
func (s *server) getApproval(c fiber.Ctx) error {
	ev, err := s.loadEvent(c)
	if err != nil {
		return err
	}
	info, _, err := s.approvalOf(c.Context(), ev)
	if err != nil {
		return err
	}
	return c.JSON(fiber.Map{"event": toLabeledEvent(ev), "approval": info, "disclosure": disclosure})
}

// ── 공개 신고서 ──

type publicSectionDTO struct {
	Key        string   `json:"key"`
	No         int      `json:"no"`
	Title      string   `json:"title"`
	Paragraphs []string `json:"paragraphs"`
}

type publicCheckDTO struct {
	Key     string `json:"key"`
	Label   string `json:"label"`
	OK      bool   `json:"ok"`
	Message string `json:"message"`
}

type publicStatementDTO struct {
	Key     string `json:"key"`
	Section string `json:"section"`
	Label   string `json:"label"`
	Text    string `json:"text"`
	Value   any    `json:"value"` // Rate(§1.2) 또는 null
}

type publicFilingDTO struct {
	Version    int                  `json:"version"`
	Kind       string               `json:"kind"`
	KindLabel  string               `json:"kindLabel"`
	ApprovedAt time.Time            `json:"approvedAt"`
	Sections   []publicSectionDTO   `json:"sections"`
	Checks     []publicCheckDTO     `json:"checks"`
	Statements []publicStatementDTO `json:"statements"`
	Annex      *festival.Annex      `json:"annex"` // 가상 발행인 정보 · 재무제표(축제 종목, api.md §0.12)
}

func toPublicFiling(f *store.Filing, approvedAt time.Time) (publicFilingDTO, error) {
	dto, _, err := toFilingDTO(f)
	if err != nil {
		return publicFilingDTO{}, err
	}
	out := publicFilingDTO{Version: dto.Version, Kind: dto.Kind, KindLabel: dto.KindLabel, ApprovedAt: approvedAt,
		Sections: []publicSectionDTO{}, Checks: []publicCheckDTO{}, Statements: []publicStatementDTO{}}
	for _, sc := range dto.Sections {
		p := sc.Paragraphs
		if p == nil {
			p = []string{}
		}
		out.Sections = append(out.Sections, publicSectionDTO{Key: sc.Key, No: sc.No, Title: sc.Title, Paragraphs: p})
	}
	for _, ck := range dto.Checks {
		out.Checks = append(out.Checks, publicCheckDTO{Key: ck.Key, Label: ck.Label, OK: ck.OK, Message: ck.Message})
	}
	for _, st := range dto.Statements {
		out.Statements = append(out.Statements, publicStatement(st))
	}
	return out, nil
}

func publicStatement(st filing.Statement) publicStatementDTO {
	d := publicStatementDTO{Key: st.Key, Section: st.Section, Label: st.Label, Text: st.Text}
	if st.Value != nil {
		d.Value = *st.Value
	}
	return d
}

// publicGetFiling 은 GET /api/v1/public/events/:code/filing — 로그인 없음. 승인 뒤에만(전에는 403 NOT_DISCLOSED),
// 승인된 판 하나(없으면 404 FILING_NOT_FOUND). 허용 칸만: 목차 문단 · 필수 점검 결과 · 기재 사항 줄 · 판 종류.
func (s *server) publicGetFiling(c fiber.Ctx) error {
	ev, err := s.eventByCode(c, c.Params("code"))
	if err != nil {
		return err
	}
	if !domain.InvestmentInfoDisclosed(domain.Status(ev.Status)) {
		return errNotDisclosed
	}
	info, f, err := s.approvalOf(c.Context(), ev)
	if err != nil {
		return err
	}
	if info == nil || f == nil {
		return errPublicFilingNotFound
	}
	dto, err := toPublicFiling(f, info.ApprovedAt)
	if err != nil {
		return err
	}
	if dto.Annex, err = s.filingAnnex(c, ev, f.ScoreRunID); err != nil {
		return err
	}
	c.Set(fiber.HeaderCacheControl, publicCache)
	return c.JSON(fiber.Map{
		"event":      fiber.Map{"code": ev.Code, "name": ev.Name, "status": statusLabeled(ev.Status)},
		"filing":     dto,
		"disclosure": disclosure,
	})
}
