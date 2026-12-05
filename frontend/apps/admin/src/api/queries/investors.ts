import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError, api } from "../client";
import type {
  DeliverResponse,
  KycCode,
  KycDecisionResponse,
  KycListResponse,
  SubscriptionBookResponse,
} from "../types";
import { eventKeys } from "./events";

/*
 * 투자자 M4 — 콘솔 쪽(docs/api.md §5.3.3 · §5.3.5).
 *   GET  /admin/kyc?status=…                  KYC 신청 목록(운영자 · 증권사)
 *   POST /admin/kyc/{userId}/approve          { limitWon? } — 지금 mint 가 있는 종목마다 허가 목록 + 잠김 풀기(devnet)
 *   POST /admin/kyc/{userId}/revoke           { freeze? }
 *   GET  /events/{id}/subscriptions           청약 장부
 *   POST /events/{id}/subscription/open       승인 → 청약 · 배정(시드 종목이면 A 52주)
 *   POST /events/{id}/allocation/request      배정 요청(Maker — 증권사 · 운영자)
 *   POST /events/{id}/allocation/approve      배정 확정(Checker — 운영자 · 신탁, 요청자와 같으면 409 MAKER_CHECKER)
 *   POST /events/{id}/allocation/deliver      배정분 전송(운영자, devnet — 줄마다 KYC + 전송, 끊기면 이어 한다)
 * - 수치(경쟁률 · 배정 · 환급)는 모두 서버 값. 화면은 계산하지 않는다.
 * - 쓰기 뒤에는 관련 조회를 다시 읽는다(낙관적 갱신 없음). 체인 쓰기는 응답을 못 받아도 서버가 끝까지 하므로 실패에도 다시 읽는다.
 * - 주소가 아직 없으면(404 NOT_FOUND — 백엔드 배포 전) 화면은 "서버 준비 중"으로 보인다. 목업 값을 지어내지 않는다.
 */

/** 주소 자체가 없다(백엔드가 아직 안 올림) — 종목 · 계정이 없는 것과 가른다 */
export function isMissingRoute(e: unknown): boolean {
  return e instanceof ApiError && e.status === 404 && (e.code === "NOT_FOUND" || !e.code);
}

export const investorKeys = {
  kyc: (status: KycCode | "all") => ["admin", "kyc", status] as const,
  kycAll: ["admin", "kyc"] as const,
  book: (eventId: string) => [...eventKeys.detail(eventId), "subscriptions"] as const,
};

export function useKycList(status: KycCode | "all") {
  return useQuery({
    queryKey: investorKeys.kyc(status),
    queryFn: ({ signal }) =>
      api.get<KycListResponse>(`/admin/kyc?status=${status}&page=1&pageSize=50`, { signal }),
  });
}

export type KycDecision =
  | { kind: "approve"; userId: string; limitWon?: number }
  | { kind: "revoke"; userId: string; freeze?: boolean };

export function useKycDecision() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (d: KycDecision) =>
      api.post<KycDecisionResponse>(
        `/admin/kyc/${encodeURIComponent(d.userId)}/${d.kind}`,
        d.kind === "approve"
          ? d.limitWon !== undefined
            ? { limitWon: d.limitWon }
            : undefined
          : d.freeze !== undefined
            ? { freeze: d.freeze }
            : undefined,
      ),
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: investorKeys.kycAll }),
        queryClient.invalidateQueries({ queryKey: eventKeys.all }),
      ]),
  });
}

export function useSubscriptionBook(eventId: string, enabled = true) {
  return useQuery({
    queryKey: investorKeys.book(eventId),
    queryFn: ({ signal }) =>
      api.get<SubscriptionBookResponse>(`/events/${eventId}/subscriptions?page=1&pageSize=50`, {
        signal,
      }),
    enabled,
  });
}

export type BookWrite = "subscription/open" | "allocation/request" | "allocation/approve";

/** 청약 열기 · 배정 요청 · 배정 승인 — 응답은 장부 꼴. 종목 상태도 바뀔 수 있어 종목 조회를 함께 다시 읽는다 */
export function useBookWrite(eventId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (w: BookWrite) => api.post<SubscriptionBookResponse>(`/events/${eventId}/${w}`),
    onSettled: () => queryClient.invalidateQueries({ queryKey: eventKeys.all }),
  });
}

export function useDeliver(eventId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api.post<DeliverResponse>(`/events/${eventId}/allocation/deliver`),
    onSettled: () => queryClient.invalidateQueries({ queryKey: eventKeys.all }),
  });
}
