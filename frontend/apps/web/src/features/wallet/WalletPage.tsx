import {
  Alert,
  AppHeader,
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
  formatShares,
  formatVkrw,
  HoldingRow,
  IconButton,
  SignatureLine,
  Skeleton,
  shortenAddress,
  type TransferRecipientSuggestion,
  TransferSheet,
  toWalletState,
  VkrwBalance,
  WalletCard,
} from "@bustar/ui";
import { Coins, RefreshCw, Send, Wallet } from "lucide-react";
import { useState } from "react";
import { ApiError, errorMessage } from "../../api/client";
import { isMissingRoute, useCreateWallet, useMyWallet, useTransfer } from "../../api/queries/me";
import type { Holding, MyWallet } from "../../api/types";
import { formatDateTime } from "../../lib/datetime";
import { hasLiveSession, useSession } from "../../stores/session";
import { AccountButton } from "../account/AccountButton";
import { LoginRequired } from "../auth/LoginRequired";
import { ServerPending } from "../auth/ServerPending";
import { ChainResultCard } from "./ChainResultCard";
import { KycSection } from "./KycSection";
import { RIGHTS_LINE } from "./view";

/*
 * 내 지갑(하단 탭, design.md 12.10) — docs/api.md §5.3.2 · §5.3.6.
 * - 공개키(줄임 + 복사 44px + 탐색기) · Solana devnet · 수탁형 고지 · 읽은 곳(체인 · 원장)과 시각.
 * - 보유는 서버가 체인에서 읽은 값(source chain) — 못 읽으면 원장 값(source ledger)과 경고. 화면은 다시 계산하지 않는다.
 * - 보내기: 받는 주소 · 수량 → POST /me/transfers. 허가 목록 밖이면 체인이 거부 — 그 결과(서명 · 두 겹)를 그대로.
 *   거부 시연 단계라 결과 뒤에도 "다시 보내기"를 남긴다. 거부 뒤 잔고가 그대로임을 다시 읽어 보인다.
 */

/** 데모 지갑 빠른 고르기(api.md §5.3.6 — to 는 데모 지갑 이름도 받는다). 판정은 체인이 한다 */
const demoRecipients: (TransferRecipientSuggestion & { username: string })[] = [
  {
    username: "investor-b",
    label: "데모 투자자 B",
    address: "investor-b",
    note: "KYC 완료 데모 지갑",
  },
  {
    username: "investor-x",
    label: "데모 투자자 X",
    address: "investor-x",
    note: "허가 목록 밖 — 거부 시연",
  },
  {
    username: "investor-a",
    label: "데모 투자자 A",
    address: "investor-a",
    note: "KYC 완료 데모 지갑",
  },
];

function HoldingItem({ h, readAt }: { h: Holding; readAt: string }) {
  const mismatch = h.chainUnits !== null && h.chainUnits !== h.ledgerUnits;
  return (
    <HoldingRow
      name={h.event.name}
      code={h.event.code}
      href={`/events/${h.event.code}`}
      status={<Badge tone="neutral">{h.event.status.label}</Badge>}
      units={h.units}
      amount={h.amount}
      // 원장 대체 · 옛 응답이면 null/없음 → 줄을 그리지 않는다(지어내지 않음)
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
    >
      {h.units === 0 && !h.lastTransfer && h.event.status.code === "subscription" && (
        <p className="m-0 text-xs text-fg-body">
          청약 접수 — 배정이 확정되고 배정분을 보내면 여기에 들어옵니다.
        </p>
      )}
      {mismatch && (
        <p className="m-0 text-xs text-warning">
          체인 {formatShares(h.chainUnits ?? 0)} · BUSTAR 원장 {formatShares(h.ledgerUnits)} — 두
          값이 다릅니다. 화면은 체인 값을 보입니다.
        </p>
      )}
    </HoldingRow>
  );
}

function Distributions({ data }: { data: MyWallet }) {
  const list = data.distributions;
  const latest = list[0];
  const readAt = formatDateTime(data.balances.asOf);
  // 큰 숫자는 체인의 vKRW 잔고다. devnet 은 리셋해도 되돌리지 않아 지난 회차 몫이 섞일 수 있다 —
  // 이번 분배 금액(서버 값)을 따로 적고, 잔고가 받은 분배 합보다 크면 그 까닭을 적는다
  const balance = Number(data.balances.vkrw.amount);
  const received = list.reduce((sum, d) => sum + d.amount, 0);
  const carried = Number.isFinite(balance) && balance > received;
  const carryText =
    "지난 데모 회차에 받은 vKRW 도 devnet 에 남아 있습니다(리셋해도 체인은 되돌리지 않습니다).";
  const source = latest ? (
    <>
      {`${latest.event.code} 정산 분배 ${formatVkrw(latest.amount)} — 1주당 ${formatVkrw(latest.perUnitPayout)} × ${formatShares(latest.units)}`}
      {carried && <span className="mt-1 block">{carryText}</span>}
    </>
  ) : carried ? (
    carryText
  ) : undefined;
  return (
    <Card>
      <VkrwBalance
        title="받은 분배 · vKRW 잔고"
        amount={data.balances.vkrw.amount}
        {...(source ? { source } : {})}
        evidence={
          latest?.signature
            ? {
                signature: latest.signature,
                explorerUrl: latest.explorerUrl ?? undefined,
                source: latest.source,
                time: formatDateTime(latest.at),
              }
            : null
        }
        basis={data.balances.source}
        {...(readAt ? { readAt } : {})}
      />
      {list
        .slice(1)
        .map((d) =>
          d.signature ? (
            <SignatureLine
              key={`${d.event.id}-${d.signature}`}
              className="mt-2"
              label={`${d.event.code} 분배 서명`}
              signature={d.signature}
              explorerUrl={d.explorerUrl ?? undefined}
              source={d.source}
              time={formatDateTime(d.at)}
              copySize="md"
            />
          ) : null,
        )}
    </Card>
  );
}

function WalletBody({ data, onSend }: { data: MyWallet; onSend: () => void }) {
  const create = useCreateWallet();
  const w = data.wallet;
  const errorCode = create.error instanceof ApiError ? create.error.code : undefined;
  const state = toWalletState(w.status.code, {
    busy: create.isPending,
    errorCode: create.isError ? (errorCode ?? "FAILED") : null,
  });
  const readAt = formatDateTime(data.balances.asOf);
  const sendable = data.holdings.filter((h) => h.units > 0);
  const owner = data.user.email || data.user.displayName;
  const stale = data.balances.stale === true;

  return (
    <>
      {data.balances.source === "ledger" && (
        <Alert variant="warning" title="체인에서 잔고를 읽지 못했습니다" live>
          <p>
            BUSTAR 원장 기준 값을 보여 줍니다.
            {data.balances.error?.message ? ` (${data.balances.error.message})` : ""}
          </p>
        </Alert>
      )}
      <WalletCard
        state={state}
        custody={w.custody}
        {...(w.publicKey ? { publicKey: w.publicKey } : {})}
        {...(w.explorerUrl ? { explorerUrl: w.explorerUrl } : {})}
        owner={owner}
        basis={data.balances.source}
        {...(readAt ? { readAt: stale ? `${readAt} · 잠시 전 값` : readAt } : {})}
        {...(state !== "ready"
          ? {
              error: create.isError ? errorMessage(create.error) : `지갑 상태: ${w.status.label}`,
              onRetry: () => create.mutate(),
              retrying: create.isPending,
            }
          : {})}
        actions={
          <div className="flex flex-col gap-1.5">
            <Button
              variant="secondary"
              iconStart={<Send />}
              disabled={sendable.length === 0}
              onClick={onSend}
              {...(sendable.length === 0 ? { "aria-describedby": "send-why" } : {})}
            >
              보내기
            </Button>
            {sendable.length === 0 && (
              <p id="send-why" className="m-0 text-xs text-fg-body">
                보낼 종목 토큰이 없습니다.
              </p>
            )}
          </div>
        }
      />
      <div id="kyc">
        <KycSection kyc={data.kyc} />
      </div>
      <Card>
        <CardHeader title="보유 종목" level={2} />
        {data.holdings.length === 0 ? (
          <EmptyState
            icon={<Coins />}
            title="아직 보유한 종목 토큰이 없습니다"
            description="청약이 배정되면 여기에 들어옵니다."
          />
        ) : (
          data.holdings.map((h) => <HoldingItem key={h.event.id} h={h} readAt={readAt} />)
        )}
      </Card>
      <Distributions data={data} />
      <p className="m-0 px-1 text-xs text-fg-body">{RIGHTS_LINE}</p>
    </>
  );
}

function SendSheet({
  data,
  open,
  onClose,
}: {
  data: MyWallet;
  open: boolean;
  onClose: () => void;
}) {
  const username = useSession((s) => s.user?.username);
  const transfer = useTransfer();
  const assets = data.holdings
    .filter((h) => h.units > 0)
    .map((h) => ({
      value: h.event.code,
      label: `${h.event.code} · ${h.event.name}`,
      units: h.units,
    }));
  const [asset, setAsset] = useState(assets[0]?.value ?? "");
  const [to, setTo] = useState("");
  const [units, setUnits] = useState("");
  const [sentAt, setSentAt] = useState<string | undefined>(undefined);
  const result = transfer.data;
  // 닫으면 칸을 비운다 — 다시 열었을 때 앞의 받는 주소 · 수량이 남아 그대로 다시 보내지 않게
  const close = () => {
    onClose();
    transfer.reset();
    setTo("");
    setUnits("");
  };
  return (
    <TransferSheet
      open={open}
      onClose={close}
      assets={assets}
      asset={asset || (assets[0]?.value ?? "")}
      onAssetChange={setAsset}
      to={to}
      onToChange={setTo}
      units={units}
      onUnitsChange={setUnits}
      suggestions={demoRecipients.filter((r) => r.username !== username)}
      {...(data.wallet.publicKey ? { fromAddress: data.wallet.publicKey } : {})}
      {...(transfer.isError ? { error: errorMessage(transfer.error) } : {})}
      submitting={transfer.isPending}
      onSubmit={(v) => {
        setSentAt(undefined);
        transfer.mutate(
          { eventCode: v.asset, to: v.to, units: v.units },
          { onSuccess: () => setSentAt(new Date().toISOString()) },
        );
      }}
      {...(result
        ? {
            result: (
              <div className="flex flex-col gap-3">
                <ChainResultCard
                  // 공개키는 줄여 적는다(긴 주소가 결과 배지를 밀어내지 않게). 데모 이름(investor-x 등)은 그대로
                  label={`${result.event.code} ${formatShares(Number(units) || 0)} → ${to.length > 20 ? shortenAddress(to, 4, 4) : to}`}
                  result={result.chain}
                  at={sentAt}
                />
                <p className="m-0 text-xs text-fg-body">
                  {result.chain.ok
                    ? "체인이 전송을 받아들였습니다. 내 지갑 보유는 다시 읽은 값으로 바뀝니다."
                    : "체인이 전송을 거부했습니다 — 거부도 devnet 에 기록됩니다. 내 지갑 보유는 그대로입니다."}
                </p>
              </div>
            ),
            resultActions: (
              <div className="grid grid-cols-2 gap-2">
                <Button size="lg" variant="secondary" onClick={close}>
                  닫기
                </Button>
                <Button size="lg" onClick={() => transfer.reset()}>
                  다시 보내기
                </Button>
              </div>
            ),
          }
        : {})}
    />
  );
}

/** 내 지갑 — design.md 12.10 */
export function WalletPage() {
  const live = useSession(hasLiveSession);
  const me = useMyWallet();
  const [sending, setSending] = useState(false);
  return (
    <>
      <AppHeader
        title="내 지갑"
        actions={
          <>
            {live && (
              <IconButton
                label="새로 읽기"
                icon={<RefreshCw className={me.isFetching ? "animate-spin" : undefined} />}
                onClick={() => void me.refetch()}
                disabled={me.isFetching}
              />
            )}
            <AccountButton />
          </>
        }
      />
      <main className="flex flex-1 flex-col gap-4 px-4 pt-4 pb-6">
        {!live ? (
          <LoginRequired icon={<Wallet />} title="로그인하면 내 지갑을 볼 수 있습니다." />
        ) : me.isPending ? (
          <>
            <Skeleton className="h-56" />
            <Skeleton className="h-40" />
            <span className="sr-only" role="status">
              내 지갑을 불러오는 중
            </span>
          </>
        ) : me.isError ? (
          isMissingRoute(me.error) ? (
            <ServerPending what="내 지갑" />
          ) : (
            <Alert
              variant="danger"
              title="내 지갑을 불러오지 못했습니다"
              live
              action={
                <Button variant="secondary" onClick={() => void me.refetch()}>
                  다시 시도
                </Button>
              }
            >
              <p>{errorMessage(me.error)}</p>
            </Alert>
          )
        ) : (
          <>
            <WalletBody data={me.data} onSend={() => setSending(true)} />
            <SendSheet data={me.data} open={sending} onClose={() => setSending(false)} />
          </>
        )}
      </main>
    </>
  );
}
