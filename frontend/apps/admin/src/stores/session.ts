import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { LoginResponse, User } from "../api/types";

/**
 * 세션(토큰 · 계정 · 역할)만 둔다. 서버 값은 TanStack Query 에.
 * docs/api.md §1.3: 토큰은 Authorization: Bearer, 보관은 메모리 + sessionStorage(탭을 닫으면 끝).
 * 역할은 실행 자리를 그릴지 정하는 데만 쓰고, 막는 것은 서버다.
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
      name: "bustar-admin-session",
      version: 2,
      storage: createJSONStorage(() => sessionStorage),
      partialize: ({ token, user, expiresAt }) => ({ token, user, expiresAt }),
      // 1판(목업 역할 세션)은 토큰이 없다 — 버리고 로그인부터
      migrate: () => ({ token: null, user: null, expiresAt: null }),
    },
  ),
);

/** 살아 있는 세션인가(만료 시각이 지났으면 서버가 401 을 주기 전에 로그인으로) */
export function hasLiveSession(s: Pick<SessionState, "token" | "user" | "expiresAt">): boolean {
  if (!s.token || !s.user) return false;
  if (s.expiresAt && Date.parse(s.expiresAt) <= Date.now()) return false;
  return true;
}
