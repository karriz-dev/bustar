import { Alert, cx, DataNotice, Wordmark } from "@bustar/ui";
import { Moon, Sun } from "lucide-react";
import { type JSX, useEffect, useState } from "react";
import { BrandLogo } from "./BrandLogo";
import { ComponentsBasic } from "./ComponentsBasic";
import { ComponentsDisplay } from "./ComponentsDisplay";
import { ComponentsEngine } from "./ComponentsEngine";
import { ComponentsFrame } from "./ComponentsFrame";
import { ComponentsInvestor } from "./ComponentsInvestor";
import { ComponentsNotification } from "./ComponentsNotification";
import { ComponentsStructure } from "./ComponentsStructure";
import { ComponentsTrust } from "./ComponentsTrust";
import { Principles, Tokens } from "./Foundations";
import { Screens } from "./Screens";

const toc: { id: string; label: string; sub?: { id: string; label: string }[] }[] = [
  { id: "principles", label: "원칙 요약" },
  {
    id: "tokens",
    label: "토큰",
    sub: [
      { id: "tokens-color", label: "색" },
      { id: "tokens-contrast", label: "대비" },
      { id: "tokens-type", label: "글자" },
      { id: "tokens-space", label: "간격 · 반경" },
    ],
  },
  {
    id: "c-logo",
    label: "로고",
    sub: [
      { id: "c-logo-tone", label: "다크 · 흰 종이" },
      { id: "c-logo-mark", label: "mark · 크기" },
      { id: "c-logo-icons", label: "파비콘 · 아이콘 · 공유" },
    ],
  },
  {
    id: "c-structure",
    label: "상품 구조 (덱 v7)",
    sub: [
      { id: "c-baseline-upside", label: "BaselineUpside" },
      { id: "c-tranche", label: "TrancheBar · TrancheCard" },
      { id: "c-waterfall", label: "WaterfallBar" },
      { id: "c-riskbar", label: "SellThroughRiskBar" },
      { id: "c-gate", label: "IssueGateCard" },
      { id: "c-sensitivity", label: "SensitivityTable" },
      { id: "c-return", label: "FestivalReturnCard" },
      { id: "c-event-image", label: "행사 이미지 (7.9)" },
      { id: "c-risk-tranche", label: "RiskSummary tranche" },
      { id: "c-financial", label: "FinancialStatement" },
    ],
  },
  {
    id: "c-trust",
    label: "신탁 · 인출 (D-49)",
    sub: [
      { id: "c-trust-flow", label: "FundFlow" },
      { id: "c-trust-ledger", label: "TrustLedger" },
      { id: "c-trust-drawdown", label: "DrawdownSteps" },
      { id: "c-trust-makerchecker", label: "MakerChecker" },
      { id: "c-radio-card", label: "RadioCardGroup (역할 카드)" },
    ],
  },
  {
    id: "c-basic",
    label: "기본",
    sub: [
      { id: "c-button", label: "Button" },
      { id: "c-field", label: "Field · Input" },
      { id: "c-toggle", label: "Toggle · Checkbox" },
      { id: "c-card", label: "Card" },
      { id: "c-tabs", label: "Tabs" },
      { id: "c-table", label: "Table" },
      { id: "c-dialog", label: "Dialog · Sheet" },
      { id: "c-feedback", label: "빈 상태 · 불러오는 중" },
      { id: "c-toast", label: "토스트 자리" },
    ],
  },
  {
    id: "c-display",
    label: "표시 · 규제",
    sub: [
      { id: "c-badge", label: "Badge" },
      { id: "c-stat", label: "StatTile" },
      { id: "c-risk", label: "RiskSummary (D-24)" },
      { id: "c-progress", label: "ProgressBar" },
      { id: "c-chart", label: "SellThroughChart (S8)" },
      { id: "c-slider", label: "Slider" },
      { id: "c-alert", label: "Alert · 고지" },
    ],
  },
  {
    id: "c-engine",
    label: "엔진 · 체인 · 운영",
    sub: [
      { id: "c-score", label: "ScoreDial" },
      { id: "c-checklist", label: "Checklist · Diff" },
      { id: "c-adreview", label: "광고 분류" },
      { id: "c-tx", label: "TxSignature" },
      { id: "c-reject", label: "ChainRejection" },
      { id: "c-ops", label: "결재 · 대사" },
      { id: "c-settle", label: "정산 요약 (S9)" },
    ],
  },
  {
    id: "c-frame",
    label: "틀",
    sub: [
      { id: "c-link", label: "UIProvider · 링크" },
      { id: "c-header", label: "AppHeader" },
      { id: "c-splash", label: "SplashScreen (앱 시작)" },
      { id: "c-bottomnav", label: "BottomNav" },
      { id: "c-sidebar", label: "Sidebar" },
      { id: "c-event", label: "EventCard" },
    ],
  },
  {
    id: "c-investor",
    label: "투자자 계정 · 지갑 · 청약",
    sub: [
      { id: "c-auth", label: "로그인 (Google · 데모)" },
      { id: "c-wallet", label: "WalletCard · 고지" },
      { id: "c-pnl", label: "손익 · 계좌 요약 (D-35)" },
      { id: "c-holding", label: "HoldingRow · vKRW" },
      { id: "c-kyc", label: "KYC · StepList" },
      { id: "c-subscription", label: "청약 · 배정" },
      { id: "c-transfer", label: "보내기" },
      { id: "c-share", label: "ShareLinkCard" },
    ],
  },
  {
    id: "c-notify",
    label: "알림(실시간)",
    sub: [
      { id: "c-notify-bell", label: "NotificationBell" },
      { id: "c-notify-item", label: "NotificationItem" },
      { id: "c-notify-types", label: "type → tone · 문구" },
      { id: "c-notify-toast", label: "도착 토스트" },
    ],
  },
  {
    id: "screens",
    label: "화면 조합 예",
    sub: [
      { id: "screen-investor-brf", label: "투자자 앱 BRF-27 (v7)" },
      { id: "screen-console-structure", label: "콘솔 구조 설계 (v7)" },
      { id: "screen-console-trust", label: "콘솔 신탁 (D-49)" },
      { id: "screen-investor", label: "투자자 앱 종목" },
      { id: "screen-console", label: "콘솔 STAR Score" },
      { id: "screen-settle", label: "콘솔 S8 · S9" },
      { id: "screen-start", label: "투자자 앱 시작" },
      { id: "screen-login", label: "투자자 로그인 · 지갑" },
      { id: "screen-subscribe", label: "투자자 KYC · 청약" },
      { id: "screen-portfolio", label: "투자자 내 투자 (D-35)" },
      { id: "screen-wallet", label: "투자자 내 지갑 · 보내기" },
      { id: "screen-booking", label: "투자자 예매 · 공유" },
      { id: "screen-console-kyc", label: "콘솔 KYC · 배정" },
      { id: "screen-notify", label: "투자자 알림 · 도착 토스트" },
    ],
  },
];

const groups: Record<string, () => JSX.Element> = {
  principles: Principles,
  tokens: Tokens,
  "c-logo": BrandLogo,
  "c-structure": ComponentsStructure,
  "c-trust": ComponentsTrust,
  "c-basic": ComponentsBasic,
  "c-display": ComponentsDisplay,
  "c-engine": ComponentsEngine,
  "c-frame": ComponentsFrame,
  "c-investor": ComponentsInvestor,
  "c-notify": ComponentsNotification,
  screens: Screens,
};

export function Gallery() {
  const only = new URLSearchParams(window.location.search).get("section");
  const Only = only ? groups[only] : undefined;
  const [theme, setTheme] = useState<"dark" | "light">(
    document.documentElement.dataset.theme === "light" ? "light" : "dark",
  );
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);
  // ?demo=<id> — 그 예시 하나만 남긴다(스크린샷 · 리뷰용). 다른 섹션 · 예시는 숨김
  useEffect(() => {
    const demo = new URLSearchParams(window.location.search).get("demo");
    if (!demo) return;
    const target = document.getElementById(demo);
    if (!target) return;
    for (const el of document.querySelectorAll<HTMLElement>("main section[id], main article[id]")) {
      el.hidden = !(el === target || el.contains(target) || target.contains(el));
    }
  }, []);
  // 첫 렌더 뒤에 #주소로 이동(갤러리 섹션 바로 열기)
  useEffect(() => {
    const id = decodeURIComponent(window.location.hash.slice(1));
    if (!id) return;
    const raf = requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView());
    return () => cancelAnimationFrame(raf);
  }, []);
  return (
    <div className="min-h-dvh bg-bg">
      <header className="sticky top-0 z-(--bx-z-sticky) border-b border-line bg-bg">
        <div className="mx-auto flex min-h-(--bx-header-h) max-w-screen-2xl items-center gap-3 px-4 lg:px-8">
          <Wordmark size="sm" />
          <span className="hidden text-sm font-semibold text-fg-body sm:inline">
            디자인 시스템 · 컴포넌트 갤러리
          </span>
          <span className="ml-auto hidden text-xs text-fg-muted sm:inline">
            @bustar/ui 0.1.0 · design.md 2026-12-07 (8차 · 덱 v7 · D-49 신탁)
          </span>
          <button
            type="button"
            onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
            aria-pressed={theme === "light"}
            className="ml-auto inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-md border border-line-strong px-3 text-xs font-semibold text-fg hover:bg-surface-3 sm:ml-0"
          >
            {theme === "dark" ? (
              <Sun aria-hidden className="size-4" />
            ) : (
              <Moon aria-hidden className="size-4" />
            )}
            {theme === "dark" ? "라이트(예비)" : "다크(기본)"}
          </button>
        </div>
      </header>

      <div className="mx-auto flex max-w-screen-2xl gap-8 px-4 lg:px-8">
        <nav
          aria-label="갤러리 목차"
          className="sticky top-14 hidden h-[calc(100dvh-3.5rem)] w-52 shrink-0 overflow-y-auto py-8 lg:block"
        >
          <ul className="m-0 list-none p-0 text-sm">
            {toc.map((t) => (
              <li key={t.id} className="mb-2">
                <a href={`#${t.id}`} className="font-semibold text-fg hover:text-accent-text">
                  {t.label}
                </a>
                {t.sub && (
                  <ul className="m-0 mt-1 list-none border-l border-line p-0 pl-3">
                    {t.sub.map((s) => (
                      <li key={s.id}>
                        <a
                          href={`#${s.id}`}
                          className="block py-0.5 text-xs text-fg-muted hover:text-fg"
                        >
                          {s.label}
                        </a>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        </nav>

        <main className="min-w-0 flex-1 py-8">
          <h1 className="m-0 text-h1 font-bold tracking-tight text-fg">BUSTAR 디자인 시스템</h1>
          <p className="m-0 mt-2 max-w-3xl text-md text-fg-body">
            부산의 축제를 금융으로, 투자자를 관객으로 — 행사의 설렘과 금융의 단정함이 한 화면에서
            부딪히지 않게.
          </p>
          <Alert
            variant="info"
            title="이 페이지는 design.md 의 예시입니다"
            className="mt-5 max-w-3xl"
          >
            값 · 규칙의 정본은 저장소 루트의 <code className="font-mono text-fg">design.md</code>{" "}
            입니다. 둘이 다르면 design.md 가 맞고, 이 페이지를 고칩니다. 화면의 행사 · 회사 · 수치 ·
            서명은 모두 가상입니다.
          </Alert>
          <nav aria-label="빠른 이동" className="mt-4 flex gap-2 overflow-x-auto pb-1 lg:hidden">
            {toc.map((t) => (
              <a
                key={t.id}
                href={`#${t.id}`}
                className={cx(
                  "shrink-0 rounded-full bg-surface-2 px-3 py-1.5 text-xs font-semibold text-fg-body",
                )}
              >
                {t.label}
              </a>
            ))}
          </nav>
          <div className="mt-8">
            {Only ? (
              <Only />
            ) : (
              <>
                <Principles />
                <Tokens />
                <BrandLogo />
                <ComponentsStructure />
                <ComponentsTrust />
                <ComponentsBasic />
                <ComponentsDisplay />
                <ComponentsEngine />
                <ComponentsFrame />
                <ComponentsInvestor />
                <ComponentsNotification />
                <Screens />
              </>
            )}
          </div>
          <footer className="mt-12 flex flex-col gap-2 border-t border-line pt-6 text-xs text-fg-muted">
            <p className="m-0">
              글꼴: Pretendard (c) Kil Hyung-jin, SIL Open Font License 1.1 — npm 패키지로 자체
              서빙. 아이콘: lucide-react (ISC).
            </p>
            <DataNotice variant="inline" />
          </footer>
        </main>
      </div>
    </div>
  );
}
