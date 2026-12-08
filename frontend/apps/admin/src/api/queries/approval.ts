import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError, api } from "../client";
import type {
  ApprovalRecordResponse,
  ApproveResponse,
  PublicEvent,
  SubmitAdsResponse,
} from "../types";
import { eventKeys } from "./events";

/*
 * ④ 광고 심사로 · ⑤ 승인 — docs/api.md §5.2(T11). 낙관적 갱신 없이 성공(또는 상태 충돌) 뒤 종목 조회를 모두 다시 읽는다.
 *   POST /events/{id}/ads/submit   신고서 작성 → 광고 심사(발행사 · 운영자 = Maker). 본문 없음
 *   POST /events/{id}/approve      광고 심사 → 승인(증권사 · 운영자 = Checker). 같은 사람이면 409 MAKER_CHECKER
 *   GET  /public/events/{code}     투자자 앱에 실리는 값(§5.1) — 승인 뒤 metrics 공시 확인용(로그인 없음)
 *   GET  /events/{id}/approval     승인 기록(§5.2.1) — 승인된 신고서 판 · 결재 역할 · 시각(신고서 내려받기 · 표지)
 */

export const approvalKeys = {
  // 종목 상세 아래 — 쓰기 뒤 eventKeys.all 무효화로 같이 다시 읽는다
  record: (id: string) => [...eventKeys.detail(id), "approval"] as const,
};

export const publicKeys = {
  event: (code: string) => ["public", "event", code.toUpperCase()] as const,
};

function useRefresh() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: eventKeys.all }),
      queryClient.invalidateQueries({ queryKey: ["public"] }),
    ]).then(() => undefined);
}

export function useSubmitAds(eventId: string) {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: () => api.post<SubmitAdsResponse>(`/events/${eventId}/ads/submit`),
    onSuccess: () => refresh(),
    onError: (e) => {
      if (e instanceof ApiError && e.status === 409) void refresh();
    },
  });
}

export function useApprove(eventId: string) {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: () => api.post<ApproveResponse>(`/events/${eventId}/approve`),
    onSuccess: () => refresh(),
    onError: (e) => {
      // MAKER_CHECKER 는 상태가 그대로라 다시 읽을 것이 없다. 그 밖의 409 는 화면이 낡았다는 뜻
      if (e instanceof ApiError && e.status === 409 && e.code !== "MAKER_CHECKER") void refresh();
    },
  });
}

/** 투자자 앱(공개 페이지)에 지금 실린 값 — 인증 머리를 붙이지 않는다 */
export function usePublicEvent(code: string | undefined) {
  return useQuery({
    queryKey: publicKeys.event(code ?? "-"),
    queryFn: ({ signal }) =>
      api.get<PublicEvent>(`/public/events/${encodeURIComponent(code ?? "")}`, {
        signal,
        auth: false,
      }),
    enabled: Boolean(code),
  });
}

/** 승인 기록(§5.2.1) — 승인 뒤 종목에서만 부른다(승인 전이면 서버도 approval null) */
export function useApprovalRecord(eventId: string | undefined, enabled: boolean) {
  const id = eventId ?? "-";
  return useQuery({
    queryKey: approvalKeys.record(id),
    queryFn: ({ signal }) => api.get<ApprovalRecordResponse>(`/events/${id}/approval`, { signal }),
    enabled: Boolean(eventId) && enabled,
  });
}
