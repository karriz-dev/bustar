import {
  Alert,
  AppHeader,
  Badge,
  Button,
  Card,
  CardHeader,
  ChainAddress,
  ConfirmDialog,
  EmptyState,
  FlagBadge,
  Input,
  KycBadge,
  Skeleton,
  Table,
  Tabs,
  TBody,
  TD,
  TH,
  THead,
  TR,
  toKycStatus,
} from "@bustar/ui";
import { Lock, ServerCog, UserCheck } from "lucide-react";
import { useState } from "react";
import { errorMessage } from "../../api/client";
import {
  isMissingRoute,
  type KycDecision,
  useKycDecision,
  useKycList,
} from "../../api/queries/investors";
import type { KycCode, KycDecisionResponse, KycItem } from "../../api/types";
import { formatDateTime } from "../../lib/format";
import { useSession } from "../../stores/session";
import { ChainPendingCard, ChainTxCard } from "../chain/ChainTxCard";
import { useElapsed } from "../chain/chainUi";
import { LoadError } from "../score/view";
import { ConsolePage } from "../shell/ConsoleShell";
import { SwitchAccountButton } from "../shell/SwitchAccount";

/*
 * KYC · 허가 목록(OPERATE, design.md 12.14) — docs/api.md §5.3.3. 데모 KYC(실제 신원 확인 아님).
 * - 승인: 지금 mint 가 있는 종목마다 허가 목록 + 계정 잠김 풀기(devnet). 청약 중 종목은 배정분 전송 때 넣는다(서버).
 * - 반려 · 철회는 같은 주소(revoke). 철회는 다시 잠금(freeze: true)까지.
 * - 쓰기는 운영자 · 증권사(막는 것은 서버). 체인 결과는 서버가 준 서명 · 탐색기 · 거부 그대로.
 */

const DEFAULT_LIMIT_WON = 5_000_000;
type Filter = KycCode | "all";
const filters: { value: Filter; label: string }[] = [
  { value: "pending", label: "대기" },
  { value: "verified", label: "KYC 완료" },
  { value: "rejected", label: "반려" },
  { value: "revoked", label: "철회" },
  { value: "none", label: "미신청" },
  { value: "all", label: "전체" },
];

function who(item: KycItem): string {
  const u = item.user;
  return u.email ? `${u.displayName} · ${u.email}` : u.displayName;
}

interface Pending {
  item: KycItem;
  decision: KycDecision;
}

function confirmText(p: Pending): { title: string; description: string; label: string } {
  const name = p.item.user.displayName;
  if (p.decision.kind === "approve")
    return {
      title: `${name} 의 KYC 를 승인할까요?`,
      description:
        "승인하면 이 지갑이 발행된 종목의 허가 목록에 오르고 토큰 계정 잠김이 풀립니다(Solana devnet). 청약 중인 종목은 배정분 전송 때 넣습니다.",
      label: "KYC 승인",
    };
  if (p.item.kycStatus.code === "verified")
    return {
      title: `${name} 의 KYC 를 철회할까요?`,
      description:
        "철회하면 발행된 종목의 허가 목록에서 빠지고 토큰 계정이 다시 잠깁니다(Solana devnet). 보유 토큰을 보내거나 받을 수 없게 됩니다.",
      label: "KYC 철회",
    };
  return {
    title: `${name} 의 KYC 신청을 반려할까요?`,
    description:
      "반려하면 반려됨으로 기록됩니다(체인에 쓰지 않음). 투자자는 다시 신청할 수 있습니다.",
    label: "반려",
  };
}

function KycRow({
  item,
  canAct,
  busy,
  onAsk,
}: {
  item: KycItem;
  canAct: boolean;
  busy: boolean;
  onAsk: (p: Pending) => void;
}) {
  const [limit, setLimit] = useState(String(DEFAULT_LIMIT_WON));
  const limitNum = Number(limit.replace(/[,\s]/g, ""));
  const limitOk = Number.isInteger(limitNum) && limitNum >= 0;
  const code = item.kycStatus.code;
  const wallet = item.wallet;
  return (
    <TR>
      <TD>
        <span className="flex flex-col">
          <span className="whitespace-nowrap font-semibold text-fg">{item.user.displayName}</span>
          <span className="whitespace-nowrap text-xs text-fg-muted">
            {item.user.isDemo ? `데모 계정 · ${item.user.username}` : item.user.email}
          </span>
          <span className="whitespace-nowrap text-xs tabular-nums text-fg-muted">
            {item.appliedAt ? `신청 ${formatDateTime(item.appliedAt)}` : "신청 기록 없음"}
          </span>
        </span>
      </TD>
      <TD>
        {wallet.status.code === "ready" && wallet.publicKey ? (
          <ChainAddress
            address={wallet.publicKey}
            {...(wallet.explorerUrl ? { explorerUrl: wallet.explorerUrl } : {})}
          />
        ) : (
          <span className="text-xs text-fg-muted">{wallet.status.label}</span>
        )}
      </TD>
      <TD>
        <KycBadge status={toKycStatus(code)} />
      </TD>
      <TD>
        {canAct && code !== "verified" && !item.locked ? (
          <div className="w-32">
            <Input
              size="sm"
              inputMode="numeric"
              aria-label={`${item.user.displayName} 투자한도(원)`}
              value={limit}
              onChange={(e) => setLimit(e.currentTarget.value)}
              suffix="원"
              invalid={!limitOk}
            />
          </div>
        ) : (
          <span className="text-xs text-fg-muted">—</span>
        )}
      </TD>
      <TD>
        {item.locked ? (
          // 승인 · 철회가 막힌 계정(서버가 422) — 단추 대신 사유
          <Badge tone="neutral" icon={<Lock />}>
            {item.lockedReason ?? "잠긴 계정"}
          </Badge>
        ) : canAct ? (
          <span className="flex flex-nowrap gap-2">
            {code !== "verified" && (
              <Button
                size="sm"
                disabled={busy || !limitOk}
                onClick={() =>
                  onAsk({
                    item,
                    decision: { kind: "approve", userId: item.user.id, limitWon: limitNum },
                  })
                }
              >
                승인
              </Button>
            )}
            {code === "pending" && (
              <Button
                size="sm"
                variant="secondary"
                disabled={busy}
                onClick={() => onAsk({ item, decision: { kind: "revoke", userId: item.user.id } })}
              >
                반려
              </Button>
            )}
            {code === "verified" && (
              <Button
                size="sm"
                variant="danger"
                disabled={busy}
                onClick={() =>
                  onAsk({ item, decision: { kind: "revoke", userId: item.user.id, freeze: true } })
                }
              >
                철회
              </Button>
            )}
          </span>
        ) : (
          <span className="text-xs text-fg-muted">플랫폼 운영자 · 증권사</span>
        )}
      </TD>
    </TR>
  );
}

function DecisionResult({ title, res }: { title: string; res: KycDecisionResponse }) {
  return (
    <div className="flex flex-col gap-3">
      <p className="m-0 text-sm text-fg" role="status">
        {res.user.displayName} — {res.kycStatus.label}
      </p>
      {res.note && <p className="m-0 text-xs text-fg-body">{res.note}</p>}
      {res.chain.length === 0
        ? // 반려(승인 전 거절)는 원래 체인 작업이 없다 — 서버 note 로 충분
          res.kycStatus.code !== "rejected" && (
            <p className="m-0 text-xs text-fg-muted">
              체인에 쓴 것이 없습니다(발행된 종목이 없거나 지갑이 대기).
            </p>
          )
        : res.chain.map((c) => (
            <ChainTxCard key={c.event.id} title={`${title} — ${c.event.code}`} result={c.chain} />
          ))}
    </div>
  );
}

function KycBody() {
  const role = useSession((s) => s.user?.role);
  const canAct = role === "operator" || role === "broker";
  const [filter, setFilter] = useState<Filter>("pending");
  const list = useKycList(filter);
  const decide = useKycDecision();
  const secs = useElapsed(decide.isPending);
  const [asking, setAsking] = useState<Pending | null>(null);
  const [last, setLast] = useState<Pending | null>(null);
  const items = list.data?.items ?? [];
  const lastTitle = last ? confirmText(last).label : "";

  if (list.isError && isMissingRoute(list.error)) {
    return (
      <EmptyState
        icon={<ServerCog />}
        title="서버 준비 중 — KYC 주소가 아직 없습니다"
        description="docs/api.md §5.3.3(GET /admin/kyc)이 백엔드에 올라오면 이 화면이 바로 붙습니다. 값을 지어내지 않습니다."
      />
    );
  }

  return (
    <div className="grid grid-cols-12 gap-5">
      <Card padding="lg" className="col-span-8">
        <CardHeader
          eyebrow="KYC · 허가 목록"
          title="KYC 신청"
          level={2}
          meta={<FlagBadge kind="mock" label="데모 KYC · 실제 신원 확인 아님" />}
        />
        <div className="mb-3">
          <Tabs
            id="kyc-filter"
            label="KYC 상태 고르기"
            variant="underline"
            items={filters}
            value={filter}
            onValueChange={setFilter}
          />
        </div>
        {!canAct && (
          <div className="mb-3 flex flex-wrap items-center gap-3 rounded-md bg-surface-2 p-3">
            <p className="m-0 flex-1 text-sm text-fg-body">
              KYC 승인 · 철회는 플랫폼 운영자 · 증권사가 합니다.
            </p>
            <SwitchAccountButton username="operator" label="플랫폼 운영자로 바꿔 이어 하기" />
          </div>
        )}
        {list.isPending ? (
          <Skeleton className="h-40" />
        ) : list.isError ? (
          <LoadError what="KYC 신청 목록" error={list.error} retry={() => list.refetch()} />
        ) : items.length === 0 ? (
          <EmptyState
            icon={<UserCheck />}
            title={
              filter === "pending"
                ? "확인을 기다리는 KYC 신청이 없습니다."
                : "해당하는 계정이 없습니다."
            }
            description="투자자 앱에서 KYC 를 신청하면 여기에 쌓입니다(최근 신청 순)."
          />
        ) : (
          <Table caption="KYC 신청 목록" captionHidden density="compact">
            <THead>
              <TR>
                <TH>투자자 · 신청 시각</TH>
                <TH>지갑</TH>
                <TH>상태</TH>
                <TH>투자한도(원)</TH>
                <TH>행동</TH>
              </TR>
            </THead>
            <TBody>
              {items.map((it) => (
                <KycRow
                  key={it.user.id}
                  item={it}
                  canAct={canAct}
                  busy={decide.isPending}
                  onAsk={setAsking}
                />
              ))}
            </TBody>
          </Table>
        )}
      </Card>
      <div className="col-span-4 flex flex-col gap-4">
        <Card padding="lg">
          <CardHeader eyebrow="CHAIN · 결과" title="허가 목록 기록" level={2} />
          {decide.isPending && last ? (
            <ChainPendingCard
              title={`${lastTitle} — ${last.item.user.displayName}`}
              seconds={secs}
            />
          ) : decide.isError && last ? (
            <Alert variant="danger" title={`${lastTitle}하지 못했습니다`} live>
              <p className="m-0">
                {who(last.item)} — {errorMessage(decide.error)}
              </p>
            </Alert>
          ) : decide.data ? (
            <DecisionResult title={lastTitle} res={decide.data} />
          ) : (
            <p className="m-0 text-sm text-fg-muted">
              승인하면 발행된 종목마다 허가 목록 추가 · 계정 잠김 풀기 서명이 여기에 남습니다.
            </p>
          )}
        </Card>
      </div>
      {asking && (
        <ConfirmDialog
          open
          onClose={() => setAsking(null)}
          tone={asking.decision.kind === "revoke" ? "danger" : "default"}
          title={confirmText(asking).title}
          description={confirmText(asking).description}
          confirmLabel={confirmText(asking).label}
          onConfirm={() => {
            const p = asking;
            setAsking(null);
            setLast(p);
            decide.mutate(p.decision);
          }}
        />
      )}
    </div>
  );
}

/** KYC · 허가 목록 — design.md 12.14 */
export function KycPage() {
  return (
    <ConsolePage
      header={
        <AppHeader
          variant="console"
          title="KYC · 허가 목록"
          subtitle="데모 KYC 신청 승인 · 반려 · 철회 — 승인은 Solana devnet 허가 목록에 기록"
          actions={<FlagBadge kind="virtual" />}
        />
      }
    >
      <KycBody />
    </ConsolePage>
  );
}
