import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError, apiRequest, configureApi } from "./client";

function jsonResponse(status: number, body: unknown, headers: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", ...headers },
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
  configureApi({});
});

describe("apiRequest", () => {
  it("같은 출처 /api/v1 로 요청 번호 · 인증 머리를 붙여 부른다", async () => {
    const fetchMock = vi.fn(async () => jsonResponse(200, { ok: true }));
    vi.stubGlobal("fetch", fetchMock);
    configureApi({ getToken: () => "t0k" });

    await expect(apiRequest<{ ok: boolean }>("/things")).resolves.toEqual({ ok: true });

    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("/api/v1/things");
    const headers = new Headers(init.headers);
    expect(headers.get("Authorization")).toBe("Bearer t0k");
    expect(headers.get("X-Request-ID")).toBeTruthy();
  });

  it("auth: false 면 인증 머리를 붙이지 않는다", async () => {
    const fetchMock = vi.fn(async () => jsonResponse(200, {}));
    vi.stubGlobal("fetch", fetchMock);
    configureApi({ getToken: () => "t0k" });

    await apiRequest("/health", { auth: false });

    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(new Headers(init.headers).get("Authorization")).toBeNull();
  });

  it("응답을 못 받으면 status 0 · network 오류로 바꾼다", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new TypeError("Failed to fetch");
      }),
    );
    const err = await apiRequest("/health").catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect((err as ApiError).status).toBe(0);
    expect((err as ApiError).kind).toBe("network");
    expect((err as ApiError).message).toContain("연결하지 못했습니다");
  });

  it.each([
    [401, "unauthorized"],
    [403, "forbidden"],
    [409, "conflict"],
    [422, "invalid"],
    [429, "rate-limited"],
    [502, "unavailable"],
    [503, "unavailable"],
  ])("HTTP %i → %s", async (status, kind) => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => jsonResponse(status, { error: { code: "X", message: "server says" } })),
    );
    const err = (await apiRequest("/x").catch((e: unknown) => e)) as ApiError;
    expect(err.kind).toBe(kind);
    expect(err.code).toBe("X");
    expect(err.serverMessage).toBe("server says");
  });

  it("오류 본문(§1.5)의 message · requestId · details.fields 를 읽는다", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        jsonResponse(422, {
          error: {
            code: "VALIDATION_FAILED",
            message: "입력값을 확인해 주세요.",
            requestId: "rid-1",
            details: {
              fields: [
                { field: "input.projectCost", message: "사업비는 0보다 큰 금액으로 적어 주세요." },
              ],
            },
          },
        }),
      ),
    );
    const err = (await apiRequest("/events", { method: "POST", body: {} }).catch(
      (e: unknown) => e,
    )) as ApiError;
    expect(err.requestId).toBe("rid-1");
    expect(err.message).toBe("입력값을 확인해 주세요.");
    expect(err.fieldErrors).toEqual([
      { field: "input.projectCost", message: "사업비는 0보다 큰 금액으로 적어 주세요." },
    ]);
  });

  it("서버 문장이 없으면(프록시 502) 화면의 말을 쓴다", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("Bad Gateway", { status: 502 })),
    );
    const err = (await apiRequest("/x").catch((e: unknown) => e)) as ApiError;
    expect(err.message).toContain("잠시 응답하지 못합니다");
  });

  it("로그인 실패(INVALID_CREDENTIALS)는 세션이 죽은 것이 아니다 — onUnauthorized 를 부르지 않는다", async () => {
    const onUnauthorized = vi.fn();
    configureApi({ onUnauthorized });
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        jsonResponse(401, {
          error: { code: "INVALID_CREDENTIALS", message: "틀림", requestId: "r" },
        }),
      ),
    );
    await apiRequest("/auth/login", { method: "POST", body: {}, auth: false }).catch(
      () => undefined,
    );
    expect(onUnauthorized).not.toHaveBeenCalled();
  });

  it("401 이면 onUnauthorized 를 부른다", async () => {
    const onUnauthorized = vi.fn();
    configureApi({ onUnauthorized });
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => jsonResponse(401, {})),
    );
    await apiRequest("/x").catch(() => undefined);
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
  });
});
