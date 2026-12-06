/** 로그인 뒤 돌아갈 곳(?next=) — 이 앱 안의 경로만 받는다(바깥 주소 · //host 는 홈으로) */
export function safeNext(raw: string | null | undefined, fallback = "/"): string {
  if (!raw?.startsWith("/") || raw.startsWith("//") || raw.startsWith("/\\")) return fallback;
  if (raw.startsWith("/login")) return fallback;
  return raw;
}

/**
 * 로그인 없이 여는 주소(공유 유입). 나머지 앱 화면(홈 · 내 투자 · 예매 탭 · 내 지갑)은 로그인 관문을 거친다.
 * - /events/:code(?s= 공유 코드) — 청약 페이지 = 홍보 페이지. STAR Stage 유입 추적의 시작점.
 * - /booking?event=코드 — 종목 페이지의 "예매"에서 온 길. 공유 코드 귀속 예매(POST /public/bookings)가 깨지지 않게.
 */
export function isPublicPath(pathname: string, search = ""): boolean {
  if (/^\/events\/[^/]+\/?$/.test(pathname)) return true;
  if (/^\/booking\/?$/.test(pathname)) return Boolean(new URLSearchParams(search).get("event"));
  return false;
}

/**
 * 이 앱에 있는 화면 주소인가(알림 link 를 누를 수 있게 할지) — routes.tsx 의 표와 맞춘다.
 * 쿼리 · 해시는 빼고 경로만 본다. 바깥 주소 · //host 는 아니다.
 */
export function isAppPath(href: string): boolean {
  if (!href.startsWith("/") || href.startsWith("//") || href.startsWith("/\\")) return false;
  const pathname = href.split(/[?#]/, 1)[0] ?? "";
  if (/^\/(portfolio|booking|wallet|notifications)?\/?$/.test(pathname)) return true;
  return /^\/events\/[^/]+\/?$/.test(pathname);
}
