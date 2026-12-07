import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../client";
import type { DrawdownWriteResponse, SettlementRequestResponse, TrustResponse } from "../types";
import { eventKeys } from "./events";

/*
 * 신탁 · SPC(D-49, docs/api.md §0.15). 신탁 계좌 · 계좌부는 모의, 주체는 모두 가상.
 *   GET  /events/{id}/trust                         신탁 원장(줄마다 뒤 잔액) · 인출 M1~M4 · 정산 요청 · 대사 5개(콘솔 역할)
 *   POST /events/{id}/drawdowns                     사업비 인출 요청(발행인(SPC) = Maker) { milestone, evidence[] — 그 마일스톤 키 전부 }
 *   POST /events/{id}/drawdowns/{milestone}/approve 인출 승인(신탁 = Checker)
 *   POST /events/{id}/settlement/request            정산 요청(발행인(SPC) = Maker) — 확정은 POST /settle(신탁, queries/sales.ts)
 * 잔액 · 합계 · 누적은 모두 서버 값(화면은 더하지 않는다). 쓰기 뒤에는 종목 · 공개 종목 조회를 모두 다시 읽는다(낙관적 갱신 없음).
 */

export const trustKeys = {
  trust: (id: string) => [...eventKeys.detail(id), "trust"] as const,
};

function useRefreshAll() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: eventKeys.all }),
      queryClient.invalidateQueries({ queryKey: ["public"] }),
    ]).then(() => undefined);
}

export function useTrust(eventId: string, enabled = true) {
  return useQuery({
    queryKey: trustKeys.trust(eventId),
    queryFn: ({ signal }) => api.get<TrustResponse>(`/events/${eventId}/trust`, { signal }),
    enabled,
  });
}

export function useRequestDrawdown(eventId: string) {
  const refresh = useRefreshAll();
  return useMutation({
    mutationFn: (body: { milestone: string; evidence: string[] }) =>
      api.post<DrawdownWriteResponse>(`/events/${eventId}/drawdowns`, body),
    onSettled: () => refresh(),
  });
}

export function useApproveDrawdown(eventId: string) {
  const refresh = useRefreshAll();
  return useMutation({
    mutationFn: (milestone: string) =>
      api.post<DrawdownWriteResponse>(
        `/events/${eventId}/drawdowns/${encodeURIComponent(milestone)}/approve`,
      ),
    onSettled: () => refresh(),
  });
}

export function useRequestSettlement(eventId: string) {
  const refresh = useRefreshAll();
  return useMutation({
    mutationFn: () => api.post<SettlementRequestResponse>(`/events/${eventId}/settlement/request`),
    onSettled: () => refresh(),
  });
}
