/** 로그인 뒤 돌아갈 곳(?next=) — 이 앱 안의 경로만 받는다(바깥 주소 · //host 는 홈으로) */
export function safeNext(raw: string | null | undefined, fallback = "/"): string {
  if (!raw?.startsWith("/") || raw.startsWith("//") || raw.startsWith("/\\")) return fallback;
  if (raw.startsWith("/login")) return fallback;
  return raw;
}
