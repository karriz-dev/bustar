import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { PublicEvent } from "../../api/types";
import { EventPage } from "./EventPage";

function renderAt(path: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createMemoryRouter([{ path: "/events/:code", Component: EventPage }], {
    initialEntries: [path],
  });
  return render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

/** 공개 주소가 아직 없는 백엔드(404 NOT_FOUND = 없는 주소) */
function stubMissingRoute() {
  const fetchMock = vi.fn(async () =>
    json({ error: { code: "NOT_FOUND", message: "요청한 주소가 없습니다.", requestId: "r" } }, 404),
  );
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

/** docs/api.md §5.1 PublicEvent 꼴(내부 칸 없음) */
const apiWave27: PublicEvent = {
  id: "e0000000-0000-4000-8000-000000000027",
  code: "WAVE-27",
  name: "광안리 썸머 웨이브 페스티벌 2027",
  scene: "FESTIVAL",
  venueName: "광안리 해변 특설무대",
  startsOn: "2027-08-07",
  endsOn: "2027-08-08",
  liquidationOn: "2027-09-22",
  summary: "해변 음악 페스티벌 2일(가상 데이터).",
  status: { code: "registered", label: "등록" },
  offering: { unitPrice: 10000, units: 40000, amount: 400000000 },
  disclosure: {
    virtualData: true,
    mockIntegration: true,
    principalProtected: false,
    referralReward: "ticket_or_visit_only",
    lines: [
      "화면 예시 · 가상 데이터 · 모의 연동",
      "원금이 보장되지 않습니다.",
      "공유 보상은 예매 · 방문에만 연결되며 청약 전환에는 보상이 없습니다.",
    ],
  },
  createdAt: "2026-12-03T23:35:50.608119Z",
  updatedAt: "2026-12-03T23:35:50.608119Z",
};

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("종목 페이지 — 공개 주소가 아직 없으면 목업(배지와 함께)", () => {
  it("로그인 없이 /public/events/{code} 를 부르고, 404 NOT_FOUND 면 목업으로 그린다", async () => {
    const fetchMock = stubMissingRoute();
    renderAt("/events/WAVE-27");
    expect(
      await screen.findByRole("heading", { name: "광안리 썸머 웨이브 페스티벌 2027" }),
    ).toBeTruthy();
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("/api/v1/public/events/WAVE-27");
    expect(new Headers(init.headers).get("Authorization")).toBeNull();
    expect(screen.getByText("목업 응답")).toBeTruthy();
    // 위험 먼저(목업 값): 손실 시작 37.5% 미만 · 손익분기 65.3%
    expect(screen.getAllByText("원금이 보장되지 않습니다").length).toBeGreaterThan(0);
    expect(screen.getByText("37.5")).toBeTruthy();
    expect(screen.getByText("65.3")).toBeTruthy();
    expect(screen.getByText("원금 비보장 · 판매율 37.5% 미만이면 원금 손실")).toBeTruthy();
  });

  it("가상 데이터 · 공유 보상 규칙 · 혜택 별도 표시를 지우지 않는다", async () => {
    stubMissingRoute();
    renderAt("/events/WAVE-27");
    await screen.findByRole("heading", { name: "광안리 썸머 웨이브 페스티벌 2027" });
    expect(screen.getByText("가상 데이터 · 모의 연동 · 원금 비보장")).toBeTruthy();
    expect(screen.getByText(/청약을 권유한 대가는 없습니다/)).toBeTruthy();
    expect(screen.getByText("투자자 혜택 (증권과 별도)")).toBeTruthy();
  });

  it("없는 종목이면 찾지 못했다고 말한다", async () => {
    stubMissingRoute();
    renderAt("/events/NOPE-1");
    expect(await screen.findByText("종목을 찾지 못했습니다")).toBeTruthy();
  });
});

describe("종목 페이지 — 실제 공개 응답", () => {
  it("서버 값만 그린다: 계약에 없는 기준선은 지어내지 않고 '공시 전', 서버 고지 줄은 그대로", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => json(apiWave27)),
    );
    renderAt("/events/WAVE-27");
    expect(
      await screen.findByRole("heading", { name: "광안리 썸머 웨이브 페스티벌 2027" }),
    ).toBeTruthy();
    expect(screen.queryByText("목업 응답")).toBeNull();
    expect(screen.queryByText("37.5")).toBeNull();
    expect(screen.getAllByText("증권신고서와 함께 공시됩니다").length).toBe(2);
    expect(
      screen.getByText("공유 보상은 예매 · 방문에만 연결되며 청약 전환에는 보상이 없습니다."),
    ).toBeTruthy();
    // 등록 상태 = 모집 전 → 청약하기는 이유와 함께 막힌다
    expect(screen.getByText("모집이 아직 열리지 않았습니다")).toBeTruthy();
    expect(screen.getByRole("button", { name: "청약하기" }).hasAttribute("disabled")).toBe(true);
  });

  it("404 EVENT_NOT_FOUND 는 목업으로 떨어지지 않고 '찾지 못했습니다'", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        json(
          { error: { code: "EVENT_NOT_FOUND", message: "종목이 없습니다.", requestId: "r" } },
          404,
        ),
      ),
    );
    renderAt("/events/WAVE-27");
    expect(await screen.findByText("종목을 찾지 못했습니다")).toBeTruthy();
    expect(screen.queryByText("목업 응답")).toBeNull();
  });
});
