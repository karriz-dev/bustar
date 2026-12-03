import { createBrowserRouter, type RouteObject } from "react-router";
import { PageFallback, RootLayout, RouteError } from "./features/shell/RootLayout";
import { TabShell } from "./features/shell/TabShell";

/*
 * 투자자 앱 라우트 — 이 파일 한 곳. 화면은 라우트 단위로 지연 로딩한다(첫 화면을 가볍게).
 *   /                 홈(부산 이번 주)              하단 탭
 *   /portfolio        내 투자(빈 상태)              하단 탭
 *   /booking          예매(빈 상태, ?event=코드)    하단 탭
 *   /wallet           내 지갑(빈 상태)              하단 탭
 *   /events/:code     종목 페이지 = 행사 랜딩        하단 고정 행동 줄(탭 없음)
 */

const placeholders = () => import("./features/placeholder/TabPlaceholders");

export const routes: RouteObject[] = [
  {
    path: "/",
    Component: RootLayout,
    HydrateFallback: PageFallback,
    ErrorBoundary: RouteError,
    children: [
      {
        Component: TabShell,
        children: [
          {
            index: true,
            lazy: async () => ({ Component: (await import("./features/home/HomePage")).HomePage }),
          },
          {
            path: "portfolio",
            lazy: async () => ({ Component: (await placeholders()).PortfolioPage }),
          },
          {
            path: "booking",
            lazy: async () => ({ Component: (await placeholders()).BookingPage }),
          },
          { path: "wallet", lazy: async () => ({ Component: (await placeholders()).WalletPage }) },
          { path: "*", lazy: async () => ({ Component: (await placeholders()).NotFoundPage }) },
        ],
      },
      {
        path: "events/:code",
        lazy: async () => ({ Component: (await import("./features/event/EventPage")).EventPage }),
      },
    ],
  },
];

export function createRouter() {
  return createBrowserRouter(routes);
}
