import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import type { Role, TrustResponse } from "../../api/types";
import { useSession } from "../../stores/session";
import sales85 from "../../test/fixtures/brf27-sales-85.json";
import m2Ready from "../../test/fixtures/brf27-trust-m2-ready.json";
import settlementRequested from "../../test/fixtures/brf27-trust-settlement-requested.json";
import { DrawdownBody } from "./DrawdownPage";
import { SettlementBody } from "./TrustSettlementPage";

/*
 * TRUST · 신탁(D-49, api.md §0.15) — 시험 스택 실제 응답으로 실행 자리를 본다.
 * 단추는 allowedActions + 역할로만 그리고(인출 요청 · 정산 요청 = 발행인(SPC), 인출 승인 · 정산 확정 = 신탁), 막는 것은 서버다.
 */

const ready = m2Ready as unknown as TrustResponse;
const requested = settlementRequested as unknown as TrustResponse;

const LABEL: Record<Role, string> = {
  issuer: "발행인(SPC)",
  broker: "증권사 A (가상)",
  trustee: "신탁사 A (가상)",
  operator: "플랫폼 운영자(BUSTAR)",
  investor: "투자자",
};

function signIn(role: Role) {
  useSession.setState({
    token: "t",
    expiresAt: "2099-01-01T00:00:00Z",
    user: {
      id: `u-${role}`,
      username: role,
      displayName: LABEL[role],
      role,
      roleLabel: LABEL[role],
      kycStatus: "n/a",
      walletLabel: "",
    },
  } as never);
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

type Call = { method: string; path: string; body: unknown };

/** 주소별 응답 — 쓰기 호출은 calls 에 남긴다 */
function stubApi(routes: Record<string, () => Response>) {
  const calls: Call[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      const path = new URL(url, "http://x").pathname.replace("/api/v1", "");
      const method = init?.method ?? "GET";
      if (method !== "GET") {
        calls.push({
          method,
          path,
          body: typeof init?.body === "string" ? JSON.parse(init.body) : undefined,
        });
      }
      const hit = routes[`${method} ${path}`];
      return hit
        ? hit()
        : json({ error: { code: "NOT_FOUND", message: "없음", requestId: "r" } }, 404);
    }),
  );
  return calls;
}

function renderWith(node: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>{node}</MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeAll(() => {
  // jsdom 에는 <dialog>.showModal 이 없다 — 열림 속성만(확인 창)
  if (!HTMLDialogElement.prototype.showModal) {
    HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
      this.setAttribute("open", "");
    };
    HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
      this.removeAttribute("open");
      this.dispatchEvent(new Event("close"));
    };
  }
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const EV = `/events/${ready.event.id}`;

describe("사업비 인출(M1~M4)", () => {
  it("발행인(SPC): 근거를 미리 체크하지 않고, 모두 체크해야 인출 요청 → 그 마일스톤 키 전부를 보낸다", async () => {
    signIn("issuer");
    const calls = stubApi({
      [`POST ${EV}/drawdowns`]: () =>
        json({ event: ready.event, drawdown: ready.drawdowns[1], trust: ready }, 201),
    });
    renderWith(<DrawdownBody event={ready.event} trust={ready} />);
    const form = screen.getByRole("group", { name: /근거 확인 — 발행인\(SPC\)/ });
    const boxes = within(form).getAllByRole("checkbox");
    expect(boxes).toHaveLength(3);
    expect(boxes.every((b) => !(b as HTMLInputElement).checked)).toBe(true);
    const button = screen.getByRole("button", { name: "인출 요청" });
    expect(button.hasAttribute("disabled")).toBe(true);
    for (const b of boxes) fireEvent.click(b);
    expect(button.hasAttribute("disabled")).toBe(false);
    fireEvent.click(button);
    await waitFor(() => expect(calls).toHaveLength(1));
    expect(calls[0]).toEqual({
      method: "POST",
      path: `${EV}/drawdowns`,
      body: {
        milestone: "m2",
        evidence: ["headlinerContract", "insurancePolicy", "disclosureFiled"],
      },
    });
    // 신탁 승인 단추는 없다
    expect(screen.queryByRole("button", { name: "인출 승인" })).toBeNull();
  });

  it("신탁: 요청 전 칸에는 단추 없이 이유 + 계정 바꾸기, 잠긴 칸은 서버 글 그대로", () => {
    signIn("trustee");
    stubApi({});
    renderWith(<DrawdownBody event={ready.event} trust={ready} />);
    expect(screen.queryByRole("button", { name: "인출 요청" })).toBeNull();
    expect(screen.getByRole("button", { name: "발행인(SPC)으로 바꿔 요청" })).toBeTruthy();
    expect(screen.getByText("대기(M2 승인 대기)")).toBeTruthy();
    expect(screen.getByText("대기(M3 승인 대기)")).toBeTruthy();
  });

  it("신탁: 요청된 칸 → 인출 승인 확인 창 → 승인 주소. 409 는 서버 글 그대로 그 칸에", async () => {
    signIn("trustee");
    const asked: TrustResponse = {
      ...ready,
      drawdowns: ready.drawdowns.map((d) =>
        d.milestone === "m2"
          ? {
              ...d,
              status: { code: "requested", label: "신탁 승인 대기" },
              request: {
                at: "2026-12-07T06:45:30Z",
                by: { role: "issuer", roleLabel: "발행인(SPC)" },
                evidence: d.evidence.map((e) => e.key),
              },
            }
          : d,
      ),
    };
    const calls = stubApi({
      [`POST ${EV}/drawdowns/m2/approve`]: () =>
        json(
          {
            error: {
              code: "TRUST_BALANCE_INSUFFICIENT",
              message: "인출액이 신탁 잔액보다 큽니다.",
              requestId: "r",
            },
          },
          409,
        ),
    });
    renderWith(<DrawdownBody event={ready.event} trust={asked} />);
    fireEvent.click(screen.getByRole("button", { name: "인출 승인" }));
    const dialog = await screen.findByRole("dialog");
    expect(dialog.textContent).toContain("M2 사업비 8.17억 원 인출을 승인할까요?");
    expect(dialog.textContent).toContain("817,000,000원");
    expect(dialog.textContent).toContain("금융사 A 확인(모의)");
    fireEvent.click(within(dialog).getByRole("button", { name: "인출 승인" }));
    await waitFor(() => expect(calls.map((c) => c.path)).toEqual([`${EV}/drawdowns/m2/approve`]));
    expect(await screen.findByText("인출액이 신탁 잔액보다 큽니다.")).toBeTruthy();
  });
});

describe("정산 요청 · 확정", () => {
  const routes = { [`GET ${EV}/sales`]: () => json(sales85) };

  it("플랫폼 운영자: 정산 확정 단추를 그리지 않는다(서버 403) — 신탁 확정을 기다린다는 안내", async () => {
    signIn("operator");
    stubApi(routes);
    renderWith(<SettlementBody event={requested.event} trust={requested} />);
    expect(await screen.findByText("업그레이드권 판매율")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "정산 확정" })).toBeNull();
    expect(screen.getByText(/정산 확정\(Checker\)은 신탁사 A \(가상\)가 합니다/)).toBeTruthy();
    expect(screen.getByText("판매 마감 · 가상 판매 배치 4/4")).toBeTruthy();
  });

  it("신탁: 확정 전에 서버 미리보기(settlementPreview) 워터폴 · 누가 얼마를 보인다", async () => {
    signIn("trustee");
    stubApi(routes);
    renderWith(<SettlementBody event={requested.event} trust={requested} />);
    expect(await screen.findByText("업그레이드권 판매율")).toBeTruthy();
    expect(screen.getByText("회수재원 배분 순서(워터폴)")).toBeTruthy();
    expect(screen.getByText(/관객 선순위 \+18\.5% · 1주당 11,848원/)).toBeTruthy();
    expect(screen.getByText(/서버가 계산한 미리보기입니다\(저장 안 함\)/)).toBeTruthy();
    expect(screen.getByRole("button", { name: "정산 확정" })).toBeTruthy();
  });

  it("미리보기가 없으면(요청 전) 워터폴 대신 안내 한 줄", async () => {
    signIn("trustee");
    stubApi(routes);
    const before: TrustResponse = {
      ...requested,
      settlementRequest: null,
      settlementPreview: null,
    };
    renderWith(<SettlementBody event={requested.event} trust={before} />);
    expect(await screen.findByText("업그레이드권 판매율")).toBeTruthy();
    expect(screen.queryByText("회수재원 배분 순서(워터폴)")).toBeNull();
    expect(screen.queryByRole("button", { name: "정산 확정" })).toBeNull();
  });

  it("신탁: 정산 확정 → 확인 창(danger) → POST /settle", async () => {
    signIn("trustee");
    const calls = stubApi({
      ...routes,
      [`POST ${EV}/settle`]: () =>
        json({ error: { code: "STATE_CONFLICT", message: "테스트", requestId: "r" } }, 409),
    });
    renderWith(<SettlementBody event={requested.event} trust={requested} />);
    fireEvent.click(screen.getByRole("button", { name: "정산 확정" }));
    const dialog = await screen.findByRole("dialog");
    expect(dialog.textContent).toContain("정산을 확정할까요?");
    expect(dialog.textContent).toContain("되돌릴 수 없습니다");
    fireEvent.click(within(dialog).getByRole("button", { name: "정산 확정" }));
    await waitFor(() => expect(calls.map((c) => c.path)).toEqual([`${EV}/settle`]));
  });

  it("발행인(SPC): 요청 전 — 판매 마감 체크 뒤 정산 요청(본문 없음)", async () => {
    signIn("issuer");
    const before: TrustResponse = {
      ...requested,
      settlementRequest: null,
      settlementPreview: null,
    };
    const calls = stubApi({
      ...routes,
      [`POST ${EV}/settlement/request`]: () =>
        json(
          {
            error: {
              code: "DRAWDOWNS_INCOMPLETE",
              message: "사업비 인출 M1 ~ M4 가 모두 승인된 뒤 정산을 요청할 수 있습니다.",
              requestId: "r",
            },
          },
          409,
        ),
    });
    renderWith(<SettlementBody event={requested.event} trust={before} />);
    const button = await screen.findByRole("button", { name: "정산 요청" });
    await screen.findByText("업그레이드권 판매율");
    expect(button.hasAttribute("disabled")).toBe(true);
    fireEvent.click(screen.getByRole("checkbox", { name: /판매 마감을 확인했습니다/ }));
    expect(button.hasAttribute("disabled")).toBe(false);
    fireEvent.click(button);
    await waitFor(() =>
      expect(calls).toEqual([
        { method: "POST", path: `${EV}/settlement/request`, body: undefined },
      ]),
    );
    expect(
      await screen.findByText("사업비 인출 M1 ~ M4 가 모두 승인된 뒤 정산을 요청할 수 있습니다."),
    ).toBeTruthy();
    expect(screen.getByRole("link", { name: "사업비 인출로" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "정산 확정" })).toBeNull();
  });
});
