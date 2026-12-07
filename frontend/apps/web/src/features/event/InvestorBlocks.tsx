import {
  Alert,
  Badge,
  BottomSheet,
  Button,
  ButtonLink,
  Card,
  CardHeader,
  ChainAddress,
  formatPercent,
  HoldingRow,
  ShareLinkCard,
  SubscriptionCard,
  SubscriptionSheet,
} from "@bustar/ui";
import { LogIn } from "lucide-react";
import { useState } from "react";
import { ApiError, errorMessage } from "../../api/client";
import {
  isMissingRoute,
  useCreateShareLink,
  useMyShareLinks,
  useMyWallet,
  useSubscribe,
} from "../../api/queries/me";
import { formatDateTime } from "../../lib/datetime";
import { shareLink } from "../../lib/share";
import { hasLiveSession, loginHref, useSession } from "../../stores/session";
import { useToasts } from "../../stores/toast";
import { KycSection } from "../wallet/KycSection";
import { RIGHTS_LINE, toSubscriptionCardProps } from "../wallet/view";
import type { EventView } from "./model";

/*
 * 종목 페이지의 로그인 뒤 블록(design.md 12.2 블록 8 · 9, 12.9, 12.13) — 값은 모두 서버(/me/*) 것.
 */

/** 공유되는 글 — 행사 이름만(수익 · 청약 권유를 넣지 않는다, design.md 12.13) */
export function useShareEvent(e: Pick<EventView, "code" | "title"> | undefined) {
  const show = useToasts((s) => s.show);
  const links = useMyShareLinks();
  const mine = links.data?.items.find((l) => l.event.code.toUpperCase() === e?.code.toUpperCase());
  return async () => {
    if (!e) return;
    const url = mine?.url ?? `${window.location.origin}/events/${e.code}`;
    const result = await shareLink({ title: e.title, text: `${e.title} · BUSTAR`, url });
    if (result === "copied") show("링크를 복사했습니다", "success");
    if (result === "failed") show(`링크를 복사하지 못했습니다. 주소: ${url}`, "danger");
  };
}

/** 블록 8 — 공연 알리기(ShareLinkCard). 로그인 전에는 로그인하고 링크 만들기 */
export function ShareBlock({ e, onShare }: { e: EventView; onShare: () => void }) {
  const live = useSession(hasLiveSession);
  const links = useMyShareLinks();
  const create = useCreateShareLink();
  const mine =
    create.data?.shareLink ??
    links.data?.items.find((l) => l.event.code.toUpperCase() === e.code.toUpperCase());
  const reward = create.data?.reward.note ?? links.data?.reward.note;
  if (!live) {
    return (
      <ShareLinkCard
        action={
          <ButtonLink
            href={loginHref(`/events/${e.code}`)}
            variant="secondary"
            block
            iconStart={<LogIn />}
          >
            로그인하고 링크 만들기
          </ButtonLink>
        }
      />
    );
  }
  const missing =
    (links.isError && isMissingRoute(links.error)) ||
    (create.isError && isMissingRoute(create.error));
  return (
    <ShareLinkCard
      {...(mine
        ? { url: mine.url, bookings: mine.stats.bookings, tickets: mine.stats.tickets }
        : {})}
      onCreate={() => create.mutate(e.code)}
      creating={create.isPending}
      onShare={onShare}
      {...(reward ? { rewardNote: reward } : {})}
      {...(missing
        ? { error: "서버 준비 중 — 공유 링크 주소가 아직 없습니다." }
        : create.isError
          ? { error: errorMessage(create.error) }
          : {})}
    />
  );
}

/** 블록 9 — 내 보유(로그인 · 보유가 있을 때만) */
export function HoldingBlock({ e }: { e: EventView }) {
  const me = useMyWallet();
  const h = me.data?.holdings.find((x) => x.event.code.toUpperCase() === e.code.toUpperCase());
  if (!me.data || !h) return null;
  const w = me.data.wallet;
  const readAt = formatDateTime(me.data.balances.asOf);
  return (
    <section className="px-4">
      <Card>
        <CardHeader
          title="내 보유"
          level={2}
          action={
            <ButtonLink href="/wallet" variant="ghost" size="sm">
              내 지갑
            </ButtonLink>
          }
        />
        <HoldingRow
          name={h.event.name}
          code={h.event.code}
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
        {w.publicKey && (
          <div className="mt-2 flex flex-col gap-1">
            <span className="text-xs text-fg-muted">내 지갑(Solana devnet)</span>
            <ChainAddress
              address={w.publicKey}
              {...(w.explorerUrl ? { explorerUrl: w.explorerUrl } : {})}
              network="devnet"
              copySize="md"
            />
          </div>
        )}
        <p className="m-0 mt-2 text-xs text-fg-muted">{RIGHTS_LINE}</p>
      </Card>
    </section>
  );
}

function subscribeError(e: unknown): string {
  if (e instanceof ApiError) {
    if (e.code === "DUPLICATE") return "이 종목에는 이미 청약했습니다. 내 투자에서 확인해 주세요.";
    if (e.code === "STATE_CONFLICT") return "지금은 청약 기간이 아닙니다.";
    if (isMissingRoute(e)) return "서버 준비 중 — 청약 주소가 아직 없습니다.";
  }
  return errorMessage(e);
}

/**
 * 청약하기 → (KYC 전 · 대기면 KYC 칸) → SubscriptionSheet → 접수(201) → SubscriptionCard(applied).
 * 기본 수량은 빈칸(미리 채우지 않는다). 수익률 · 기대 수익을 두지 않는다(design.md 12.9).
 */
export function SubscribeFlow({
  e,
  open,
  onClose,
}: {
  e: EventView;
  open: boolean;
  onClose: () => void;
}) {
  const me = useMyWallet();
  const subscribe = useSubscribe();
  const [units, setUnits] = useState("");
  const [ack, setAck] = useState(false);
  const close = () => {
    onClose();
    if (subscribe.isSuccess) {
      subscribe.reset();
      setUnits("");
      setAck(false);
    }
  };

  if (!open) return null;
  if (me.isPending || me.isError) {
    return (
      <BottomSheet open onClose={close} title="청약하기">
        {me.isError ? (
          <Alert variant="danger" title="내 정보를 불러오지 못했습니다" live>
            <p>
              {isMissingRoute(me.error)
                ? "서버 준비 중 — 내 지갑 주소가 아직 없습니다."
                : errorMessage(me.error)}
            </p>
          </Alert>
        ) : (
          <p className="m-0 text-sm text-fg-body" role="status">
            내 KYC · 지갑을 확인하는 중…
          </p>
        )}
      </BottomSheet>
    );
  }
  const kyc = me.data.kyc;
  if (kyc.status.code !== "verified" && !subscribe.isSuccess) {
    return (
      <BottomSheet
        open
        onClose={close}
        title="투자자 확인이 필요합니다"
        description="KYC 가 승인되면 청약할 수 있습니다."
      >
        <KycSection kyc={kyc} level={3} />
      </BottomSheet>
    );
  }
  if (me.data.wallet.status.code !== "ready" && !subscribe.isSuccess) {
    return (
      <BottomSheet open onClose={close} title="지갑을 기다리는 중입니다">
        <Alert variant="warning" title="지갑이 아직 준비되지 않았습니다">
          <p>내 지갑에서 지갑 만들기를 다시 시도한 뒤 청약할 수 있습니다.</p>
        </Alert>
        <ButtonLink href="/wallet" variant="secondary" block className="mt-3">
          내 지갑으로
        </ButtonLink>
      </BottomSheet>
    );
  }
  const r = e.risk;
  const res = subscribe.data;
  return (
    <SubscriptionSheet
      open
      onClose={close}
      eventName={e.title}
      eventCode={e.code}
      unitPrice={e.unitPrice}
      units={units}
      onUnitsChange={setUnits}
      max={e.shares}
      acknowledged={ack}
      onAcknowledgedChange={setAck}
      // D-49: 보관처는 라이브러리 기본 "신탁사 A (가상)" — 모의 연동 배지는 시트가 함께 단다
      {...(r.disclosed && r.lossStart.exists
        ? {
            lossStartText: `판매율이 ${formatPercent(r.lossStart.sellThrough.pct)} 아래로 떨어지면 원금 손실이 시작됩니다.`,
          }
        : {})}
      {...(subscribe.isError ? { error: subscribeError(subscribe.error) } : {})}
      submitting={subscribe.isPending}
      onSubmit={(n) => subscribe.mutate({ eventCode: e.code, units: n })}
      {...(res
        ? {
            result: <SubscriptionCard {...toSubscriptionCardProps(res.subscription)} />,
            resultActions: (
              <div className="grid grid-cols-2 gap-2">
                <Button size="lg" variant="secondary" onClick={close}>
                  닫기
                </Button>
                <ButtonLink href="/portfolio?tab=subscriptions" size="lg">
                  내 투자에서 보기
                </ButtonLink>
              </div>
            ),
          }
        : {})}
    />
  );
}
