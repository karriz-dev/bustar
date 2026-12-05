import { createBrowserRouter, type RouteObject } from "react-router";
import { PageFallback, RootLayout, RouteError } from "./features/shell/RootLayout";
import { TabShell } from "./features/shell/TabShell";

/*
 * 투자자 앱 라우트 — 이 파일 한 곳. 화면은 라우트 단위로 지연 로딩한다(첫 화면을 가볍게).
 *   /                   홈(부산 이번 주)                          하단 탭
 *   /portfolio          내 투자(보유 · 청약 · 내 공유 링크)        하단 탭 · 로그인 필요(빈 상태 + 로그인)
 *   /booking            예매(가상 예매처, ?event=코드)             하단 탭 · 로그인 없음
 *   /wallet             내 지갑(지갑 · KYC · 보유 · 분배 · 보내기)  하단 탭 · 로그인 필요(빈 상태 + 로그인)
 *   /events/:code       종목 페이지 = 행사 랜딩(?s=공유 코드)        하단 고정 행동 줄(탭 없음)
 *   /login              로그인(Google · 데모 투자자, ?next=)        탭 없음
 *   /onboarding/wallet  첫 지갑 만들기(Google 첫 로그인 직후)       탭 없음
 */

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
            lazy: async () => ({
              Component: (await import("./features/portfolio/PortfolioPage")).PortfolioPage,
            }),
          },
          {
            path: "booking",
            lazy: async () => ({
              Component: (await import("./features/booking/BookingPage")).BookingPage,
            }),
          },
          {
            path: "wallet",
            lazy: async () => ({
              Component: (await import("./features/wallet/WalletPage")).WalletPage,
            }),
          },
          {
            path: "*",
            lazy: async () => ({
              Component: (await import("./features/placeholder/TabPlaceholders")).NotFoundPage,
            }),
          },
        ],
      },
      {
        path: "events/:code",
        lazy: async () => ({ Component: (await import("./features/event/EventPage")).EventPage }),
      },
      {
        path: "login",
        lazy: async () => ({ Component: (await import("./features/auth/LoginPage")).LoginPage }),
      },
      {
        path: "onboarding/wallet",
        lazy: async () => ({
          Component: (await import("./features/auth/OnboardingWalletPage")).OnboardingWalletPage,
        }),
      },
    ],
  },
];

export function createRouter() {
  return createBrowserRouter(routes);
}
