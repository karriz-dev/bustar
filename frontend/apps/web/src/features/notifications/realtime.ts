import type { InfiniteData, QueryClient, QueryKey } from "@tanstack/react-query";
import { eventKeys } from "../../api/queries/events";
import { meKeys } from "../../api/queries/me";
import { notificationKeys } from "../../api/queries/notifications";
import { SeenIds, type SseMessage } from "../../api/sse";
import type { AppNotification, NotificationList, StreamReady } from "../../api/types";
import { isAppPath } from "../../lib/next";
import type { ArrivalItem } from "../../stores/arrivals";

/*
 * 투자자 실시간(GET /me/stream) 한 건을 화면의 서버 상태(TanStack Query 캐시)로 옮긴다. 업무 규칙은 없다 —
 * 서버가 준 알림을 넣고, 관련 조회를 다시 읽게 할 뿐이다(값을 짓지 않는다).
 *   ready         → 안 읽은 수 = 서버 값. 연결을 시작하기 전에 받은 내 정보 · 알림 목록은 다시 읽는다(끊긴 동안 놓친 변화).
 *   notification  → 같은 id 는 한 번만. 안 읽은 수 +1(ready 시각 뒤에 생긴 것만 — 다시 받은 옛 알림은 ready 수에 들어 있다),
 *                   목록 캐시 맨 앞에 넣기, 종류별 관련 조회 무효화(아래 표), 도착 토스트(새로 생긴 것만 · 띄워도 될 때만).
 *   bye · 그 밖   → 아무것도 안 함(다시 붙기는 api/stream.ts).
 */

type NotificationPages = InfiniteData<NotificationList, string | null>;

export interface RealtimeEffect {
  /** 다시 읽을 조회(앞부분 일치) */
  keys: QueryKey[];
  /** 세션의 계정(KYC 배지) 을 서버 값으로 다시 받는다 — GET /auth/me */
  refreshUser: boolean;
}

/** 내 계좌(D-35, api/queries/portfolio.ts 의 portfolioKeys.all) — 다른 작업과 맞물려 있어 키만 적는다 */
const PORTFOLIO_KEY = ["me", "portfolio"] as const;

/**
 * 종류 → 다시 읽을 조회(무효화 표, design.md 12.16 "화면 값 새로 고침").
 * | 종류                                         | 내 지갑(KYC · 보유 · 분배) | 내 청약 · 배정 | 내 계좌 | 그 종목(공개) | 계정(KYC 배지) |
 * | kyc.verified · kyc.rejected · kyc.revoked    | ✓                          |                |         |               | ✓              |
 * | wallet.ready                                 | ✓                          |                |         |               |                |
 * | subscription · allocation · distribution ·   | ✓                          | ✓              | ✓       | ✓(eventCode)  |                |
 * |   transfer · holding .* · 모르는 종류        |                            |                |         |               |                |
 * 종목 페이지의 청약하기 단추 · KYC 칸은 내 지갑 조회(GET /me/wallet)를 쓰므로 kyc.* 로 함께 바뀐다.
 */
export function invalidationFor(type: string, eventCode: string | null): RealtimeEffect {
  const wallet = meKeys.wallet();
  if (type.startsWith("kyc.")) return { keys: [wallet], refreshUser: true };
  if (type === "wallet.ready") return { keys: [wallet], refreshUser: false };
  const event: QueryKey[] = eventCode ? [eventKeys.detail(eventCode), eventKeys.list()] : [];
  return {
    keys: [wallet, meKeys.subscriptions(), PORTFOLIO_KEY, ...event],
    refreshUser: false,
  };
}

/* ---------- 받은 글 읽기(모양이 틀리면 버린다 — 화면이 깨지지 않게) ---------- */

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function parseJson(data: string): unknown {
  try {
    return JSON.parse(data);
  } catch {
    return undefined;
  }
}

const strOrNull = (v: unknown): string | null => (typeof v === "string" && v ? v : null);

export function parseNotification(data: string): AppNotification | null {
  const v = parseJson(data);
  if (!isRecord(v)) return null;
  const { id, type, title, body, createdAt } = v;
  if (typeof id !== "string" && typeof id !== "number") return null;
  if (typeof type !== "string" || typeof title !== "string") return null;
  return {
    id: String(id),
    type,
    title,
    body: typeof body === "string" ? body : "",
    eventCode: strOrNull(v.eventCode),
    link: strOrNull(v.link),
    data: isRecord(v.data) ? v.data : {},
    createdAt: typeof createdAt === "string" ? createdAt : "",
    readAt: strOrNull(v.readAt),
  };
}

export function parseReady(data: string): StreamReady | null {
  const v = parseJson(data);
  if (!isRecord(v) || typeof v.unread !== "number") return null;
  return { unread: v.unread, serverTime: typeof v.serverTime === "string" ? v.serverTime : "" };
}

/** 알림의 link → 앱에 있는 안쪽 경로만(바깥 주소 · //host · 앱에 없는 주소는 누를 수 없는 줄) */
export function appLink(link: string | null): string | null {
  return link && isAppPath(link) ? link : null;
}

/** 목록 캐시 맨 앞에 넣는다(이미 있으면 그대로) */
export function prependNotification(
  data: NotificationPages | undefined,
  n: AppNotification,
): NotificationPages | undefined {
  if (!data || data.pages.length === 0) return data;
  if (data.pages.some((p) => p.items.some((i) => i.id === n.id))) return data;
  const [first, ...rest] = data.pages;
  if (!first) return data;
  return { ...data, pages: [{ ...first, items: [n, ...first.items] }, ...rest] };
}

/** ready 수에 이미 들어간 알림인가(다시 붙을 때 서버가 다시 보낸 옛 알림) */
export function countedInReady(n: AppNotification, readyServerTime: string | null): boolean {
  if (!readyServerTime) return false;
  const created = Date.parse(n.createdAt);
  const ready = Date.parse(readyServerTime);
  if (Number.isNaN(created) || Number.isNaN(ready)) return false;
  return created <= ready;
}

/* ---------- 처리기 ---------- */

export interface InvestorRealtimeDeps {
  queryClient: QueryClient;
  /** 도착 토스트 하나(stores/arrivals) */
  arrive: (item: ArrivalItem) => void;
  /** 세션 계정을 서버 값으로(GET /auth/me) */
  refreshUser: () => Promise<void>;
  /**
   * 지금 도착 토스트를 띄워도 되나(design.md 12.16): 알림 화면에 있을 때 · 시트 · 확인 창이 열려 있을 때 ·
   * 앱이 뒤에 있을 때는 띄우지 않는다 — 그때는 종 배지만 는다.
   */
  canToast: () => boolean;
}

/** 알림 화면인가 — 도착 토스트를 띄우지도(여기) 그리지도(ArrivalHost) 않는 곳 */
export function isNotificationsPath(pathname: string): boolean {
  return pathname === "/notifications" || pathname.startsWith("/notifications/");
}

/** 브라우저에서의 canToast */
export function browserCanToast(): boolean {
  if (typeof document === "undefined") return false;
  if (document.hidden) return false;
  if (isNotificationsPath(window.location.pathname)) return false;
  return document.querySelector("dialog[open]") === null;
}

export function createInvestorRealtime(deps: InvestorRealtimeDeps) {
  const { queryClient } = deps;
  const seen = new SeenIds();
  let readyServerTime: string | null = null;
  let readyCount = 0;
  /** 이번 연결을 시작한 시각 — 그 뒤에 받은 조회는 이미 새 값이다 */
  let connectingSince = 0;

  const refreshUser = () => void deps.refreshUser().catch(() => undefined);

  function onReady(ready: StreamReady) {
    readyCount += 1;
    readyServerTime = ready.serverTime || null;
    queryClient.setQueryData(notificationKeys.unread(), ready.unread);
    const since = connectingSince;
    // 받는 중인 조회는 건드리지 않는다(끊고 다시 보내면 같은 요청이 두 번 · 끊긴 요청이 남는다 — 어차피 새 값이 온다)
    void queryClient.invalidateQueries({
      predicate: (q) =>
        q.queryKey[0] === "me" &&
        !(q.queryKey[1] === "notifications" && q.queryKey[2] === "unread") &&
        q.state.fetchStatus !== "fetching" &&
        q.state.dataUpdatedAt < since,
    });
    // 첫 연결의 계정은 방금 부팅(스플래시)이 확인했다 — 다시 붙을 때만
    if (readyCount > 1) refreshUser();
  }

  function onNotification(n: AppNotification) {
    if (!seen.add(n.id)) return;
    // 다시 붙을 때 서버가 다시 보낸 옛 알림은 ready 의 수에 들어 있고, 토스트도 띄우지 않는다(종 배지 · 목록만)
    const replayed = countedInReady(n, readyServerTime);
    if (n.readAt === null && !replayed) {
      queryClient.setQueryData<number>(notificationKeys.unread(), (old) => (old ?? 0) + 1);
    }
    queryClient.setQueryData<NotificationPages>(notificationKeys.list(), (old) =>
      prependNotification(old, n),
    );
    const effect = invalidationFor(n.type, n.eventCode);
    for (const key of effect.keys) void queryClient.invalidateQueries({ queryKey: key });
    if (effect.refreshUser) refreshUser();
    if (!replayed && n.readAt === null && deps.canToast()) {
      deps.arrive({ id: n.id, type: n.type, title: n.title, body: n.body, href: appLink(n.link) });
    }
  }

  return {
    /** LiveStream 의 "connecting" */
    connecting(at: number = Date.now()) {
      connectingSince = at;
    },
    handle(msg: SseMessage) {
      if (msg.event === "ready") {
        const r = parseReady(msg.data);
        if (r) onReady(r);
      } else if (msg.event === "notification") {
        const n = parseNotification(msg.data);
        if (n) onNotification(n);
      }
    },
    dispose() {
      seen.clear();
    },
  };
}
