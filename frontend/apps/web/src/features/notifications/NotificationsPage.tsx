import {
  Alert,
  AppHeader,
  Button,
  EmptyState,
  NotificationGroup,
  NotificationItem,
  notificationTone,
  Skeleton,
  Spinner,
} from "@bustar/ui";
import { Bell } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { isMissingRoute } from "../../api/queries/me";
import { useMarkAllRead, useNotifications, useUnreadCount } from "../../api/queries/notifications";
import type { AppNotification } from "../../api/types";
import { kstDayKey, notificationDayLabel, notificationTimeLabel } from "../../lib/datetime";
import { ServerPending } from "../auth/ServerPending";
import { NoticeFooter } from "../shell/NoticeFooter";
import { appLink } from "./realtime";

/*
 * 알림 화면 /notifications(design.md 12.16) — 로그인 필요, 하단 탭 없음. 머리말 뒤로 + "알림".
 * - 열면 모두 읽음(POST /me/notifications/read {all}) → 종 배지 0. 이번에 열었을 때 안 읽었던 줄은 화면을 떠날 때까지
 *   안 읽음 모양 그대로. 이 화면에 있는 동안 새 알림이 오면 맨 위에 안 읽음 모양으로 들어오고 바로 읽음 처리(토스트 없음).
 * - 날짜 묶음(오늘 · 어제 · 12.04(목)), 새것이 위. 누르면 알림 link(앱 안 주소일 때만).
 * - 제목 · 본문은 서버 글 그대로(8.6). 더 있으면 "이전 알림 더 보기"(before).
 */

function useBack() {
  const navigate = useNavigate();
  return () => {
    const idx = (window.history.state as { idx?: number } | null)?.idx ?? 0;
    if (idx > 0) navigate(-1);
    else navigate("/", { replace: true });
  };
}

/** 열면 모두 읽음 + 이 화면에 있는 동안 새 알림이 오면 또 읽음(같은 수로는 한 번만 — 실패해도 되풀이하지 않는다) */
function useReadWhileOpen(loaded: boolean) {
  const unread = useUnreadCount();
  const { mutate } = useMarkAllRead();
  const count = unread.data ?? 0;
  const tried = useRef<number | null>(null);
  useEffect(() => {
    if (!loaded || count === 0) {
      tried.current = null;
      return;
    }
    if (tried.current === count) return;
    tried.current = count;
    mutate();
  }, [loaded, count, mutate]);
}

function SkeletonRows() {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setSlow(true), 3_000);
    return () => clearTimeout(t);
  }, []);
  return (
    <div className="flex flex-col" aria-busy="true">
      {[0, 1, 2].map((i) => (
        <div key={i} className="flex items-start gap-3 px-4 py-3">
          <Skeleton className="size-9 rounded-full" />
          <div className="flex flex-1 flex-col gap-2 pt-1">
            <Skeleton className="h-4 w-2/5" />
            <Skeleton className="h-3.5 w-4/5" />
          </div>
        </div>
      ))}
      {slow && <Spinner label="알림을 불러오는 중" className="px-4 py-2" />}
    </div>
  );
}

/** 새것이 위인 목록 → 같은 날끼리 묶음 */
function groupByDay(items: AppNotification[]): { key: string; items: AppNotification[] }[] {
  const groups: { key: string; items: AppNotification[] }[] = [];
  for (const n of items) {
    const key = kstDayKey(n.createdAt);
    const last = groups.at(-1);
    if (last && last.key === key) last.items.push(n);
    else groups.push({ key, items: [n] });
  }
  return groups;
}

export function NotificationsPage() {
  const back = useBack();
  const list = useNotifications();
  useReadWhileOpen(list.isSuccess);

  // 이번 방문에서 한 번이라도 안 읽음이었던 줄 — 읽음 처리 뒤에도 떠날 때까지 안 읽음 모양
  const wasUnread = useRef(new Set<string>());
  const items = list.data?.pages.flatMap((p) => p.items) ?? [];
  for (const n of items) if (n.readAt === null) wasUnread.current.add(n.id);
  const now = new Date();

  return (
    <div className="mx-auto flex min-h-dvh max-w-app flex-col bg-bg">
      <AppHeader title="알림" onBack={back} />
      <main className="flex flex-1 flex-col pb-6">
        {list.isPending ? (
          <SkeletonRows />
        ) : list.isError ? (
          isMissingRoute(list.error) ? (
            <ServerPending what="알림" />
          ) : (
            <div className="flex flex-col gap-3 p-4">
              <Alert variant="danger" title="알림을 불러오지 못했습니다" live>
                <p>잠시 뒤 다시 시도해 주세요.</p>
              </Alert>
              <Button variant="secondary" onClick={() => void list.refetch()}>
                다시 시도
              </Button>
            </div>
          )
        ) : items.length === 0 ? (
          <EmptyState
            icon={<Bell />}
            title="아직 알림이 없습니다"
            description="KYC 승인 · 배정 · 토큰 도착 · 분배 소식이 오면 여기에 쌓입니다."
          />
        ) : (
          <>
            {groupByDay(items).map((g) => (
              <NotificationGroup
                key={g.key}
                label={notificationDayLabel(g.items[0]?.createdAt ?? "", now)}
              >
                {g.items.map((n) => {
                  const { tone, icon } = notificationTone(n.type);
                  const href = appLink(n.link);
                  return (
                    <NotificationItem
                      key={n.id}
                      tone={tone}
                      icon={icon}
                      title={n.title}
                      body={n.body}
                      time={notificationTimeLabel(n.createdAt, now)}
                      unread={wasUnread.current.has(n.id)}
                      {...(href ? { href } : {})}
                    />
                  );
                })}
              </NotificationGroup>
            ))}
            {list.hasNextPage && (
              <div className="px-4 pt-4">
                <Button
                  variant="secondary"
                  block
                  loading={list.isFetchingNextPage}
                  onClick={() => void list.fetchNextPage()}
                >
                  이전 알림 더 보기
                </Button>
              </div>
            )}
            {list.isFetchNextPageError && (
              <p role="alert" className="m-0 px-4 pt-2 text-sm text-danger">
                이전 알림을 불러오지 못했습니다. 잠시 뒤 다시 눌러 주세요.
              </p>
            )}
          </>
        )}
      </main>
      <NoticeFooter />
    </div>
  );
}
