/**
 * SSE(text/event-stream) 읽기 — 두 앱(apps/web · apps/admin)이 같은 꼴로 쓴다. 한쪽을 고치면 다른 쪽도 맞춘다.
 *
 * 브라우저 EventSource 는 Authorization 머리를 못 실어서 쓰지 않는다. fetch + ReadableStream 으로 받은 글을
 * 이 파서에 조각조각 넣는다(조각 경계가 줄 가운데여도 된다). 새 의존성 없음.
 *
 * 형식(WHATWG HTML "server-sent events" 의 해석 규칙 중 쓰는 것):
 * - 줄 끝은 LF · CRLF · CR. 첫 BOM 은 버린다.
 * - `field: value` — 콜론 뒤 공백 하나는 버린다. 콜론이 없으면 줄 전체가 이름, 값은 빈 글.
 * - `:` 로 시작하는 줄은 주석(서버의 `: ping`) — onComment 로 알린다(살아 있음 확인용).
 * - `event` 이름(없으면 "message") · `data` 여러 줄은 "\n" 으로 잇는다 · `id`(NUL 이 있으면 무시) · `retry` 는 무시.
 * - 빈 줄에서 한 건을 내보낸다. data 가 한 줄도 없으면 내보내지 않는다(id 만 바뀐다).
 */

export interface SseMessage {
  /** 이 건까지의 마지막 id(`id:` 가 없던 건은 앞 건의 id 를 잇는다 — 다시 붙을 때 Last-Event-ID 로 보낸다) */
  lastEventId: string;
  /** 이 건에 `id:` 줄이 있었나 */
  hasId: boolean;
  event: string;
  data: string;
}

export class SseParser {
  private buffer = "";
  private started = false;
  /** 앞 조각이 CR 로 끝났으면 다음 조각 첫 LF 는 같은 줄 끝(CRLF)이다 */
  private pendingCr = false;
  private eventName = "";
  private dataLines: string[] = [];
  private hasData = false;
  private sawId = false;
  private lastId = "";

  constructor(private readonly onComment?: (text: string) => void) {}

  /** 받은 글 한 조각 → 완성된 건들 */
  feed(chunk: string): SseMessage[] {
    let text = chunk;
    if (!this.started && text.length > 0) {
      this.started = true;
      if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
    }
    if (this.pendingCr && text.startsWith("\n")) text = text.slice(1);
    this.pendingCr = false;
    this.buffer += text;

    const out: SseMessage[] = [];
    let start = 0;
    for (let i = 0; i < this.buffer.length; i++) {
      const c = this.buffer.charCodeAt(i);
      if (c !== 10 && c !== 13) continue;
      const line = this.buffer.slice(start, i);
      if (c === 13) {
        if (i + 1 < this.buffer.length) {
          if (this.buffer.charCodeAt(i + 1) === 10) i++;
        } else {
          this.pendingCr = true;
        }
      }
      start = i + 1;
      const msg = this.line(line);
      if (msg) out.push(msg);
    }
    this.buffer = this.buffer.slice(start);
    return out;
  }

  /** 지금까지의 마지막 id(빈 글이면 없음) */
  get lastEventId(): string {
    return this.lastId;
  }

  private line(line: string): SseMessage | null {
    if (line === "") return this.dispatch();
    if (line.startsWith(":")) {
      this.onComment?.(line.slice(1).trimStart());
      return null;
    }
    const colon = line.indexOf(":");
    const field = colon === -1 ? line : line.slice(0, colon);
    let value = colon === -1 ? "" : line.slice(colon + 1);
    if (value.startsWith(" ")) value = value.slice(1);
    switch (field) {
      case "event":
        this.eventName = value;
        break;
      case "data":
        this.dataLines.push(value);
        this.hasData = true;
        break;
      case "id":
        if (!value.includes("\u0000")) {
          this.lastId = value;
          this.sawId = true;
        }
        break;
      default:
        // retry · 모르는 이름은 무시한다
        break;
    }
    return null;
  }

  private dispatch(): SseMessage | null {
    const msg: SseMessage | null = this.hasData
      ? {
          lastEventId: this.lastId,
          hasId: this.sawId,
          event: this.eventName || "message",
          data: this.dataLines.join("\n"),
        }
      : null;
    this.eventName = "";
    this.dataLines = [];
    this.hasData = false;
    this.sawId = false;
    return msg;
  }
}

/* ---------- 다시 붙기 간격 ---------- */

export const BACKOFF_BASE_MS = 1_000;
export const BACKOFF_MAX_MS = 30_000;
/** 429 STREAM_LIMIT — 한도가 풀릴 때까지 더 길게(Retry-After 가 더 길면 그것) */
export const RATE_LIMITED_MIN_MS = 60_000;
/** 404 — 서버에 스트림 주소가 아직 없다(배포 전). 화면은 조회만으로도 맞으니 아주 드물게 다시 본다 */
export const MISSING_ROUTE_MS = 5 * 60_000;

/**
 * n 번째(0부터) 실패 뒤 기다릴 시간: 1초 → 2 → 4 … 30초(상한) 지수 백오프에 흔들림(equal jitter — 절반은 고정,
 * 절반은 무작위)을 더한다. 여러 탭 · 여러 사람이 같은 때에 한꺼번에 다시 붙지 않게.
 */
export function backoffDelay(attempt: number, random: () => number = Math.random): number {
  const capped = Math.min(BACKOFF_MAX_MS, BACKOFF_BASE_MS * 2 ** Math.max(0, attempt));
  return Math.round(capped / 2 + random() * (capped / 2));
}

/** 429 일 때 기다릴 시간 — 최소 1분(+ 최대 30초 흔들림), 서버가 Retry-After 를 더 길게 주면 그것 */
export function rateLimitedDelay(
  retryAfterSec: number | undefined,
  random: () => number = Math.random,
): number {
  const floor = Math.max(RATE_LIMITED_MIN_MS, (retryAfterSec ?? 0) * 1_000);
  return Math.round(floor + random() * 30_000);
}

/* ---------- 같은 id 두 번 처리 안 함 ---------- */

/** 처리한 id 를 최근 n 개까지 기억한다(다시 붙을 때 서버가 다시 보낸 건 · 여러 경로로 온 같은 건을 거른다) */
export class SeenIds {
  private readonly order: string[] = [];
  private readonly set = new Set<string>();

  constructor(private readonly capacity = 500) {}

  /** 처음 보는 id 면 기억하고 true, 본 적 있으면 false */
  add(id: string): boolean {
    if (this.set.has(id)) return false;
    this.set.add(id);
    this.order.push(id);
    if (this.order.length > this.capacity) {
      const old = this.order.shift();
      if (old !== undefined) this.set.delete(old);
    }
    return true;
  }

  has(id: string): boolean {
    return this.set.has(id);
  }

  clear(): void {
    this.order.length = 0;
    this.set.clear();
  }
}
