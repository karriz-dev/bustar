import { ApiError, openStream } from "./client";
import {
  backoffDelay,
  MISSING_ROUTE_MS,
  rateLimitedDelay,
  type SseMessage,
  SseParser,
} from "./sse";

/**
 * 실시간 스트림 하나(로그인돼 있는 동안 탭마다 하나) — 두 앱이 같은 꼴로 쓴다. 한쪽을 고치면 다른 쪽도 맞춘다.
 *   투자자: GET /me/stream · 콘솔: GET /admin/stream (Bearer, 다시 붙을 때 Last-Event-ID)
 *   서버가 보내는 것: `event: ready`(붙음) · `id:` + 일 · 20초마다 `: ping` · 15분이면 `event: bye` 뒤 닫힘 · 한도를 넘으면 429.
 *
 * 다시 붙기(끊김은 조용히 — 화면은 조회만으로도 맞다):
 * - 네트워크 · 5xx · 서버가 그냥 닫음 · 45초 동안 아무것도(ping 포함) 안 옴 → 1초 → 30초 지수 백오프 + 흔들림.
 *   `ready` 를 받으면 횟수를 처음으로 되돌린다.
 * - `bye`(서버가 정한 15분) → 곧바로(0~1초 흔들림) 다시 붙는다.
 * - 429 STREAM_LIMIT → 최소 1분(Retry-After 가 더 길면 그것). 404(서버에 주소 없음) → 5분.
 * - 401 · 403 → 멈춘다(401 의 세션 처리는 api/client.ts 가 한다 — 로그인으로 보냄).
 * - 탭이 다시 보이거나 네트워크가 돌아오면: 기다리는 중이면 바로 붙고, 붙어 있는데 오래 조용했으면 다시 붙는다.
 */

export type StreamStatus = "idle" | "connecting" | "open" | "waiting" | "stopped";

export interface LiveStreamOptions {
  /** `/me/stream` · `/admin/stream` */
  path: string;
  /** ready · notification · ops · bye … 한 건씩(이름은 msg.event) */
  onMessage: (msg: SseMessage) => void;
  onStatus?: (status: StreamStatus, detail?: { delayMs?: number }) => void;
  /** 이 시간 동안 아무것도(ping 포함) 안 오면 끊긴 것으로 본다. 서버 ping 20초의 두 배 남짓 */
  idleTimeoutMs?: number;
  /** 시험용 */
  open?: typeof openStream;
  random?: () => number;
}

const IDLE_TIMEOUT_MS = 45_000;
/** bye 뒤 다시 붙기 — 여러 탭이 같은 때에 붙지 않게 0~1초 흔들림 */
const AFTER_BYE_MAX_MS = 1_000;

export class LiveStream {
  private readonly opts: LiveStreamOptions;
  private readonly open: typeof openStream;
  private readonly random: () => number;
  private readonly idleTimeoutMs: number;

  private running = false;
  /** 연결 한 번마다 +1 — 멈춤 · 다시 붙음으로 낡은 읽기 고리가 뒤늦게 일하지 않게 */
  private generation = 0;
  private controller: AbortController | null = null;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  private idleTimer: ReturnType<typeof setTimeout> | null = null;
  private attempt = 0;
  private lastEventId: string | null = null;
  private lastActivity = 0;
  private status: StreamStatus = "idle";
  /** 429 · 404 의 긴 기다림은 탭이 보여도 건너뛰지 않는다 */
  private longWait = false;

  constructor(opts: LiveStreamOptions) {
    this.opts = opts;
    this.open = opts.open ?? openStream;
    this.random = opts.random ?? Math.random;
    this.idleTimeoutMs = opts.idleTimeoutMs ?? IDLE_TIMEOUT_MS;
  }

  get state(): StreamStatus {
    return this.status;
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.listen(true);
    void this.connect();
  }

  stop(): void {
    if (!this.running) return;
    this.running = false;
    this.generation++;
    this.listen(false);
    this.clearTimers();
    this.controller?.abort();
    this.controller = null;
    this.setStatus("stopped");
  }

  /** 탭이 다시 보임 · 네트워크가 돌아옴 */
  private readonly wake = (): void => {
    if (!this.running) return;
    if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
    if (this.status === "waiting" && !this.longWait) {
      this.clearTimers();
      void this.connect();
      return;
    }
    if (this.status === "open" && Date.now() - this.lastActivity > this.idleTimeoutMs) {
      void this.connect();
    }
  };

  private listen(on: boolean): void {
    if (typeof document !== "undefined") {
      if (on) document.addEventListener("visibilitychange", this.wake);
      else document.removeEventListener("visibilitychange", this.wake);
    }
    if (typeof window !== "undefined") {
      if (on) window.addEventListener("online", this.wake);
      else window.removeEventListener("online", this.wake);
    }
  }

  private setStatus(status: StreamStatus, detail?: { delayMs?: number }): void {
    this.status = status;
    this.opts.onStatus?.(status, detail);
  }

  private clearTimers(): void {
    if (this.retryTimer !== null) clearTimeout(this.retryTimer);
    if (this.idleTimer !== null) clearTimeout(this.idleTimer);
    this.retryTimer = null;
    this.idleTimer = null;
  }

  /** 무엇이든 받았다 — 조용함 감시를 다시 건다 */
  private touch(gen: number, controller: AbortController): void {
    this.lastActivity = Date.now();
    if (this.idleTimer !== null) clearTimeout(this.idleTimer);
    this.idleTimer = setTimeout(() => {
      // 반쯤 열린 연결(모바일 망 전환 등) — 끊고 백오프로 다시 붙는다
      if (gen === this.generation) controller.abort();
    }, this.idleTimeoutMs);
  }

  private schedule(delayMs: number, long = false): void {
    if (!this.running) return;
    this.clearTimers();
    this.longWait = long;
    this.setStatus("waiting", { delayMs });
    this.retryTimer = setTimeout(() => {
      this.retryTimer = null;
      void this.connect();
    }, delayMs);
  }

  private async connect(): Promise<void> {
    if (!this.running) return;
    const gen = ++this.generation;
    this.clearTimers();
    this.controller?.abort();
    const controller = new AbortController();
    this.controller = controller;
    this.longWait = false;
    this.setStatus("connecting");

    let bye = false;
    try {
      const res = await this.open(this.opts.path, {
        signal: controller.signal,
        lastEventId: this.lastEventId,
      });
      if (gen !== this.generation) return;
      const type = res.headers.get("content-type") ?? "";
      if (!res.body || !type.includes("text/event-stream")) {
        throw new Error(`스트림이 아닌 응답(${type || "형식 없음"})`);
      }
      this.setStatus("open");
      this.touch(gen, controller);
      const parser = new SseParser();
      const decoder = new TextDecoder();
      const reader = res.body.getReader();
      // 끊을 때(멈춤 · 조용함 감시 · 새 연결) 읽기도 바로 끝낸다
      controller.signal.addEventListener("abort", () => void reader.cancel().catch(() => {}), {
        once: true,
      });
      for (;;) {
        const { value, done } = await reader.read();
        if (gen !== this.generation) return;
        if (done) break;
        this.touch(gen, controller);
        for (const msg of parser.feed(decoder.decode(value, { stream: true }))) {
          if (msg.lastEventId) this.lastEventId = msg.lastEventId;
          if (msg.event === "ready") this.attempt = 0;
          if (msg.event === "bye") bye = true;
          try {
            this.opts.onMessage(msg);
          } catch (e) {
            if (import.meta.env.DEV) console.error("실시간 처리 오류", e);
          }
        }
      }
      // 서버가 닫았다
      if (gen !== this.generation) return;
      if (bye) {
        this.attempt = 0;
        this.schedule(Math.round(this.random() * AFTER_BYE_MAX_MS));
      } else {
        this.schedule(backoffDelay(this.attempt++, this.random));
      }
    } catch (e) {
      // 멈춤(stop) · 새 연결이 앞 연결을 끊은 경우는 조용히 끝
      if (gen !== this.generation) return;
      if (e instanceof ApiError) {
        if (e.status === 401 || e.status === 403) {
          this.running = false;
          this.listen(false);
          this.clearTimers();
          this.setStatus("stopped");
          return;
        }
        if (e.status === 429) {
          this.schedule(rateLimitedDelay(e.retryAfter, this.random), true);
          return;
        }
        if (e.status === 404) {
          this.schedule(MISSING_ROUTE_MS, true);
          return;
        }
      }
      this.schedule(backoffDelay(this.attempt++, this.random));
    }
  }
}
