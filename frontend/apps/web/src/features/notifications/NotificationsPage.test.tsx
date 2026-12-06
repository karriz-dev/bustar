import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AppNotification, NotificationList } from "../../api/types";
import { json, renderRoute, signIn, signOutAll, stubApi } from "../../test/helpers";
import { HeaderBell } from "./HeaderBell";
import { NotificationsPage } from "./NotificationsPage";

const today = new Date().toISOString();

const note = (id: string, over: Partial<AppNotification> = {}): AppNotification => ({
  id,
  type: "kyc.verified",
  title: `KYC 승인 ${id}`,
  body: "이제 청약하고 토큰을 받을 수 있습니다.",
  eventCode: null,
  link: "/wallet",
  data: {},
  createdAt: today,
  readAt: null,
  ...over,
});

type Call = { method: string; path: string; search: string; body: unknown };

/** /me/notifications 를 before 로 나눠 주는 가짜 서버 */
function fakeServer(pages: Record<string, NotificationList>, unreadAfterRead = 0) {
  const calls: Call[] = [];
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input), "http://localhost");
    const path = url.pathname.replace(/^\/api\/v1/, "");
    const method = init?.method ?? "GET";
    const body = init?.body ? JSON.parse(String(init.body)) : undefined;
    calls.push({ method, path, search: url.search, body });
    if (path === "/me/notifications" && method === "GET") {
      const before = url.searchParams.get("before") ?? "";
      const page = pages[before];
      if (!page)
        return json({ error: { code: "NOT_FOUND", message: "없음", requestId: "r" } }, 404);
      return json(page);
    }
    if (path === "/me/notifications/read" && method === "POST") {
      return json({ unread: unreadAfterRead });
    }
    return json({ error: { code: "NOT_FOUND", message: "없음", requestId: "r" } }, 404);
  });
  vi.stubGlobal("fetch", fetchMock);
  return calls;
}

describe("알림 화면 /notifications", () => {
  beforeEach(() => signIn());
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    signOutAll();
  });

  it("목록 · 열면 모두 읽음 · 안 읽음 모양은 떠날 때까지 · 더 보기(before)", async () => {
    const calls = fakeServer({
      "": {
        items: [
          note("3"),
          note("2", { readAt: today, link: null, title: "지갑 준비 완료", type: "wallet.ready" }),
        ],
        unread: 1,
        nextBefore: "2",
      },
      "2": { items: [note("1", { readAt: today, title: "옛 알림" })], unread: 1, nextBefore: null },
    });
    renderRoute("/notifications", "/notifications", NotificationsPage);

    expect(await screen.findByText("KYC 승인 3")).toBeTruthy();
    expect(screen.getByRole("heading", { level: 2, name: "오늘" })).toBeTruthy();
    // 열면 모두 읽음
    await waitFor(() =>
      expect(calls.some((c) => c.method === "POST" && c.path === "/me/notifications/read")).toBe(
        true,
      ),
    );
    expect(calls.find((c) => c.method === "POST")?.body).toEqual({ all: true });
    // 읽음 처리 뒤에도 이번 방문에서는 안 읽음 모양 그대로, 누르면 link 로
    const unreadRow = screen.getByRole("link", { name: /읽지 않음.*KYC 승인 3/ });
    expect(unreadRow.getAttribute("href")).toBe("/wallet");
    // link 가 없는 알림은 누를 수 없는 줄
    expect(screen.queryByRole("link", { name: /지갑 준비 완료/ })).toBeNull();
    expect(screen.getByText("지갑 준비 완료")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "이전 알림 더 보기" }));
    expect(await screen.findByText("옛 알림")).toBeTruthy();
    expect(calls.some((c) => c.path === "/me/notifications" && c.search.includes("before=2"))).toBe(
      true,
    );
    expect(screen.queryByRole("button", { name: "이전 알림 더 보기" })).toBeNull();
  });

  it("빈 상태", async () => {
    fakeServer({ "": { items: [], unread: 0, nextBefore: null } });
    renderRoute("/notifications", "/notifications", NotificationsPage);
    expect(await screen.findByText("아직 알림이 없습니다")).toBeTruthy();
  });

  it("오류 → 다시 시도", async () => {
    stubApi({
      "/me/notifications": () =>
        json({ error: { code: "INTERNAL", message: "서버 오류", requestId: "r" } }, 500),
    });
    renderRoute("/notifications", "/notifications", NotificationsPage);
    expect(
      await screen.findByText("알림을 불러오지 못했습니다", {}, { timeout: 3000 }),
    ).toBeTruthy();
    expect(screen.getByRole("button", { name: "다시 시도" })).toBeTruthy();
  });
});

describe("머리말 알림 종", () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    signOutAll();
  });

  it("안 읽은 수를 배지 · 이름으로, 누르면 /notifications", async () => {
    signIn();
    stubApi({
      "/me/notifications": () => json({ items: [note("9")], unread: 3, nextBefore: "9" }),
    });
    renderRoute("/", "/", HeaderBell);
    const bell = await screen.findByRole("link", { name: "알림, 안 읽은 알림 3개" });
    expect(bell.getAttribute("href")).toBe("/notifications");
  });

  it("로그인 전에는 그리지 않는다", () => {
    signOutAll();
    const fetchMock = stubApi({});
    renderRoute("/", "/", HeaderBell);
    expect(screen.queryByRole("link", { name: /알림/ })).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
