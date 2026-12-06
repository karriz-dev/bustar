import { type InfiniteData, QueryClient } from "@tanstack/react-query";
import { describe, expect, it, vi } from "vitest";
import type { SseMessage } from "../../api/sse";
import type { AppNotification, NotificationList } from "../../api/types";
import {
  appLink,
  countedInReady,
  createInvestorRealtime,
  invalidationFor,
  parseNotification,
  prependNotification,
} from "./realtime";

const note = (over: Partial<AppNotification> = {}): AppNotification => ({
  id: "101",
  type: "kyc.revoked",
  title: "KYC 철회",
  body: "허가 목록에서 빠져 다시 승인될 때까지 토큰을 보내거나 받을 수 없습니다.",
  eventCode: null,
  link: "/wallet",
  data: {},
  createdAt: "2026-12-06T10:00:05Z",
  readAt: null,
  ...over,
});

const msg = (event: string, data: unknown, id?: string): SseMessage => ({
  event,
  data: JSON.stringify(data),
  lastEventId: id ?? "",
  hasId: id !== undefined,
});

describe("무효화 표(종류 → 다시 읽을 조회)", () => {
  it("kyc.* → 내 지갑 + 계정", () => {
    for (const t of ["kyc.verified", "kyc.rejected", "kyc.revoked"]) {
      expect(invalidationFor(t, null)).toEqual({ keys: [["me", "wallet"]], refreshUser: true });
    }
  });
  it("wallet.ready → 내 지갑", () => {
    expect(invalidationFor("wallet.ready", null)).toEqual({
      keys: [["me", "wallet"]],
      refreshUser: false,
    });
  });
  it("배정 · 전송 · 분배 · 소각 → 지갑 · 청약 · 계좌 · 그 종목", () => {
    for (const t of [
      "subscription.allocated",
      "allocation.delivered",
      "distribution.paid",
      "transfer.received",
      "holding.burned",
    ]) {
      expect(invalidationFor(t, "WAVE-27").keys).toEqual([
        ["me", "wallet"],
        ["me", "subscriptions"],
        ["me", "portfolio"],
        ["public-events", "detail", "WAVE-27"],
        ["public-events", "list"],
      ]);
    }
    expect(invalidationFor("holding.burned", null).keys).toHaveLength(3);
  });
});

describe("받은 글 · 링크", () => {
  it("모양이 틀린 알림은 버린다 · 숫자 id 는 글로", () => {
    expect(parseNotification("{")).toBeNull();
    expect(parseNotification('{"id":"1"}')).toBeNull();
    expect(parseNotification(JSON.stringify({ ...note(), id: 7 }))?.id).toBe("7");
  });
  it("link 는 앱에 있는 주소만", () => {
    expect(appLink("/wallet")).toBe("/wallet");
    expect(appLink("/portfolio?tab=subscriptions")).toBe("/portfolio?tab=subscriptions");
    expect(appLink("/events/WAVE-27")).toBe("/events/WAVE-27");
    expect(appLink("https://evil.example")).toBeNull();
    expect(appLink("//evil.example")).toBeNull();
    expect(appLink("/admin/kyc")).toBeNull();
    expect(appLink(null)).toBeNull();
  });
  it("ready 시각 이전에 생긴 알림은 ready 수에 들어 있다", () => {
    expect(
      countedInReady(note({ createdAt: "2026-12-06T10:00:00Z" }), "2026-12-06T10:00:01Z"),
    ).toBe(true);
    expect(
      countedInReady(note({ createdAt: "2026-12-06T10:00:02Z" }), "2026-12-06T10:00:01Z"),
    ).toBe(false);
    expect(countedInReady(note(), null)).toBe(false);
  });
  it("목록 캐시 맨 앞에 넣고, 이미 있으면 그대로", () => {
    const data: InfiniteData<NotificationList, string | null> = {
      pages: [{ items: [note({ id: "1" })], unread: 1, nextBefore: "1" }],
      pageParams: [null],
    };
    const next = prependNotification(data, note({ id: "2" }));
    expect(next?.pages[0]?.items.map((i) => i.id)).toEqual(["2", "1"]);
    expect(prependNotification(next, note({ id: "1" }))).toBe(next);
    expect(prependNotification(undefined, note())).toBeUndefined();
  });
});

function setup(canToast = true) {
  const queryClient = new QueryClient();
  const arrive = vi.fn();
  const refreshUser = vi.fn(async () => undefined);
  const rt = createInvestorRealtime({ queryClient, arrive, refreshUser, canToast: () => canToast });
  const unread = () => queryClient.getQueryData<number>(["me", "notifications", "unread"]);
  const stale = (key: unknown[]) =>
    queryClient.getQueryCache().find({ queryKey: key, exact: true })?.state.isInvalidated;
  return { queryClient, arrive, refreshUser, rt, unread, stale };
}

describe("createInvestorRealtime", () => {
  it("ready → 안 읽은 수 = 서버 값, notification → +1 · 토스트 · 지갑 무효화 · 계정 새로", () => {
    const t = setup();
    t.queryClient.setQueryData(["me", "wallet"], { x: 1 });
    t.rt.handle(msg("ready", { unread: 2, serverTime: "2026-12-06T10:00:00Z" }));
    expect(t.unread()).toBe(2);
    t.rt.handle(msg("notification", note(), "101"));
    expect(t.unread()).toBe(3);
    expect(t.stale(["me", "wallet"])).toBe(true);
    expect(t.refreshUser).toHaveBeenCalledTimes(1);
    expect(t.arrive).toHaveBeenCalledWith({
      id: "101",
      type: "kyc.revoked",
      title: "KYC 철회",
      body: note().body,
      href: "/wallet",
    });
  });

  it("같은 id 는 한 번만", () => {
    const t = setup();
    t.rt.handle(msg("ready", { unread: 0, serverTime: "2026-12-06T10:00:00Z" }));
    t.rt.handle(msg("notification", note(), "101"));
    t.rt.handle(msg("notification", note(), "101"));
    expect(t.unread()).toBe(1);
    expect(t.arrive).toHaveBeenCalledTimes(1);
  });

  it("다시 붙을 때 다시 받은 옛 알림은 수를 늘리지 않고 토스트도 없다(종 배지 · 목록만)", () => {
    const t = setup();
    t.rt.handle(msg("ready", { unread: 1, serverTime: "2026-12-06T10:00:10Z" }));
    t.rt.handle(msg("notification", note({ createdAt: "2026-12-06T10:00:05Z" }), "101"));
    expect(t.unread()).toBe(1);
    expect(t.arrive).not.toHaveBeenCalled();
  });

  it("띄우면 안 될 때(알림 화면 · 시트 · 뒤에 있음)는 토스트 없이 수만", () => {
    const t = setup(false);
    t.rt.handle(msg("ready", { unread: 0, serverTime: "2026-12-06T10:00:00Z" }));
    t.rt.handle(msg("notification", note(), "101"));
    expect(t.unread()).toBe(1);
    expect(t.arrive).not.toHaveBeenCalled();
  });

  it("배정 알림 → 청약 · 계좌 · 그 종목도 다시 읽는다, 계정은 그대로", () => {
    const t = setup();
    for (const k of [
      ["me", "subscriptions"],
      ["me", "portfolio"],
      ["public-events", "detail", "WAVE-27"],
      ["me", "share-links"],
    ]) {
      t.queryClient.setQueryData(k, { x: 1 });
    }
    t.rt.handle(msg("ready", { unread: 0, serverTime: "2026-12-06T10:00:00Z" }));
    t.rt.handle(
      msg(
        "notification",
        note({ id: "5", type: "subscription.allocated", eventCode: "WAVE-27", link: "/portfolio" }),
        "5",
      ),
    );
    expect(t.stale(["me", "subscriptions"])).toBe(true);
    expect(t.stale(["me", "portfolio"])).toBe(true);
    expect(t.stale(["public-events", "detail", "WAVE-27"])).toBe(true);
    expect(t.stale(["me", "share-links"])).toBe(false);
    expect(t.refreshUser).not.toHaveBeenCalled();
  });

  it("ready 는 연결을 시작하기 전에 받은 내 정보만 다시 읽고, 다시 붙을 때만 계정을 새로", () => {
    vi.useFakeTimers();
    try {
      const t = setup();
      t.queryClient.setQueryData(["me", "wallet"], { x: 1 });
      t.rt.connecting(Date.now() - 1);
      t.rt.handle(msg("ready", { unread: 0, serverTime: "" }));
      expect(t.stale(["me", "wallet"])).toBe(false);
      expect(t.refreshUser).not.toHaveBeenCalled();
      vi.advanceTimersByTime(10);
      t.rt.connecting(Date.now());
      t.rt.handle(msg("ready", { unread: 4, serverTime: "" }));
      expect(t.stale(["me", "wallet"])).toBe(true);
      expect(t.unread()).toBe(4);
      expect(t.refreshUser).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });
});
