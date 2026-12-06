import { AccountSummaryCard, Alert, AppHeader, Button, Skeleton, TabPanel, Tabs } from "@bustar/ui";
import { PieChart, RotateCcw } from "lucide-react";
import { useSearchParams } from "react-router";
import { errorMessage } from "../../api/client";
import { isMissingRoute } from "../../api/queries/me";
import { useMyPortfolio } from "../../api/queries/portfolio";
import { hasLiveSession, useSession } from "../../stores/session";
import { AccountButton } from "../account/AccountButton";
import { LoginRequired } from "../auth/LoginRequired";
import { HeaderBell } from "../notifications/HeaderBell";
import { HoldingList } from "./HoldingList";
import { MyShareLinks, Subscriptions, WalletHoldings } from "./panels";
import { toAccountSummaryProps } from "./view";

/*
 * 내 투자(하단 탭) — 증권사 앱처럼(D-35, 2026-12-06 사용자):
 *   맨 위 내 계좌 요약(GET /me/portfolio — 총 자산 · 총 손익 · 총 수익률 · 원금 · 평가(예상) · 예수금 · 청약 중)
 *   → 탭 보유 종목(종목별 수익률 · 판매율 · 손익분기) | 청약(GET /me/subscriptions) | 공유 링크(GET /me/share-links)
 *   → 위험 고지.
 * - 합계 · 손익 · 수익률은 모두 서버 값. 손익 색은 이 화면만 국내 관습(토큰 gain · loss — @bustar/ui PnlValue) + 부호.
 * - 컴포넌트는 @bustar/ui AccountSummaryCard · HoldingRow valuation(design.md 7.6 · 12.11).
 * - 계좌 주소가 아직 없으면(404) 요약 카드를 빼고 예전 보유 목록(GET /me/wallet)으로 물러난다 — 목업으로 채우지 않는다.
 */

type Tab = "holdings" | "subscriptions" | "share";
const tabs: { value: Tab; label: string }[] = [
  { value: "holdings", label: "보유 종목" },
  { value: "subscriptions", label: "청약" },
  { value: "share", label: "공유 링크" },
];

function readTab(v: string | null): Tab {
  return v === "subscriptions" || v === "share" ? v : "holdings";
}

function AccountSummary() {
  const q = useMyPortfolio();
  if (q.isPending) return <Skeleton className="h-96" />;
  if (q.isError) {
    // 주소가 아직 없으면 조용히 빠진다(아래 보유 탭이 예전 목록으로)
    if (isMissingRoute(q.error)) return null;
    return (
      <Alert variant="danger" title="내 계좌를 불러오지 못했습니다" live>
        <p>{errorMessage(q.error)}</p>
        <div className="mt-2">
          <Button
            variant="secondary"
            size="sm"
            iconStart={<RotateCcw />}
            onClick={() => void q.refetch()}
            disabled={q.isFetching}
          >
            다시 시도
          </Button>
        </div>
      </Alert>
    );
  }
  return <AccountSummaryCard {...toAccountSummaryProps(q.data)} />;
}

function HoldingsPanel() {
  const q = useMyPortfolio();
  if (q.isPending) return <Skeleton className="h-40" />;
  // 계좌 주소가 없거나(404) 읽지 못하면 체인 보유 목록으로 물러난다(오류는 요약 자리에 이미 보인다)
  if (q.isError) return <WalletHoldings />;
  return <HoldingList data={q.data} />;
}

/** 내 투자 — design.md 12.11 + D-35 */
export function PortfolioPage() {
  const live = useSession(hasLiveSession);
  const [params, setParams] = useSearchParams();
  const tab = readTab(params.get("tab"));
  return (
    <>
      <AppHeader
        title="내 투자"
        actions={
          <>
            <HeaderBell />
            <AccountButton />
          </>
        }
      />
      <main className="flex flex-1 flex-col gap-4 px-4 pt-4 pb-6">
        {!live ? (
          <LoginRequired icon={<PieChart />} title="로그인하면 내 청약 · 보유를 볼 수 있습니다." />
        ) : (
          <>
            <AccountSummary />
            <Tabs
              id="portfolio"
              label="내 투자 고르기"
              items={tabs}
              value={tab}
              onValueChange={(v) =>
                setParams(v === "holdings" ? {} : { tab: v }, { replace: true })
              }
            />
            <TabPanel tabsId="portfolio" value={tab} selected>
              {tab === "holdings" ? (
                <HoldingsPanel />
              ) : tab === "subscriptions" ? (
                <Subscriptions />
              ) : (
                <MyShareLinks />
              )}
            </TabPanel>
            <Alert variant="regulatory" title="원금이 보장되지 않습니다">
              <p>
                판매율에 따라 손익이 달라집니다. 종목별 손익분기 · 원금 손실 시작 판매율은 종목
                페이지에서 확인해 주세요.
              </p>
            </Alert>
          </>
        )}
      </main>
    </>
  );
}
