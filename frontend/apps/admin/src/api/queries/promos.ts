import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError, api } from "../client";
import type {
  PromoCreateRequest,
  PromoCreateResponse,
  PromoListResponse,
  PromoReviewRequest,
} from "../types";
import { eventKeys } from "./events";

/*
 * ④ 홍보 문구 3분류(S4, T10) — docs/api.md §5.5. 분류는 규칙이 바닥을 정하고 STAR Agent 는 올리기만 한다.
 * 사람(증권사 · 운영자)이 ⑤ 승인으로 확정한다 — 그 전까지 화면은 "AI 초안".
 *   GET  /events/{id}/promos          문구 · 마지막 심사 결과(LLM 없음)
 *   POST /events/{id}/promos/review   심사(본문 없으면 미심사 문구 모두) — LLM 을 부를 수 있다
 *   POST /events/{id}/promos          즉석 문구 더하고 바로 분류 — LLM 을 부를 수 있다
 * 429 AI_LIMIT_REACHED 의 대체 응답(details.fallback)은 그 주소의 200 꼴이라 결과로 읽는다(§1.5).
 */

export const promoKeys = {
  list: (id: string) => [...eventKeys.detail(id), "promos"] as const,
};

function limitFallback<T>(e: unknown): T | undefined {
  if (!(e instanceof ApiError) || e.code !== "AI_LIMIT_REACHED") return undefined;
  const fb = e.details?.fallback;
  return fb && typeof fb === "object" ? (fb as T) : undefined;
}

export function usePromos(eventId: string) {
  return useQuery({
    queryKey: promoKeys.list(eventId),
    queryFn: ({ signal }) => api.get<PromoListResponse>(`/events/${eventId}/promos`, { signal }),
  });
}

export function useReviewPromos(eventId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: PromoReviewRequest) => {
      try {
        return await api.post<PromoListResponse>(
          `/events/${eventId}/promos/review`,
          body.codes ? body : undefined,
        );
      } catch (e) {
        const fb = limitFallback<PromoListResponse>(e);
        if (fb) return fb;
        throw e;
      }
    },
    onSuccess: (res) => {
      queryClient.setQueryData(promoKeys.list(eventId), res);
      void queryClient.invalidateQueries({ queryKey: eventKeys.detail(eventId), exact: true });
    },
  });
}

export function useCreatePromo(eventId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: PromoCreateRequest) => {
      try {
        return await api.post<PromoCreateResponse>(`/events/${eventId}/promos`, body);
      } catch (e) {
        const fb = limitFallback<PromoCreateResponse>(e);
        if (fb) return fb;
        throw e;
      }
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: promoKeys.list(eventId) }),
  });
}
