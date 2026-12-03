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
 *   /login              로그인(자리, 목업 세션)
 *   /                   → /issue/score
 *   /issue/score        ① STAR Score(목업 응답)
 *   그 밖 메뉴          빈 상태(무엇이 · 언제)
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
