import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { brf27Festival, mockDisclosure } from "../../api/mock/events";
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
  it("로그인 없이 /public/events/{code} 를 부르고, 404 NOT_FOUND 면 목업(BRF-27)으로 그린다", async () => {
    const fetchMock = stubMissingRoute();
    renderAt("/events/BRF-27");
    expect(await screen.findByRole("heading", { name: "부산국제록페스티벌 2027" })).toBeTruthy();
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("/api/v1/public/events/BRF-27");
    expect(new Headers(init.headers).get("Authorization")).toBeNull();
    expect(screen.getByText("목업 응답")).toBeTruthy();
    // 위험 먼저(덱 v7 10장 원칙 2): 관객 손실 시작 42.8% 미만 · 손익분기 65.1% · 금융사 후순위 8.3억(보증 아님)
    expect(screen.getAllByText("원금이 보장되지 않습니다").length).toBeGreaterThan(0);
    expect(screen.getByText("42.8")).toBeTruthy();
    expect(screen.getByText("65.1")).toBeTruthy();
    expect(screen.getByText("금융사 후순위 출자")).toBeTruthy();
    expect(screen.getByText("금융사가 먼저 손실을 흡수합니다. 보증이 아닙니다.")).toBeTruthy();
    expect(screen.getByText("원금 비보장 · 42.8% 미만이면 원금 손실")).toBeTruthy();
  });

  it("가상 데이터 · 예시 표시 · 공유 보상 규칙 · 혜택 별도 표시를 지우지 않는다", async () => {
    stubMissingRoute();
    renderAt("/events/BRF-27");
    await screen.findByRole("heading", { name: "부산국제록페스티벌 2027" });
    expect(
      screen.getByText("가상 데이터 · 모의 연동 · 원금 비보장 · 예시 · 주최 측과 협의된 상품 아님"),
    ).toBeTruthy();
    expect(screen.getAllByText("예시 · 주최 측과 협의된 상품 아님").length).toBeGreaterThan(0);
    expect(screen.getByText(/청약을 권유한 대가는 없습니다/)).toBeTruthy();
    expect(screen.getByText("투자자 혜택 · 증권과 별도")).toBeTruthy();
    expect(screen.getByText("증권 밖")).toBeTruthy();
    // 행사 이미지 아래 출처 문구(AI 생성 예시)
    expect(screen.getByText("예시 이미지 · AI 생성")).toBeTruthy();
  });

  it("두 층(Upside 증권 · Baseline 예산)과 수시공시 일정(D-45 · D-30)을 서버 값 그대로 보인다 — 수익률은 싣지 않는다", async () => {
    stubMissingRoute();
    const { container } = renderAt("/events/BRF-27");
    await screen.findByRole("heading", { name: "부산국제록페스티벌 2027" });
    expect(screen.getByText("투자계약증권")).toBeTruthy();
    expect(screen.getByText("예산 · 증권 아님")).toBeTruthy();
    expect(screen.getByText("초과이익 50%가 다음 해 뼈대로 내려옵니다")).toBeTruthy();
    expect(
      screen.getAllByText("헤드라이너 2팀 출연 계약 · 공연 취소보험 가입").length,
    ).toBeGreaterThan(0);
    expect(
      screen.getAllByText("업그레이드권 판매 시작 · 일 1회 판매율 공시").length,
    ).toBeGreaterThan(0);
    expect(screen.getByText("판매 전")).toBeTruthy();
    const text = container.textContent ?? "";
    expect(text).not.toContain("18.5");
    expect(text).not.toContain("WAVE");
  });

  it("없는 종목이면 찾지 못했다고 말한다", async () => {
    stubMissingRoute();
    renderAt("/events/NOPE-1");
    expect(await screen.findByText("종목을 찾지 못했습니다")).toBeTruthy();
  });
});

describe("종목 페이지 — 실제 공개 응답", () => {
  it("metrics 가 없는 옛 응답은 숫자를 지어내지 않고 '증권신고서와 함께 공시', 서버 고지 줄은 그대로", async () => {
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
    expect(screen.queryByText("—")).toBeNull();
    expect(screen.getAllByText("증권신고서와 함께 공시").length).toBe(3);
    expect(
      screen.getByText("공유 보상은 예매 · 방문에만 연결되며 청약 전환에는 보상이 없습니다."),
    ).toBeTruthy();
    // 공시 전 → 청약하기는 design.md 12.2 의 이유와 함께 막힌다
    expect(screen.getByText("증권신고서 승인 뒤 청약할 수 있습니다")).toBeTruthy();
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

/** D-24 [임시 꼴] — 승인 전 · 뒤 응답(api/types.ts PublicMetrics) */
const approvedWave27: PublicEvent = {
  ...apiWave27,
  status: { code: "approved", label: "승인" },
  metrics: {
    disclosed: true,
    notice: "승인된 증권신고서의 값입니다 · 가상 데이터 · 원금 비보장",
    breakEven: { exists: true, sellThrough: { bp: 6528, pct: 65.3 }, note: "" },
    lossStart: { exists: true, sellThrough: { bp: 3750, pct: 37.5 }, note: "" },
    subordinatedAmount: 200000000,
  },
};

describe("종목 페이지 — D-24 승인 전 · 뒤 투자 정보(서버가 정한 공시 여부만 따른다)", () => {
  it("승인 전: RiskSummary pending — 숫자 · 기준선 없이 안내, 하단 줄 · 청약 막힘 이유(design.md 12.2)", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        json({
          ...apiWave27,
          status: { code: "structured", label: "구조 설계" },
          metrics: { disclosed: false, notice: "증권신고서와 함께 공시" },
        }),
      ),
    );
    renderAt("/events/WAVE-27");
    await screen.findByRole("heading", { name: "광안리 썸머 웨이브 페스티벌 2027" });
    expect(screen.getAllByText("증권신고서와 함께 공시").length).toBe(3);
    const risk = document.querySelector('[data-state="pending"]');
    expect(risk).toBeTruthy();
    for (const hidden of ["65.3", "37.5", "2억", "+14.2", "수익률"]) {
      expect(document.body.textContent?.includes(hidden)).toBe(false);
    }
    expect(
      screen.getByText("원금 비보장 · 손실 시작 판매율은 증권신고서와 함께 공시"),
    ).toBeTruthy();
    expect(screen.getByText("증권신고서 승인 뒤 청약할 수 있습니다")).toBeTruthy();
    expect(screen.getByRole("button", { name: "청약하기" }).hasAttribute("disabled")).toBe(true);
  });

  it("공시라도 값이 빠졌으면 숫자를 지어내지 않고 공시 전처럼", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        json({
          ...approvedWave27,
          metrics: { ...approvedWave27.metrics, subordinatedAmount: null },
        }),
      ),
    );
    renderAt("/events/WAVE-27");
    await screen.findByRole("heading", { name: "광안리 썸머 웨이브 페스티벌 2027" });
    expect(document.querySelector('[data-state="pending"]')).toBeTruthy();
    expect(screen.queryByText("65.3")).toBeNull();
  });

  it("승인 뒤: RiskSummary disclosed — 65.3% · 37.5% 미만 · 후순위 2억, 수익률은 싣지 않는다", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => json(approvedWave27)),
    );
    renderAt("/events/WAVE-27");
    await screen.findByRole("heading", { name: "광안리 썸머 웨이브 페스티벌 2027" });
    expect(screen.getByText("65.3")).toBeTruthy();
    expect(screen.getByText("37.5")).toBeTruthy();
    expect(screen.getByText("% 미만")).toBeTruthy();
    expect(screen.getByText("2억")).toBeTruthy();
    expect(screen.getByText("후순위 2억 원 소진 뒤")).toBeTruthy();
    expect(document.querySelector('[data-state="disclosed"]')).toBeTruthy();
    expect(screen.queryByText("증권신고서와 함께 공시")).toBeNull();
    expect(document.body.textContent?.includes("수익률")).toBe(false);
    expect(
      screen.getByText("승인된 증권신고서의 값입니다 · 가상 데이터 · 원금 비보장"),
    ).toBeTruthy();
    expect(screen.getByText("원금 비보장 · 37.5% 미만이면 원금 손실")).toBeTruthy();
  });
});

describe("종목 페이지 — D-25 STAR Score 는 투자자 앱에 보이지 않는다", () => {
  it("응답에 점수 칸이 섞여 와도 점수 · 판정 · 지표를 그리지 않는다", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        json({
          ...approvedWave27,
          latestScore: { kind: "structured", total: 78, verdict: "conditional" },
          score: { total: 72, verdict: { label: "조건부추진" } },
        }),
      ),
    );
    const { container } = renderAt("/events/WAVE-27");
    await screen.findByRole("heading", { name: "광안리 썸머 웨이브 페스티벌 2027" });
    const text = container.textContent ?? "";
    for (const word of ["STAR Score", "조건부", "적극추진", "구조보완", "점수", "72", "78"]) {
      expect(text.includes(word)).toBe(false);
    }
  });
});

describe("종목 페이지 — BRF-27 승인 전(D-41 제출 순간 · §0.4 investmentInfo)", () => {
  const masked: PublicEvent = {
    id: "e0000000-0000-4000-8000-000000000027",
    code: "BRF-27",
    name: "부산국제록페스티벌 2027",
    scene: "FESTIVAL",
    venueName: "삼락생태공원",
    startsOn: "2027-10-01",
    endsOn: "2027-10-03",
    liquidationOn: "2027-12-01",
    summary: "글로벌 스테이지 · 관객 선순위(가상 데이터).",
    status: { code: "registered", label: "등록" },
    offering: { unitPrice: 10000, units: 160000, amount: 1600000000 },
    metrics: { disclosed: false, notice: "증권신고서와 함께 공시" },
    festival: {
      ...brf27Festival,
      phase: { code: "preparing", label: "준비 중" },
      investmentInfo: { disclosed: false, notice: "증권신고서와 함께 공시" },
      intro: "낙동강변 삼락생태공원에서 열리는 록페스티벌입니다(가상 소개).",
      capex: null,
      recruit: null,
      tranches: (brf27Festival.tranches ?? []).map((t, i) => ({
        ...t,
        share: null,
        targetReturn: null,
        amount: i === 1 ? null : t.amount,
      })),
      upside: brf27Festival.upside
        ? {
            ...brf27Festival.upside,
            fundedBy: [
              "관객 선순위 16억 원 (1만 원 × 16만 주)",
              "금융사 후순위(증권신고서와 함께 공시)",
            ],
          }
        : null,
      media: {
        ...brf27Festival.media,
        past: {
          label: "지난 축제",
          src: "/media/events/brf-27/photo-2016-crowd-card.webp",
          alt: "삼락생태공원 록페스티벌 무대 앞 관객",
          caption: "2016 부산국제록페스티벌 · 삼락생태공원",
          credit: "사진: 부산광역시 · Wikimedia Commons · CC BY-SA 4.0 (잘라 씀)",
          aiGenerated: false,
        },
      },
      // 서버가 승인 전에 바꿔 보내는 줄(관객 원금 · 반분 줄 빼고 "증권신고서와 함께 공시")
      waterfall: (brf27Festival.waterfall ?? []).map((w) =>
        w.key === "seniorPrincipal" || w.key === "excessSplit"
          ? w
          : { ...w, detail: "증권신고서와 함께 공시" },
      ),
      riskCases: [
        {
          key: "headlinerCancel",
          title: "헤드라이너 출연 취소",
          kind: "fact",
          source: "주최 측 공식 공지",
          text: "가상 문장.",
        },
        {
          key: "weather",
          title: "야외 강변 기상",
          kind: "general",
          source: "",
          text: "가상 문장.",
        },
      ],
    },
    disclosure: mockDisclosure,
    createdAt: "2026-12-07T00:00:00Z",
    updatedAt: "2026-12-07T00:00:00Z",
  };

  it("서버가 지운 칸(null)을 숫자로 채우지 않고, 지난 축제 실제 사진은 출처와 함께 보조 자리에만", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => json(masked)),
    );
    const { container } = renderAt("/events/BRF-27");
    await screen.findByRole("heading", { name: "부산국제록페스티벌 2027" });
    const text = container.textContent ?? "";
    expect(text).toContain("금융사 후순위(증권신고서와 함께 공시)");
    expect(text).toContain("준비 중");
    expect(text).not.toContain("8.32억");
    expect(text).not.toContain("24.3");
    expect(text).not.toContain("조달 구조");
    expect(screen.getByText("2016 부산국제록페스티벌 · 삼락생태공원")).toBeTruthy();
    expect(
      screen.getByText("사진: 부산광역시 · Wikimedia Commons · CC BY-SA 4.0 (잘라 씀)"),
    ).toBeTruthy();
    expect(screen.getByText("실제 있었던 일")).toBeTruthy();
    expect(screen.getByText("일반 위험(실제 사례 아님)")).toBeTruthy();
    expect(screen.getByText("증권신고서 승인 뒤 청약할 수 있습니다")).toBeTruthy();
  });
});
