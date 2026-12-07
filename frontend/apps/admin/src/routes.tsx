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
 *   /issue/ad-review       ④ 광고 심사(홍보 문구 3분류 T10 · 광고 심사로 보내기 — Maker)
 *   /issue/approval        ⑤ 승인 · 제출(Checker 승인 · 공시 확인)
 *   /issue/launch          STAR Launch(S7) — 발행 · KYC · 전송 · 거부 두 겹(api.md §5.4)
 *   /operate/kyc           KYC · 허가 목록 — 데모 KYC 승인(체인 허가 목록 + 잠김 풀기) · 반려 · 철회(§5.3.3)
 *   /operate/subscription  청약 · 배정 — 청약 열기 → 배정 요청(Maker) · 승인(Checker) → 배정분 전송(§5.3.5)
 *   /operate/sales         매출 연동(S8) — 가상 판매 배치 · 판매율 · 65.3% 선
 *   /operate/settlement    정산 · 분배(S9) — 정산 요약 → 분배(vKRW) → 소각(공급량 0). 정산 확정은 /trust/settlement
 *   /operate/disclosure    공시 — 투자자 앱에 실린 판매율 · 정산 보고
 *   /trust/ledger          신탁 계좌(모의) — 원장(줄마다 잔액) · 대사 5개(§0.15.2)
 *   /trust/drawdown        사업비 인출 M1~M4 — 발행인(SPC) 요청 → 신탁 승인(§0.15.3)
 *   /trust/settlement      정산 요청(발행인(SPC)) → 정산 확정(신탁) — 분배 · 소각은 /operate/settlement(§0.15.4)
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
      // 증권신고서 PDF · 인쇄(A4, 콘솔 셸 없이 · 로그인 필요) — ?event=<id>&version=<판>
      {
        path: "issue/filing/print",
        lazy: async () => ({
          Component: (await import("./features/filing/FilingPrintPage")).FilingPrintRoute,
        }),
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
            path: "issue/ad-review",
            lazy: async () => ({
              Component: (await import("./features/approval/AdReviewPage")).AdReviewPage,
            }),
          },
          {
            path: "issue/approval",
            lazy: async () => ({
              Component: (await import("./features/approval/ApprovalPage")).ApprovalPage,
            }),
          },
          {
            path: "operate/sales",
            lazy: async () => ({
              Component: (await import("./features/operate/SalesPage")).SalesPage,
            }),
          },
          {
            path: "operate/settlement",
            lazy: async () => ({
              Component: (await import("./features/operate/SettlementPage")).SettlementPage,
            }),
          },
          {
            path: "operate/disclosure",
            lazy: async () => ({
              Component: (await import("./features/operate/DisclosurePage")).DisclosurePage,
            }),
          },
          {
            path: "operate/kyc",
            lazy: async () => ({
              Component: (await import("./features/investors/KycPage")).KycPage,
            }),
          },
          {
            path: "operate/subscription",
            lazy: async () => ({
              Component: (await import("./features/investors/SubscriptionPage")).SubscriptionPage,
            }),
          },
          // D-49 TRUST · 신탁(api.md §0.15) — 신탁 계좌(모의) · 사업비 인출 M1~M4 · 정산 요청 → 확정
          {
            path: "trust/ledger",
            lazy: async () => ({
              Component: (await import("./features/trust/TrustLedgerPage")).TrustLedgerPage,
            }),
          },
          {
            path: "trust/drawdown",
            lazy: async () => ({
              Component: (await import("./features/trust/DrawdownPage")).DrawdownPage,
            }),
          },
          {
            path: "trust/settlement",
            lazy: async () => ({
              Component: (await import("./features/trust/TrustSettlementPage")).TrustSettlementPage,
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
