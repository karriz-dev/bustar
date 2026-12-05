import { Alert, Button, Spinner, UIProvider } from "@bustar/ui";
import {
  createBrowserRouter,
  Navigate,
  Outlet,
  type RouteObject,
  useRouteError,
} from "react-router";
import { ConsoleShell, RequireSession } from "./features/shell/ConsoleShell";
import { menuItems } from "./features/shell/menu";
import { RouterLink } from "./lib/RouterLink";

/*
 * 백오피스 라우트 — 이 파일 한 곳. 메뉴 경로는 features/shell/menu.ts 에서 온다.
 *   /login                 로그인(POST /auth/login, 데모 계정 고르기)
 *   /                      → /issue/score
 *   /issue/register        행사 등록(S1) — 지금 종목의 입력 수정(PUT /events/{id}/input)
 *   /issue/register/new    새 행사 등록(POST /events)
 *   /issue/score           ① STAR Score(채점 · 보강 비교 · 구조 설계 확정 · 시뮬레이션 · 지표별 근거)
 *   /issue/filing          ③ 증권신고서(목차 8개 · 누락 점검 — M2 주소가 없으면 목업)
 *   /issue/launch          STAR Launch(S7) — 지금은 체인 결과 칸 상태 미리보기(목업), 실제 연결은 T13
 *   그 밖 메뉴             빈 상태(무엇이 · 언제)
 */

/** 뿌리: 라우터 링크 주입 — 라이브러리의 안쪽 링크(Sidebar · ButtonLink)도 SPA 이동(design.md 13장) */
function Root() {
  return (
    <UIProvider linkComponent={RouterLink}>
      <Outlet />
    </UIProvider>
  );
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
          {
            path: "issue/filing",
            lazy: async () => ({
              Component: (await import("./features/filing/FilingPage")).FilingPage,
            }),
          },
          {
            path: "issue/launch",
            lazy: async () => ({
              Component: (await import("./features/chain/LaunchPage")).LaunchPage,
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
