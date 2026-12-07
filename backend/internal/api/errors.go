// Package api 는 HTTP 처리기 · 미들웨어 · 오류 꼴이다. 업무 규칙은 domain · score 에 있다.
package api

import (
	"errors"
	"log/slog"
	"net/http"
	"time"

	"github.com/gofiber/fiber/v3"
	"github.com/gofiber/fiber/v3/middleware/requestid"

	"github.com/karriz-dev/bustar/backend/internal/domain"
	"github.com/karriz-dev/bustar/backend/internal/score"
	"github.com/karriz-dev/bustar/backend/internal/store"
)

// Error 는 응답 오류 하나다. 응답 꼴은 docs/api.md §1.4 의 하나뿐이다:
//
//	{"error": {"code": "...", "message": "...", "requestId": "...", "details": ...}}
//
// message 는 화면에 그대로 보여도 되는 한국어 문장이다. 내부 오류 글 · SQL · 스택은 싣지 않는다.
type Error struct {
	Status  int    `json:"-"`
	Code    string `json:"code"`
	Message string `json:"message"`
	Details any    `json:"details,omitempty"`
}

func (e *Error) Error() string { return e.Code + ": " + e.Message }

func newErr(status int, code, msg string) *Error {
	return &Error{Status: status, Code: code, Message: msg}
}

// 자주 쓰는 오류.
var (
	errUnauthenticated = newErr(http.StatusUnauthorized, "UNAUTHENTICATED", "로그인이 필요합니다.")
	errSessionExpired  = newErr(http.StatusUnauthorized, "SESSION_EXPIRED", "로그인이 만료되었습니다. 다시 로그인해 주세요.")
	errBadCredentials  = newErr(http.StatusUnauthorized, "INVALID_CREDENTIALS", "아이디 또는 비밀번호가 맞지 않습니다.")
	errForbidden       = newErr(http.StatusForbidden, "FORBIDDEN", "이 역할로는 할 수 없는 일입니다.")
	errRateLimited     = newErr(http.StatusTooManyRequests, "RATE_LIMITED", "요청이 너무 많습니다. 잠시 뒤 다시 시도해 주세요.")
	errDBUnavailable   = newErr(http.StatusServiceUnavailable, "DB_UNAVAILABLE", "데이터베이스에 연결되어 있지 않습니다. 잠시 뒤 다시 시도해 주세요.")
	errEventNotFound   = newErr(http.StatusNotFound, "EVENT_NOT_FOUND", "종목을 찾을 수 없습니다.")
	errScoreNotFound   = newErr(http.StatusNotFound, "SCORE_NOT_FOUND", "아직 채점하지 않았습니다.")
	errDemoOff         = newErr(http.StatusNotFound, "NOT_FOUND", "요청한 주소가 없습니다.")
	errNotDisclosed    = &Error{Status: http.StatusForbidden, Code: "NOT_DISCLOSED", Message: "투자 정보는 증권신고서와 함께 공시합니다.",
		Details: map[string]any{"disclosed": false, "notice": noticeBeforeApproval, "reason": "before_approval"}}
	errFilingNotFound = newErr(http.StatusNotFound, "FILING_NOT_FOUND", "아직 신고서 초안이 없습니다.")
	errChainDown      = newErr(http.StatusServiceUnavailable, "CHAIN_UNAVAILABLE", "체인 게이트웨이에 닿지 못했습니다. 잠시 뒤 다시 시도해 주세요.")
	errChainTimeout   = newErr(http.StatusGatewayTimeout, "CHAIN_TIMEOUT", "체인 응답을 제한 시간 안에 받지 못했습니다. 상태를 다시 읽어 확인해 주세요(다시 눌러도 두 번 실행되지 않습니다).")

	// 투자자 M4(api.md §5.3)
	errGoogleOff        = newErr(http.StatusServiceUnavailable, "GOOGLE_NOT_CONFIGURED", "Google 로그인이 아직 설정되지 않았습니다. 데모 투자자로 둘러보세요.")
	errGoogleDown       = newErr(http.StatusServiceUnavailable, "GOOGLE_UNAVAILABLE", "Google 공개키를 받지 못했습니다. 잠시 뒤 다시 시도해 주세요.")
	errGoogleInvalid    = newErr(http.StatusUnauthorized, "GOOGLE_TOKEN_INVALID", "Google 로그인 정보를 확인하지 못했습니다. 다시 로그인해 주세요.")
	errGoogleUnverified = newErr(http.StatusForbidden, "GOOGLE_EMAIL_UNVERIFIED", "Google 에서 이메일을 확인한 계정만 가입할 수 있습니다.")
	errKYCRequired      = newErr(http.StatusForbidden, "KYC_REQUIRED", "KYC 를 마친 투자자만 할 수 있습니다(데모 KYC).")
	errKYCLocked        = newErr(http.StatusConflict, "KYC_LOCKED", "이 데모 계정은 비인가 투자자로 고정되어 있어 KYC 를 신청할 수 없습니다.")
	errWalletPending    = &Error{Status: http.StatusConflict, Code: "WALLET_PENDING", Message: "지갑이 아직 준비되지 않았습니다. 지갑 만들기를 다시 시도해 주세요.",
		Details: map[string]any{"retryPath": "/api/v1/me/wallet"}}
	errSubscriptionClosed = newErr(http.StatusConflict, "SUBSCRIPTION_CLOSED", "배정 요청 뒤라 청약을 받지 않습니다.")
	errAllocNotConfirmed  = newErr(http.StatusConflict, "ALLOCATION_NOT_CONFIRMED", "배정이 확정(Checker 승인)된 뒤에 발행할 수 있습니다.")
	errUserNotFound       = newErr(http.StatusNotFound, "USER_NOT_FOUND", "계정을 찾을 수 없습니다.")
)

// gateFailed 는 발행 게이트(손익분기 ≤ 80%)를 통과하지 못한 409 다(api.md §0.6).
func gateFailed(g score.Gate, preset string) *Error {
	return &Error{Status: http.StatusConflict, Code: "ISSUE_GATE_FAILED",
		Message: "발행 게이트를 통과하지 못했습니다 — " + g.Reason,
		Details: map[string]any{"gate": g, "preset": preset}}
}

// limitErr 는 하루 상한 429 다(머리 Retry-After 는 처리기가 단다).
func limitErr(code, msg string, limit int, resetAt time.Time, scope string) *Error {
	d := map[string]any{"limit": limit, "resetAt": resetAt.UTC()}
	if scope != "" {
		d["scope"] = scope
	}
	return &Error{Status: http.StatusTooManyRequests, Code: code, Message: msg, Details: d}
}

// stateConflict 는 전이 표 밖의 일(체인 작업 등)이 지금 상태에서 안 될 때의 409 다(§1.5 STATE_CONFLICT 꼴).
func stateConflict(status domain.Status, action, msg string) *Error {
	actions := []string{}
	for _, a := range domain.Allowed(status) {
		actions = append(actions, string(a))
	}
	return &Error{Status: http.StatusConflict, Code: "STATE_CONFLICT", Message: msg,
		Details: map[string]any{"status": status, "action": action, "allowedActions": actions}}
}

func badRequest(msg string) *Error { return newErr(http.StatusBadRequest, "BAD_REQUEST", msg) }

func validationErr(fields []score.FieldError) *Error {
	return &Error{Status: http.StatusUnprocessableEntity, Code: "VALIDATION_FAILED",
		Message: "입력값을 확인해 주세요.", Details: map[string]any{"fields": fields}}
}

// errorBody 는 응답 본문이다.
type errorBody struct {
	Error struct {
		Code      string `json:"code"`
		Message   string `json:"message"`
		RequestID string `json:"requestId"`
		Details   any    `json:"details,omitempty"`
	} `json:"error"`
}

// mapError 는 어떤 오류든 응답 오류로 바꾼다. 모르는 오류는 500 INTERNAL(세부는 로그에만).
func mapError(err error) (*Error, bool) {
	var e *Error
	if errors.As(err, &e) {
		return e, true
	}
	var te *domain.TransitionError
	if errors.As(err, &te) {
		return &Error{Status: http.StatusConflict, Code: "STATE_CONFLICT",
			Message: "지금 상태(" + te.From.Label() + ")에서는 할 수 없는 일입니다.",
			Details: map[string]any{"status": te.From, "action": te.Action, "allowedActions": domain.Allowed(te.From)}}, true
	}
	switch {
	case errors.Is(err, store.ErrUnavailable):
		return errDBUnavailable, true
	case errors.Is(err, store.ErrDuplicate):
		return newErr(http.StatusConflict, "DUPLICATE", "같은 코드의 종목이 이미 있습니다."), true
	case errors.Is(err, domain.ErrSameMakerChecker):
		return newErr(http.StatusConflict, "MAKER_CHECKER", domain.ErrSameMakerChecker.Error()), true
	}
	var fe *fiber.Error
	if errors.As(err, &fe) {
		switch fe.Code {
		case http.StatusNotFound:
			return newErr(fe.Code, "NOT_FOUND", "요청한 주소가 없습니다."), true
		case http.StatusMethodNotAllowed:
			return newErr(fe.Code, "METHOD_NOT_ALLOWED", "이 주소에서 쓸 수 없는 메서드입니다."), true
		case http.StatusRequestEntityTooLarge:
			return newErr(fe.Code, "PAYLOAD_TOO_LARGE", "요청 본문이 너무 큽니다."), true
		case http.StatusTooManyRequests:
			return errRateLimited, true
		case http.StatusBadRequest, http.StatusUnsupportedMediaType:
			return newErr(fe.Code, "BAD_REQUEST", "요청 형식이 잘못되었습니다."), true
		case http.StatusRequestTimeout:
			return newErr(fe.Code, "TIMEOUT", "요청 시간이 지났습니다."), true
		}
		if fe.Code < 500 {
			return newErr(fe.Code, "BAD_REQUEST", "요청을 처리할 수 없습니다."), true
		}
	}
	return newErr(http.StatusInternalServerError, "INTERNAL", "서버에서 문제가 생겼습니다. 요청 번호를 알려 주세요."), false
}

// errorHandler 는 Fiber 의 전역 오류 처리기다.
func errorHandler(log *slog.Logger) fiber.ErrorHandler {
	return func(c fiber.Ctx, err error) error {
		e, known := mapError(err)
		rid := requestid.FromContext(c)
		if !known || e.Status >= 500 {
			// 세부는 로그에만. DB · 네트워크 오류는 분류만 싣는다(주소 · 계정 · 값이 섞이지 않게).
			log.Error("request failed", "requestId", rid, "method", c.Method(), "path", c.Path(), "status", e.Status,
				"code", e.Code, "kind", store.SafeError(err), "detail", store.SafeDetail(err))
		}
		var body errorBody
		body.Error.Code, body.Error.Message, body.Error.RequestID, body.Error.Details = e.Code, e.Message, rid, e.Details
		return c.Status(e.Status).JSON(body)
	}
}
