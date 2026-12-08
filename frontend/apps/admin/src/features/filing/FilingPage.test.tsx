import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mockFiling } from "../../api/mock/agent";
import type { Event, FilingResponse } from "../../api/types";
import { useSession } from "../../stores/session";
import brfApproval from "../../test/fixtures/brf27-approval.json";
import brfEvent from "../../test/fixtures/brf27-event-approved.json";
import brfDiff from "../../test/fixtures/brf27-filing-diff-2-3.json";
import brfV3 from "../../test/fixtures/brf27-filing-v3.json";
import brfPublic from "../../test/fixtures/brf27-public-approved.json";
import eventFixture from "../../test/fixtures/wave27-event.json";
import v1Fixture from "../../test/fixtures/wave27-filing-v1.json";
import v2Fixture from "../../test/fixtures/wave27-filing-v2.json";
import { FilingBody } from "./FilingPage";

/* T08 — 실제 응답(12-05, v1 누락 → v2 해소)과 주소가 없을 때의 목업 흐름 */
const v1 = v1Fixture as unknown as FilingResponse;
const v2 = v2Fixture as unknown as FilingResponse;
const event: Event = {
  ...(eventFixture as unknown as Event),
  status: { code: "filing_draft", label: "신고서 작성" },
  allowedActions: ["draft_filing"],
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}
const notFound = () => json({ error: { code: "NOT_FOUND", message: "없음", requestId: "r" } }, 404);

function renderBody(e: Event = event) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <FilingBody event={e} />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  useSession.setState({
    token: "t",
    expiresAt: "2099-01-01T00:00:00Z",
    user: {
      id: "u",
      username: "issuer",
      displayName: "발행인(SPC) · 삼락글로벌스테이지(가상)",
      role: "issuer",
      roleLabel: "발행인(SPC)",
      kycStatus: "n/a",
      walletLabel: "",
    },
  } as never);
  mockFiling.reset();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("③ 증권신고서 — 실제 응답", () => {
  it("최신 판(v2): 점검 통과 · 서버 판 번호 · 사용자 id 를 그대로 보이지 않는다", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => (url.endsWith("/filing") ? json(v2) : notFound())),
    );
    renderBody();
    expect(await screen.findByText("필수 기재 누락이 없습니다")).toBeTruthy();
    expect(screen.queryByText("목업 응답")).toBeNull();
    expect(screen.getAllByText("AI 초안").length).toBeGreaterThan(0);
    expect(document.body.textContent?.includes(v2.filing.createdBy)).toBe(false);
    expect(screen.getByRole("button", { name: "v2 · 최신" }).getAttribute("aria-pressed")).toBe(
      "true",
    );
  });

  it("지난 판(v1)을 고르면 '이해상충 · 후순위 누락'이 보이고, 읽기 전용(보완 입력 · 새 판 단추 없음)", async () => {
    const methods: string[] = [];
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      methods.push(init?.method ?? "GET");
      if (url.endsWith("/filing?version=1")) return json(v1);
      return url.endsWith("/filing") ? json(v2) : notFound();
    });
    vi.stubGlobal("fetch", fetchMock);
    renderBody();
    fireEvent.click(await screen.findByRole("button", { name: "v1" }));
    expect(await screen.findByText("누락 1건 — 승인 전에 고쳐야 합니다")).toBeTruthy();
    expect(screen.getByText(/지난 판\(v1\)을 보는 중입니다/)).toBeTruthy();
    const items = screen.getByRole("list", { name: "점검 항목" });
    expect(within(items).getAllByText("이해상충 · 발행인 후순위 투자 기재").length).toBe(1);
    expect(screen.queryByRole("checkbox")).toBeNull();
    expect(screen.queryByRole("button", { name: /다시 만들기/ })).toBeNull();
    // 읽기만 했다 — 쓰기 요청 없음
    expect(methods.every((m) => m === "GET")).toBe(true);
  });
});

describe("③ 증권신고서 — 주소가 없으면 목업(배지와 함께)", () => {
  it("초안 → 이해상충 누락 → 기재 사항 체크 → 새 판에서 해소", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => notFound()),
    );
    renderBody();
    fireEvent.click(await screen.findByRole("button", { name: "신고서 초안 만들기" }));
    expect(await screen.findByText("누락 1건 — 승인 전에 고쳐야 합니다")).toBeTruthy();
    expect(screen.getAllByText("목업 응답").length).toBeGreaterThan(0);
    fireEvent.click(
      screen.getByRole("checkbox", { name: /이해상충 · 발행인 후순위 투자 내용을 신고서에 기재/ }),
    );
    fireEvent.click(screen.getByRole("button", { name: "기재 사항 반영해 새 판 만들기" }));
    expect(await screen.findByText("필수 기재 누락이 없습니다")).toBeTruthy();
  });
});

describe("③ 증권신고서 — 승인본 내려받기(Word · PDF)", () => {
  const approved = brfEvent as unknown as Event;
  const v3 = brfV3 as unknown as FilingResponse;

  function stubBrf() {
    const calls: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        calls.push(`${init?.method ?? "GET"} ${url.replace(/^.*\/api\/v1/, "")}`);
        if (url.endsWith("/approval")) return json(brfApproval);
        if (url.endsWith("/filing") || url.endsWith("/filing?version=3")) return json(v3);
        if (url.endsWith("/filing/diff?from=2&to=3")) return json(brfDiff);
        if (url.endsWith("/public/events/BRF-27")) return json(brfPublic);
        return notFound();
      }),
    );
    return calls;
  }

  it("승인 전에는 잠긴 '승인 뒤 내려받기' 단추만 있다(승인 기록을 부르지 않는다)", async () => {
    const calls = stubBrf();
    renderBody({
      ...approved,
      status: { code: "ad_review", label: "광고 심사" },
      allowedActions: [],
    });
    const locked = await screen.findByRole("button", { name: "승인 뒤 내려받기(Word · PDF)" });
    expect((locked as HTMLButtonElement).disabled).toBe(true);
    expect(screen.queryByRole("button", { name: "Word (.docx) · 수정 가능" })).toBeNull();
    expect(calls.some((c) => c.endsWith("/approval"))).toBe(false);
  });

  it("승인 뒤: 승인 기록의 판(v3)으로 Word 를 만들어 저장하고, PDF 는 그 판의 인쇄본을 연다", async () => {
    const calls = stubBrf();
    const names: string[] = [];
    Object.defineProperty(URL, "createObjectURL", {
      configurable: true,
      value: () => "blob:filing",
    });
    Object.defineProperty(URL, "revokeObjectURL", { configurable: true, value: () => undefined });
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      names.push(this.download);
    });

    renderBody(approved);
    expect(await screen.findByRole("heading", { name: "승인본 내려받기 · v3" })).toBeTruthy();
    const pdf = screen.getByRole("link", { name: /PDF · 인쇄본/ });
    expect(pdf.getAttribute("href")).toBe(`/issue/filing/print?event=${approved.id}&version=3`);
    expect(pdf.getAttribute("target")).toBe("_blank");
    const word = screen.getByRole("button", { name: "Word (.docx) · 수정 가능" });
    await waitFor(() => expect((word as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(word);
    expect(
      await screen.findByText(
        "증권신고서_BRF-27_v3.docx 을 내려받았습니다.",
        {},
        { timeout: 8000 },
      ),
    ).toBeTruthy();
    expect(names).toEqual(["증권신고서_BRF-27_v3.docx"]);
    // 읽기만 — 승인된 판 · 정정 대비 · 공시 투자 정보
    expect(calls.every((c) => c.startsWith("GET "))).toBe(true);
    expect(calls).toContain(`GET /events/${approved.id}/filing/diff?from=2&to=3`);
    expect(calls).toContain("GET /public/events/BRF-27");
    Reflect.deleteProperty(URL, "createObjectURL");
    Reflect.deleteProperty(URL, "revokeObjectURL");
  }, 15000);
});
