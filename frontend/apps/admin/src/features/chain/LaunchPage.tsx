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
  SignatureLine,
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
import { useSubscriptionBook } from "../../api/queries/investors";
import type {
  ChainOp,
  ChainWriteResponse,
  Event,
  IssuePrepare,
  SubscriptionBook,
} from "../../api/types";
import { formatDateTime } from "../../lib/format";
import { canDo, statusRank } from "../../lib/permissions";
import { useSession } from "../../stores/session";
import { LoadError, StatusBadge } from "../score/view";
import { ConsolePage } from "../shell/ConsoleShell";
import { EventPicker, useCurrentEvent } from "../shell/currentEvent";
import { SwitchAccountButton } from "../shell/SwitchAccount";
import { ChainPendingCard, ChainTxCard } from "./ChainTxCard";
import { ChainWriteError, useElapsed } from "./chainUi";
import {
  hideAfterSuccess,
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
          {canRun && hideAfterSuccess(step, done) ? (
            <span className="inline-flex items-center gap-1.5 text-xs text-fg-muted">
              <CheckCircle2 aria-hidden className="size-4 text-success" />
              끝났습니다 — 다시 하려면 데모 리셋
            </span>
          ) : canRun ? (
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
            <span className="text-xs text-fg-muted">
              체인 쓰기는 플랫폼 운영자(BUSTAR)가 합니다.
            </span>
          )}
          {canRun && !enabled && lockedReason && !hideAfterSuccess(step, done) && (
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
          <>
            <ChainTxCard
              title={step.title}
              result={fresh.chain}
              transfer={transfer}
              time={new Date(write.submittedAt).toISOString()}
            />
            {fresh.prepare && <PrepareLine prepare={fresh.prepare} />}
          </>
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

/**
 * 발행 응답의 prepare(§5.4) — 같은 요청에서 investor-x 계정을 열고 동결만 풀었다(허가 목록에는 넣지 않음).
 * 그래서 "보내기 → investor-x" 가 첫 시도부터 Transfer Hook 에서 거부된다. 기록은 아래 "시연 준비" 단계에 남는다.
 */
function PrepareLine({ prepare: p }: { prepare: IssuePrepare }) {
  const failed = p.status.code === "failed" || p.chain?.ok === false;
  return (
    <div className="flex flex-col gap-1 rounded-md bg-surface-2 px-3.5 py-2.5 text-xs">
      <p className="m-0 flex flex-wrap items-center gap-2 text-fg">
        {failed ? (
          <XCircle aria-hidden className="size-4 shrink-0 text-danger" />
        ) : (
          <CheckCircle2 aria-hidden className="size-4 shrink-0 text-success" />
        )}
        <span className="font-semibold">{p.wallet} 계정 잠김 풀기(시연 준비)</span>
        <span className="text-fg-body">— {p.status.label}</span>
      </p>
      {p.chain?.signature && (
        <SignatureLine
          label="서명"
          signature={p.chain.signature}
          explorerUrl={p.chain.explorerUrl ?? undefined}
          source={p.chain.source}
        />
      )}
      {failed ? (
        <p className="m-0 text-fg-body">아래 "시연 준비" 단계에서 다시 합니다.</p>
      ) : (
        p.note && <p className="m-0 text-fg-muted">{p.note}</p>
      )}
    </div>
  );
}

/**
 * 청약 · 배정을 거친 종목(2026-12-06 순서 — 승인 → 청약 · 배정 → 발행): 투자자 A 의 KYC 승인 · 40주 전송은
 * 배정분 전송(POST /allocation/deliver)이 줄마다 한다. 이 화면에서는 그 자리를 청약 · 배정 화면으로 잇는다.
 */
function DeliverRow({ no, book }: { no: number; book: SubscriptionBook }) {
  const d = book.delivery;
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
            <span className="sr-only">{no}단계 </span>배정분 전송 — 청약자 지갑으로
          </h3>
        </div>
        <p className="m-0 text-sm text-fg-body">
          배정이 확정된 투자자마다 이 종목 허가 목록에 넣고(KYC 승인 · 잠김 풀기) 배정 수량을
          보냅니다. 청약 · 배정 화면의 "배정분 전송"에서 합니다.
        </p>
        <div className="pt-1">
          <ButtonLink href="/operate/subscription" size="sm">
            청약 · 배정으로
          </ButtonLink>
        </div>
      </div>
      <div className="col-span-7 flex flex-col justify-center gap-1 rounded-md border border-line bg-surface-2 p-3.5 text-sm">
        <span className="font-semibold text-fg">
          배정분 전송 {d.delivered}/{d.lines}줄
          {d.failed > 0 && <span className="text-danger"> · 거부 {d.failed}</span>}
        </span>
        <span className="text-xs text-fg-muted">
          장부 {book.status.label} · 서명은 청약 · 배정 화면과 아래 호출 기록에 남습니다
        </span>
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
                          {typeof op.error.customCode === "number" && ` · ${op.error.customCode}`}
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
  // 청약 장부가 열린 종목이면 A 의 KYC · 전송은 배정분 전송이 한다(주소가 없거나 못 읽으면 이전 흐름 그대로)
  const bookQuery = useSubscriptionBook(event.id);
  const book = bookQuery.data?.book;
  const viaSubscription = Boolean(book && book.status.code !== "not_open");
  const waitingAllocation = viaSubscription && book?.status.code !== "confirmed" && !issued;
  // 청약 · 배정을 거친 회차: A 의 KYC · 전송은 배정분 전송이 대신한다. B 도 청약했으면 배정분 전송 때
  // 허가 목록에 오르므로 "KYC 승인 전 지갑" 거부 시연이 성립하지 않는다 — 그 단계는 빼고 내 지갑의 보내기로 본다
  const bInBook = (bookQuery.data?.items ?? []).some((it) => it.investor.username === "investor-b");
  const steps = viaSubscription
    ? launchSteps.filter(
        (st) => st.id !== "kyc-a" && st.id !== "transfer-a" && !(bInBook && st.id === "transfer-b"),
      )
    : launchSteps;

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
      {!isOperator && (
        // ⑤ 승인(증권사)에서 바로 넘어온 경우 — 체인 쓰기는 운영자만(막는 것은 서버). 계정을 바꿔 이어 하게
        <div className="flex flex-wrap items-center gap-3 rounded-md bg-surface-2 p-3">
          <p className="m-0 flex-1 text-sm text-fg-body">
            발행 · KYC 승인 · 전송(체인 쓰기)은 플랫폼 운영자(BUSTAR)가 합니다. 지금 계정은 결과만
            볼 수 있습니다.
          </p>
          <SwitchAccountButton username="operator" label="플랫폼 운영자로 바꿔 이어 하기" />
        </div>
      )}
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
            enabled={canDo(event, "operator", "issue") && !waitingAllocation}
            lockedReason={
              issued
                ? "이미 발행했습니다(리셋하면 새 mint)"
                : waitingAllocation
                  ? "배정 확정 뒤에 발행합니다(청약 · 배정)"
                  : undefined
            }
            canRun={isOperator}
          />
          {viaSubscription && book && <DeliverRow no={2} book={book} />}
          {steps.map((step, i) => (
            <StepRow
              key={step.id}
              no={i + (viaSubscription ? 3 : 2)}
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
