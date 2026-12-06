import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { hasLiveSession, useSession } from "../../stores/session";
import { api } from "../client";
import type { MarkNotificationsReadResponse, NotificationList } from "../types";

/*
 * 알림(2026-12-06 계약 — api.md 반영 전). 로그인한 투자자만(세션이 없으면 부르지 않는다).
 *   GET  /me/notifications?limit=20&before=<id>   → { items, unread, nextBefore }
 *   POST /me/notifications/read  { ids } | { all: true }  → { unread }
 *   GET  /me/stream(SSE)  ready{unread} · notification — features/notifications/realtime.ts 가 이 캐시에 넣는다.
 * - 안 읽은 수는 서버 값이다. 스트림이 끊겨도 이 조회(limit=1)만으로 맞는다(실시간은 덤).
 * - 키가 ["me", …] 아래라 로그아웃 · 401 때 내 정보와 함께 지워진다.
 */

export const NOTIFICATION_PAGE_SIZE = 20;

export const notificationKeys = {
  all: ["me", "notifications"] as const,
  unread: () => ["me", "notifications", "unread"] as const,
  list: () => ["me", "notifications", "list"] as const,
};

function useLoggedIn(): boolean {
  return useSession(hasLiveSession);
}

/** 머리말 종의 배지 — 안 읽은 수만 필요해서 한 건만 받는다 */
export function useUnreadCount() {
  const live = useLoggedIn();
  return useQuery({
    queryKey: notificationKeys.unread(),
    queryFn: async ({ signal }) =>
      (await api.get<NotificationList>("/me/notifications?limit=1", { signal })).unread,
    enabled: live,
  });
}

/** 알림 목록(더 보기 = before) */
export function useNotifications() {
  const live = useLoggedIn();
  const queryClient = useQueryClient();
  return useInfiniteQuery({
    queryKey: notificationKeys.list(),
    queryFn: async ({ pageParam, signal }) => {
      const before = pageParam ? `&before=${encodeURIComponent(pageParam)}` : "";
      const res = await api.get<NotificationList>(
        `/me/notifications?limit=${NOTIFICATION_PAGE_SIZE}${before}`,
        { signal },
      );
      // 첫 쪽의 안 읽은 수가 가장 새 값이다 — 종 배지도 맞춘다
      if (!pageParam) queryClient.setQueryData(notificationKeys.unread(), res.unread);
      return res;
    },
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.nextBefore ?? undefined,
    enabled: live,
  });
}

/**
 * 모두 읽음(알림 화면을 열 때). 안 읽은 수는 응답 값으로 바꾸고, 목록은 낡았다고만 표시한다 —
 * 지금 보는 화면은 연 때의 "안 읽음" 표시를 그대로 두고, 다음에 열 때 새로 읽는다.
 */
export function useMarkAllRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () =>
      api.post<MarkNotificationsReadResponse>("/me/notifications/read", { all: true }),
    onSuccess: (res) => queryClient.setQueryData(notificationKeys.unread(), res.unread),
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: notificationKeys.list(), refetchType: "none" }),
  });
}
