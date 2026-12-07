import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { brf27Festival, mockDisclosure } from "../../api/mock/events";
import { HomePage } from "./HomePage";

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

/** §0.4 BRF-27(청약 · 배정) — 계약 예시 그대로 */
const brf = {
  id: "e0000000-0000-4000-8000-000000000027",
  code: "BRF-27",
  name: "부산국제록페스티벌 2027",
  scene: "FESTIVAL",
  venueName: "삼락생태공원",
  liquidationOn: "2027-12-31",
  summary: "글로벌 스테이지 · 관객 선순위(가상 데이터).",
  status: { code: "subscription", label: "청약 · 배정" },
  offering: { unitPrice: 10000, units: 160000, amount: 1600000000 },
  metrics: {
    disclosed: true,
    notice: "승인된 증권신고서의 값입니다",
    breakEven: { exists: true, sellThrough: { bp: 6505, pct: 65.1 }, note: "" },
    lossStart: { exists: true, sellThrough: { bp: 4280, pct: 42.8 }, note: "" },
    subordinatedAmount: 832000000,
  },
  festival: brf27Festival,
  disclosure: mockDisclosure,
  createdAt: "2026-12-07T00:00:00Z",
  updatedAt: "2026-12-07T00:00:00Z",
};

const item = {
  id: "e0000000-0000-4000-8000-000000000b27",
  code: "BIFF-27",
  name: "부산국제영화제 2027",
  scene: "STAGE",
  venueName: "해운대",
  liquidationOn: "2027-12-31",
  summary: "해운대 야외 스크린 · 확장 상영(가상 데이터).",
  status: { code: "scored", label: "채점" },
  offering: { unitPrice: 10000, units: 60000, amount: 600000000 },
  festival: {
    model: "baseline_upside_v7",
    area: "해운대",
    subtitle: "해운대 야외 스크린 · 확장 상영",
    example: { isExample: true, notice: "예시 · 주최 측과 협의된 상품 아님" },
    media: null,
    openingSoon: true,
    recruit: null,
  },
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
    expect(await screen.findByText("부산국제영화제 2027")).toBeTruthy();
    const text = container.textContent ?? "";
    for (const word of ["STAR Score", "점수", "조건부", "채점", "70점"]) {
      expect(text.includes(word)).toBe(false);
    }
  });

  it("덱 v7 원칙 1 — BRF-27 카드가 맨 위: 이미지 출처 · 예시 표시 · 모집 16억 · 1주 1만 원 · 청산 · 모집률 가상, 청약하기 · 예매하기가 같은 카드에", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => json({ items: [brf, item], page: 1, pageSize: 50, total: 2 })),
    );
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const router = createMemoryRouter([{ path: "/", Component: HomePage }]);
    render(
      <QueryClientProvider client={client}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    );
    const cards = await screen.findAllByRole("article");
    expect(cards).toHaveLength(2);
    const first = cards[0] as HTMLElement;
    const t = first.textContent ?? "";
    expect(t).toContain("부산국제록페스티벌 2027");
    expect(t).toContain("글로벌 스테이지 · 관객 선순위");
    expect(t).toContain("예시 · 주최 측과 협의된 상품 아님");
    expect(t).toContain("예시 이미지 · AI 생성");
    expect(t).toContain("16억 원");
    expect(t).toContain("1만 원");
    expect(t).toContain("2027.12");
    expect(t).toContain("모집률 가상");
    expect(t).toContain("청약하기");
    expect(t).toContain("예매하기");
    // 둘째 카드 BIFF-27 은 오픈 예정 — 단추 없음, 이미지가 없으면 출처 문구도 없다
    const second = (cards[1] as HTMLElement).textContent ?? "";
    expect(second).toContain("오픈 예정");
    expect(second).not.toContain("청약하기");
    expect(second).not.toContain("AI 생성");
  });

  it("D-41 — 승인 전(등록) BRF-27 은 '준비 중' 소개 카드: 모집 금액 · 모집률 · 청약하기 없이, 예매하기는 있다", async () => {
    const registered = {
      ...brf,
      status: { code: "registered", label: "등록" },
      metrics: { disclosed: false, notice: "증권신고서와 함께 공시" },
      festival: { ...brf27Festival, recruit: null },
    };
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => json({ items: [registered, item], page: 1, pageSize: 50, total: 2 })),
    );
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const router = createMemoryRouter([{ path: "/", Component: HomePage }]);
    render(
      <QueryClientProvider client={client}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    );
    const cards = await screen.findAllByRole("article");
    const t = (cards[0] as HTMLElement).textContent ?? "";
    expect(t).toContain("부산국제록페스티벌 2027");
    expect(t).toContain("준비 중");
    expect(t).toContain("예시 이미지 · AI 생성");
    expect(t).toContain("예매하기");
    for (const hidden of ["16억", "모집률", "청약하기", "42.8", "65.1"]) {
      expect(t.includes(hidden)).toBe(false);
    }
  });
  it("승인 뒤 · 청약 전(청약 예정) BRF-27 은 모집 숫자 + 종목 보기 · 예매하기, 청약하기는 없다", async () => {
    const approved = {
      ...brf,
      status: { code: "approved", label: "승인" },
      festival: {
        ...brf27Festival,
        recruit: null,
        phase: { code: "subscription_soon", label: "청약 예정" },
      },
    };
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => json({ items: [approved, item], page: 1, pageSize: 50, total: 2 })),
    );
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const router = createMemoryRouter([{ path: "/", Component: HomePage }]);
    render(
      <QueryClientProvider client={client}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    );
    const cards = await screen.findAllByRole("article");
    const t = (cards[0] as HTMLElement).textContent ?? "";
    expect(t).toContain("16억");
    expect(t).toContain("종목 보기");
    expect(t).toContain("예매하기");
    expect(t).toContain("청약 예정 — 청약이 열리면 이 카드에서 청약합니다.");
    expect(t.includes("청약하기")).toBe(false);
  });
  it("모집 중 배지는 서버 recruit.badge(데모 시계 고정값) 그대로 + clockNote 를 작게", async () => {
    const recruiting = {
      ...brf,
      festival: {
        ...brf27Festival,
        phase: { code: "recruiting", label: "모집 중" },
        recruit: {
          rate: { bp: 6200, pct: 62 },
          virtual: true,
          label: "모집률 가상",
          opensOn: "2027-06-03",
          closesOn: "2027-06-16",
          asOf: "2027-06-04",
          daysLeft: 12,
          dday: "D-12",
          badge: "모집중 D-12",
          clockNote: "데모 시계 기준(가상)",
        },
      },
    };
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => json({ items: [recruiting, item], page: 1, pageSize: 50, total: 2 })),
    );
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const router = createMemoryRouter([{ path: "/", Component: HomePage }]);
    render(
      <QueryClientProvider client={client}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    );
    const cards = await screen.findAllByRole("article");
    const t = (cards[0] as HTMLElement).textContent ?? "";
    expect(t).toContain("모집중 D-12");
    expect(t).not.toContain("모집중 D-12 D-12");
    expect(t).toContain("데모 시계 기준(가상)");
  });
});
