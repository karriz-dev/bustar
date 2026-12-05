package domain

import (
	"errors"
	"testing"
)

func TestHappyPath(t *testing.T) {
	path := []struct {
		a  Action
		to Status
	}{
		{ActionScore, StatusScored}, {ActionStructure, StatusStructured}, {ActionDraftFiling, StatusFilingDraft},
		{ActionSubmitAds, StatusAdReview}, {ActionApprove, StatusApproved}, {ActionOpenSubscribe, StatusSubscription},
		{ActionIssue, StatusIssued}, {ActionStartOps, StatusOperating}, {ActionSettle, StatusSettled},
		{ActionDistribute, StatusDistributed}, {ActionClose, StatusClosed},
	}
	s := StatusRegistered
	for _, p := range path {
		next, err := Next(s, p.a)
		if err != nil || next != p.to {
			t.Fatalf("%s --%s--> %s, %v; want %s", s, p.a, next, err, p.to)
		}
		s = next
	}
}

func TestRejected(t *testing.T) {
	cases := []struct {
		from Status
		a    Action
	}{
		{StatusRegistered, ActionIssue},   // 승인 전 발행 금지
		{StatusFilingDraft, ActionIssue},  // 승인 전 발행 금지
		{StatusAdReview, ActionIssue},     // 승인 전 발행 금지
		{StatusRegistered, ActionApprove}, // 광고 심사 전 승인 금지
		{StatusApproved, ActionScore},     // 승인 뒤 재채점 금지
		// 구조 설계 확정 뒤에는 다시 채점하지 않는다(덱 72 → 78 고정, api.md §4.11).
		// S3 기재 사항은 점수가 아니라 신고서 누락 점검에만 — 신고서 작성부터는 입력 수정도 없다.
		{StatusStructured, ActionScore},
		{StatusFilingDraft, ActionScore},
		{StatusFilingDraft, ActionUpdateInput},
		{StatusAdReview, ActionStructure},
		{StatusIssued, ActionUpdateInput}, // 발행 뒤 입력 수정 금지
		{StatusClosed, ActionSettle},
		{StatusIssued, ActionOpenSubscribe},  // 청약은 발행 전(2026-12-06 순서)
		{StatusSubscription, ActionStartOps}, // 발행 전 운영 금지
		{StatusSubscription, ActionApprove},
	}
	for _, c := range cases {
		_, err := Next(c.from, c.a)
		var te *TransitionError
		if !errors.As(err, &te) {
			t.Errorf("%s --%s--> 가 거부되어야 한다", c.from, c.a)
		}
	}
}

func TestTableIsConsistent(t *testing.T) {
	seen := map[Action]bool{}
	for _, tr := range Transitions {
		if seen[tr.Action] {
			t.Errorf("행동 %s 가 두 번 있다", tr.Action)
		}
		seen[tr.Action] = true
		if !tr.To.Valid() || len(tr.Roles) == 0 {
			t.Errorf("잘못된 줄 %+v", tr)
		}
		for _, f := range tr.From {
			if !f.Valid() {
				t.Errorf("알 수 없는 상태 %s", f)
			}
		}
		for _, r := range tr.Roles {
			if !r.Valid() {
				t.Errorf("알 수 없는 역할 %s", r)
			}
		}
	}
	for _, s := range Statuses {
		if s.Label() == string(s) {
			t.Errorf("상태 %s 의 이름표가 없다", s)
		}
	}
}

func TestMakerChecker(t *testing.T) {
	if CheckMakerChecker("u1", "u1") == nil || CheckMakerChecker("", "u2") == nil {
		t.Error("같은 사람 · 빈 Maker 는 거부해야 한다")
	}
	if err := CheckMakerChecker("u1", "u2"); err != nil {
		t.Errorf("다른 사람은 허용: %v", err)
	}
}

// D-24: 승인 전 상태는 투자 정보를 숨기고, 승인부터는 싣는다.
func TestInvestmentInfoDisclosed(t *testing.T) {
	for _, s := range Statuses {
		want := s == StatusApproved || s == StatusIssued || s == StatusSubscription || s == StatusOperating ||
			s == StatusSettled || s == StatusDistributed || s == StatusClosed
		if got := InvestmentInfoDisclosed(s); got != want {
			t.Errorf("%s: %v, want %v", s, got, want)
		}
	}
	if InvestmentInfoDisclosed("nope") {
		t.Error("모르는 상태는 숨긴다")
	}
	if ChainActive(StatusApproved) || ChainActive(StatusSubscription) || !ChainActive(StatusIssued) || ChainActive(StatusClosed) {
		t.Error("ChainActive")
	}
	if SalesOpen(StatusSubscription) || !SalesOpen(StatusIssued) || !SalesOpen(StatusOperating) {
		t.Error("SalesOpen")
	}
}

// 2026-12-06: 승인 → 청약 · 배정 → 발행 → 운영. 승인에서 바로 발행(청약 없이)도 남는다.
func TestSubscriptionBeforeIssue(t *testing.T) {
	iA := func(s Status) int {
		for i, x := range Statuses {
			if x == s {
				return i
			}
		}
		return -1
	}
	if !(iA(StatusApproved) < iA(StatusSubscription) && iA(StatusSubscription) < iA(StatusIssued) && iA(StatusIssued) < iA(StatusOperating)) {
		t.Fatal("상태 순서")
	}
	if n, err := Next(StatusApproved, ActionIssue); err != nil || n != StatusIssued {
		t.Error("승인에서 바로 발행(이전 흐름)")
	}
	if !BookingOpen(StatusRegistered) || BookingOpen(StatusClosed) {
		t.Error("BookingOpen")
	}
}
