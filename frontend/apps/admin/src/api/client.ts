/**
 * API 클라이언트 — 두 앱(apps/web · apps/admin)이 같은 꼴로 쓴다. 한쪽을 고치면 다른 쪽도 맞춘다.
 *
 * - 같은 출처 `/api/v1` 만 부른다(Vite 프록시가 백엔드로 넘긴다). 내부 주소를 여기에 적지 않는다.
 * - 인증 머리(Authorization: Bearer) · 요청 번호(X-Request-ID) · 오류 변환을 이곳 한 곳에서 한다.
 * - 오류 본문은 docs/api.md §1.5 의 한 꼴: `{ "error": { code, message, requestId, details } }`.
 *   `message` 는 화면에 그대로 보여도 되는 한국어 문장이라 있으면 그것을 쓰고, 없으면(프록시 502 등) 아래 문장을 쓴다.
 */

export const API_BASE = "/api/v1";

export type ApiErrorKind =
  | "network"
  | "unauthorized"
  | "forbidden"
  | "not-found"
  | "conflict"
  | "invalid"
  | "rate-limited"
  | "unavailable"
  | "server"
  | "unknown";

/** 서버 문장이 없을 때 쓰는 화면의 말 */
const messages: Record<ApiErrorKind, string> = {
  network: "서버에 연결하지 못했습니다. 잠시 뒤 다시 시도해 주세요.",
  unauthorized: "로그인이 필요합니다. 다시 로그인해 주세요.",
  forbidden: "이 작업을 할 권한이 없습니다.",
  "not-found": "요청한 정보를 찾지 못했습니다.",
  conflict: "지금 상태에서는 할 수 없는 일입니다. 화면을 새로 불러온 뒤 다시 시도해 주세요.",
  invalid: "입력값을 확인해 주세요.",
  "rate-limited": "요청이 많아 잠시 막혔습니다. 잠시 뒤 다시 시도해 주세요.",
  unavailable: "서버가 잠시 응답하지 못합니다. 잠시 뒤 다시 시도해 주세요.",
  server: "서버 오류가 났습니다. 잠시 뒤 다시 시도해 주세요.",
  unknown: "요청을 처리하지 못했습니다. 잠시 뒤 다시 시도해 주세요.",
};

export function kindOf(status: number): ApiErrorKind {
  if (status === 0) return "network";
  if (status === 401) return "unauthorized";
  if (status === 403) return "forbidden";
  if (status === 404) return "not-found";
  if (status === 409) return "conflict";
  if (status === 400 || status === 413 || status === 422) return "invalid";
  if (status === 429) return "rate-limited";
  // 502 · 504 는 프록시가 백엔드에 닿지 못한 경우다(백엔드가 다시 뜨는 중)
  if (status === 502 || status === 503 || status === 504) return "unavailable";
  if (status >= 500) return "server";
  return "unknown";
}

/** 422 VALIDATION_FAILED 의 칸별 오류(docs/api.md §1.5) */
export interface FieldError {
  field: string;
  message: string;
}

export class ApiError extends Error {
  /** HTTP 상태. 0 은 응답을 받지 못함(네트워크 · 중단) */
  readonly status: number;
  readonly kind: ApiErrorKind;
  readonly requestId: string;
  /** 계약의 오류 코드(STATE_CONFLICT · VALIDATION_FAILED …). 본문이 없으면 undefined */
  readonly code: string | undefined;
  readonly serverMessage: string | undefined;
  /** 코드에 따라 있거나 없다 */
  readonly details: Record<string, unknown> | undefined;
  /** 429 의 Retry-After(초) */
  readonly retryAfter: number | undefined;

  constructor(init: {
    status: number;
    requestId: string;
    code?: string | undefined;
    serverMessage?: string | undefined;
    details?: Record<string, unknown> | undefined;
    retryAfter?: number | undefined;
  }) {
    const kind = kindOf(init.status);
    super(init.serverMessage ?? messages[kind]);
    this.name = "ApiError";
    this.status = init.status;
    this.kind = kind;
    this.requestId = init.requestId;
    this.code = init.code;
    this.serverMessage = init.serverMessage;
    this.details = init.details;
    this.retryAfter = init.retryAfter;
  }

  /** 422 의 칸별 오류. 없으면 빈 배열 */
  get fieldErrors(): FieldError[] {
    const raw = this.details?.fields;
    if (!Array.isArray(raw)) return [];
    return raw.flatMap((f: unknown) =>
      isRecord(f) && typeof f.field === "string" && typeof f.message === "string"
        ? [{ field: f.field, message: f.message }]
        : [],
    );
  }
}

/**
 * 504 CHAIN_TIMEOUT(§1.5) — 체인 대기 예산을 넘겨 결과를 못 받음. 실패가 아니라 "모름"이다.
 * 쓰기 훅은 끝나면 관련 조회를 다시 읽는다. 같은 요청 키라 다시 눌러도 두 번 실행되지 않는다.
 */
export const CHAIN_TIMEOUT_TEXT =
  "체인 응답을 받지 못했습니다 — 상태를 다시 읽었습니다. 결과가 보이지 않으면 다시 눌러 주세요(두 번 실행되지 않습니다).";

/** 화면에 보일 오류 문장 */
export function errorMessage(error: unknown): string {
  if (error instanceof ApiError)
    return error.code === "CHAIN_TIMEOUT" ? CHAIN_TIMEOUT_TEXT : error.message;
  return messages.unknown;
}

export function isApiError(error: unknown, code?: string): error is ApiError {
  return error instanceof ApiError && (code === undefined || error.code === code);
}

/* ---------- 설정: 앱이 시작할 때 한 번 ---------- */

interface ApiConfig {
  /** Authorization: Bearer … (없으면 머리를 붙이지 않는다) */
  getToken?: () => string | null;
  /** 세션이 죽었을 때(401 UNAUTHENTICATED · SESSION_EXPIRED) — 세션을 지우고 로그인으로 보낸다 */
  onUnauthorized?: () => void;
}

let config: ApiConfig = {};

export function configureApi(next: ApiConfig): void {
  config = next;
}

/* ---------- 요청 ---------- */

export function newRequestId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `req-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null;
}

function readErrorBody(body: unknown): {
  code?: string;
  message?: string;
  requestId?: string;
  details?: Record<string, unknown>;
} {
  if (!isRecord(body) || !isRecord(body.error)) return {};
  const src = body.error;
  const out: ReturnType<typeof readErrorBody> = {};
  if (typeof src.code === "string") out.code = src.code;
  if (typeof src.message === "string" && src.message) out.message = src.message;
  if (typeof src.requestId === "string") out.requestId = src.requestId;
  if (isRecord(src.details)) out.details = src.details;
  return out;
}

async function readBody(res: Response): Promise<unknown> {
  if (res.status === 204) return undefined;
  const text = await res.text();
  if (!text) return undefined;
  const type = res.headers.get("content-type") ?? "";
  if (type.includes("json")) {
    try {
      return JSON.parse(text);
    } catch {
      return text;
    }
  }
  return text;
}

export interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  /** JSON 으로 보낸다 */
  body?: unknown;
  signal?: AbortSignal;
  /** false 면 Authorization 머리를 붙이지 않는다(health · 로그인 · 공개 읽기) */
  auth?: boolean;
  /** 같은 쓰기를 다시 보낼 때 같은 값을 쓰려면 지정한다(멱등 키) */
  requestId?: string;
}

/** 로그인 실패(INVALID_CREDENTIALS)는 세션이 죽은 것이 아니다 — 로그인 화면이 칸 옆에 보인다 */
const SESSION_DEAD = new Set(["UNAUTHENTICATED", "SESSION_EXPIRED"]);

/**
 * `/api/v1` 아래 경로를 부른다. 응답의 타입은 부르는 쪽이 api/types.ts 의 계약 타입으로 정한다.
 * 실패하면 ApiError 를 던진다(성공처럼 보이게 삼키지 않는다).
 */
export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = "GET", body, signal, auth = true } = options;
  const requestId = options.requestId ?? newRequestId();
  const headers = new Headers({ Accept: "application/json", "X-Request-ID": requestId });
  if (body !== undefined) headers.set("Content-Type", "application/json");
  const token = auth ? config.getToken?.() : null;
  if (token) headers.set("Authorization", `Bearer ${token}`);

  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      method,
      headers,
      credentials: "same-origin",
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      ...(signal ? { signal } : {}),
    });
  } catch (cause) {
    // 화면을 떠나 요청을 끊은 것은 오류로 바꾸지 않고 그대로 던진다(TanStack Query 가 처리)
    if (cause instanceof DOMException && cause.name === "AbortError") throw cause;
    throw new ApiError({ status: 0, requestId });
  }

  const data = await readBody(res);
  if (!res.ok) throw failed(res, data, requestId, auth);
  return data as T;
}

/** 실패 응답 → ApiError. 세션이 죽었으면(401) 세션 처리를 부른다 */
function failed(res: Response, data: unknown, requestId: string, auth: boolean): ApiError {
  const parsed = readErrorBody(data);
  const retryAfter = Number(res.headers.get("Retry-After"));
  const error = new ApiError({
    status: res.status,
    requestId: parsed.requestId ?? res.headers.get("X-Request-ID") ?? requestId,
    code: parsed.code,
    serverMessage: parsed.message,
    details: parsed.details,
    retryAfter: Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter : undefined,
  });
  if (error.kind === "unauthorized" && auth && (!error.code || SESSION_DEAD.has(error.code))) {
    config.onUnauthorized?.();
  }
  return error;
}

/**
 * 실시간 스트림(SSE) 열기 — GET `/api/v1…`, 인증 머리 · 요청 번호 · 오류 변환은 apiRequest 와 같다.
 * 성공이면 Response 를 그대로 돌려준다(본문은 부르는 쪽이 api/sse.ts 로 읽는다). 실패는 ApiError(401 이면 세션 처리).
 * 브라우저 EventSource 는 Authorization 머리를 못 실어서 쓰지 않는다.
 */
export async function openStream(
  path: string,
  options: { signal: AbortSignal; lastEventId?: string | null },
): Promise<Response> {
  const requestId = newRequestId();
  const headers = new Headers({
    Accept: "text/event-stream",
    "Cache-Control": "no-cache",
    "X-Request-ID": requestId,
  });
  const token = config.getToken?.();
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (options.lastEventId) headers.set("Last-Event-ID", options.lastEventId);

  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      method: "GET",
      headers,
      credentials: "same-origin",
      cache: "no-store",
      signal: options.signal,
    });
  } catch (cause) {
    if (cause instanceof DOMException && cause.name === "AbortError") throw cause;
    throw new ApiError({ status: 0, requestId });
  }
  if (!res.ok) throw failed(res, await readBody(res), requestId, true);
  return res;
}

export const api = {
  get: <T>(path: string, options?: Omit<RequestOptions, "method" | "body">) =>
    apiRequest<T>(path, { ...options, method: "GET" }),
  post: <T>(path: string, body?: unknown, options?: Omit<RequestOptions, "method" | "body">) =>
    apiRequest<T>(path, { ...options, method: "POST", body }),
  put: <T>(path: string, body?: unknown, options?: Omit<RequestOptions, "method" | "body">) =>
    apiRequest<T>(path, { ...options, method: "PUT", body }),
  patch: <T>(path: string, body?: unknown, options?: Omit<RequestOptions, "method" | "body">) =>
    apiRequest<T>(path, { ...options, method: "PATCH", body }),
  delete: <T>(path: string, options?: Omit<RequestOptions, "method" | "body">) =>
    apiRequest<T>(path, { ...options, method: "DELETE" }),
};
