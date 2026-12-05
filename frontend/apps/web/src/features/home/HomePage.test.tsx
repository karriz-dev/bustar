import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { HomePage } from "./HomePage";

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

const item = {
  id: "e0000000-0000-4000-8000-0000000000d0",
  code: "YEONGDO-27",
  name: "영도 창고 로컬브랜드 팝업",
  scene: "POP_UP",
  venueName: "영도 창고",
  startsOn: "2027-05-01",
  endsOn: "2027-05-21",
  liquidationOn: "2027-06-15",
  summary: "3주 팝업(가상 데이터).",
  status: { code: "scored", label: "채점" },
  offering: { unitPrice: 10000, units: 5000, amount: 50000000 },
  metrics: { disclosed: false, notice: "증권신고서와 함께 공시" },
  disclosure: {
    virtualData: true,
    mockIntegration: true,
    principalProtected: false,
    referralReward: "ticket_or_visit_only",
    lines: ["화면 예시 · 가상 데이터 · 모의 연동"],
  },
  // 공개 꼴에는 없어야 하는 칸 — 섞여 와도 그리지 않는다(D-25)
  latestScore: { kind: "base", total: 70, verdict: "conditional" },
  createdAt: "2026-12-03T00:00:00Z",
  updatedAt: "2026-12-03T00:00:00Z",
};

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("홈 — 부산 이번 주", () => {
  it("종목 카드에 STAR Score · 판정 · 상태 이름(채점)을 그리지 않는다(D-25)", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => json({ items: [item], page: 1, pageSize: 50, total: 1 })),
    );
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const router = createMemoryRouter([{ path: "/", Component: HomePage }]);
    const { container } = render(
      <QueryClientProvider client={client}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    );
    expect(await screen.findByText("영도 창고 로컬브랜드 팝업")).toBeTruthy();
    const text = container.textContent ?? "";
    for (const word of ["STAR Score", "점수", "조건부", "채점", "70점"]) {
      expect(text.includes(word)).toBe(false);
    }
  });
});
