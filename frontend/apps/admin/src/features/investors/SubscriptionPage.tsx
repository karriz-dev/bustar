import {
  Alert,
  AppHeader,
  ApprovalItem,
  Badge,
  Button,
  ButtonLink,
  Card,
  CardHeader,
  ConfirmDialog,
  EmptyState,
  FlagBadge,
  formatPercent,
  formatShares,
  formatWon,
  KycBadge,
  NetworkTag,
  Skeleton,
  StatTile,
  Table,
  TBody,
  TD,
  TH,
  THead,
  TR,
  toKycStatus,
} from "@bustar/ui";
import { ArrowRight, CheckCircle2, Clock, Lock, Send, ServerCog, XCircle } from "lucide-react";
import { type ReactNode, useState } from "react";
import { ApiError, errorMessage } from "../../api/client";
import {
  type BookWrite,
  isMissingRoute,
  useBookWrite,
  useDeliver,
  useSubscriptionBook,
} from "../../api/queries/investors";
import type {
  BookItem,
  DeliverLine,
  Event,
  Role,
  SubscriptionBook,
  SubscriptionBookResponse,
} from "../../api/types";
import { formatDateTime, splitUnit } from "../../lib/format";
import { canDo, statusRank } from "../../lib/permissions";
import { ROLE_NAME } from "../../lib/roles";
import { useSession } from "../../stores/session";
import { ChainPendingCard, ChainTxCard } from "../chain/ChainTxCard";
import { useElapsed } from "../chain/chainUi";
import { LoadError, StatusBadge } from "../score/view";
import { ConsolePage } from "../shell/ConsoleShell";
import { EventPicker, useCurrentEvent } from "../shell/currentEvent";
import { SwitchAccountButton } from "../shell/SwitchAccount";

/*
 * 청약 · 배정(OPERATE, design.md 12.14) — docs/api.md §5.3.5. 2026-12-06 순서: 승인 → 청약 · 배정 → 발행 → 운영.
 * 청약 열기(운영자 · 증권사) → 장부 → 배정 요청(증권사, Maker) → 배정 승인(운영자 · 신탁, Checker) → 발행(STAR Launch)
 * → 배정분 전송(운영자, devnet). 경쟁률 · 배정 · 환급은 모두 서버 값 — 화면은 안분을 계산하지 않는다.
 * 같은 사람이 요청 · 승인하면 서버가 409 MAKER_CHECKER 로 막는다(화면은 그 글을 보인다).
 * 역할에 따라 단추를 그리는 것은 편의이고 막는 것은 서버다.
 */

/**
 * 배정 글 — 실제 투자자 몫(체인으로 보냄, 사람별)과 가상 청약 몫(체인 밖)을 나눠 적는다. 수량은 모두 서버 값.
 * 예: 실제 투자자 63주(데모 투자자 A 40주 · 데모 투자자 B 23주) · 가상 청약 39,937주(체인 밖) · 합계 40,000주
 */
function allocText(book: SubscriptionBook, items: BookItem[]): string {
  const r = book.request;
  if (!r) return "";
  const people = items.filter((it) => it.allocation && it.allocation.units > 0);
  const named = people
    .slice(0, 3)
    .map((it) => `${it.investor.displayName} ${formatShares(it.allocation?.units ?? 0)}`);
  const more = people.length > 3 ? ` 외 ${people.length - 3}명` : "";
  const parts = [
    `실제 투자자 ${formatShares(r.allocatedUnits)}${named.length ? `(${named.join(" · ")}${more})` : ""}`,
  ];
  if (r.virtualAllocatedUnits !== undefined)
    parts.push(`가상 청약 ${formatShares(r.virtualAllocatedUnits)}(체인 밖)`);
  if (r.unallocatedUnits > 0) parts.push(`미배정 ${formatShares(r.unallocatedUnits)}`);
  // 미배정이 없으면 모집 수량이 곧 배정 합계(서버 값을 그대로 적는다)
  parts.push(`${r.unallocatedUnits > 0 ? "모집" : "합계"} ${formatShares(book.offering.units)}`);
  return parts.join(" · ");
}

const roleCan: Record<"open" | "request" | "approve" | "deliver", Role[]> = {
  open: ["operator", "broker"],
  request: ["broker", "operator"],
  approve: ["operator", "trustee"],
  deliver: ["operator"],
};

function kycOf(item: BookItem) {
  const k = item.investor.kycStatus;
  return typeof k === "string" ? { code: k, label: undefined } : { code: k.code, label: k.label };
}

function TokenCell({ item, line }: { item: BookItem; line: DeliverLine | undefined }) {
  // 이번 전송 응답(줄) → 없으면 장부의 token
  if (line?.transfer) {
    const t = line.transfer;
    return t.ok ? (
      <Badge tone="success" icon={<CheckCircle2 />}>
        전송 완료
      </Badge>
    ) : (
      <span className="inline-flex flex-wrap items-center gap-1.5">
        <Badge tone="danger" icon={<XCircle />}>
          거부
        </Badge>
        {t.error && (
          <span className="font-mono text-2xs text-fg-muted">
            {t.error.layer} · {t.error.code}
          </span>
        )}
      </span>
    );
  }
  if (line?.result.code === "skipped")
    return <span className="text-xs text-warning">{line.reason ?? line.result.label}</span>;
  if (item.token?.signature)
    return (
      <span className="inline-flex items-center gap-1.5">
        <Badge tone="success" icon={<CheckCircle2 />}>
          받음
        </Badge>
        <code title={item.token.signature} className="font-mono text-2xs text-fg-muted">
          {item.token.signature.slice(0, 6)}…{item.token.signature.slice(-4)}
        </code>
        {item.token.source === "replay" && <FlagBadge kind="pre-executed" />}
      </span>
    );
  return item.allocation ? (
    <Badge tone="neutral" icon={<Clock />}>
      전송 전
    </Badge>
  ) : (
    <span className="text-xs text-fg-muted">—</span>
  );
}

function BookTable({ data, lines }: { data: SubscriptionBookResponse; lines: DeliverLine[] }) {
  const { book, items } = data;
  return (
    <Table caption="청약 장부" captionHidden density="compact">
      <THead>
        <TR>
          <TH>투자자</TH>
          <TH>KYC</TH>
          <TH numeric>청약(주)</TH>
          <TH numeric>청약금(원)</TH>
          <TH numeric>배정(주)</TH>
          <TH numeric>환급(원)</TH>
          <TH>토큰(devnet)</TH>
        </TR>
      </THead>
      <TBody>
        {items.map((it) => {
          const k = kycOf(it);
          return (
            <TR key={it.id}>
              <TD>
                <span className="flex flex-col">
                  <span className="flex flex-wrap items-center gap-1.5 font-semibold text-fg">
                    {it.investor.displayName}
                    {it.isSeed && <FlagBadge kind="virtual" label="시드 청약" />}
                  </span>
                  <span className="text-xs text-fg-muted">
                    {it.investor.isDemo ? it.investor.username : it.investor.email}
                  </span>
                </span>
              </TD>
              <TD>
                <KycBadge status={toKycStatus(k.code)} />
              </TD>
              <TD numeric>{it.units.toLocaleString("ko-KR")}</TD>
              <TD numeric>{it.amount.toLocaleString("ko-KR")}</TD>
              <TD numeric>{it.allocation ? it.allocation.units.toLocaleString("ko-KR") : "—"}</TD>
              <TD numeric>{it.allocation ? it.allocation.refund.toLocaleString("ko-KR") : "—"}</TD>
              <TD>
                <TokenCell item={it} line={lines.find((l) => l.subscriptionId === it.id)} />
              </TD>
            </TR>
          );
        })}
        {book.virtual && (
          <TR>
            <TD>
              <span className="flex flex-wrap items-center gap-1.5 text-fg">
                가상 청약 {book.virtual.subscribers.toLocaleString("ko-KR")}명
                <FlagBadge kind="mock" label="다른 채널 · 모의" />
              </span>
              <span className="text-xs text-fg-muted">{book.virtual.note}</span>
            </TD>
            <TD>—</TD>
            <TD numeric>{book.virtual.units.toLocaleString("ko-KR")}</TD>
            <TD numeric>{book.virtual.amount.toLocaleString("ko-KR")}</TD>
            <TD numeric>—</TD>
            <TD numeric>—</TD>
            <TD>
              <span className="text-xs text-fg-muted">체인 밖(계좌부 · 신탁 모의)</span>
            </TD>
          </TR>
        )}
      </TBody>
    </Table>
  );
}

function Tiles({ book }: { book: SubscriptionBook }) {
  return (
    <div className="grid grid-cols-4 gap-3">
      <StatTile
        label="청약 합계"
        value={book.total.units.toLocaleString("ko-KR")}
        unit="주"
        sub={`${formatWon(book.total.amount)} · ${book.total.subscribers.toLocaleString("ko-KR")}명`}
      />
      <StatTile
        label="모집 수량"
        value={book.offering.units.toLocaleString("ko-KR")}
        unit="주"
        sub={`1주 ${formatWon(book.offering.unitPrice, { style: "exact" })}`}
      />
      <StatTile
        label="경쟁률"
        {...splitUnit(formatPercent(book.demand.pct))}
        sub="청약 합계 ÷ 모집 수량(서버 값)"
      />
      <StatTile
        label="배정 비율"
        {...(book.request ? splitUnit(formatPercent(book.request.ratio.pct)) : { value: "—" })}
        sub={book.request ? "안분 · 1주 단위 버림" : "배정 요청 뒤 정해집니다"}
      />
    </div>
  );
}

/** 결재 칸(Maker 증권사 → Checker 운영자 · 신탁) + 그 단계의 행동 */
function ApprovalCard({
  event,
  data,
  onWrite,
  writing,
}: {
  event: Event;
  data: SubscriptionBookResponse;
  onWrite: (w: BookWrite) => void;
  writing: boolean;
}) {
  const role = useSession((s) => s.user?.role);
  const userId = useSession((s) => s.user?.id);
  const { book } = data;
  const st = book.status.code;
  const can = (k: keyof typeof roleCan) => Boolean(role && roleCan[k].includes(role));
  const iRequested = book.request?.requestedBy.id === userId;
  const checkerFor =
    // D-49: 배정 승인(Checker)은 데모 흐름에서 신탁사. 신탁사가 요청했으면(없는 흐름) 플랫폼 운영자
    book.request?.requestedBy.role === "trustee" ? "operator" : ("trustee" as const);
  const detail = book.request
    ? `${allocText(book, data.items)} / 환급 ${formatWon(book.custody.refund)}(모의)`
    : `청약 ${formatShares(book.total.units)} · 청약금 ${formatWon(book.custody.deposited)} 신탁 보관(모의)`;

  let actions: ReactNode;
  let note: ReactNode;
  if (st === "open") {
    if (can("request"))
      actions = (
        <Button size="sm" loading={writing} onClick={() => onWrite("allocation/request")}>
          배정 확정 요청
        </Button>
      );
    else note = "배정 요청은 증권사(Maker)가 합니다.";
  } else if (st === "requested") {
    if (can("approve") && !iRequested)
      actions = (
        <Button size="sm" loading={writing} onClick={() => onWrite("allocation/approve")}>
          승인
        </Button>
      );
    else
      note = iRequested
        ? "요청한 사람(Maker)은 승인할 수 없습니다. 신탁사(Checker) 계정으로 승인합니다."
        : "배정 승인은 신탁사 A (가상) · Checker 가 합니다.";
  } else if (st === "confirmed") {
    note = "배정이 확정되었습니다.";
  }

  const switchTo =
    st === "open" && !can("request")
      ? { username: "broker", label: "증권사로 바꿔 요청" }
      : st === "requested" && (!can("approve") || iRequested)
        ? {
            username: checkerFor,
            label: checkerFor === "operator" ? "플랫폼 운영자로 바꿔 승인" : "신탁사로 바꿔 승인",
          }
        : null;

  return (
    <Card padding="lg">
      <CardHeader eyebrow="MAKER / CHECKER · 결재" title="배정 확정" level={2} />
      {st === "not_open" ? (
        <div className="flex flex-col gap-3">
          <p className="m-0 text-sm text-fg-body">
            청약을 열면 투자자 앱에서 청약할 수 있습니다. 시드 종목은 투자자 A 52주(시드 청약)가
            함께 들어갑니다.
          </p>
          {canDo(event, role, "open_subscribe") ? (
            <div>
              <Button loading={writing} onClick={() => onWrite("subscription/open")}>
                청약 열기
              </Button>
            </div>
          ) : statusRank(event.status.code) > statusRank("approved") ? (
            <p className="m-0 text-xs text-fg-muted">
              청약 없이 발행한 종목입니다(이전 흐름 — STAR Launch 에서 수동 전송).
            </p>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-fg-muted">
                청약 열기는 증권사 · 플랫폼 운영자가 합니다.
              </span>
              <SwitchAccountButton username="broker" label="증권사로 바꿔 열기" />
            </div>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <ApprovalItem
            {...(book.request ? { code: `배정 v${book.request.version}` } : {})}
            title="배정 확정 · 초과청약 안분"
            maker={book.request ? book.request.requestedBy.displayName : ROLE_NAME.broker}
            checker={book.approval ? book.approval.approvedBy.displayName : ROLE_NAME.trustee}
            status={st === "confirmed" ? "approved" : "waiting"}
            detail={detail}
            {...(book.approval
              ? { time: formatDateTime(book.approval.approvedAt) }
              : book.request
                ? { time: formatDateTime(book.request.requestedAt) }
                : {})}
            {...(actions ? { actions } : {})}
            {...(note ? { actionNote: note } : {})}
          />
          {st === "open" && (
            <p className="m-0 text-xs text-fg-muted">
              {book.status.label} — 요청하면 청약을 마감하고 안분 배정을 계산합니다(서버).
            </p>
          )}
          {switchTo && <SwitchAccountButton username={switchTo.username} label={switchTo.label} />}
        </div>
      )}
    </Card>
  );
}

function DeliverCard({
  event,
  book,
  deliver,
}: {
  event: Event;
  book: SubscriptionBook;
  deliver: ReturnType<typeof useDeliver>;
}) {
  const role = useSession((s) => s.user?.role);
  const secs = useElapsed(deliver.isPending);
  const [confirm, setConfirm] = useState(false);
  const issued = statusRank(event.status.code) >= statusRank("issued");
  const d = book.delivery;
  const allDone = d.lines > 0 && d.delivered >= d.lines;
  return (
    <Card padding="lg">
      <CardHeader
        eyebrow="ENGINE 3 · devnet"
        title="배정분 전송"
        level={2}
        meta={<NetworkTag />}
        action={
          issued && role === "operator" && !allDone ? (
            <Button
              size="sm"
              variant="primary"
              iconStart={<Send />}
              loading={deliver.isPending}
              onClick={() => setConfirm(true)}
            >
              {d.delivered > 0 || d.failed > 0 ? "남은 줄 보내기" : "배정분 전송"}
            </Button>
          ) : undefined
        }
      />
      <p className="m-0 text-sm text-fg-body">
        배정된 실제 투자자마다 이 종목 허가 목록에 넣고(KYC 승인 · 잠김 풀기) 배정 수량을 보냅니다.
        줄마다 트랜잭션 둘(수 초) — 끊겨도 다시 누르면 남은 줄만 이어 합니다. 가상 청약 몫은 체인
        밖입니다.
      </p>
      <p className="m-0 mt-2 text-sm font-semibold text-fg">
        {d.delivered}/{d.lines}줄 전송 완료
        {d.failed > 0 && <span className="text-danger"> · 거부 {d.failed}</span>}
        {d.pending > 0 && <span className="text-fg-body"> · 남음 {d.pending}</span>}
      </p>
      {!issued && (
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <span className="text-xs text-fg-muted">
            {book.status.code === "confirmed"
              ? "배정이 확정되었습니다 — STAR Launch 에서 발행(mint)한 뒤 보냅니다."
              : "배정이 확정되고 발행(mint)한 뒤 보냅니다."}
          </span>
          {book.status.code === "confirmed" && (
            <ButtonLink href="/issue/launch" size="sm" iconEnd={<ArrowRight />}>
              STAR Launch 발행으로
            </ButtonLink>
          )}
        </div>
      )}
      {issued && role !== "operator" && !allDone && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="text-xs text-fg-muted">
            배정분 전송(체인 쓰기)은 플랫폼 운영자(BUSTAR)가 합니다.
          </span>
          <SwitchAccountButton username="operator" label="플랫폼 운영자로 바꿔 이어 하기" />
        </div>
      )}
      <div className="mt-4 flex flex-col gap-3">
        {deliver.isPending && <ChainPendingCard title="배정분 전송" seconds={secs} />}
        {deliver.isError && (
          <Alert variant="danger" title="배정분을 보내지 못했습니다" live>
            <p className="m-0">{errorMessage(deliver.error)}</p>
            <p className="m-0 mt-1 text-xs text-fg-muted">
              다시 누르면 이미 보낸 줄은 건너뛰고 남은 줄만 이어 합니다.
            </p>
          </Alert>
        )}
        {deliver.data && deliver.data.summary.pending > 0 && (
          <Alert variant="warning" title={`${deliver.data.summary.pending}줄이 남았습니다`} live>
            <p className="m-0">
              이번 요청의 체인 시간 안에 시작하지 못한 줄입니다. "남은 줄 보내기"를 다시 누르면 이어
              보냅니다(이미 보낸 줄은 건너뜁니다).
            </p>
          </Alert>
        )}
        {deliver.data?.lines.map((l) => (
          <div key={l.subscriptionId} className="flex flex-col gap-2">
            <p className="m-0 text-sm font-semibold text-fg">
              {l.investor.displayName} · {formatShares(l.units)} — {l.result.label}
              {l.reason && <span className="font-normal text-fg-body"> ({l.reason})</span>}
            </p>
            {l.kyc && (
              <ChainTxCard title={`허가 목록 등록 — ${l.investor.displayName}`} result={l.kyc} />
            )}
            {l.transfer && (
              <ChainTxCard
                title={`배정분 전송 — ${l.investor.displayName}`}
                result={l.transfer}
                transfer={{ from: "issuer", to: l.investor.displayName, amount: l.units }}
              />
            )}
          </div>
        ))}
      </div>
      <ConfirmDialog
        open={confirm}
        onClose={() => setConfirm(false)}
        title="배정분을 보낼까요?"
        description="배정된 투자자마다 허가 목록에 넣고 배정 수량을 보냅니다. Solana devnet 에 기록되어 되돌릴 수 없습니다."
        confirmLabel="배정분 전송"
        onConfirm={() => {
          setConfirm(false);
          deliver.mutate();
        }}
      />
    </Card>
  );
}

function SubscriptionBody({ event }: { event: Event }) {
  const bookQ = useSubscriptionBook(event.id);
  const write = useBookWrite(event.id);
  const deliver = useDeliver(event.id);
  const [asking, setAsking] = useState<BookWrite | null>(null);
  // 쓰기 응답(장부 꼴)이 있으면 그것을, 다시 읽은 값이 오면 그것을 — 서버 값만
  const data = bookQ.data;

  if (bookQ.isPending) return <Skeleton className="h-96" />;
  if (bookQ.isError) {
    if (isMissingRoute(bookQ.error))
      return (
        <EmptyState
          icon={<ServerCog />}
          title="서버 준비 중 — 청약 장부 주소가 아직 없습니다"
          description="docs/api.md §5.3.5(GET /events/{id}/subscriptions)가 백엔드에 올라오면 이 화면이 바로 붙습니다. 값을 지어내지 않습니다."
        />
      );
    return <LoadError what="청약 장부" error={bookQ.error} retry={() => bookQ.refetch()} />;
  }
  if (!data) return null;
  const run = (w: BookWrite) => (w === "allocation/approve" ? setAsking(w) : write.mutate(w));
  const makerChecker = write.error instanceof ApiError && write.error.code === "MAKER_CHECKER";

  return (
    <div className="flex flex-col gap-5">
      <Tiles book={data.book} />
      {write.isError && (
        <Alert
          variant={makerChecker ? "warning" : "danger"}
          title={makerChecker ? "요청한 사람은 승인할 수 없습니다" : "처리하지 못했습니다"}
          live
        >
          <p className="m-0">{errorMessage(write.error)}</p>
        </Alert>
      )}
      <div className="grid grid-cols-12 gap-5">
        <Card padding="lg" className="col-span-8">
          <CardHeader
            eyebrow="BOOK · 청약 장부"
            title="청약자"
            level={2}
            meta={
              <span className="inline-flex items-center gap-2">
                <Badge tone={data.book.status.code === "confirmed" ? "success" : "neutral"}>
                  {data.book.status.label}
                </Badge>
                <FlagBadge kind="mock" label={`${data.book.custody.label} · 모의 연동`} />
              </span>
            }
          />
          {data.items.length === 0 && !data.book.virtual ? (
            <p className="m-0 text-sm text-fg-muted">
              {data.book.status.code === "not_open"
                ? "아직 청약을 열지 않았습니다."
                : "아직 청약이 없습니다. 투자자 앱에서 청약하면 여기에 쌓입니다."}
            </p>
          ) : (
            <BookTable data={data} lines={deliver.data?.lines ?? []} />
          )}
          <p className="m-0 mt-3 text-xs text-fg-muted">
            청약금 {formatWon(data.book.custody.deposited, { style: "exact" })} 신탁 보관 · 환급
            예정 {formatWon(data.book.custody.refund, { style: "exact" })}(모의 — 실제 돈이 오가지
            않습니다). 공유 링크로 들어온 청약에도 보상은 없습니다.
          </p>
        </Card>
        <div className="col-span-4 flex flex-col gap-4">
          <ApprovalCard event={event} data={data} onWrite={run} writing={write.isPending} />
        </div>
      </div>
      {data.book.status.code !== "not_open" && (
        <DeliverCard event={event} book={data.book} deliver={deliver} />
      )}
      <ConfirmDialog
        open={asking === "allocation/approve"}
        onClose={() => setAsking(null)}
        tone="danger"
        title="배정을 확정할까요?"
        description={
          data.book.request
            ? `${allocText(data.book, data.items)} / 환급 ${formatWon(data.book.custody.refund)}(모의). 확정하면 발행할 수 있습니다.`
            : "확정하면 발행할 수 있습니다."
        }
        confirmLabel="배정 확정"
        onConfirm={() => {
          setAsking(null);
          write.mutate("allocation/approve");
        }}
      />
    </div>
  );
}

/** 청약 · 배정 — design.md 12.14 */
export function SubscriptionPage() {
  const { list, detail, event } = useCurrentEvent();
  const locked = event && statusRank(event.status.code) < statusRank("approved");
  return (
    <ConsolePage
      header={
        <AppHeader
          variant="console"
          title="청약 · 배정"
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
          description={`청약은 증권신고서 승인 뒤에 엽니다. 지금 상태는 "${event.status.label}"입니다.`}
          action={<ButtonLink href="/issue/approval">⑤ 승인 · 제출로</ButtonLink>}
        />
      ) : (
        <SubscriptionBody key={event.id} event={event} />
      )}
    </ConsolePage>
  );
}
