import { createBrowserRouter, type RouteObject } from "react-router";
import { RequireSession } from "./features/auth/RequireSession";
import { BlankFallback, RootLayout, RouteError } from "./features/shell/RootLayout";
import { TabShell } from "./features/shell/TabShell";

/*
 * 투자자 앱 라우트 — 이 파일 한 곳. 화면은 라우트 단위로 지연 로딩한다(첫 화면을 가볍게).
 * 앱을 열면 스플래시(features/boot — 주소가 아님) → 로그인 관문(RequireSession) → 화면.
 *   /                   홈(부산 이번 주)                          하단 탭 · 로그인 필요
 *   /portfolio          내 투자(보유 · 청약 · 내 공유 링크)        하단 탭 · 로그인 필요
 *   /booking            예매(가상 예매처, ?event=코드)             하단 탭 · 로그인 필요, ?event= 가 있으면 공개(공유 유입)
 *   /wallet             내 지갑(지갑 · KYC · 보유 · 분배 · 보내기)  하단 탭 · 로그인 필요
 *   /notifications      알림(머리말 종 → 목록, 열면 모두 읽음)     탭 없음 · 로그인 필요(design.md 12.16)
 *   /events/:code       종목 페이지 = 행사 랜딩(?s=공유 코드)        공개 · 하단 고정 행동 줄(탭 없음)
 *   /login              로그인 겸 가입(Google · 데모 투자자, ?next=) 탭 없음 · 로그인돼 있으면 next 로
 *   /onboarding/wallet  첫 지갑 만들기(Google 첫 로그인 직후)       탭 없음 · 로그인 필요(스스로 막음)
 * 공개 주소 규칙은 lib/next.ts isPublicPath 한 곳. 알림 link 로 갈 수 있는 주소(isAppPath)도 이 표와 맞춘다.
 * 로그인돼 있는 동안 실시간 스트림(GET /me/stream)은 RootLayout 의 RealtimeBridge 가 잇는다.
 */

export const routes: RouteObject[] = [
  {
    path: "/",
    Component: RootLayout,
    HydrateFallback: BlankFallback,
    ErrorBoundary: RouteError,
    children: [
      {
        Component: RequireSession,
        children: [
          {
            Component: TabShell,
            children: [
              {
                index: true,
                lazy: async () => ({
                  Component: (await import("./features/home/HomePage")).HomePage,
                }),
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
            path: "notifications",
            lazy: async () => ({
              Component: (await import("./features/notifications/NotificationsPage"))
                .NotificationsPage,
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
