package googleid

import (
	"context"
	"crypto/rand"
	"crypto/rsa"
	"encoding/base64"
	"encoding/json"
	"errors"
	"math/big"
	"net/http"
	"net/http/httptest"
	"sync/atomic"
	"testing"
	"time"

	"github.com/golang-jwt/jwt/v5"
)

const testClient = "test-client.apps.googleusercontent.com"

type fakeJWKS struct {
	key  *rsa.PrivateKey
	kid  string
	hits atomic.Int32
	srv  *httptest.Server
}

func newFake(t *testing.T) *fakeJWKS {
	t.Helper()
	k, err := rsa.GenerateKey(rand.Reader, 2048)
	if err != nil {
		t.Fatal(err)
	}
	f := &fakeJWKS{key: k, kid: "kid-1"}
	f.srv = httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		f.hits.Add(1)
		w.Header().Set("Cache-Control", "public, max-age=600")
		_ = json.NewEncoder(w).Encode(map[string]any{"keys": []map[string]string{{
			"kid": f.kid, "kty": "RSA", "alg": "RS256", "use": "sig",
			"n": base64.RawURLEncoding.EncodeToString(k.N.Bytes()),
			"e": base64.RawURLEncoding.EncodeToString(big.NewInt(int64(k.E)).Bytes()),
		}}})
	}))
	t.Cleanup(f.srv.Close)
	return f
}

func (f *fakeJWKS) sign(t *testing.T, key *rsa.PrivateKey, kid string, c jwt.MapClaims) string {
	t.Helper()
	tok := jwt.NewWithClaims(jwt.SigningMethodRS256, c)
	tok.Header["kid"] = kid
	s, err := tok.SignedString(key)
	if err != nil {
		t.Fatal(err)
	}
	return s
}

func good() jwt.MapClaims {
	now := time.Now()
	return jwt.MapClaims{"iss": "https://accounts.google.com", "aud": testClient, "sub": "1234567890",
		"email": "Tester@Example.com", "email_verified": true, "name": "시험 투자자",
		"iat": now.Unix(), "exp": now.Add(time.Hour).Unix()}
}

func TestVerify(t *testing.T) {
	f := newFake(t)
	v := New(testClient, f.srv.URL, nil)
	id, err := v.Verify(context.Background(), f.sign(t, f.key, f.kid, good()))
	if err != nil || id.Sub != "1234567890" || id.Email != "tester@example.com" || id.Name != "시험 투자자" {
		t.Fatalf("%+v %v", id, err)
	}
	// 캐시: 두 번째는 받지 않는다.
	if _, err := v.Verify(context.Background(), f.sign(t, f.key, f.kid, good())); err != nil || f.hits.Load() != 1 {
		t.Fatalf("캐시 %d %v", f.hits.Load(), err)
	}
}

func TestRejects(t *testing.T) {
	f := newFake(t)
	v := New(testClient, f.srv.URL, nil)
	other, _ := rsa.GenerateKey(rand.Reader, 2048)
	cases := map[string]func() string{
		"aud": func() string { c := good(); c["aud"] = "someone-else"; return f.sign(t, f.key, f.kid, c) },
		"iss": func() string { c := good(); c["iss"] = "https://evil.example"; return f.sign(t, f.key, f.kid, c) },
		"exp": func() string {
			c := good()
			c["exp"] = time.Now().Add(-time.Hour).Unix()
			return f.sign(t, f.key, f.kid, c)
		},
		"sig": func() string { return f.sign(t, other, f.kid, good()) },
		"kid": func() string { return f.sign(t, f.key, "unknown", good()) },
		"alg": func() string {
			s, _ := jwt.NewWithClaims(jwt.SigningMethodHS256, good()).SignedString([]byte("x"))
			return s
		},
		"sub":  func() string { c := good(); delete(c, "sub"); return f.sign(t, f.key, f.kid, c) },
		"junk": func() string { return "not-a-token" },
	}
	for name, mk := range cases {
		if _, err := v.Verify(context.Background(), mk()); !errors.Is(err, ErrInvalid) {
			t.Errorf("%s: %v", name, err)
		}
	}
	c := good()
	c["email_verified"] = false
	if _, err := v.Verify(context.Background(), f.sign(t, f.key, f.kid, c)); !errors.Is(err, ErrUnverified) {
		t.Errorf("email_verified: %v", err)
	}
	c["email_verified"] = "true"
	if _, err := v.Verify(context.Background(), f.sign(t, f.key, f.kid, c)); err != nil {
		t.Errorf("문자열 true: %v", err)
	}
	if New("", f.srv.URL, nil).Enabled() {
		t.Error("클라이언트 ID 없으면 꺼짐")
	}
}

func TestKeysUnavailable(t *testing.T) {
	f := newFake(t)
	tok := f.sign(t, f.key, f.kid, good())
	f.srv.Close()
	v := New(testClient, f.srv.URL, nil)
	if _, err := v.Verify(context.Background(), tok); !errors.Is(err, ErrKeysUnavailable) {
		t.Fatalf("%v", err)
	}
}
