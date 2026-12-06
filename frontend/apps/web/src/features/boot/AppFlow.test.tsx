import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { configureApi } from "../../api/client";
import type { User } from "../../api/types";
import { routes } from "../../routes";
import { useSession } from "../../stores/session";
import { investorA, json, signIn, signOutAll, stubApi } from "../../test/helpers";
import { BootSplash } from "./BootSplash";
import { configureBootTiming, resetBoot, startBoot, useBoot } from "./boot";

/*
 * 앱 흐름(스플래시 → 로그인 관문 → 화면)을 실제 라우트 표(routes.tsx)로 본다.
 * 부팅 · 관문 · next 처리 · 공유 링크 공개 · 로그아웃.
 */

const investors: User[] = [investorA];
const loginOk = () =>
  json({
    accessToken: "new-token",
    tokenType: "Bearer",
    expiresAt: new Date(Date.now() + 3600_000).toISOString(),
    user: investorA,
  });
const baseApi = {
  "/public/config": () => json({ demo: true, google: { enabled: false } }),
  "/auth/demo-accounts": () => json({ demo: true, accounts: investors }),
};

function renderApp(path: string) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  const ready = new Promise<void>((resolve) => {
    if (router.state.initialized) resolve();
    else
      router.subscribe((s) => {
        if (s.initialized) resolve();
      });
  });
  startBoot(client, { waitFor: ready });
  const view = render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
      <BootSplash />
    </QueryClientProvider>,
  );
  const where = () => router.state.location.pathname + router.state.location.search;
  return { ...view, router, where };
}

async function booted() {
  await waitFor(() => expect(useBoot.getState().phase).toBe("ready"));
}

beforeEach(() => {
  configureBootTiming({ minMs: 0, fadeMs: 0 });
  configureApi({ getToken: () => useSession.getState().token });
  resetBoot();
  signOutAll();
  sessionStorage.clear();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  configureApi({});
});

describe("부팅(스플래시)", () => {
  it("설정 · 세션 확인이 끝나기 전에는 화면을 그리지 않고, 최소 시간을 지킨 뒤 걷힌다", async () => {
    configureBootTiming({ minMs: 200 });
    const fetchMock = stubApi(baseApi);
    const { where } = renderApp("/login");
    await new Promise((r) => setTimeout(r, 60));
    expect(useBoot.getState().phase).toBe("booting");
    expect(screen.queryByRole("button", { name: /데모 투자자 A/ })).toBeNull();
    expect(fetchMock.mock.calls.some(([u]) => String(u).endsWith("/public/config"))).toBe(true);
    await booted();
    expect(await screen.findByRole("button", { name: /데모 투자자 A/ })).toBeTruthy();
    expect(where()).toBe("/login");
  });

  it("서버에 못 닿으면 오류 + 다시 시도, 다시 시도가 되면 화면으로", async () => {
    let down = true;
    stubApi({
      ...baseApi,
      "/public/config": () =>
        down
          ? json({ error: { code: "DB_UNAVAILABLE", message: "잠시 뒤", requestId: "r" } }, 503)
          : json({ demo: true, google: { enabled: false } }),
    });
    renderApp("/");
    await waitFor(() => expect(useBoot.getState().phase).toBe("error"));
    expect(screen.queryByRole("button", { name: /데모 투자자 A/ })).toBeNull();
    down = false;
    fireEvent.click(await screen.findByRole("button", { name: /다시 시도/ }));
    await booted();
    expect(await screen.findByRole("button", { name: /데모 투자자 A/ })).toBeTruthy();
  });

  it("남은 세션은 GET /auth/me 로 확인하고(살아 있으면) 같은 화면을 연다", async () => {
    signIn();
    const fetchMock = stubApi({
      ...baseApi,
      "/auth/me": () =>
        json({
          user: { ...investorA, displayName: "서버가 준 이름" },
          expiresAt: "2099-01-01T00:00:00Z",
        }),
    });
    const { where } = renderApp("/wallet");
    await booted();
    const me = (fetchMock.mock.calls as unknown as [string, RequestInit][]).find(([u]) =>
      u.endsWith("/auth/me"),
    );
    expect(new Headers(me?.[1].headers).get("Authorization")).toBe("Bearer test-token");
    expect(useSession.getState().user?.displayName).toBe("서버가 준 이름");
    expect(where()).toBe("/wallet");
  });

  it("남은 세션이 끝났으면(401) 지우고 로그인으로 — next 에 원래 주소", async () => {
    signIn();
    stubApi({
      ...baseApi,
      "/auth/me": () =>
        json({ error: { code: "SESSION_EXPIRED", message: "만료", requestId: "r" } }, 401),
    });
    const { where } = renderApp("/portfolio");
    await booted();
    await waitFor(() => expect(where()).toBe("/login?next=%2Fportfolio"));
    expect(useSession.getState().token).toBeNull();
  });
});

describe("로그인 관문 · next", () => {
  it("로그아웃 상태 / → /login(replace) → 데모 투자자 A → 홈(replace, 뒤로 가기에 로그인이 없음)", async () => {
    stubApi({ ...baseApi, "/auth/login": loginOk });
    const { router, where } = renderApp("/");
    await booted();
    await waitFor(() => expect(where()).toBe("/login"));
    expect(router.state.historyAction).toBe("REPLACE");
    fireEvent.click(await screen.findByRole("button", { name: /데모 투자자 A/ }));
    await waitFor(() => expect(where()).toBe("/"));
    expect(router.state.historyAction).toBe("REPLACE");
    expect(useSession.getState().token).toBe("new-token");
    // 메모리 history 에 한 칸만 — 로그인 화면이 남지 않았다
    await act(() => router.navigate(-1));
    expect(where()).toBe("/");
  });

  it("깊은 주소 /wallet → /login?next=%2Fwallet → 로그인 → /wallet", async () => {
    stubApi({ ...baseApi, "/auth/login": loginOk });
    const { where } = renderApp("/wallet");
    await booted();
    await waitFor(() => expect(where()).toBe("/login?next=%2Fwallet"));
    fireEvent.click(await screen.findByRole("button", { name: /데모 투자자 A/ }));
    await waitFor(() => expect(where()).toBe("/wallet"));
  });

  it("로그인된 채 /login?next=/portfolio 에 오면 바로 next 로", async () => {
    signIn();
    stubApi({
      ...baseApi,
      "/auth/me": () => json({ user: investorA, expiresAt: "2099-01-01T00:00:00Z" }),
    });
    const { where } = renderApp("/login?next=%2Fportfolio");
    await booted();
    await waitFor(() => expect(where()).toBe("/portfolio"));
  });

  it("바깥 주소 next 는 버리고 홈으로", async () => {
    stubApi({ ...baseApi, "/auth/login": loginOk });
    const { where } = renderApp("/login?next=https%3A%2F%2Fevil.example");
    await booted();
    fireEvent.click(await screen.findByRole("button", { name: /데모 투자자 A/ }));
    await waitFor(() => expect(where()).toBe("/"));
  });

  it("로그아웃하면 /login(보던 곳 next 없이)", async () => {
    // jsdom 에는 <dialog>.showModal 이 없다 — 열림 속성만 붙인다
    if (!HTMLDialogElement.prototype.showModal) {
      HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
        this.setAttribute("open", "");
      };
      HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
        this.removeAttribute("open");
      };
    }
    signIn();
    stubApi({
      ...baseApi,
      "/auth/me": () => json({ user: investorA, expiresAt: "2099-01-01T00:00:00Z" }),
      "/auth/logout": () => new Response(null, { status: 204 }),
    });
    const { where } = renderApp("/portfolio");
    await booted();
    fireEvent.click(await screen.findByRole("button", { name: "계정" }));
    fireEvent.click(await screen.findByRole("button", { name: /로그아웃/ }));
    await waitFor(() => expect(where()).toBe("/login"));
    expect(useSession.getState().token).toBeNull();
  });
});

describe("공유 링크는 로그인 없이", () => {
  it("/events/WAVE-27?s=… 은 스플래시 뒤 바로 종목 페이지(로그인으로 보내지 않음)", async () => {
    stubApi(baseApi); // 공개 종목 주소가 없으면 목업으로 그린다(EventPage 시험과 같다)
    const { where } = renderApp("/events/WAVE-27?s=s_7Hq2KxPa4m");
    await booted();
    expect(await screen.findAllByText(/광안리 썸머 웨이브 페스티벌 2027/)).not.toHaveLength(0);
    expect(where()).toBe("/events/WAVE-27?s=s_7Hq2KxPa4m");
  });

  it("남은 세션이 끝났어도(401) 공유 링크는 그대로 연다", async () => {
    signIn();
    stubApi({
      ...baseApi,
      "/auth/me": () =>
        json({ error: { code: "SESSION_EXPIRED", message: "만료", requestId: "r" } }, 401),
    });
    const { where } = renderApp("/events/WAVE-27?s=s_7Hq2KxPa4m");
    await booted();
    expect(await screen.findAllByText(/광안리 썸머 웨이브 페스티벌 2027/)).not.toHaveLength(0);
    expect(where()).toBe("/events/WAVE-27?s=s_7Hq2KxPa4m");
  });

  it("종목에서 온 예매(/booking?event=)는 공개, 예매 탭(/booking)은 로그인으로", async () => {
    stubApi(baseApi);
    const first = renderApp("/booking?event=WAVE-27");
    await booted();
    expect(await screen.findByText("가상 예매처입니다")).toBeTruthy();
    expect(first.where()).toBe("/booking?event=WAVE-27");
    cleanup();
    resetBoot();
    const second = renderApp("/booking");
    await booted();
    await waitFor(() => expect(second.where()).toBe("/login?next=%2Fbooking"));
  });
});
