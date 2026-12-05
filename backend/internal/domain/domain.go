// Package domain 은 역할 · 종목 상태 · 상태 전이를 정한다(웹 · DB 를 모른다).
package domain

import (
	"fmt"
	"slices"
)

// Role 은 계정 역할이다.
type Role string

// 역할.
const (
	RoleOperator Role = "operator" // 운영자(BUSTAR)
	RoleIssuer   Role = "issuer"   // 발행사(기획사)
	RoleBroker   Role = "broker"   // 증권사(계좌관리기관)
	RoleTrustee  Role = "trustee"  // 신탁
	RoleInvestor Role = "investor" // 투자자
)

// Roles 는 모든 역할이다.
var Roles = []Role{RoleOperator, RoleIssuer, RoleBroker, RoleTrustee, RoleInvestor}

// Valid 는 알려진 역할인가.
func (r Role) Valid() bool { return slices.Contains(Roles, r) }

// Label 은 화면용 이름이다.
func (r Role) Label() string {
	switch r {
	case RoleOperator:
		return "운영자"
	case RoleIssuer:
		return "발행사"
	case RoleBroker:
		return "증권사"
	case RoleTrustee:
		return "신탁"
	case RoleInvestor:
		return "투자자"
	}
	return string(r)
}

// KYCStatus 는 투자자의 KYC 상태(모의)다.
type KYCStatus string

// KYC 상태.
const (
	KYCVerified KYCStatus = "verified" // KYC 완료(화이트리스트 대상)
	KYCNone     KYCStatus = "none"     // 비인가
	KYCNA       KYCStatus = "n/a"      // 투자자가 아님
)

// Status 는 종목(행사 1건 = 증권 1종목)의 상태다.
type Status string

// 종목 상태(순서대로).
const (
	StatusRegistered   Status = "registered"   // 등록
	StatusScored       Status = "scored"       // 채점
	StatusStructured   Status = "structured"   // 구조 설계
	StatusFilingDraft  Status = "filing_draft" // 신고서 작성
	StatusAdReview     Status = "ad_review"    // 광고 심사
	StatusApproved     Status = "approved"     // 승인(사람)
	StatusIssued       Status = "issued"       // 발행(체인)
	StatusSubscription Status = "subscription" // 청약 · 배정
	StatusOperating    Status = "operating"    // 운영(매출 연동 · 공시)
	StatusSettled      Status = "settled"      // 정산
	StatusDistributed  Status = "distributed"  // 분배
	StatusClosed       Status = "closed"       // 소각 · 종료
)

// Statuses 는 상태 순서다.
var Statuses = []Status{
	StatusRegistered, StatusScored, StatusStructured, StatusFilingDraft, StatusAdReview, StatusApproved,
	StatusIssued, StatusSubscription, StatusOperating, StatusSettled, StatusDistributed, StatusClosed,
}

// Label 은 화면용 이름이다.
func (s Status) Label() string {
	switch s {
	case StatusRegistered:
		return "등록"
	case StatusScored:
		return "채점"
	case StatusStructured:
		return "구조 설계"
	case StatusFilingDraft:
		return "신고서 작성"
	case StatusAdReview:
		return "광고 심사"
	case StatusApproved:
		return "승인"
	case StatusIssued:
		return "발행"
	case StatusSubscription:
		return "청약 · 배정"
	case StatusOperating:
		return "운영"
	case StatusSettled:
		return "정산"
	case StatusDistributed:
		return "분배"
	case StatusClosed:
		return "소각 · 종료"
	}
	return string(s)
}

// Valid 는 알려진 상태인가.
func (s Status) Valid() bool { return slices.Contains(Statuses, s) }

// Action 은 상태를 바꾸는 일이다.
type Action string

// 행동.
const (
	ActionUpdateInput   Action = "update_input"   // 입력 수정(점수가 무효가 된다)
	ActionScore         Action = "score"          // STAR Score 채점
	ActionStructure     Action = "structure"      // 보강 적용 · 구조 설계 확정
	ActionDraftFiling   Action = "draft_filing"   // 신고서 초안
	ActionSubmitAds     Action = "submit_ads"     // 광고 심사로
	ActionApprove       Action = "approve"        // 승인(Maker/Checker)
	ActionIssue         Action = "issue"          // 발행(mint)
	ActionOpenSubscribe Action = "open_subscribe" // 청약 · 배정
	ActionStartOps      Action = "start_ops"      // 운영 시작
	ActionSettle        Action = "settle"         // 정산
	ActionDistribute    Action = "distribute"     // 분배
	ActionClose         Action = "close"          // 소각 · 종료
)

// Transition 은 전이 표의 한 줄이다.
type Transition struct {
	Action Action
	From   []Status
	To     Status
	Roles  []Role // 이 일을 부를 수 있는 역할
}

// Transitions 는 종목 상태 전이의 정본 표다. 여기 없는 전이는 409 다.
var Transitions = []Transition{
	{ActionUpdateInput, []Status{StatusRegistered, StatusScored, StatusStructured}, StatusRegistered, []Role{RoleIssuer, RoleOperator}},
	{ActionScore, []Status{StatusRegistered, StatusScored}, StatusScored, []Role{RoleIssuer, RoleOperator, RoleBroker}},
	{ActionStructure, []Status{StatusScored, StatusStructured}, StatusStructured, []Role{RoleIssuer, RoleOperator}},
	{ActionDraftFiling, []Status{StatusStructured, StatusFilingDraft}, StatusFilingDraft, []Role{RoleIssuer, RoleOperator}},
	{ActionSubmitAds, []Status{StatusFilingDraft, StatusAdReview}, StatusAdReview, []Role{RoleIssuer, RoleOperator}},
	{ActionApprove, []Status{StatusAdReview}, StatusApproved, []Role{RoleBroker, RoleOperator}},
	{ActionIssue, []Status{StatusApproved}, StatusIssued, []Role{RoleOperator}},
	{ActionOpenSubscribe, []Status{StatusIssued}, StatusSubscription, []Role{RoleOperator, RoleBroker}},
	{ActionStartOps, []Status{StatusSubscription}, StatusOperating, []Role{RoleOperator}},
	{ActionSettle, []Status{StatusOperating}, StatusSettled, []Role{RoleOperator, RoleTrustee}},
	{ActionDistribute, []Status{StatusSettled}, StatusDistributed, []Role{RoleOperator, RoleTrustee}},
	{ActionClose, []Status{StatusDistributed}, StatusClosed, []Role{RoleOperator}},
}

// TransitionError 는 허용되지 않은 전이다(HTTP 409).
type TransitionError struct {
	Action Action
	From   Status
}

func (e *TransitionError) Error() string {
	return fmt.Sprintf("상태 %q 에서는 %q 를 할 수 없습니다", e.From, e.Action)
}

// Next 는 from 상태에서 action 을 했을 때의 다음 상태다. 허용되지 않으면 *TransitionError.
func Next(from Status, action Action) (Status, error) {
	for _, t := range Transitions {
		if t.Action == action && slices.Contains(t.From, from) {
			return t.To, nil
		}
	}
	return from, &TransitionError{Action: action, From: from}
}

// RolesFor 는 action 을 부를 수 있는 역할이다.
func RolesFor(action Action) []Role {
	for _, t := range Transitions {
		if t.Action == action {
			return t.Roles
		}
	}
	return nil
}

// Allowed 는 from 상태에서 지금 할 수 있는 일 목록이다(화면의 단추용).
func Allowed(from Status) []Action {
	var out []Action
	for _, t := range Transitions {
		if slices.Contains(t.From, from) {
			out = append(out, t.Action)
		}
	}
	return out
}

// ErrSameMakerChecker 는 만든 사람과 승인한 사람이 같을 때다.
var ErrSameMakerChecker = fmt.Errorf("만든 사람과 승인하는 사람이 같을 수 없습니다(Maker/Checker)")

// CheckMakerChecker 는 Maker/Checker 분리를 검사한다.
func CheckMakerChecker(makerID, checkerID string) error {
	if makerID == "" || makerID == checkerID {
		return ErrSameMakerChecker
	}
	return nil
}

// InvestmentInfoDisclosed 는 공개 종목 페이지(로그인 없음)에 위험 숫자 · 수익률(손익분기 · 손실 시작 · 후순위 ·
// 판매율별 수익률)을 싣는 상태인가(D-24, 2026-12-05 사용자): 승인(⑤) 뒤에만. 승인 전에는 "증권신고서와 함께 공시".
func InvestmentInfoDisclosed(s Status) bool {
	i := slices.Index(Statuses, s)
	return i >= 0 && i >= slices.Index(Statuses, StatusApproved)
}

// ChainActive 는 종목 mint 가 있어 체인 작업(KYC 승인 · 철회 · 토큰 계정 · 전송)을 할 수 있는 상태인가.
// 발행(mint)은 전이 표의 issue(승인 → 발행)로만 — 승인 전 mint 는 409(T11).
func ChainActive(s Status) bool {
	switch s {
	case StatusIssued, StatusSubscription, StatusOperating, StatusSettled, StatusDistributed:
		return true
	}
	return false
}

// PromoReviewOpen 은 홍보 문구를 더하고 3분류(광고 심사, T10)를 할 수 있는 상태인가: 신고서 작성 · 광고 심사.
// 승인 뒤에는 문구 · 심사 기록을 바꾸지 않는다(승인이 그 기록을 확정한다).
func PromoReviewOpen(s Status) bool { return s == StatusFilingDraft || s == StatusAdReview }

// SalesOpen 은 가상 판매 배치(S8)를 돌릴 수 있는 상태인가: 발행 · 청약 · 운영(발행 · 청약이면 운영으로 넘긴다).
func SalesOpen(s Status) bool {
	return s == StatusIssued || s == StatusSubscription || s == StatusOperating
}
