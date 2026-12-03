package api

import (
	"net/netip"
	"strings"

	"github.com/gofiber/fiber/v3"
)

// HeaderCFConnectingIP 는 Cloudflare 가 붙이는 실제 클라이언트 IP 머리다(하나의 IP, Cloudflare 가 덮어쓴다).
const HeaderCFConnectingIP = "CF-Connecting-IP"

// clientIP 는 횟수 제한에 쓰는 클라이언트 IP 다.
//
// 요청 길: 브라우저 → Cloudflare → 터널(cws-cloudflared) → Vite 프록시 → bustar-api.
// 직전 상대(TCP)가 믿는 프록시(Config.TrustedProxies — Fiber TrustProxyConfig)일 때만 머리를 본다:
//  1. CF-Connecting-IP 가 올바른 IP 면 그것.
//  2. 아니면 X-Forwarded-For 를 오른쪽부터 읽어 믿는 프록시가 아닌 첫 IP(Fiber c.IP(), EnableIPValidation).
//     왼쪽 값은 클라이언트가 마음대로 넣을 수 있으므로 쓰지 않는다.
//
// 믿지 않는 곳에서 온 요청은 머리를 모두 무시하고 TCP 상대 주소를 쓴다 — 머리를 바꿔 제한을 피할 수 없다.
func clientIP(c fiber.Ctx) string {
	if c.IsProxyTrusted() {
		if v := strings.TrimSpace(c.Get(HeaderCFConnectingIP)); v != "" {
			if a, err := netip.ParseAddr(v); err == nil {
				return a.Unmap().String()
			}
		}
	}
	return c.IP()
}
