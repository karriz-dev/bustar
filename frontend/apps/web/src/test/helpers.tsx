import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import type { ComponentType } from "react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { vi } from "vitest";
import type { User } from "../api/types";
import { useSession } from "../stores/session";

/** 화면 하나를 그 주소에서 그린다(조회 재시도 없음) */
export function renderRoute(path: string, pattern: string, Component: ComponentType) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createMemoryRouter([{ path: pattern, Component }], { initialEntries: [path] });
  return render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

export function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

/** 경로 → 응답. 없는 경로는 404 NOT_FOUND(= 백엔드에 주소가 없음) */
export function stubApi(routes: Record<string, () => Response>) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
    const url = new URL(String(input), "http://localhost");
    const path = url.pathname.replace(/^\/api\/v1/, "");
    const hit = routes[path];
    return hit
      ? hit()
      : json(
          { error: { code: "NOT_FOUND", message: "요청한 주소가 없습니다.", requestId: "r" } },
          404,
        );
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

export const investorA: User = {
  id: "b0000000-0000-4000-8000-00000000000a",
  username: "investor-a",
  displayName: "데모 투자자 A",
  role: "investor",
  roleLabel: "투자자",
  kycStatus: "verified",
  walletLabel: "investor-a",
  authProvider: "password",
  email: "",
};

export function signIn(user: User = investorA) {
  useSession.setState({
    token: "test-token",
    user,
    expiresAt: new Date(Date.now() + 3600_000).toISOString(),
  });
}

export function signOutAll() {
  useSession.setState({ token: null, user: null, expiresAt: null, loggedOut: false });
}
