import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSession } from "../../stores/session";
import { ApiError, api } from "../client";
import type { DemoAccountsResponse, LoginRequest, LoginResponse } from "../types";

/*
 * 인증 — docs/api.md §3.
 *   POST /auth/login            → LoginResponse(토큰 · 계정)
 *   POST /auth/logout           → 204
 *   GET  /auth/demo-accounts    → 데모 계정 목록(데모 모드에서만, 아니면 404 → null)
 */

export function useDemoAccounts() {
  return useQuery({
    queryKey: ["auth", "demo-accounts"],
    queryFn: async ({ signal }) => {
      try {
        return await api.get<DemoAccountsResponse>("/auth/demo-accounts", { signal, auth: false });
      } catch (e) {
        // 데모 모드가 꺼져 있으면 404 — 아이디를 직접 적게 한다
        if (e instanceof ApiError && e.status === 404) return null;
        throw e;
      }
    },
    staleTime: 5 * 60_000,
  });
}

export function useLogin() {
  const setSession = useSession((s) => s.setSession);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: LoginRequest) =>
      api.post<LoginResponse>("/auth/login", body, { auth: false }),
    onSuccess: (res) => {
      // 앞 계정의 조회 결과가 남지 않게
      queryClient.removeQueries({ predicate: (q) => q.queryKey[0] !== "auth" });
      setSession(res);
    },
  });
}

/** 서버 세션을 끊고(실패해도) 화면 세션을 지운다 */
export function useLogout() {
  const signOut = useSession((s) => s.signOut);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api.post<void>("/auth/logout"),
    onSettled: () => {
      signOut();
      queryClient.clear();
    },
  });
}
