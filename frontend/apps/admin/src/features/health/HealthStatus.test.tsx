import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { HealthStatus } from "./HealthStatus";

function renderWithQuery() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <HealthStatus />
    </QueryClientProvider>,
  );
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("HealthStatus", () => {
  it("백엔드가 응답하면 '연결됨'", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response("{}", { status: 200, headers: { "content-type": "application/json" } }),
      ),
    );
    renderWithQuery();
    expect(await screen.findByText("연결됨")).toBeTruthy();
  });

  it("프록시가 백엔드에 닿지 못하면(502) '연결 안 됨' + 상태 코드", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("", { status: 502 })),
    );
    renderWithQuery();
    expect(await screen.findByText("연결 안 됨")).toBeTruthy();
    expect(screen.getByText(/HTTP 502/)).toBeTruthy();
  });

  it("응답을 못 받으면 '연결 안 됨' · 응답 없음", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new TypeError("Failed to fetch");
      }),
    );
    renderWithQuery();
    expect(await screen.findByText("연결 안 됨")).toBeTruthy();
    expect(screen.getByText(/응답 없음/)).toBeTruthy();
  });
});
