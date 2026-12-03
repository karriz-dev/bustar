import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, describe, expect, it } from "vitest";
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

afterEach(cleanup);

describe("종목 페이지(WAVE-27)", () => {
  it("위험 먼저: 원금 비보장 고지 · 손실 시작 37.5% 미만 · 손익분기 65.3%", async () => {
    renderAt("/events/WAVE-27");
    expect(
      await screen.findByRole("heading", { name: "광안리 썸머 웨이브 페스티벌 2027" }),
    ).toBeTruthy();
    // 고지 상자(regulatory) — 제목 문장
    expect(screen.getAllByText("원금이 보장되지 않습니다").length).toBeGreaterThan(0);
    expect(screen.getByText("37.5")).toBeTruthy();
    expect(screen.getByText("% 미만")).toBeTruthy();
    expect(screen.getByText("65.3")).toBeTruthy();
    // 하단 고정 줄의 한 줄 고지 + 청약하기
    expect(screen.getByText("원금 비보장 · 판매율 37.5% 미만이면 원금 손실")).toBeTruthy();
    expect(screen.getByRole("button", { name: "청약하기" })).toBeTruthy();
  });

  it("가상 데이터 · 공유 보상 규칙 · 혜택 별도 표시를 지우지 않는다", async () => {
    renderAt("/events/WAVE-27");
    await screen.findByRole("heading", { name: "광안리 썸머 웨이브 페스티벌 2027" });
    expect(screen.getByText("가상 데이터 · 모의 연동 · 원금 비보장")).toBeTruthy();
    expect(screen.getByText(/청약을 권유한 대가는 없습니다/)).toBeTruthy();
    expect(screen.getByText("투자자 혜택 (증권과 별도)")).toBeTruthy();
  });

  it("없는 종목이면 찾지 못했다고 말한다", async () => {
    renderAt("/events/NOPE-1");
    expect(await screen.findByText("종목을 찾지 못했습니다")).toBeTruthy();
  });
});
