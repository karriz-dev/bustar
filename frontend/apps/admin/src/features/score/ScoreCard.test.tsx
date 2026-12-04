import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { type ReactNode, useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type {
  Event,
  ReinforceResponse,
  ScoreResponse,
  SimulationResponse,
  StatusCode,
} from "../../api/types";
import eventFixture from "../../test/fixtures/wave27-event.json";
import reinforceFixture from "../../test/fixtures/wave27-reinforce-default.json";
import simFixture from "../../test/fixtures/wave27-simulation.json";
import { ScoreCard } from "./ScoreCard";
import { SimulationColumn } from "./SimulationColumn";
import { savedSelection } from "./view";

/* 실제 API 응답(test/fixtures)으로 그린다 — 화면이 숫자를 만들지 않는지 본다 */
const baseEvent = eventFixture as unknown as Event;
const reinforce = reinforceFixture as unknown as ReinforceResponse;
const simulation = simFixture as unknown as SimulationResponse;

function scoredEvent(code: StatusCode, allowed: Event["allowedActions"]): Event {
  return {
    ...baseEvent,
    status: { code, label: code === "structured" ? "구조 설계" : "채점" },
    allowedActions: allowed,
    latestScore: {
      kind: "base",
      total: 72,
      verdict: "conditional",
      inputVersion: 1,
      stale: false,
      createdAt: "2026-12-04T00:00:00Z",
    },
  };
}

const scoreRecord: ScoreResponse = {
  event: reinforce.event,
  run: {
    id: "run-1",
    eventId: baseEvent.id,
    kind: "base",
    inputVersion: 1,
    inputHash: "h",
    stale: false,
    createdBy: "u",
    createdAt: "2026-12-04T00:00:00Z",
  },
  result: reinforce.comparison.before,
  source: "rules",
  disclosure: reinforce.disclosure,
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function stubApi() {
  const calls: { method: string; url: string; body: string | undefined }[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      const method = init?.method ?? "GET";
      calls.push({ method, url, body: init?.body as string | undefined });
      if (url.endsWith("/score/reinforce")) return json(reinforce);
      if (url.endsWith("/score")) return json(scoreRecord);
      if (url.includes("/simulation")) return json(simulation);
      return json({ error: { code: "NOT_FOUND", message: "없음", requestId: "r" } }, 404);
    }),
  );
  return calls;
}

function renderWith(node: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}>{node}</QueryClientProvider>);
}

function Harness({ event }: { event: Event }) {
  const input = event.input;
  if (!input) throw new Error("fixture");
  const [sel, setSel] = useState(savedSelection(input));
  return <ScoreCard event={event} userRole="issuer" sel={sel} onSelChange={setSel} />;
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("① STAR Score(서버 값만 그린다)", () => {
  it("채점 72 · 조건부추진 + 보강 시 78점(본문 없는 기본 보강 비교)", async () => {
    const calls = stubApi();
    renderWith(<Harness event={scoredEvent("scored", ["update_input", "score", "structure"])} />);
    expect(await screen.findByText("72")).toBeTruthy();
    expect(screen.getAllByText("조건부추진").length).toBeGreaterThan(0);
    expect(await screen.findByText("78점")).toBeTruthy();
    const hint = calls.find((c) => c.url.endsWith("/score/reinforce"));
    expect(hint?.body).toBeUndefined();
  });

  it("토글을 켜면 세 칸을 다 보내 비교하고 78 · 보강 전 72점 · ↑+4", async () => {
    const calls = stubApi();
    renderWith(<Harness event={scoredEvent("scored", ["update_input", "score", "structure"])} />);
    await screen.findByText("72");
    fireEvent.click(screen.getByRole("switch", { name: "우천 · 취소 보험 가입" }));
    fireEvent.click(screen.getByRole("switch", { name: /협찬 선입금/ }));
    expect(await screen.findByText("72점")).toBeTruthy();
    expect(screen.getByText("78")).toBeTruthy();
    expect(screen.getByText("+4")).toBeTruthy();
    const last = calls.filter((c) => c.url.endsWith("/score/reinforce")).at(-1);
    expect(JSON.parse(last?.body ?? "{}")).toEqual({
      subordinatedAmount: 200000000,
      rainInsurance: true,
      sponsorPrepayConfirmed: true,
    });
  });

  it("구조 설계 확정 뒤(score 가 allowedActions 에 없음)에는 '확정됨'이고 다시 채점 단추가 없다", async () => {
    stubApi();
    renderWith(
      <Harness event={scoredEvent("structured", ["update_input", "structure", "draft_filing"])} />,
    );
    expect(await screen.findByText("구조 설계 확정됨")).toBeTruthy();
    await screen.findByText("72");
    expect(screen.queryByRole("button", { name: "다시 채점" })).toBeNull();
  });

  it("채점 기록이 없으면 GET /score 를 부르지 않고 '채점하기'", async () => {
    const calls = stubApi();
    renderWith(<Harness event={baseEvent} />);
    expect(await screen.findByText("아직 채점하지 않았습니다")).toBeTruthy();
    expect(screen.getByRole("button", { name: "채점하기" })).toBeTruthy();
    expect(calls.some((c) => c.url.endsWith("/score"))).toBe(false);
  });
});

describe("판매율 시뮬레이션 · 민감도(서버 rows · sensitivity)", () => {
  it("기본 85% · 손실 시작 37.5% 미만 · 민감도 +14.2% / −13.5%", async () => {
    stubApi();
    renderWith(<SimulationColumn eventId={baseEvent.id} comparing={false} />);
    const table = await screen.findByRole("table");
    expect(within(table).getByText("+14.2%")).toBeTruthy();
    expect(within(table).getByText("−13.5%")).toBeTruthy();
    expect(within(table).getByText("+25.0%")).toBeTruthy();
    expect(screen.getByRole("slider", { name: "티켓 판매율" })).toBeTruthy();
    await waitFor(() => expect(screen.getByText("37.5% 미만")).toBeTruthy());
  });
});
