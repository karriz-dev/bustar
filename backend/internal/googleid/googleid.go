// Package googleid 는 Google 로그인(Google Identity Services)의 ID 토큰을 검증한다.
//
// 검증(https://developers.google.com/identity/gsi/web/guides/verify-google-id-token):
//   - 서명: Google 공개키(JWKS, RS256). 키는 Cache-Control max-age 동안 캐시하고, 모르는 kid 가 오면 (1분에 한 번까지)
//     다시 받는다.
//   - aud == 클라이언트 ID, iss ∈ {accounts.google.com, https://accounts.google.com}, exp(+ iat), email_verified == true.
//
// 토큰 · 이메일을 로그에 싣지 않는다. 의존성은 이미 vendor 에 있는 golang-jwt/jwt/v5 만.
package googleid

import (
	"context"
	"crypto/rsa"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"math/big"
	"net/http"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/golang-jwt/jwt/v5"
)

// 오류.
var (
	ErrInvalid         = errors.New("googleid: 토큰이 올바르지 않음")
	ErrUnverified      = errors.New("googleid: 이메일 미확인 계정")
	ErrKeysUnavailable = errors.New("googleid: 공개키를 받지 못함")
)

// Issuers 는 받는 iss 값이다.
var Issuers = []string{"accounts.google.com", "https://accounts.google.com"}

// Identity 는 검증된 토큰의 내용이다(저장할 것만).
type Identity struct {
	Sub   string
	Email string
	Name  string
}

// Verifier 는 ID 토큰 검증기다.
type Verifier struct {
	clientID string
	jwksURL  string
	http     *http.Client
	now      func() time.Time

	mu        sync.Mutex
	keys      map[string]*rsa.PublicKey
	expires   time.Time
	lastFetch time.Time
}

// New 는 검증기를 만든다.
func New(clientID, jwksURL string, hc *http.Client) *Verifier {
	if hc == nil {
		hc = &http.Client{Timeout: 10 * time.Second}
	}
	return &Verifier{clientID: clientID, jwksURL: jwksURL, http: hc, now: time.Now}
}

// Enabled 는 클라이언트 ID 가 있는가.
func (v *Verifier) Enabled() bool { return v != nil && v.clientID != "" }

// ClientID 는 공개 클라이언트 ID 다.
func (v *Verifier) ClientID() string { return v.clientID }

type claims struct {
	Email         string `json:"email"`
	EmailVerified any    `json:"email_verified"` // bool 또는 "true"
	Name          string `json:"name"`
	jwt.RegisteredClaims
}

func verified(v any) bool {
	switch x := v.(type) {
	case bool:
		return x
	case string:
		return x == "true"
	}
	return false
}

// Verify 는 ID 토큰을 검증한다. 검증 실패는 ErrInvalid · ErrUnverified, 공개키를 못 받으면 ErrKeysUnavailable.
func (v *Verifier) Verify(ctx context.Context, idToken string) (*Identity, error) {
	if !v.Enabled() {
		return nil, ErrInvalid
	}
	if len(idToken) == 0 || len(idToken) > 8192 {
		return nil, ErrInvalid
	}
	var keyErr error
	parser := jwt.NewParser(jwt.WithValidMethods([]string{"RS256"}), jwt.WithAudience(v.clientID),
		jwt.WithExpirationRequired(), jwt.WithIssuedAt(), jwt.WithLeeway(60*time.Second), jwt.WithTimeFunc(v.now))
	var cl claims
	_, err := parser.ParseWithClaims(idToken, &cl, func(t *jwt.Token) (any, error) {
		kid, _ := t.Header["kid"].(string)
		k, err := v.key(ctx, kid)
		if err != nil {
			keyErr = err
		}
		return k, err
	})
	if err != nil {
		if errors.Is(keyErr, ErrKeysUnavailable) {
			return nil, ErrKeysUnavailable
		}
		return nil, ErrInvalid
	}
	okIss := false
	for _, is := range Issuers {
		if cl.Issuer == is {
			okIss = true
		}
	}
	if !okIss || cl.Subject == "" || len(cl.Subject) > 255 {
		return nil, ErrInvalid
	}
	if cl.Email == "" || !verified(cl.EmailVerified) {
		return nil, ErrUnverified
	}
	return &Identity{Sub: cl.Subject, Email: strings.ToLower(strings.TrimSpace(cl.Email)), Name: strings.TrimSpace(cl.Name)}, nil
}

func (v *Verifier) key(ctx context.Context, kid string) (*rsa.PublicKey, error) {
	if kid == "" {
		return nil, ErrInvalid
	}
	v.mu.Lock()
	defer v.mu.Unlock()
	now := v.now()
	if k, ok := v.keys[kid]; ok && now.Before(v.expires) {
		return k, nil
	}
	// 캐시가 지났거나 모르는 kid — 다시 받는다(모르는 kid 로 두드려도 1분에 한 번까지만).
	if v.keys == nil || now.After(v.expires) || now.Sub(v.lastFetch) > time.Minute {
		if err := v.fetch(ctx); err != nil {
			if k, ok := v.keys[kid]; ok { // 받기 실패 — 지난 키가 있으면 그대로 쓴다
				return k, nil
			}
			return nil, err
		}
	}
	if k, ok := v.keys[kid]; ok {
		return k, nil
	}
	return nil, ErrInvalid
}

type jwk struct {
	Kid string `json:"kid"`
	Kty string `json:"kty"`
	Alg string `json:"alg"`
	Use string `json:"use"`
	N   string `json:"n"`
	E   string `json:"e"`
}

// fetch 는 JWKS 를 받는다(mu 를 잡은 채로 부른다).
func (v *Verifier) fetch(ctx context.Context) error {
	v.lastFetch = v.now()
	ctx, cancel := context.WithTimeout(ctx, 10*time.Second)
	defer cancel()
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, v.jwksURL, nil)
	if err != nil {
		return ErrKeysUnavailable
	}
	resp, err := v.http.Do(req)
	if err != nil {
		return ErrKeysUnavailable
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return ErrKeysUnavailable
	}
	b, err := io.ReadAll(io.LimitReader(resp.Body, 1<<20))
	if err != nil {
		return ErrKeysUnavailable
	}
	var set struct {
		Keys []jwk `json:"keys"`
	}
	if err := json.Unmarshal(b, &set); err != nil {
		return ErrKeysUnavailable
	}
	keys := map[string]*rsa.PublicKey{}
	for _, k := range set.Keys {
		if k.Kty != "RSA" || k.Kid == "" || (k.Use != "" && k.Use != "sig") {
			continue
		}
		pk, err := rsaKey(k.N, k.E)
		if err != nil {
			continue
		}
		keys[k.Kid] = pk
	}
	if len(keys) == 0 {
		return ErrKeysUnavailable
	}
	v.keys, v.expires = keys, v.now().Add(maxAge(resp.Header.Get("Cache-Control")))
	return nil
}

func maxAge(cc string) time.Duration {
	for _, p := range strings.Split(cc, ",") {
		p = strings.TrimSpace(p)
		if s, ok := strings.CutPrefix(p, "max-age="); ok {
			if n, err := strconv.Atoi(s); err == nil && n > 0 {
				return min(time.Duration(n)*time.Second, 24*time.Hour)
			}
		}
	}
	return time.Hour
}

func rsaKey(n, e string) (*rsa.PublicKey, error) {
	nb, err := base64.RawURLEncoding.DecodeString(n)
	if err != nil {
		return nil, err
	}
	eb, err := base64.RawURLEncoding.DecodeString(e)
	if err != nil {
		return nil, err
	}
	if len(nb) < 256 || len(eb) == 0 || len(eb) > 4 {
		return nil, fmt.Errorf("googleid: 키 꼴")
	}
	ev := 0
	for _, x := range eb {
		ev = ev<<8 | int(x)
	}
	return &rsa.PublicKey{N: new(big.Int).SetBytes(nb), E: ev}, nil
}
