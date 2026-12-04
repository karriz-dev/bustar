import { Alert, Button, Spinner } from "@bustar/ui";
import {
  createBrowserRouter,
  Navigate,
  Outlet,
  type RouteObject,
  useRouteError,
} from "react-router";
import { ConsoleShell, RequireSession } from "./features/shell/ConsoleShell";
import { menuItems } from "./features/shell/menu";
import { useSpaLinks } from "./lib/spaLinks";

/*
 * 백오피스 라우트 — 이 파일 한 곳. 메뉴 경로는 features/shell/menu.ts 에서 온다.
 *   /login                 로그인(POST /auth/login, 데모 계정 고르기)
 *   /                      → /issue/score
 *   /issue/register        행사 등록(S1) — 지금 종목의 입력 수정(PUT /events/{id}/input)
 *   /issue/register/new    새 행사 등록(POST /events)
 *   /issue/score           ① STAR Score(채점 · 보강 비교 · 구조 설계 확정 · 시뮬레이션)
 *   그 밖 메뉴             빈 상태(무엇이 · 언제)
 */

function Root() {
  useSpaLinks();
  return <Outlet />;
}

function Fallback() {
  return (
    <div className="flex h-dvh items-center justify-center bg-bg">
      <Spinner label="화면을 불러오는 중" />
    </div>
  );
}

function RouteError() {
  const error = useRouteError();
  if (import.meta.env.DEV) console.error(error);
  return (
    <div className="flex h-dvh items-center justify-center bg-bg p-6">
      <div className="flex max-w-md flex-col gap-3">
        <Alert variant="danger" title="화면을 열지 못했습니다" live>
          <p>잠시 뒤 다시 시도해 주세요. 계속되면 새로 고침해 주세요.</p>
        </Alert>
        <Button variant="secondary" onClick={() => window.location.reload()}>
          다시 시도
        </Button>
      </div>
    </div>
  );
}

const placeholder = async () => ({
  Component: (await import("./features/placeholder/PlaceholderPage")).PlaceholderPage,
});

export const routes: RouteObject[] = [
  {
    path: "/",
    Component: Root,
    HydrateFallback: Fallback,
    ErrorBoundary: RouteError,
    children: [
      {
        path: "login",
        lazy: async () => ({ Component: (await import("./features/login/LoginPage")).LoginPage }),
      },
      {
        element: (
          <RequireSession>
            <ConsoleShell />
          </RequireSession>
        ),
        children: [
          { index: true, element: <Navigate to="/issue/score" replace /> },
          {
            path: "issue/register",
            lazy: async () => ({
              Component: (await import("./features/register/RegisterPage")).RegisterPage,
            }),
          },
          {
            path: "issue/register/new",
            lazy: async () => ({
              Component: (await import("./features/register/RegisterPage")).RegisterPage,
            }),
          },
          {
            path: "issue/score",
            lazy: async () => ({
              Component: (await import("./features/score/ScorePage")).ScorePage,
            }),
          },
          ...menuItems
            .filter((m) => !m.ready)
            .map((m) => ({ path: m.path.slice(1), lazy: placeholder })),
          { path: "*", lazy: placeholder },
        ],
      },
    ],
  },
];

export function createRouter() {
  return createBrowserRouter(routes);
}
