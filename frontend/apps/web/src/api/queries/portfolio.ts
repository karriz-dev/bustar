import { useQuery } from "@tanstack/react-query";
import type { Portfolio } from "../../features/portfolio/types";
import { hasLiveSession, useSession } from "../../stores/session";
import { api } from "../client";

/*
 * 내 계좌(D-35) — GET /api/v1/me/portfolio(투자자, docs/api.md §5.9). 응답 타입은 features/portfolio/types.ts.
 * - 키는 ["me", "portfolio"] — 실시간 알림(SSE)이 배정 · 분배 · 전송 · 소각 때 ["me", …] 를 무효화하면 함께 다시 읽는다.
 * - 주소가 아직 없으면(404 NOT_FOUND) 화면은 예전 보유 · 청약 화면으로 물러난다(isMissingRoute, api/queries/me.ts).
 *   목업 값으로 채우지 않는다.
 * - 읽기만 한다. 낙관적 갱신 없음.
 */

export const portfolioKeys = {
  all: ["me", "portfolio"] as const,
};

export function useMyPortfolio() {
  const live = useSession(hasLiveSession);
  return useQuery({
    queryKey: portfolioKeys.all,
    queryFn: ({ signal }) => api.get<Portfolio>("/me/portfolio", { signal }),
    enabled: live,
    // 판매율 · 체인 잔고에 따라 바뀌는 값 — 화면에 돌아올 때 새로
    staleTime: 10_000,
  });
}
