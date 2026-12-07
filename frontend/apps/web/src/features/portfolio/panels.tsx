import {
  Alert,
  Badge,
  ButtonLink,
  Card,
  EmptyState,
  HoldingRow,
  SHARE_REWARD_TEXT,
  ShareLinkCard,
  Skeleton,
  SubscriptionCard,
} from "@bustar/ui";
import { ClipboardList, Coins, Landmark, Link2 } from "lucide-react";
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
import { useToasts } from "../../stores/toast";
import { ServerPending } from "../auth/ServerPending";
import { CUSTODY_LINE, toSubscriptionCardProps } from "../wallet/view";

/*
 * 내 투자의 탭 패널 — 청약 · 공유 링크, 그리고 내 계좌(GET /me/portfolio)가 아직 없을 때(404) 물러나는 예전 보유 목록.
 * 값은 모두 서버 것(배정 · 환급 · 토큰 서명 · 예매 집계).
 */

/** 예전 보유(GET /me/wallet holdings) — 계좌 주소가 없을 때만. 평가손익 · 수익률 없음 */
export function WalletHoldings() {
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

export function Subscriptions() {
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
      <p className="m-0 flex items-start gap-1.5 text-sm text-fg">
        <Landmark aria-hidden className="mt-0.5 size-4 shrink-0 text-fg-body" />
        <span>{CUSTODY_LINE}</span>
      </p>
      {subs.data.items.map((s) => (
        <SubscriptionCard key={s.id} {...toSubscriptionCardProps(s)} />
      ))}
    </div>
  );
}

export function MyShareLinks() {
  const links = useMyShareLinks();
  const show = useToasts((s) => s.show);
  if (links.isPending) return <Skeleton className="h-40" />;
  if (links.isError)
    return isMissingRoute(links.error) ? (
      <ServerPending what="내 공유 링크" />
    ) : (
      <Alert variant="danger" title="공유 링크를 불러오지 못했습니다" live>
        <p>{errorMessage(links.error)}</p>
      </Alert>
    );
  if (links.data.items.length === 0)
    return (
      <EmptyState
        icon={<Link2 />}
        title="아직 만든 공유 링크가 없습니다"
        description={`종목 페이지의 "공연 알리기"에서 만들 수 있습니다. ${links.data.reward.note || SHARE_REWARD_TEXT}`}
        action={<ButtonLink href="/">종목 보러 가기</ButtonLink>}
      />
    );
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
    <div className="flex flex-col gap-3">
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
    </div>
  );
}
