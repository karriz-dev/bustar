import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { LoginResponse, User } from "../api/types";

/**
 * 세션(토큰 · 계정)만 둔다. 서버 값(지갑 · 청약 · KYC)은 TanStack Query 에.
 * docs/api.md §1.3: Authorization: Bearer, 보관은 메모리 + sessionStorage(탭을 닫으면 끝).
 */
interface SessionState {
  token: string | null;
  user: User | null;
  expiresAt: string | null;
  /** 화면 상태(저장 안 함): 사람이 로그아웃해서 끝난 세션인가 — 그러면 로그인으로 보낼 때 next 를 붙이지 않는다 */
  loggedOut: boolean;
  setSession: (login: LoginResponse) => void;
  /** 앱을 열 때 서버가 확인해 준 계정 · 만료(GET /auth/me) — 토큰은 그대로 */
  refresh: (user: User, expiresAt: string) => void;
  /** 세션을 지운다. by "logout" = 사람이 로그아웃(그 밖은 만료 · 401) */
  signOut: (by?: "logout") => void;
}

export const useSession = create<SessionState>()(
  persist(
    (set) => ({
      token: null,
      user: null,
      expiresAt: null,
      loggedOut: false,
      setSession: ({ accessToken, user, expiresAt }) =>
        set({ token: accessToken, user, expiresAt, loggedOut: false }),
      refresh: (user, expiresAt) => set({ user, expiresAt }),
      signOut: (by) =>
        set({ token: null, user: null, expiresAt: null, loggedOut: by === "logout" }),
    }),
    {
      name: "bustar-web-session",
      version: 1,
      storage: createJSONStorage(() => sessionStorage),
      partialize: ({ token, user, expiresAt }) => ({ token, user, expiresAt }),
    },
  ),
);

/** 살아 있는 세션인가(만료 시각이 지났으면 서버가 401 을 주기 전에 로그인으로) */
export function hasLiveSession(s: Pick<SessionState, "token" | "user" | "expiresAt">): boolean {
  if (!s.token || !s.user) return false;
  if (s.expiresAt && Date.parse(s.expiresAt) <= Date.now()) return false;
  return true;
}

/** 로그인 화면 주소 — 로그인 뒤 돌아올 곳(?next=). 홈으로 돌아올 때는 붙이지 않는다(기본이 홈) */
export function loginHref(next: string): string {
  if (!next || next === "/") return "/login";
  return `/login?next=${encodeURIComponent(next)}`;
}
