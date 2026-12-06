import { describe, expect, it } from "vitest";
import {
  BACKOFF_MAX_MS,
  backoffDelay,
  RATE_LIMITED_MIN_MS,
  rateLimitedDelay,
  SeenIds,
  SseParser,
} from "./sse";

describe("SseParser", () => {
  it("서버 계약의 ready · notification · ping · bye 를 읽는다", () => {
    const pings: string[] = [];
    const p = new SseParser((c) => pings.push(c));
    const out = p.feed(
      [
        "event: ready",
        'data: {"unread":2,"serverTime":"2026-12-06T10:00:00Z"}',
        "",
        "id: 123",
        "event: notification",
        'data: {"id":"123","type":"kyc.verified"}',
        "",
        ": ping",
        "",
        "event: bye",
        "data: {}",
        "",
        "",
      ].join("\n"),
    );
    expect(out).toEqual([
      {
        event: "ready",
        data: '{"unread":2,"serverTime":"2026-12-06T10:00:00Z"}',
        lastEventId: "",
        hasId: false,
      },
      {
        event: "notification",
        data: '{"id":"123","type":"kyc.verified"}',
        lastEventId: "123",
        hasId: true,
      },
      { event: "bye", data: "{}", lastEventId: "123", hasId: false },
    ]);
    expect(pings).toEqual(["ping"]);
    expect(p.lastEventId).toBe("123");
  });

  it("조각 경계가 줄 가운데 · CRLF 가운데여도 같게 읽는다", () => {
    const whole = "id: 7\r\nevent: ops\r\ndata: a\r\ndata: b\r\n\r\n";
    for (let cut = 1; cut < whole.length; cut++) {
      const p = new SseParser();
      const out = [...p.feed(whole.slice(0, cut)), ...p.feed(whole.slice(cut))];
      expect(out, `cut ${cut}`).toEqual([
        { event: "ops", data: "a\nb", lastEventId: "7", hasId: true },
      ]);
    }
  });

  it("CR 줄 끝 · BOM · 콜론 뒤 공백 없음 · 콜론 없는 줄 · retry 무시", () => {
    const p = new SseParser();
    const out = p.feed("﻿data:x\rretry: 3000\rdata\r\r");
    expect(out).toEqual([{ event: "message", data: "x\n", lastEventId: "", hasId: false }]);
  });

  it("data 가 없는 건은 내보내지 않고 id 만 기억한다 · NUL 이 든 id 는 무시", () => {
    const p = new SseParser();
    expect(p.feed("id: 5\nevent: x\n\n")).toEqual([]);
    expect(p.lastEventId).toBe("5");
    expect(p.feed("id: a\u0000b\ndata: y\n\n")).toEqual([
      { event: "message", data: "y", lastEventId: "5", hasId: false },
    ]);
  });

  it("빈 줄이 오기 전에는 내보내지 않는다", () => {
    const p = new SseParser();
    expect(p.feed("event: ready\ndata: {}\n")).toEqual([]);
    expect(p.feed("\n")).toHaveLength(1);
  });
});

describe("backoffDelay", () => {
  it("1초 → 30초 지수 백오프, 흔들림은 절반 폭", () => {
    const low = () => 0;
    const high = () => 1;
    expect([0, 1, 2, 3, 4, 5, 9].map((n) => backoffDelay(n, high))).toEqual([
      1_000, 2_000, 4_000, 8_000, 16_000, 30_000, 30_000,
    ]);
    expect(backoffDelay(0, low)).toBe(500);
    expect(backoffDelay(20, low)).toBe(BACKOFF_MAX_MS / 2);
  });

  it("429 는 최소 1분, Retry-After 가 길면 그것", () => {
    expect(rateLimitedDelay(undefined, () => 0)).toBe(RATE_LIMITED_MIN_MS);
    expect(rateLimitedDelay(10, () => 0)).toBe(RATE_LIMITED_MIN_MS);
    expect(rateLimitedDelay(120, () => 0)).toBe(120_000);
    expect(rateLimitedDelay(undefined, () => 1)).toBe(RATE_LIMITED_MIN_MS + 30_000);
  });
});

describe("SeenIds", () => {
  it("같은 id 는 한 번만 통과, 오래된 것은 잊는다", () => {
    const s = new SeenIds(2);
    expect(s.add("1")).toBe(true);
    expect(s.add("1")).toBe(false);
    expect(s.add("2")).toBe(true);
    expect(s.add("3")).toBe(true);
    expect(s.has("1")).toBe(false);
    expect(s.add("1")).toBe(true);
  });
});
