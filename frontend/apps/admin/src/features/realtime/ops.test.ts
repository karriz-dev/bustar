import { QueryClient } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { SseMessage } from "../../api/sse";
import type { OpsSignal, Role } from "../../api/types";
import { createOpsRealtime, likelyMine, matchesOps, opsTargets, opsToast, parseOps } from "./ops";

const ID = "e-wave";
const OTHER = "e-yeongdo";

/** 콘솔 캐시에 있는 키들(api/queries/*) */
const keys = {
  kycPending: ["admin", "kyc", "pending"],
  kycAll: ["admin", "kyc", "all"],
  list: ["events", "list"],
  detail: ["events", "detail", ID],
  book: ["events", "detail", ID, "subscriptions"],
  chain: ["events", "detail", ID, "chain"],
  promos: ["events", "detail", ID, "promos"],
  score: ["events", "detail", ID, "score", true],
  simulation: ["events", "detail", ID, "simulation", 100],
  otherBook: ["events", "detail", OTHER, "subscriptions"],
  publicEvent: ["public", "event", "WAVE-27"],
  health: ["health"],
} as const;

function hits(topic: string, eventId?: string) {
  const t = opsTargets(topic);
  return Object.entries(keys)
    .filter(([, k]) => matchesOps(k, t, eventId))
    .map(([name]) => name);
}

describe("무효화 표(주제 → 다시 읽을 조회)", () => {
  it("kyc → KYC 대기열(모든 상태) · 체인 기록", () => {
    expect(hits("kyc")).toEqual(["kycPending", "kycAll", "chain"]);
  });
  it("subscription → 종목 목록 · 상세 · 청약 장부(그 종목만)", () => {
    expect(hits("subscription", ID)).toEqual(["list", "detail", "book"]);
  });
  it("종목을 모르면 모든 종목의 장부", () => {
    expect(hits("subscription")).toEqual(["list", "detail", "book", "otherBook"]);
  });
  it("allocation → 장부 · 체인 기록", () => {
    expect(hits("allocation", ID)).toEqual(["list", "detail", "book", "chain"]);
  });
  it("approval → 종목 · 홍보 문구 · 공개 종목", () => {
    expect(hits("approval", ID)).toEqual(["list", "detail", "promos", "publicEvent"]);
  });
  it("chain → 종목 · 장부 · 체인 · 공개 종목", () => {
    expect(hits("chain", ID)).toEqual(["list", "detail", "book", "chain", "publicEvent"]);
  });
  it("booking → 지금 콘솔 화면에는 없음(promotion 키만)", () => {
    expect(hits("booking", ID)).toEqual([]);
    expect(matchesOps(["events", "detail", ID, "promotion"], opsTargets("booking"), ID)).toBe(true);
  });
  it("채점 · 시뮬 · 건강 확인은 어떤 신호에도 다시 읽지 않는다", () => {
    for (const topic of [
      "kyc",
      "subscription",
      "allocation",
      "booking",
      "approval",
      "chain",
      "x",
    ]) {
      expect(hits(topic)).not.toContain("score");
      expect(hits(topic)).not.toContain("simulation");
      expect(hits(topic)).not.toContain("health");
    }
  });
});

const sig = (topic: string, action: string, summary = ""): OpsSignal => ({
  topic,
  action,
  eventCode: "WAVE-27",
  summary,
  at: "2026-12-06T10:00:00Z",
});

describe("토스트(8.6 콘솔 표)", () => {
  it("KYC 신청 — 서버 한 줄 그대로, 누르면 KYC 화면", () => {
    const t = opsToast({
      ...sig("kyc", "applied", "데모 투자자 B 님이 KYC 를 신청했습니다"),
      eventCode: null,
    });
    expect(t?.key).toBe("KYC 신청");
    expect(t?.make(1)).toEqual({
      tone: "info",
      iconOf: "kyc",
      title: "KYC 신청",
      message: "데모 투자자 B 님이 KYC 를 신청했습니다",
      href: "/operate/kyc",
    });
    expect(t?.make(3).title).toBe("KYC 신청 3건");
  });
  it("새 청약은 종목마다 세고, 승인 요청은 세지 않는다", () => {
    expect(opsToast(sig("subscription", "created"))?.make(3).title).toBe("새 청약 3건 · WAVE-27");
    expect(opsToast(sig("allocation", "requested"))?.make(2)).toMatchObject({
      tone: "warning",
      title: "배정 승인 요청 · WAVE-27",
      message: "Checker 승인을 기다립니다.",
      href: "/operate/subscription",
    });
    expect(opsToast(sig("approval", "requested"))?.make(1)).toMatchObject({
      tone: "warning",
      title: "승인 요청 · WAVE-27",
      href: "/issue/approval",
    });
  });
  it("그 밖의 신호는 토스트 없음", () => {
    for (const [topic, action] of [
      ["booking", "created"],
      ["allocation", "delivered"],
      ["allocation", "approved"],
      ["kyc", "approved"],
      ["subscription", "cancelled"],
      ["chain", "issued"],
    ] as const) {
      expect(opsToast(sig(topic, action)), `${topic}/${action}`).toBeNull();
    }
  });
});

describe("parseOps", () => {
  it("모양이 틀리면 버린다", () => {
    expect(parseOps("not json")).toBeNull();
    expect(parseOps('{"topic":"kyc"}')).toBeNull();
    expect(parseOps('{"topic":"kyc","action":"applied","eventCode":null}')).toEqual({
      topic: "kyc",
      action: "applied",
      eventCode: null,
      summary: "",
      at: "",
    });
  });
});

const ops = (s: OpsSignal, id?: string): SseMessage => ({
  event: "ops",
  data: JSON.stringify(s),
  lastEventId: id ?? "",
  hasId: id !== undefined,
});

describe("createOpsRealtime", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  function setup(role: Role = "operator") {
    vi.useFakeTimers();
    const queryClient = new QueryClient();
    queryClient.setQueryData(["events", "list"], {
      items: [{ id: ID, code: "WAVE-27" }],
      page: 1,
      pageSize: 100,
      total: 1,
    });
    for (const k of [keys.kycPending, keys.book, keys.otherBook, keys.score]) {
      queryClient.setQueryData([...k], { x: 1 });
    }
    const toast = vi.fn();
    const rt = createOpsRealtime({ queryClient, toast, role: () => role });
    const stale = (k: readonly unknown[]) =>
      queryClient.getQueryCache().find({ queryKey: [...k], exact: true })?.state.isInvalidated;
    return { queryClient, toast, rt, stale };
  }

  it("KYC 신청 → 대기열 무효화 + 토스트(운영자)", () => {
    const { toast, rt, stale } = setup();
    rt.handle(ops({ ...sig("kyc", "applied", "KYC 신청이 들어왔습니다"), eventCode: null }, "1"));
    expect(stale(keys.kycPending)).toBe(true);
    expect(stale(keys.book)).toBe(false);
    expect(toast).toHaveBeenCalledTimes(1);
    expect(toast.mock.calls[0]?.[0]).toBe("KYC 신청");
  });

  it("eventCode 로 그 종목의 장부만 다시 읽는다", () => {
    const { rt, stale } = setup();
    rt.handle(ops(sig("subscription", "created")));
    expect(stale(keys.book)).toBe(true);
    expect(stale(keys.otherBook)).toBe(false);
    expect(stale(keys.score)).toBe(false);
  });

  it("같은 id 는 한 번만", () => {
    const { toast, rt } = setup();
    rt.handle(ops(sig("kyc", "applied"), "7"));
    rt.handle(ops(sig("kyc", "applied"), "7"));
    expect(toast).toHaveBeenCalledTimes(1);
  });

  it("그 일을 하지 않는 역할에는 토스트 없음(목록은 새로 고침)", () => {
    const { toast, rt, stale } = setup("issuer");
    rt.handle(ops(sig("kyc", "applied")));
    expect(toast).not.toHaveBeenCalled();
    expect(stale(keys.kycPending)).toBe(true);
  });

  it("이 탭에서 막 쓰기를 보냈으면 내 행동의 메아리 — 토스트 없음, 5초 뒤에는 다시", async () => {
    const { queryClient, toast, rt, stale } = setup();
    await queryClient
      .getMutationCache()
      .build(queryClient, { mutationFn: async () => "ok" })
      .execute(undefined);
    expect(likelyMine(queryClient)).toBe(true);
    rt.handle(ops(sig("approval", "requested")));
    expect(toast).not.toHaveBeenCalled();
    expect(stale(keys.book)).toBe(false);
    vi.advanceTimersByTime(5_001);
    rt.handle(ops(sig("approval", "requested")));
    expect(toast).toHaveBeenCalledTimes(1);
  });

  it("ready 는 연결을 시작하기 전에 받은 목록만 다시 읽는다", () => {
    const { rt, stale } = setup();
    rt.connecting(Date.now() - 1);
    rt.handle({ event: "ready", data: "{}", lastEventId: "", hasId: false });
    expect(stale(keys.kycPending)).toBe(false);
    vi.advanceTimersByTime(10);
    rt.connecting(Date.now());
    vi.advanceTimersByTime(10);
    rt.handle({ event: "ready", data: "{}", lastEventId: "", hasId: false });
    expect(stale(keys.kycPending)).toBe(true);
    expect(stale(keys.book)).toBe(true);
    expect(stale(keys.score)).toBe(false);
  });
});
