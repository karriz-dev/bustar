import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mockFiling } from "../../api/mock/agent";
import type { Event, FilingResponse } from "../../api/types";
import { useSession } from "../../stores/session";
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

function renderBody() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <FilingBody event={event} />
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
