import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { hasLiveSession, useSession } from "../../stores/session";
import { ApiError, api } from "../client";
import type {
  DemoAccountsResponse,
  GoogleLoginResponse,
  LoginResponse,
  MeResponse,
  PublicConfig,
  User,
} from "../types";

/*
 * 투자자 로그인 — docs/api.md §3 · §5.3.1.
 *   GET  /public/config        Google 로그인을 보일지(google.enabled · clientId — 공개 값)
 *   GET  /auth/me              앱을 열 때(스플래시) 남은 세션이 살아 있는지
 *   GET  /auth/demo-accounts   데모 계정(투자자만 골라 쓴다, 데모 모드에서만 — 아니면 404)
 *   POST /auth/login           데모 투자자(공개 비밀번호, D-26)
 *   POST /auth/google          { idToken } — GIS 가 준 ID 토큰 그대로. 첫 로그인 = 가입 + devnet 수탁 지갑
 *   POST /auth/logout
 */

/** 공개 데모 비밀번호(D-26 — 로그인 화면이 미리 채우는 공개 값, api.md §1.4). 운영자가 바꾸면 로그인이 401 */
export const PUBLIC_DEMO_PASSWORD = "bustar-demo-2026";

/** 스플래시(앱 부팅)와 로그인 화면이 같은 캐시를 쓴다 */
export const publicConfigQuery = queryOptions({
  queryKey: ["public", "config"],
  queryFn: async ({ signal }): Promise<PublicConfig> => {
    try {
      return await api.get<PublicConfig>("/public/config", { signal, auth: false });
    } catch (e) {
      // 주소가 아직 없는 백엔드 — Google 설정이 없는 것과 같게(데모 투자자만). 값을 지어내지 않는다
      if (e instanceof ApiError && e.status === 404)
        return { demo: true, google: { enabled: false } };
      throw e;
    }
  },
  staleTime: 5 * 60_000,
});

export function usePublicConfig() {
  return useQuery(publicConfigQuery);
}

/** 데모 투자자 계정(investor-a · b · x). 데모 모드가 꺼져 있으면 빈 목록 */
export const demoInvestorsQuery = queryOptions({
  queryKey: ["public", "demo-accounts"],
  queryFn: async ({ signal }): Promise<User[]> => {
    try {
      const res = await api.get<DemoAccountsResponse>("/auth/demo-accounts", {
        signal,
        auth: false,
      });
      return res.accounts.filter((a) => a.role === "investor");
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) return [];
      throw e;
    }
  },
  staleTime: 5 * 60_000,
});

export function useDemoInvestors() {
  return useQuery(demoInvestorsQuery);
}

/**
 * 남아 있는 세션(sessionStorage)을 서버에 확인한다 — 앱을 열 때 한 번(스플래시).
 * 살아 있으면 계정 · 만료를 서버 값으로 바꾸고, 401(끝난 세션)이면 지운다. 그 밖의 실패(서버에 못 닿음)는 던진다.
 */
export async function verifySession(): Promise<void> {
  const s = useSession.getState();
  if (!s.token) return;
  if (!hasLiveSession(s)) {
    s.signOut();
    return;
  }
  try {
    const res = await api.get<MeResponse>("/auth/me");
    useSession.getState().refresh(res.user, res.expiresAt);
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) {
      useSession.getState().signOut();
      return;
    }
    throw e;
  }
}

function useAfterLogin() {
  const setSession = useSession((s) => s.setSession);
  const queryClient = useQueryClient();
  return (res: LoginResponse) => {
    // 앞 계정의 내 정보가 남지 않게
    queryClient.removeQueries({ queryKey: ["me"] });
    setSession(res);
  };
}

export function useDemoLogin() {
  const after = useAfterLogin();
  return useMutation({
    mutationFn: (username: string) =>
      api.post<LoginResponse>(
        "/auth/login",
        { username, password: PUBLIC_DEMO_PASSWORD },
        { auth: false },
      ),
    onSuccess: after,
  });
}

export function useGoogleLogin() {
  const after = useAfterLogin();
  return useMutation({
    mutationFn: (idToken: string) =>
      api.post<GoogleLoginResponse>("/auth/google", { idToken }, { auth: false }),
    onSuccess: after,
  });
}

/** 서버 세션을 끊고(실패해도) 화면 세션을 지운다 */
export function useLogout() {
  const signOut = useSession((s) => s.signOut);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api.post<void>("/auth/logout"),
    onSettled: () => {
      signOut("logout");
      queryClient.removeQueries({ queryKey: ["me"] });
    },
  });
}
