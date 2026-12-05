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
  setSession: (login: LoginResponse) => void;
  signOut: () => void;
}

export const useSession = create<SessionState>()(
  persist(
    (set) => ({
      token: null,
      user: null,
      expiresAt: null,
      setSession: ({ accessToken, user, expiresAt }) =>
        set({ token: accessToken, user, expiresAt }),
      signOut: () => set({ token: null, user: null, expiresAt: null }),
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

/** 로그인 화면 주소 — 로그인 뒤 돌아올 곳(?next=) */
export function loginHref(next: string): string {
  return `/login?next=${encodeURIComponent(next)}`;
}
