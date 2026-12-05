import {
  Alert,
  AppHeader,
  Badge,
  Button,
  ButtonLink,
  Card,
  CardHeader,
  ChainAddress,
  EmptyState,
  ExplorerLink,
  FlagBadge,
  formatShares,
  formatWon,
  NetworkTag,
  Skeleton,
  Table,
  TBody,
  TD,
  TH,
  THead,
  TR,
} from "@bustar/ui";
import { CheckCircle2, Lock, RefreshCw, XCircle } from "lucide-react";
import { useChainHistory, useChainWrite } from "../../api/queries/chain";
import type { ChainOp, ChainWriteResponse, Event } from "../../api/types";
import { formatDateTime } from "../../lib/format";
import { canDo, statusRank } from "../../lib/permissions";
import { useSession } from "../../stores/session";
import { LoadError, StatusBadge } from "../score/view";
import { ConsolePage } from "../shell/ConsoleShell";
import { EventPicker, useCurrentEvent } from "../shell/currentEvent";
import { ChainPendingCard, ChainTxCard } from "./ChainTxCard";
import { ChainWriteError, useElapsed } from "./chainUi";
import {
  issueStep,
  type LaunchStep,
  latestOp,
  launchSteps,
  operationLabel,
  withReplay,
} from "./steps";

/*
 * STAR Launch(S7) — docs/api.md §5.4. 백오피스 단추 → 백엔드 → 체인 게이트웨이 → Solana devnet.
 * - 승인 전에는 잠김(발행은 서버가 409 로 막는다). 쓰기 단추는 운영자에게만 그린다(막는 것은 서버).
 * - 결과는 서버가 준 값만: 서명 · 탐색기(?cluster=devnet) · 거부 두 겹(error.layer) · source(replay → "사전 실행").
 * - 체인 거부는 200 + ok:false — 실패로 또렷하게. 응답은 수십 초 걸릴 수 있다(처리 중 칸 + 초).
 */

const RIGHTS_LINE = "권리의 정본은 전자등록 계좌부이고, 솔라나는 실행 · 투명성 기록입니다.";

/** 단계 한 줄: 왼쪽 설명 · 단추, 오른쪽 결과(이번 응답 → 없으면 서버 호출 기록) */
function StepRow({
  no,
  step,
  event,
  op,
  enabled,
  lockedReason,
  canRun,
}: {
  no: number;
  step: LaunchStep;
  event: Event;
  op: ChainOp | undefined;
  enabled: boolean;
  lockedReason: string | undefined;
  canRun: boolean;
}) {
  const write = useChainWrite(event.id);
  const secs = useElapsed(write.isPending);
  const fresh: ChainWriteResponse | undefined = write.data;
  const run = (replay = false) =>
    write.mutate(
      replay && step.replayScene ? withReplay(step.write, step.replayScene) : step.write,
    );
  const t = fresh?.chain.detail?.transfer;
  const transfer = step.transfer
    ? {
        from: t?.from?.label ?? step.transfer.from,
        to: t?.to?.label ?? step.transfer.to,
        amount: t?.amount ?? step.transfer.amount,
      }
    : undefined;
  const done = fresh ? fresh.chain.ok : op?.ok;

  return (
    <li className="grid grid-cols-12 gap-5 border-b border-line py-4 last:border-b-0">
      <div className="col-span-5 flex flex-col gap-2">
        <div className="flex items-center gap-2">
          <span
            aria-hidden
            className="inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-surface-3 font-mono text-xs font-bold text-fg"
          >
            {no}
          </span>
          <h3 className="m-0 text-base font-bold text-fg">
            <span className="sr-only">{no}단계 </span>
            {step.title}
          </h3>
          {step.prep && <Badge tone="neutral">준비</Badge>}
        </div>
        <p className="m-0 text-sm text-fg-body">{step.description}</p>
        {step.transfer && (
          <p className="m-0 font-mono text-xs text-fg-muted">
            보내는 값: {step.transfer.from} → {step.transfer.to} · {step.transfer.amount}주
          </p>
        )}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          {canRun ? (
            <Button
              variant={step.id === "transfer-x" ? "primary" : "secondary"}
              size="sm"
              loading={write.isPending}
              disabled={!enabled}
              onClick={() => run(false)}
            >
              {done === undefined ? step.action : `${step.action}(다시)`}
            </Button>
          ) : (
            <span className="text-xs text-fg-muted">체인 쓰기는 운영자가 합니다.</span>
          )}
          {canRun && !enabled && lockedReason && (
            <span className="text-xs text-fg-muted">{lockedReason}</span>
          )}
        </div>
      </div>
      <div className="col-span-7 flex flex-col gap-2">
        {write.isPending ? (
          <ChainPendingCard title={step.title} seconds={secs} />
        ) : write.isError ? (
          <ChainWriteError
            error={write.error}
            onRetry={() => run(false)}
            onReplay={step.replayScene ? () => run(true) : undefined}
            retrying={write.isPending}
          />
        ) : fresh ? (
          <ChainTxCard
            title={step.title}
            result={fresh.chain}
            transfer={transfer}
            time={new Date(write.submittedAt).toISOString()}
          />
        ) : op ? (
          <ChainTxCard
            title={step.title}
            result={op}
            transfer={transfer}
            time={op.createdAt}
            meta={<span className="text-2xs font-normal text-fg-muted">호출 기록</span>}
          />
        ) : (
          <div className="flex min-h-24 items-center justify-center rounded-md border border-dashed border-line p-4 text-sm text-fg-muted">
            아직 실행하지 않았습니다.
          </div>
        )}
      </div>
    </li>
  );
}

/** 발행된 mint 요약(서버 GET /chain 의 mint). 발행 전에는 그리지 않는다 */
function MintSummary({
  event,
  history,
}: {
  event: Event;
  history: ReturnType<typeof useChainHistory>;
}) {
  const mint = history.data?.mint ?? null;
  return (
    <Card padding="lg">
      <CardHeader eyebrow="ENGINE 3 · 실행" title="종목 발행(mint)" level={2} meta={RIGHTS_LINE} />
      <div className="grid grid-cols-12 gap-5">
        <dl className="col-span-5 m-0 grid grid-cols-[auto_1fr] content-start gap-x-4 gap-y-1 text-sm">
          <dt className="text-fg-muted">발행 수량</dt>
          <dd className="m-0 font-semibold tabular-nums text-fg">
            {formatShares(event.offering.units)}
          </dd>
          <dt className="text-fg-muted">1주 가격</dt>
          <dd className="m-0 font-semibold tabular-nums text-fg">
            {formatWon(event.offering.unitPrice, { style: "exact" })}
          </dd>
          <dt className="text-fg-muted">모집 금액</dt>
          <dd className="m-0 font-semibold tabular-nums text-fg">
            {formatWon(event.offering.amount)}
          </dd>
        </dl>
        <div className="col-span-7">
          {mint ? (
            <div className="flex flex-col gap-2 rounded-md border border-line bg-surface-2 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-fg">이 종목의 mint</span>
                <span className="flex items-center gap-1.5">
                  {mint.source === "replay" && <FlagBadge kind="pre-executed" />}
                  <Badge tone="success" icon={<CheckCircle2 />}>
                    발행됨
                  </Badge>
                </span>
              </div>
              <ChainAddress
                address={mint.address}
                explorerUrl={mint.explorerUrl}
                network="devnet"
              />
              <p className="m-0 text-xs text-fg-muted">
                발행 시각 {formatDateTime(mint.createdAt)}
              </p>
              {mint.source === "replay" && (
                <p className="m-0 text-xs text-warning">
                  미리 실행해 devnet 에 남긴 기록입니다 — 방금 실행한 결과가 아닙니다.
                </p>
              )}
            </div>
          ) : (
            <div className="flex min-h-24 items-center justify-center rounded-md border border-dashed border-line p-4 text-sm text-fg-muted">
              아직 발행하지 않았습니다 — 아래 1단계에서 발행합니다.
            </div>
          )}
        </div>
      </div>
    </Card>
  );
}

const sourceText = { live: "라이브", replay: "사전 실행", none: "체인에 가지 않음" } as const;

function HistoryCard({ history }: { history: ReturnType<typeof useChainHistory> }) {
  const items = history.data?.items ?? [];
  return (
    <Card padding="lg">
      <CardHeader
        eyebrow="RECORD · 기록"
        title="체인 호출 기록"
        level={2}
        meta={
          history.data
            ? `${history.data.total}건 · 최근 것부터 · Solana ${history.data.cluster}`
            : undefined
        }
        action={
          <Button
            variant="ghost"
            size="sm"
            iconStart={<RefreshCw />}
            loading={history.isFetching}
            onClick={() => history.refetch()}
          >
            다시 읽기
          </Button>
        }
      />
      {history.isError ? (
        <LoadError what="체인 기록" error={history.error} retry={() => history.refetch()} />
      ) : items.length === 0 ? (
        <p className="m-0 text-sm text-fg-muted">
          아직 체인 호출이 없습니다. 발행하면 여기에 쌓입니다(데모 리셋 뒤에는 비고, devnet 에는
          남습니다).
        </p>
      ) : (
        <Table caption="체인 호출 기록" captionHidden density="compact">
          <THead>
            <TR>
              <TH>시각</TH>
              <TH>작업</TH>
              <TH>지갑</TH>
              <TH>결과</TH>
              <TH>출처</TH>
              <TH>서명</TH>
            </TR>
          </THead>
          <TBody>
            {items.map((op) => (
              <TR key={op.id}>
                <TD className="whitespace-nowrap tabular-nums">{formatDateTime(op.createdAt)}</TD>
                <TD>{operationLabel[op.operation] ?? op.operation}</TD>
                <TD className="font-mono text-xs">{op.wallet || "—"}</TD>
                <TD>
                  {op.ok ? (
                    <Badge tone="success" icon={<CheckCircle2 />}>
                      성공
                    </Badge>
                  ) : (
                    <span className="inline-flex flex-wrap items-center gap-1.5">
                      <Badge tone="danger" icon={<XCircle />}>
                        실패
                      </Badge>
                      {op.error && (
                        <span className="font-mono text-2xs text-fg-muted">
                          {op.error.layer} · {op.error.code}
                        </span>
                      )}
                    </span>
                  )}
                </TD>
                <TD>
                  {op.source === "replay" ? (
                    <FlagBadge kind="pre-executed" />
                  ) : (
                    <span className="text-xs text-fg-muted">{sourceText[op.source]}</span>
                  )}
                </TD>
                <TD>
                  {op.signature ? (
                    <span className="inline-flex items-center gap-2">
                      <code title={op.signature} className="font-mono text-xs text-fg">
                        {op.signature.slice(0, 6)}…{op.signature.slice(-6)}
                      </code>
                      {op.explorerUrl && <ExplorerLink href={op.explorerUrl}>탐색기</ExplorerLink>}
                    </span>
                  ) : (
                    <span className="text-xs text-fg-muted">서명 없음</span>
                  )}
                </TD>
              </TR>
            ))}
          </TBody>
        </Table>
      )}
    </Card>
  );
}

function LaunchBody({ event }: { event: Event }) {
  const role = useSession((s) => s.user?.role);
  const history = useChainHistory(event.id);
  const isOperator = role === "operator";
  const issued = statusRank(event.status.code) >= statusRank("issued");
  const hasMint = Boolean(history.data?.mint);
  const items = history.data?.items;

  return (
    <div className="flex flex-col gap-5">
      <Alert variant="info" title="Solana devnet 시연 · 모의 연동">
        <p className="m-0">
          단추를 누르면 백엔드가 체인 게이트웨이를 거쳐 devnet 에 트랜잭션을 보냅니다. 결과(서명 ·
          탐색기 · 거부 사유)는 서버가 준 값 그대로입니다. 거부는 두 겹입니다 — KYC 승인 전 계정은{" "}
          <strong className="text-fg">Token-2022</strong> 가 먼저 막고(계정 잠김), 잠김은 풀렸지만
          허가 목록에 없는 지갑은 <strong className="text-fg">Transfer Hook</strong> 이
          막습니다(허가 목록 거부).
        </p>
      </Alert>
      {history.isPending ? (
        <Skeleton className="h-48" />
      ) : (
        <MintSummary event={event} history={history} />
      )}
      <Card padding="lg">
        <CardHeader
          eyebrow="S7 · 시연 순서"
          title="발행 · KYC 승인 · 전송 · 거부 두 겹"
          level={2}
          meta="단계마다 서명과 탐색기 링크가 남습니다"
        />
        <ol className="m-0 list-none p-0">
          <StepRow
            no={1}
            step={issueStep}
            event={event}
            op={latestOp(items, issueStep)}
            enabled={canDo(event, "operator", "issue")}
            lockedReason={issued ? "이미 발행했습니다(리셋하면 새 mint)" : undefined}
            canRun={isOperator}
          />
          {launchSteps.map((step, i) => (
            <StepRow
              key={step.id}
              no={i + 2}
              step={step}
              event={event}
              op={latestOp(items, step)}
              enabled={issued && hasMint}
              lockedReason={issued && hasMint ? undefined : "발행(mint) 뒤에 할 수 있습니다"}
              canRun={isOperator}
            />
          ))}
        </ol>
      </Card>
      <HistoryCard history={history} />
    </div>
  );
}

/** STAR Launch — design.md 12.3 · docs/api.md §5.4 */
export function LaunchPage() {
  const { list, detail, event } = useCurrentEvent();
  const locked = event && statusRank(event.status.code) < statusRank("approved");
  return (
    <ConsolePage
      header={
        <AppHeader
          variant="console"
          title="STAR Launch"
          subtitle={
            event ? (
              <span className="inline-flex items-center gap-2">
                {event.code} · {event.name} <StatusBadge status={event.status} />
              </span>
            ) : undefined
          }
          actions={
            <>
              <EventPicker />
              <span className="shrink-0 whitespace-nowrap">
                <NetworkTag />
              </span>
              <FlagBadge kind="virtual" />
            </>
          }
        />
      }
    >
      {list.isError ? (
        <LoadError what="종목 목록" error={list.error} retry={() => list.refetch()} />
      ) : detail.isError ? (
        <LoadError what="종목" error={detail.error} retry={() => detail.refetch()} />
      ) : !event ? (
        <Skeleton className="h-96" />
      ) : locked ? (
        <EmptyState
          icon={<Lock />}
          title="⑤ 승인 뒤에 열립니다"
          description={`승인 전에는 발행할 수 없습니다(서버가 막습니다). 지금 상태는 "${event.status.label}"입니다. 증권사가 ⑤ 승인 · 제출에서 승인하면 승인된 값으로 발행합니다.`}
          action={<ButtonLink href="/issue/approval">⑤ 승인 · 제출로</ButtonLink>}
        />
      ) : (
        <LaunchBody key={event.id} event={event} />
      )}
    </ConsolePage>
  );
}
