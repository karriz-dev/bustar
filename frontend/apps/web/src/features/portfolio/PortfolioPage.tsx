import {
  Alert,
  AppHeader,
  Badge,
  ButtonLink,
  Card,
  EmptyState,
  HoldingRow,
  ShareLinkCard,
  Skeleton,
  SubscriptionCard,
  TabPanel,
  Tabs,
} from "@bustar/ui";
import { ClipboardList, Coins, PieChart } from "lucide-react";
import { useSearchParams } from "react-router";
import { errorMessage } from "../../api/client";
import {
  isMissingRoute,
  useMyShareLinks,
  useMySubscriptions,
  useMyWallet,
} from "../../api/queries/me";
import type { ShareLink } from "../../api/types";
import { formatDateTime } from "../../lib/datetime";
import { shareLink } from "../../lib/share";
import { hasLiveSession, useSession } from "../../stores/session";
import { useToasts } from "../../stores/toast";
import { AccountButton } from "../account/AccountButton";
import { LoginRequired } from "../auth/LoginRequired";
import { ServerPending } from "../auth/ServerPending";
import { toSubscriptionCardProps } from "../wallet/view";

/*
 * 내 투자(하단 탭, design.md 12.11) — 보유(GET /me/wallet holdings) · 청약(GET /me/subscriptions) · 내 공유 링크.
 * 평가손익 · 수익률을 두지 않는다. 값은 모두 서버 것(배정 · 환급 · 토큰 서명).
 */

type Tab = "holdings" | "subscriptions";
const tabs: { value: Tab; label: string }[] = [
  { value: "holdings", label: "보유" },
  { value: "subscriptions", label: "청약" },
];

function Holdings() {
  const me = useMyWallet();
  if (me.isPending) return <Skeleton className="h-40" />;
  if (me.isError)
    return isMissingRoute(me.error) ? (
      <ServerPending what="보유 종목" />
    ) : (
      <Alert variant="danger" title="보유를 불러오지 못했습니다" live>
        <p>{errorMessage(me.error)}</p>
      </Alert>
    );
  const readAt = formatDateTime(me.data.balances.asOf);
  if (me.data.holdings.length === 0)
    return (
      <EmptyState
        icon={<Coins />}
        title="아직 보유한 종목이 없습니다"
        description="청약이 배정되고 토큰을 받으면 여기에 쌓입니다."
        action={<ButtonLink href="/">종목 보러 가기</ButtonLink>}
      />
    );
  return (
    <Card>
      {me.data.holdings.map((h) => (
        <HoldingRow
          key={h.event.id}
          name={h.event.name}
          code={h.event.code}
          href={`/events/${h.event.code}`}
          status={<Badge tone="neutral">{h.event.status.label}</Badge>}
          units={h.units}
          amount={h.amount}
          {...(typeof h.frozen === "boolean" ? { frozen: h.frozen } : {})}
          {...(typeof h.whitelisted === "boolean" ? { whitelisted: h.whitelisted } : {})}
          basis={h.source}
          {...(readAt ? { readAt } : {})}
          evidence={
            h.lastTransfer
              ? {
                  signature: h.lastTransfer.signature,
                  explorerUrl: h.lastTransfer.explorerUrl ?? undefined,
                  source: h.lastTransfer.source,
                  time: formatDateTime(h.lastTransfer.at),
                }
              : null
          }
        />
      ))}
    </Card>
  );
}

function Subscriptions() {
  const subs = useMySubscriptions();
  if (subs.isPending) return <Skeleton className="h-40" />;
  if (subs.isError)
    return isMissingRoute(subs.error) ? (
      <ServerPending what="내 청약" />
    ) : (
      <Alert variant="danger" title="청약을 불러오지 못했습니다" live>
        <p>{errorMessage(subs.error)}</p>
      </Alert>
    );
  if (subs.data.items.length === 0)
    return (
      <EmptyState
        icon={<ClipboardList />}
        title="아직 청약한 종목이 없습니다"
        description="모집중인 종목에서 청약하면 여기에 쌓입니다."
        action={<ButtonLink href="/">종목 보러 가기</ButtonLink>}
      />
    );
  return (
    <div className="flex flex-col gap-3">
      {subs.data.items.map((s) => (
        <SubscriptionCard key={s.id} {...toSubscriptionCardProps(s)} />
      ))}
    </div>
  );
}

function MyShareLinks() {
  const links = useMyShareLinks();
  const show = useToasts((s) => s.show);
  if (!links.data || links.data.items.length === 0) return null;
  const share = async (l: ShareLink) => {
    // 공유 글에는 행사 이름만 — 수익 · 청약 권유를 넣지 않는다(design.md 12.13)
    const r = await shareLink({
      title: l.event.name,
      text: `${l.event.name} · BUSTAR`,
      url: l.url,
    });
    if (r === "copied") show("링크를 복사했습니다", "success");
    if (r === "failed") show(`링크를 복사하지 못했습니다. 주소: ${l.url}`, "danger");
  };
  return (
    <section aria-labelledby="share-title" className="flex flex-col gap-3">
      <h2 id="share-title" className="m-0 text-h3 font-bold text-fg">
        내 공유 링크
      </h2>
      {links.data.items.map((l) => (
        <ShareLinkCard
          key={l.code}
          level={3}
          title={l.event.name}
          url={l.url}
          onShare={() => void share(l)}
          // 예매 건수 · 표 수(서버 stats). 방문 수는 계약에 없어 두지 않는다
          bookings={l.stats.bookings}
          tickets={l.stats.tickets}
          rewardNote={links.data.reward.note}
        />
      ))}
    </section>
  );
}

/** 내 투자 — design.md 12.11 */
export function PortfolioPage() {
  const live = useSession(hasLiveSession);
  const [params, setParams] = useSearchParams();
  const tab: Tab = params.get("tab") === "subscriptions" ? "subscriptions" : "holdings";
  return (
    <>
      <AppHeader title="내 투자" actions={<AccountButton />} />
      <main className="flex flex-1 flex-col gap-4 px-4 pt-4 pb-6">
        {!live ? (
          <LoginRequired icon={<PieChart />} title="로그인하면 내 청약 · 보유를 볼 수 있습니다." />
        ) : (
          <>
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
              {tab === "holdings" ? <Holdings /> : <Subscriptions />}
            </TabPanel>
            <Alert variant="regulatory" title="원금이 보장되지 않습니다">
              <p>
                판매율에 따라 손익이 달라집니다. 종목별 손익분기 · 원금 손실 시작 판매율은 종목
                페이지에서 확인해 주세요.
              </p>
            </Alert>
            <MyShareLinks />
          </>
        )}
      </main>
    </>
  );
}
