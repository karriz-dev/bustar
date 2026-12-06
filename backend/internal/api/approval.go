package api

import (
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"time"

	"github.com/gofiber/fiber/v3"
	"gorm.io/gorm"

	"github.com/karriz-dev/bustar/backend/internal/domain"
	"github.com/karriz-dev/bustar/backend/internal/filing"
	"github.com/karriz-dev/bustar/backend/internal/store"
)

// ── T11 광고 심사로 · 승인(⑤) — api.md §5.2 ─────────────
// 승인 전에 그 종목의 홍보 문구가 모두 3분류(T10, §5.5)를 받아야 한다(409 ADS_NOT_REVIEWED).

var errMakerChecker = newErr(http.StatusConflict, "MAKER_CHECKER", "광고 심사로 보낸 사람과 승인하는 사람이 같을 수 없습니다.")

// filingReady 는 마지막 신고서 판이 지금 구조 설계 확정 기록의 것이고 필수 점검이 모두 통과했는지 본다.
func (s *server) filingReady(c fiber.Ctx, ev *store.Event, action domain.Action) (*store.Filing, filing.Summary, error) {
	var sum filing.Summary
	f, err := s.Store.GetFiling(c.Context(), ev.ID, 0)
	if errors.Is(err, store.ErrNotFound) {
		return nil, sum, errFilingNotFound
	}
	if err != nil {
		return nil, sum, err
	}
	run, err := s.Store.LatestScoreRun(c.Context(), ev.ID, "structured")
	if err != nil && !errors.Is(err, store.ErrNotFound) {
		return nil, sum, err
	}
	if run == nil || run.ID != f.ScoreRunID {
		return nil, sum, stateConflict(domain.Status(ev.Status), string(action), "구조 설계가 바뀌었습니다. 신고서 초안을 다시 만들어 주세요.")
	}
	if err := json.Unmarshal(f.Summary, &sum); err != nil {
		return nil, sum, err
	}
	if sum.Failed > 0 || sum.Missing > 0 {
		var checks []filing.Check
		_ = json.Unmarshal(f.Checks, &checks)
		failed := []string{}
		for _, ck := range checks {
			if !ck.OK {
				failed = append(failed, ck.Key)
			}
		}
		return nil, sum, &Error{Status: http.StatusConflict, Code: "FILING_INCOMPLETE",
			Message: "신고서 필수 기재가 빠져 있습니다. 누락 항목을 채운 초안을 다시 만들어 주세요.",
			Details: map[string]any{"version": f.Version, "failedChecks": failed, "missing": sum.Missing}}
	}
	return f, sum, nil
}

type approvalDTO struct {
	FilingVersion int       `json:"filingVersion"`
	MakerID       string    `json:"makerId"`
	CheckerID     string    `json:"checkerId"`
	ApprovedAt    time.Time `json:"approvedAt"`
}

// submitAds 는 POST /api/v1/events/:id/ads/submit — 신고서 작성 → 광고 심사(발행사 · 운영자 = Maker).
// 마지막 신고서 판의 필수 점검이 모두 통과해야 한다(아니면 409 FILING_INCOMPLETE).
func (s *server) submitAds(c fiber.Ctx) error {
	ev, err := s.loadEvent(c)
	if err != nil {
		return err
	}
	if _, err := domain.Next(domain.Status(ev.Status), domain.ActionSubmitAds); err != nil {
		return err
	}
	f, sum, err := s.filingReady(c, ev, domain.ActionSubmitAds)
	if err != nil {
		return err
	}
	out, err := s.Store.Transition(c.Context(), ev.ID, domain.ActionSubmitAds, PrincipalFrom(c).UserID, func(tx *gorm.DB, e *store.Event) error {
		if e.InputVersion != ev.InputVersion {
			return stateConflict(domain.Status(e.Status), string(domain.ActionSubmitAds), "구조 설계가 바뀌었습니다. 다시 시도해 주세요.")
		}
		return nil
	})
	if err != nil {
		return err
	}
	s.publishOps(opsApproval, "requested", out.Code, fmt.Sprintf("%s 가 %s 를 광고 심사로 보냈습니다 — 승인(Checker: 증권사 · 운영자) 대기",
		PrincipalFrom(c).DisplayName, out.Code))
	return c.JSON(fiber.Map{"event": toLabeledEvent(out), "filing": fiber.Map{"version": f.Version, "summary": sum}, "disclosure": disclosure})
}

// approveEvent 는 POST /api/v1/events/:id/approve — 광고 심사 → 승인(증권사 · 운영자 = Checker).
// Maker/Checker: 광고 심사로 보낸 사람과 같으면 409 MAKER_CHECKER. 승인되면 공개 종목에 투자 정보가 실린다(D-24).
func (s *server) approveEvent(c fiber.Ctx) error {
	ev, err := s.loadEvent(c)
	if err != nil {
		return err
	}
	if _, err := domain.Next(domain.Status(ev.Status), domain.ActionApprove); err != nil {
		return err
	}
	f, _, err := s.filingReady(c, ev, domain.ActionApprove)
	if err != nil {
		return err
	}
	checker := PrincipalFrom(c).UserID
	var maker string
	out, err := s.Store.Transition(c.Context(), ev.ID, domain.ActionApprove, checker, func(tx *gorm.DB, e *store.Event) error {
		m, err := s.Store.LastTransitionActor(c.Context(), tx, e.ID, domain.ActionSubmitAds)
		if err != nil {
			return err
		}
		if m == checker {
			return errMakerChecker
		}
		pending, err := store.PendingPromoCodes(tx, e.ID)
		if err != nil {
			return err
		}
		if len(pending) > 0 {
			return &Error{Status: http.StatusConflict, Code: "ADS_NOT_REVIEWED",
				Message: "광고 심사(3분류)를 받지 않은 홍보 문구가 있습니다. 홍보 문구 심사를 먼저 해 주세요.",
				Details: map[string]any{"pendingCodes": pending}}
		}
		maker = m
		return nil
	})
	if errors.Is(err, store.ErrNotFound) {
		return stateConflict(domain.Status(ev.Status), string(domain.ActionApprove), "광고 심사로 보낸 기록이 없습니다.")
	}
	if err != nil {
		return err
	}
	s.publishOps(opsApproval, "approved", out.Code, fmt.Sprintf("%s 를 승인했습니다 — %s", out.Code, PrincipalFrom(c).DisplayName))
	in, err := decodeInput(out)
	if err != nil {
		return err
	}
	runs, err := s.Store.LatestScoreRuns(c.Context(), []string{out.ID})
	if err != nil {
		return err
	}
	_, ads, err := s.promoItems(c, out.ID)
	if err != nil {
		return err
	}
	return c.JSON(fiber.Map{"event": toLabeledEvent(out),
		"approval": approvalDTO{FilingVersion: f.Version, MakerID: maker, CheckerID: checker, ApprovedAt: out.UpdatedAt},
		"ads":      ads, "metrics": publicMetrics(out, in, runPtr(runs, out.ID)), "disclosure": disclosure})
}
