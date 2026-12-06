import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "./client";
import type { SseMessage } from "./sse";
import { LiveStream, type StreamStatus } from "./stream";

/** 열어 둔 채로 글을 밀어 넣을 수 있는 SSE 응답 */
function sseResponse() {
  const encoder = new TextEncoder();
  let ctrl: ReadableStreamDefaultController<Uint8Array> | null = null;
  const body = new ReadableStream<Uint8Array>({
    start(c) {
      ctrl = c;
    },
  });
  return {
    response: new Response(body, { headers: { "content-type": "text/event-stream" } }),
    push(text: string) {
      ctrl?.enqueue(encoder.encode(text));
    },
    close() {
      ctrl?.close();
    },
  };
}

type OpenCall = { path: string; lastEventId: string | null | undefined; signal: AbortSignal };

function setup(open: (call: OpenCall) => Promise<Response>) {
  const calls: OpenCall[] = [];
  const messages: SseMessage[] = [];
  const statuses: { s: StreamStatus; delayMs?: number }[] = [];
  const stream = new LiveStream({
    path: "/me/stream",
    onMessage: (m) => messages.push(m),
    onStatus: (s, d) =>
      statuses.push({ s, ...(d?.delayMs !== undefined ? { delayMs: d.delayMs } : {}) }),
    random: () => 1,
    open: (path, o) => {
      const call = { path, lastEventId: o.lastEventId, signal: o.signal };
      calls.push(call);
      return open(call);
    },
  });
  return { stream, calls, messages, statuses };
}

const flush = async () => {
  for (let i = 0; i < 10; i++) await Promise.resolve();
};

describe("LiveStream", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("붙으면 건을 넘기고, 서버가 닫으면 백오프 뒤 Last-Event-ID 로 다시 붙는다", async () => {
    const first = sseResponse();
    const second = sseResponse();
    const queue = [first, second];
    const t = setup(async () => {
      const next = queue.shift();
      if (!next) throw new Error("no more");
      return next.response;
    });
    t.stream.start();
    await flush();
    first.push(
      'event: ready\ndata: {"unread":1}\n\nid: 42\nevent: notification\ndata: {"id":"42"}\n\n',
    );
    await flush();
    expect(t.messages.map((m) => m.event)).toEqual(["ready", "notification"]);
    expect(t.stream.state).toBe("open");

    first.close();
    await flush();
    // ready 를 받았으니 첫 번째 백오프(흔들림 최대 → 1초)
    expect(t.statuses.at(-1)).toEqual({ s: "waiting", delayMs: 1_000 });
    vi.advanceTimersByTime(1_000);
    await flush();
    expect(t.calls).toHaveLength(2);
    expect(t.calls[1]?.lastEventId).toBe("42");
    t.stream.stop();
  });

  it("실패가 이어지면 1 → 2 → 4초 … 로 늘고, ready 를 받으면 처음으로", async () => {
    let fail = 3;
    const ok = sseResponse();
    const t = setup(async () => {
      if (fail-- > 0) throw new ApiError({ status: 503, requestId: "r" });
      return ok.response;
    });
    t.stream.start();
    await flush();
    const delays: number[] = [];
    for (let i = 0; i < 3; i++) {
      const last = t.statuses.at(-1);
      expect(last?.s).toBe("waiting");
      delays.push(last?.delayMs ?? -1);
      vi.advanceTimersByTime(last?.delayMs ?? 0);
      await flush();
    }
    expect(delays).toEqual([1_000, 2_000, 4_000]);
    expect(t.stream.state).toBe("open");
    ok.push("event: ready\ndata: {}\n\n");
    await flush();
    ok.close();
    await flush();
    expect(t.statuses.at(-1)).toEqual({ s: "waiting", delayMs: 1_000 });
    t.stream.stop();
  });

  it("bye 를 받으면 곧바로(1초 안) 다시 붙는다", async () => {
    const first = sseResponse();
    const t = setup(async () => (t.calls.length === 1 ? first.response : sseResponse().response));
    t.stream.start();
    await flush();
    first.push("event: bye\ndata: {}\n\n");
    first.close();
    await flush();
    expect(t.statuses.at(-1)?.s).toBe("waiting");
    expect(t.statuses.at(-1)?.delayMs).toBeLessThanOrEqual(1_000);
    t.stream.stop();
  });

  it("401 이면 멈추고 다시 붙지 않는다", async () => {
    const t = setup(async () => {
      throw new ApiError({ status: 401, requestId: "r", code: "SESSION_EXPIRED" });
    });
    t.stream.start();
    await flush();
    expect(t.stream.state).toBe("stopped");
    vi.advanceTimersByTime(10 * 60_000);
    await flush();
    expect(t.calls).toHaveLength(1);
  });

  it("429 는 1분 넘게 기다리고, 탭이 다시 보여도 건너뛰지 않는다", async () => {
    const t = setup(async () => {
      throw new ApiError({ status: 429, requestId: "r", code: "STREAM_LIMIT" });
    });
    t.stream.start();
    await flush();
    const last = t.statuses.at(-1);
    expect(last?.s).toBe("waiting");
    expect(last?.delayMs).toBeGreaterThanOrEqual(60_000);
    document.dispatchEvent(new Event("visibilitychange"));
    await flush();
    expect(t.calls).toHaveLength(1);
    t.stream.stop();
  });

  it("보통 기다림은 탭이 다시 보이면 바로 붙는다", async () => {
    let n = 0;
    const t = setup(async () => {
      n++;
      if (n === 1) throw new ApiError({ status: 0, requestId: "r" });
      return sseResponse().response;
    });
    t.stream.start();
    await flush();
    expect(t.stream.state).toBe("waiting");
    document.dispatchEvent(new Event("visibilitychange"));
    await flush();
    expect(t.calls).toHaveLength(2);
    expect(t.stream.state).toBe("open");
    t.stream.stop();
  });

  it("45초 동안 아무것도 안 오면 끊고 다시 붙는다 · ping 은 살아 있음으로 센다", async () => {
    const first = sseResponse();
    const t = setup(async () => (t.calls.length === 1 ? first.response : sseResponse().response));
    t.stream.start();
    await flush();
    vi.advanceTimersByTime(40_000);
    first.push(": ping\n\n");
    await flush();
    vi.advanceTimersByTime(40_000);
    await flush();
    expect(t.stream.state).toBe("open");
    vi.advanceTimersByTime(6_000);
    await flush();
    expect(t.stream.state).toBe("waiting");
    t.stream.stop();
  });

  it("stop 하면 연결을 끊고 더 붙지 않는다", async () => {
    const first = sseResponse();
    const t = setup(async () => first.response);
    t.stream.start();
    await flush();
    t.stream.stop();
    expect(t.calls[0]?.signal.aborted).toBe(true);
    vi.advanceTimersByTime(60_000);
    await flush();
    expect(t.calls).toHaveLength(1);
    expect(t.stream.state).toBe("stopped");
  });

  it("스트림이 아닌 응답(HTML 등)은 실패로 보고 백오프", async () => {
    const t = setup(
      async () => new Response("<html>", { headers: { "content-type": "text/html" } }),
    );
    t.stream.start();
    await flush();
    expect(t.stream.state).toBe("waiting");
    t.stream.stop();
  });
});
