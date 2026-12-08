import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import type {
  Event,
  FilingDiffResponse,
  FilingResponse,
  FilingStatement,
  PublicEvent,
} from "../../api/types";
import eventFixture from "../../test/fixtures/wave27-event.json";
import v1Fixture from "../../test/fixtures/wave27-filing-v1.json";
import v2Fixture from "../../test/fixtures/wave27-filing-v2.json";
import { FilingPrintButton } from "./FilingPrintButton";
import { FilingPrintPage } from "./FilingPrintPage";
import { PRINT_NOTICE, VIRTUAL_MARK } from "./printStyles";

/*
 * 증권신고서 인쇄본 — 실제 응답(12-05 v1 · v2)에 12-06 계약 칸(kind · kindLabel · statements)을 얹은 판으로 시험한다.
 *   v3 = STAR 초안(점검 모두 통과, 승인된 종목의 최신 판) · v1 = 발행인(SPC) 원안(점검 실패, 지난 판)
 */
const base = eventFixture as unknown as Event;
const closed: Event = {
  ...base,
  status: { code: "closed", label: "소각 · 종료" },
  allowedActions: [],
};
const ID = base.id;

const statements: FilingStatement[] = [
  {
    key: "salesAssumption",
    section: "summaryRisk",
    label: "기본 판매율 가정",
    text: "기본 판매율 가정 85%(근거: 전년 동급 행사 판매율 85%)",
    value: { bp: 8500, pct: 85 },
    source: { field: "baseSellThroughBp", label: "기본 판매율 가정", from: "scoreRun" },
  },
  {
    key: "lossStart",
    section: "summaryRisk",
    label: "원금 손실 시작 판매율",
    text: "판매율 37.5% 미만이면 투자자 원금 손실이 시작됩니다(손익분기 판매율 65.3%).",
    value: { bp: 3750, pct: 37.5 },
    source: { field: "lossStart", label: "원금 손실 시작", from: "scoreRun" },
  },
];

const v2Raw = v2Fixture as unknown as FilingResponse;
const v3: FilingResponse = {
  ...v2Raw,
  filing: {
    ...v2Raw.filing,
    version: 3,
    kind: "draft",
    kindLabel: "STAR Agent 초안",
    statements,
  },
  agent: { ...v2Raw.agent, source: "cache" },
};

const v1Raw = v1Fixture as unknown as FilingResponse;
const v1: FilingResponse = {
  ...v1Raw,
  filing: {
    ...v1Raw.filing,
    kind: "issuer_original",
    kindLabel: "발행인(SPC) 원안",
    sections: v1Raw.filing.sections.map((s) => ({
      ...s,
      origin: s.paragraphs.length > 0 ? "issuer" : "none",
    })),
    statements: [
      {
        key: "salesAssumption",
        section: "summaryRisk",
        label: "기본 판매율 가정",
        text: "기본 판매율 가정 95%",
        value: { bp: 9500, pct: 95 },
        source: { field: "baseSellThroughBp", label: "기본 판매율 가정", from: "issuer" },
      },
    ],
  },
  agent: {
    ...v1Raw.agent,
    source: "fallback",
    fallbackReason: "issuer_original",
    model: "rules",
  },
};

const diff23: FilingDiffResponse = {
  event: v3.event,
  from: {
    version: 2,
    kind: "draft",
    kindLabel: "STAR Agent 초안",
    createdAt: "2026-12-06T16:13:55Z",
    summary: v2Raw.filing.summary,
  },
  to: {
    version: 3,
    kind: "draft",
    kindLabel: "STAR Agent 초안",
    createdAt: "2026-12-06T16:14:05Z",
    summary: v3.filing.summary,
  },
  basis: {
    runId: "r",
    kind: "structured",
    baseSellThrough: { bp: 8500, pct: 85 },
    prevYearSellThrough: { bp: 8500, pct: 85 },
    breakEven: { exists: true, sellThrough: { bp: 6528, pct: 65.3 }, note: "" },
    lossStart: { exists: true, sellThrough: { bp: 3750, pct: 37.5 }, note: "" },
  },
  changes: [
    {
      key: "conflictSubordination",
      section: "conflictSubordination",
      label: "이해상충 · 발행인 후순위 투자",
      op: "added",
      before: null,
      after: "발행인 후순위 자기투자 200,000,000원(2억 원)과 이해상충 관리 방법을 기재합니다.",
      beforeValue: null,
      afterValue: null,
      source: {
        field: "conflictDisclosed",
        label: "이해상충 · 발행인 후순위 투자 기재",
        from: "facts",
      },
    },
  ],
  sections: [],
  summary: { changed: 0, added: 1, removed: 0, sectionsChanged: 1 },
  disclosure: v3.disclosure,
};

const publicEvent = {
  code: "WAVE-27",
  metrics: {
    disclosed: true,
    notice: "승인된 증권신고서의 값입니다 · 가상 데이터 · 원금 비보장",
    asOf: "2026-12-06T16:13:50Z",
    baseSellThrough: { bp: 8500, pct: 85 },
    baseReturn: { bp: 1420, pct: 14.2 },
    breakEven: { exists: true, sellThrough: { bp: 6528, pct: 65.3 }, note: "" },
    lossStart: { exists: true, sellThrough: { bp: 3750, pct: 37.5 }, note: "" },
    subordinatedAmount: 200000000,
    investorProfitShare: { bp: 4000, pct: 40 },
    sensitivity: [
      {
        sellThrough: { bp: 8500, pct: 85 },
        totalRevenue: 892000000,
        operatingProfit: 142000000,
        investorReturn: { bp: 1420, pct: 14.2 },
        zone: "profit",
        isBase: true,
      },
    ],
  },
} as unknown as PublicEvent;

/** 승인 기록(§5.2.1) — 역할만, v3 승인 */
const approvalRecord = {
  event: closed,
  approval: {
    filingVersion: 3,
    approvedAt: "2026-12-06T16:20:00Z",
    maker: { role: "issuer", roleLabel: "발행인(SPC)" },
    checker: { role: "broker", roleLabel: "증권사 A (가상)" },
    source: "workflow",
  },
  disclosure: v3.disclosure,
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}
const notFound = () =>
  json({ error: { code: "FILING_NOT_FOUND", message: "없음", requestId: "r" } }, 404);

/** 주소별 응답 — 쓰기 요청이 오면 기록한다(인쇄본은 읽기만) */
function stubApi() {
  const methods: string[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      methods.push(init?.method ?? "GET");
      if (url.endsWith(`/events/${ID}`)) return json(closed);
      if (url.endsWith(`/events/${ID}/approval`)) return json(approvalRecord);
      if (url.endsWith(`/events/${ID}/filing`)) return json(v3);
      if (url.endsWith("/filing?version=3")) return json(v3);
      if (url.endsWith("/filing?version=1")) return json(v1);
      if (url.endsWith("/filing/diff?from=2&to=3")) return json(diff23);
      if (url.endsWith("/public/events/WAVE-27")) return json(publicEvent);
      return notFound();
    }),
  );
  return methods;
}

function renderAt(path: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createMemoryRouter(
    [
      { path: "/issue/filing/print", element: <FilingPrintPage /> },
      { path: "/issue/filing", element: <p>콘솔 신고서</p> },
    ],
    { initialEntries: [path] },
  );
  return render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("증권신고서 인쇄본", () => {
  it("최신 판(v3): 표지 · 목차 · 본문 8개 · 점검 표 · 기재 사항 · 부록 · 가상 표시를 서버 값으로 그린다", async () => {
    const methods = stubApi();
    renderAt(`/issue/filing/print?event=${ID}&version=3`);
    const doc = await screen.findByRole("article", { name: "증권신고서 인쇄본" });

    // 표지
    expect(within(doc).getByRole("heading", { level: 1 }).textContent).toBe(
      "증권신고서(사업형 투자계약증권)",
    );
    expect(within(doc).getAllByText(VIRTUAL_MARK).length).toBeGreaterThan(0);
    expect(doc.textContent).toContain(PRINT_NOTICE);
    expect(doc.textContent).toContain(closed.name);
    expect(doc.textContent).toContain("v3 · STAR Agent 초안");
    expect(doc.textContent).toContain("승인 완료");
    expect(doc.textContent).toContain("Maker 발행인(SPC) → Checker 증권사 A (가상)");
    // 계정 id 를 싣지 않는다(역할만)
    expect(doc.textContent?.includes(v3.filing.createdBy)).toBe(false);

    // 본문: 목차 8개가 제목으로
    for (const s of v3.filing.sections) {
      expect(
        within(doc).getByRole("heading", { level: 2, name: `${s.no}. ${s.title}` }),
      ).toBeTruthy();
    }
    // 점검 표: 행마다 통과/실패
    const checks = within(doc).getByRole("table", { name: "필수 기재 점검 결과" });
    const rows = within(checks).getAllByRole("row").slice(1);
    expect(rows.length).toBe(v3.filing.checks.length);
    expect(within(checks).getAllByText("통과").length).toBe(v3.filing.checks.length);
    expect(within(checks).queryByText("실패")).toBeNull();
    // 기재 사항 · 숫자 표 · 부록
    const st = within(doc).getByRole("table", { name: "기재 사항" });
    expect(within(st).getByText("37.5%")).toBeTruthy();
    expect(within(doc).getByRole("table", { name: "모집 개요" }).textContent).toContain(
      "400,000,000원",
    );
    // 투자 정보(승인 공시 값)는 공개 종목을 받은 뒤에 실린다
    expect((await within(doc).findByRole("table", { name: "투자 정보" })).textContent).toContain(
      "65.3%",
    );
    expect(within(doc).getByRole("heading", { name: /부록\. 정정 대비표 — v2/ })).toBeTruthy();

    // 저장 파일 이름 · 라이트 토큰 · 인쇄 규칙
    await waitFor(() => expect(document.title).toBe("증권신고서_WAVE-27_v3"));
    expect(document.documentElement.dataset.theme).toBe("light");
    expect(document.querySelector("style")?.textContent).toContain("counter(pages)");
    // 읽기만 했다
    expect(methods.every((m) => m === "GET")).toBe(true);
  });

  it("지난 판(v1 발행인(SPC) 원안): 원안 표시 · 실패 행 · 대체된 판, AI 초안 배지 없음", async () => {
    stubApi();
    renderAt(`/issue/filing/print?event=${ID}&version=1`);
    const doc = await screen.findByRole("article", { name: "증권신고서 인쇄본" });
    expect(doc.textContent).toContain("v1 · 발행인(SPC) 원안");
    expect(doc.textContent).toContain("대체된 판");
    expect(doc.textContent).not.toContain("승인 완료");
    expect(within(doc).queryByText("AI 초안")).toBeNull();
    expect(within(doc).getAllByText("발행인(SPC) 원안").length).toBeGreaterThan(0);
    const checks = within(doc).getByRole("table", { name: "필수 기재 점검 결과" });
    expect(within(checks).getAllByText("실패").length).toBe(
      v1.filing.checks.filter((c) => !c.ok).length,
    );
    expect(doc.textContent).toContain("누락 — 이 판에는 이 항목의 문단이 없습니다.");
    // 지난 판에는 승인 공시 값을 싣지 않는다
    expect(within(doc).queryByRole("table", { name: "투자 정보" })).toBeNull();
    expect(screen.getAllByText(/지난 판\(최신 v3\)/).length).toBeGreaterThan(0);
  });

  it("승인본 'PDF · 인쇄본'은 글꼴을 다 받은 뒤 window.print 를 부른다", async () => {
    stubApi();
    let fontsLoaded: () => void = () => undefined;
    const ready = new Promise<void>((resolve) => {
      fontsLoaded = resolve;
    });
    Object.defineProperty(document, "fonts", { configurable: true, value: { ready } });
    const print = vi.fn();
    vi.stubGlobal("print", print);

    renderAt(`/issue/filing/print?event=${ID}&version=3`);
    const button = await screen.findByRole("button", { name: "PDF · 인쇄본" });
    await waitFor(() => expect((button as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(button);
    await Promise.resolve();
    expect(print).not.toHaveBeenCalled();
    fontsLoaded();
    await waitFor(() => expect(print).toHaveBeenCalledTimes(1));
    Reflect.deleteProperty(document, "fonts");
  });

  it("승인본(v3)은 'Word (.docx) · 수정 가능'으로 받은 값 그대로 .docx 를 저장한다(쓰기 요청 없음)", async () => {
    const methods = stubApi();
    const created: Blob[] = [];
    // jsdom 에 없는 Blob 주소 — 만든 파일을 받아 둔다
    Object.defineProperty(URL, "createObjectURL", {
      configurable: true,
      value: (b: Blob) => {
        created.push(b);
        return "blob:filing";
      },
    });
    Object.defineProperty(URL, "revokeObjectURL", { configurable: true, value: () => undefined });
    const names: string[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      names.push(this.download);
    });

    renderAt(`/issue/filing/print?event=${ID}&version=3`);
    const group = await screen.findByRole("group", { name: "승인본 내려받기" });
    const word = within(group).getByRole("button", { name: "Word (.docx) · 수정 가능" });
    await waitFor(() => expect((word as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(word);
    expect(
      await screen.findByText(
        "증권신고서_WAVE-27_v3.docx 을 내려받았습니다.",
        {},
        { timeout: 5000 },
      ),
    ).toBeTruthy();
    expect(names).toEqual(["증권신고서_WAVE-27_v3.docx"]);
    expect(created[0]?.type).toBe(
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    );
    expect(created[0]?.size ?? 0).toBeGreaterThan(5000);
    expect(methods.every((m) => m === "GET")).toBe(true);
    Reflect.deleteProperty(URL, "createObjectURL");
    Reflect.deleteProperty(URL, "revokeObjectURL");
  }, 15000);

  it("지난 판(v1)에는 승인본 내려받기가 없고 초안 인쇄 단추만 있다", async () => {
    stubApi();
    renderAt(`/issue/filing/print?event=${ID}&version=1`);
    expect(await screen.findByRole("button", { name: "PDF로 저장 / 인쇄" })).toBeTruthy();
    expect(screen.queryByRole("group", { name: "승인본 내려받기" })).toBeNull();
    expect(screen.queryByRole("button", { name: /Word/ })).toBeNull();
  });

  it("주소에 종목이 없으면 안내만 그린다", async () => {
    stubApi();
    renderAt("/issue/filing/print");
    expect(await screen.findByText("어느 종목의 신고서인지 주소에 없습니다")).toBeTruthy();
  });
});

describe("③ 증권신고서의 'PDF로 저장' 단추", () => {
  it("보고 있는 판의 인쇄 라우트를 새 탭(세션을 이어받는 opener)으로 연다", () => {
    render(<FilingPrintButton eventId={ID} version={2} />);
    const link = screen.getByRole("link", { name: /PDF로 저장 · v2/ });
    expect(link.getAttribute("href")).toBe(`/issue/filing/print?event=${ID}&version=2`);
    expect(link.getAttribute("target")).toBe("_blank");
    expect(link.getAttribute("rel")).toBe("opener");
  });
});
