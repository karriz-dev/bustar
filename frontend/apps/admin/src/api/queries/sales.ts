import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError, api } from "../client";
import type {
  CloseResponse,
  DistributeResponse,
  SalesBatchResponse,
  SalesResponse,
  SettlementResponse,
  SettleResponse,
} from "../types";
import { eventKeys } from "./events";

/*
 * S8 매출 연동 · 판매율 공시(docs/api.md §5.6), S9 정산 · 분배 · 소각(§5.7).
 * 판매율 · 구간 · 정산 금액 · 1주당 배분액은 모두 서버 값이다(화면은 다시 계산하지 않는다).
 *   GET  /events/{id}/sales          원장 · 판매율(가상 예매 데이터 · 모의 연동)
 *   POST /events/{id}/sales/batch    가상 판매 배치(운영자) { batches?: 1~4 }
 *   GET  /events/{id}/settlement     정산 · 분배 · 소각 기록(정산 전 404 SETTLEMENT_NOT_FOUND → null)
 *   POST /events/{id}/settle         운영 → 정산 = 정산 확정(신탁 Checker, 발행인(SPC) 요청 뒤 — D-49 §0.15.4. 플랫폼 운영자 403)
 *   POST /events/{id}/distribute     정산 → 분배(devnet, vKRW) { replayScene?: "distribution" }
 *   POST /events/{id}/close          분배 → 소각 · 종료 { replayScene?: "burn" }
 * 쓰기 뒤에는 종목 · 공개 종목 조회를 모두 다시 읽는다(낙관적 갱신 없음). 체인 쓰기는 자동 재시도하지 않는다.
 */

export const salesKeys = {
  sales: (id: string) => [...eventKeys.detail(id), "sales"] as const,
  settlement: (id: string) => [...eventKeys.detail(id), "settlement"] as const,
};

function useRefreshAll() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: eventKeys.all }),
      queryClient.invalidateQueries({ queryKey: ["public"] }),
    ]).then(() => undefined);
}

export function useSales(eventId: string, enabled = true) {
  return useQuery({
    queryKey: salesKeys.sales(eventId),
    queryFn: ({ signal }) => api.get<SalesResponse>(`/events/${eventId}/sales`, { signal }),
    enabled,
  });
}

export function useSalesBatch(eventId: string) {
  const refresh = useRefreshAll();
  return useMutation({
    mutationFn: (batches: number) =>
      api.post<SalesBatchResponse>(`/events/${eventId}/sales/batch`, { batches }),
    onSettled: () => refresh(),
  });
}

export function useSettlement(eventId: string, enabled = true) {
  return useQuery({
    queryKey: salesKeys.settlement(eventId),
    queryFn: async ({ signal }) => {
      try {
        return await api.get<SettlementResponse>(`/events/${eventId}/settlement`, { signal });
      } catch (e) {
        if (e instanceof ApiError && e.code === "SETTLEMENT_NOT_FOUND") return null;
        throw e;
      }
    },
    enabled,
  });
}

export function useSettle(eventId: string) {
  const refresh = useRefreshAll();
  return useMutation({
    mutationFn: () => api.post<SettleResponse>(`/events/${eventId}/settle`),
    onSettled: () => refresh(),
  });
}

export function useDistribute(eventId: string) {
  const refresh = useRefreshAll();
  return useMutation({
    mutationFn: (replay: boolean) =>
      api.post<DistributeResponse>(
        `/events/${eventId}/distribute`,
        replay ? { replayScene: "distribution" } : undefined,
      ),
    onSettled: () => refresh(),
  });
}

export function useCloseEvent(eventId: string) {
  const refresh = useRefreshAll();
  return useMutation({
    mutationFn: (replay: boolean) =>
      api.post<CloseResponse>(
        `/events/${eventId}/close`,
        replay ? { replayScene: "burn" } : undefined,
      ),
    onSettled: () => refresh(),
  });
}
