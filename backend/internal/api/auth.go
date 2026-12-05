package api

import (
	"bytes"
	"encoding/json"
	"errors"
	"slices"
	"strings"
	"time"

	jwtware "github.com/gofiber/contrib/v3/jwt"
	"github.com/gofiber/fiber/v3"
	"github.com/golang-jwt/jwt/v5"
	"golang.org/x/crypto/bcrypt"

	"github.com/karriz-dev/bustar/backend/internal/domain"
	"github.com/karriz-dev/bustar/backend/internal/store"
	"github.com/karriz-dev/bustar/backend/seed"
)

const tokenIssuer = "bustar-api"

// Claims 는 JWT 의 내용이다: 세션 번호(sid) · 계정(sub) · 역할(role)만 싣는다.
type Claims struct {
	SessionID string `json:"sid"`
	Role      string `json:"role"`
	jwt.RegisteredClaims
}

// Principal 은 인증된 요청의 주인이다.
type Principal struct {
	UserID       string
	SessionID    string
	Username     string
	DisplayName  string
	Role         domain.Role
	KYCStatus    string
	WalletLabel  string
	AuthProvider string // password · google
	Email        string
	ExpiresAt    time.Time
}

type principalKey struct{}

// PrincipalFrom 은 인증 미들웨어가 넣은 Principal 을 꺼낸다(없으면 nil).
func PrincipalFrom(c fiber.Ctx) *Principal {
	p, _ := fiber.ValueFromContext[*Principal](c, principalKey{})
	return p
}

func mustHash(pw string) []byte {
	h, err := bcrypt.GenerateFromPassword([]byte(pw), bcrypt.DefaultCost)
	if err != nil {
		panic(err)
	}
	return h
}

// HashPassword 는 비밀번호 해시(bcrypt)다.
func HashPassword(pw string) (string, error) {
	h, err := bcrypt.GenerateFromPassword([]byte(pw), bcrypt.DefaultCost)
	return string(h), err
}

// authenticate 는 Authorization: Bearer 토큰을 검사하고, 세션이 살아 있는지 DB 에서 본다.
func (s *server) authenticate() fiber.Handler {
	return jwtware.New(jwtware.Config{
		SigningKey: jwtware.SigningKey{JWTAlg: jwtware.HS256, Key: s.Config.JWTSecret},
		Claims:     &Claims{},
		ParserOptions: []jwt.ParserOption{
			jwt.WithIssuer(tokenIssuer), jwt.WithExpirationRequired(), jwt.WithLeeway(30 * time.Second),
		},
		ErrorHandler: func(c fiber.Ctx, err error) error {
			if errors.Is(err, jwt.ErrTokenExpired) {
				return errSessionExpired
			}
			return errUnauthenticated
		},
		SuccessHandler: func(c fiber.Ctx) error {
			tok := jwtware.FromContext(c)
			if tok == nil {
				return errUnauthenticated
			}
			cl, ok := tok.Claims.(*Claims)
			if !ok || cl.SessionID == "" || cl.Subject == "" {
				return errUnauthenticated
			}
			sess, u, err := s.Store.ActiveSession(c.Context(), cl.SessionID)
			switch {
			case errors.Is(err, store.ErrNotFound):
				return errSessionExpired
			case err != nil:
				return err
			}
			if u.ID != cl.Subject || u.Role != cl.Role {
				return errSessionExpired // 계정 · 역할이 바뀐 토큰
			}
			fiber.StoreInContext(c, principalKey{}, &Principal{
				UserID: u.ID, SessionID: sess.ID, Username: u.Username, DisplayName: u.DisplayName,
				Role: domain.Role(u.Role), KYCStatus: u.KYCStatus, WalletLabel: u.WalletLabel, ExpiresAt: sess.ExpiresAt,
				AuthProvider: providerOf(u.AuthProvider), Email: u.Email,
			})
			return c.Next()
		},
	})
}

// requireRoles 는 역할을 건다(인증 뒤에 둔다).
func requireRoles(roles ...domain.Role) fiber.Handler {
	return func(c fiber.Ctx) error {
		p := PrincipalFrom(c)
		if p == nil {
			return errUnauthenticated
		}
		if !slices.Contains(roles, p.Role) {
			return errForbidden
		}
		return c.Next()
	}
}

type loginRequest struct {
	Username string `json:"username"`
	Password string `json:"password"`
}

type userDTO struct {
	ID           string `json:"id"`
	Username     string `json:"username"`
	DisplayName  string `json:"displayName"`
	Role         string `json:"role"`
	RoleLabel    string `json:"roleLabel"`
	KYCStatus    string `json:"kycStatus"`
	WalletLabel  string `json:"walletLabel"`
	AuthProvider string `json:"authProvider"` // password · google (2026-12-06)
	Email        string `json:"email"`        // Google 계정만, 데모 계정은 ""
}

func providerOf(p string) string {
	if p == "" {
		return "password"
	}
	return p
}

func toUserDTO(id, username, display, role, kyc, wallet string) userDTO {
	return userDTO{ID: id, Username: username, DisplayName: display, Role: role, RoleLabel: domain.Role(role).Label(),
		KYCStatus: kyc, WalletLabel: wallet, AuthProvider: "password"}
}

func userDTOOf(u *store.User) userDTO {
	d := toUserDTO(u.ID, u.Username, u.DisplayName, u.Role, u.KYCStatus, u.WalletLabel)
	d.AuthProvider, d.Email = providerOf(u.AuthProvider), u.Email
	return d
}

type loginResponse struct {
	AccessToken string    `json:"accessToken"`
	TokenType   string    `json:"tokenType"`
	ExpiresAt   time.Time `json:"expiresAt"`
	User        userDTO   `json:"user"`
}

// login 은 POST /api/v1/auth/login.
func (s *server) login(c fiber.Ctx) error {
	var req loginRequest
	if err := decodeJSON(c, &req); err != nil {
		return err
	}
	req.Username = strings.TrimSpace(req.Username)
	if req.Username == "" || req.Password == "" || len(req.Password) > 128 {
		return errBadCredentials
	}
	u, err := s.Store.FindUserByUsername(c.Context(), req.Username)
	if errors.Is(err, store.ErrNotFound) {
		_ = bcrypt.CompareHashAndPassword(s.dummyHash, []byte(req.Password))
		return errBadCredentials
	}
	if err != nil {
		return err
	}
	if u.PasswordHash == "" || bcrypt.CompareHashAndPassword([]byte(u.PasswordHash), []byte(req.Password)) != nil {
		return errBadCredentials // Google 계정(비밀번호 없음)은 비밀번호로 들어올 수 없다
	}
	out, err := s.issueSession(c, u)
	if err != nil {
		return err
	}
	s.Log.Info("login", "user", u.Username, "role", u.Role)
	c.Set(fiber.HeaderCacheControl, "no-store")
	return c.JSON(out)
}

// issueSession 은 세션을 만들고 JWT 를 낸다(비밀번호 · Google 로그인 공통).
func (s *server) issueSession(c fiber.Ctx, u *store.User) (loginResponse, error) {
	sess, err := s.Store.CreateSession(c.Context(), u.ID, s.Config.TokenTTL)
	if err != nil {
		return loginResponse{}, err
	}
	claims := Claims{
		SessionID: sess.ID, Role: u.Role,
		RegisteredClaims: jwt.RegisteredClaims{
			Issuer: tokenIssuer, Subject: u.ID,
			IssuedAt: jwt.NewNumericDate(sess.CreatedAt), ExpiresAt: jwt.NewNumericDate(sess.ExpiresAt),
		},
	}
	signed, err := jwt.NewWithClaims(jwt.SigningMethodHS256, claims).SignedString(s.Config.JWTSecret)
	if err != nil {
		return loginResponse{}, err
	}
	return loginResponse{AccessToken: signed, TokenType: "Bearer", ExpiresAt: sess.ExpiresAt, User: userDTOOf(u)}, nil
}

// logout 은 POST /api/v1/auth/logout.
func (s *server) logout(c fiber.Ctx) error {
	p := PrincipalFrom(c)
	if err := s.Store.RevokeSession(c.Context(), p.SessionID); err != nil {
		return err
	}
	return c.SendStatus(fiber.StatusNoContent)
}

// me 는 GET /api/v1/auth/me.
func (s *server) me(c fiber.Ctx) error {
	p := PrincipalFrom(c)
	d := toUserDTO(p.UserID, p.Username, p.DisplayName, string(p.Role), p.KYCStatus, p.WalletLabel)
	d.AuthProvider, d.Email = p.AuthProvider, p.Email
	return c.JSON(fiber.Map{"user": d, "expiresAt": p.ExpiresAt})
}

// demoAccounts 는 GET /api/v1/auth/demo-accounts — 데모 모드에서만, 로그인 화면의 계정 고르기용.
// 비밀번호는 싣지 않는다(docs/api.md 에 공개 값으로 적혀 있다).
func (s *server) demoAccounts(c fiber.Ctx) error {
	if !s.Config.Demo {
		return errDemoOff
	}
	out := make([]userDTO, 0, len(seed.Users()))
	for _, u := range seed.Users() {
		out = append(out, toUserDTO(u.ID, u.Username, u.DisplayName, string(u.Role), string(u.KYC), u.WalletLabel))
	}
	return c.JSON(fiber.Map{"demo": true, "accounts": out})
}

// decodeJSON 은 본문을 엄격하게 읽는다(모르는 칸 · 뒤에 붙은 값은 400).
func decodeJSON(c fiber.Ctx, out any) error {
	body := c.Body()
	if len(bytes.TrimSpace(body)) == 0 {
		return badRequest("요청 본문(JSON)이 비어 있습니다.")
	}
	dec := json.NewDecoder(bytes.NewReader(body))
	dec.DisallowUnknownFields()
	if err := dec.Decode(out); err != nil {
		var ute *json.UnmarshalTypeError
		if errors.As(err, &ute) {
			return badRequest("칸 " + ute.Field + " 의 형식이 잘못되었습니다.")
		}
		if strings.HasPrefix(err.Error(), "json: unknown field ") {
			return badRequest("알 수 없는 칸이 있습니다: " + strings.TrimPrefix(err.Error(), "json: unknown field "))
		}
		return badRequest("JSON 을 읽을 수 없습니다.")
	}
	if dec.More() {
		return badRequest("JSON 뒤에 다른 값이 붙어 있습니다.")
	}
	return nil
}
