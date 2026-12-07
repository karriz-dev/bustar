import { Landmark } from "lucide-react";
import type { ReactNode } from "react";
import { cx } from "../../utils/cx";
import { formatWon, shortenAddress } from "../../utils/format";
import { FlagBadge } from "../Badge/Badge";
import { EmptyState, Skeleton } from "../Feedback/Feedback";
import { AppLink } from "../Link/Link";
import { Table, TBody, TD, TH, THead, TR } from "../Table/Table";
import { CopyButton, ExplorerLink } from "../TxSignature/TxSignature";
import { type TrustChannel, TrustChannelTag } from "./TrustChannelTag";

export interface TrustLedgerEntry {
  id: string;
  /** 시각(예: 2027.06.14 · 2027.08.17 10:02) — 받은 글 그대로 */
  at: string;
  /** 구분(백엔드 글 — 청약금 입금 · 사업비 인출 M2 · 정산 지급 …) */
  kind: ReactNode;
  /** 상대(예: 금융사 A (가상) · 위탁 운영사 기획사 A (가상)) */
  counterparty?: ReactNode;
  /** 둘째 줄 덧붙임(근거 · 수량) */
  memo?: ReactNode;
  /** 들어온 돈(원, 양수). 없으면 "—" */
  inflow?: number | null | undefined;
  /** 나간 돈(원, 양수). 없으면 "—" */
  outflow?: number | null | undefined;
  /** 이 줄 뒤 잔액(원) — 백엔드 값 그대로 */
  balance: number;
  channel: TrustChannel;
  /** 체인 줄만 — 서명(줄임 + 복사) · 탐색기 */
  signature?: string | null | undefined;
  explorerUrl?: string | null | undefined;
  /** 체인 줄이 가리키는 화면(예: S9 분배) — 안쪽 이동 */
  href?: string | null | undefined;
  hrefLabel?: ReactNode;
}

export interface TrustLedgerSummary {
  /** 지금 잔액 · 들어온 돈 합계 · 나간 돈 합계(원) — 화면이 더하지 않는다 */
  balance: number;
  totalIn: number;
  totalOut: number;
}

export interface TrustLedgerProps {
  entries: TrustLedgerEntry[];
  summary?: TrustLedgerSummary | null | undefined;
  /** 제목(기본 "신탁 계좌(모의)") */
  title?: ReactNode;
  /** 신탁사 이름(예: 신탁사 A (가상)) */
  trustee?: ReactNode;
  /** 기준 시각(예: 2027.11.17 18:00 기준) */
  asOf?: ReactNode;
  /** 머리 오른쪽 덧붙임 배지 — 신탁 모의 연동 · 가상 데이터 배지는 늘 붙는다 */
  meta?: ReactNode;
  loading?: boolean;
  /** 빈 상태 제목 · 설명 */
  emptyTitle?: ReactNode;
  emptyText?: ReactNode;
  /** 방금 생긴 줄 */
  highlightId?: string | null | undefined;
  /** 표 아래 한 줄(청산 뒤 잔액 · 대사 결과) */
  footer?: ReactNode;
  /** 제목 수준(기본 h2) */
  headingLevel?: 2 | 3;
  className?: string;
}

const EMPTY = "—";

function Amount({ value }: { value: number | null | undefined }) {
  if (value === null || value === undefined) return <span className="text-fg-muted">{EMPTY}</span>;
  return <>{formatWon(value, { style: "exact", unit: false })}</>;
}

function SummaryCell({ label, value }: { label: string; value: number }) {
  const exact = formatWon(value, { style: "exact" });
  const short = formatWon(value, { digits: 2 });
  return (
    <div className="flex min-w-0 flex-col gap-0.5 rounded-md border border-line bg-surface-2 px-3.5 py-3">
      <dt className="text-xs text-fg-body">{label}</dt>
      <dd className="m-0 flex flex-col">
        <span className="text-h3 font-bold tabular-nums text-fg">{exact}</span>
        {/* 억 · 만 요약은 정확한 금액과 다를 때만(1만 원 아래는 같은 글이라 뺀다) */}
        {short !== exact && <span className="text-xs tabular-nums text-fg-muted">{short}</span>}
      </dd>
    </div>
  );
}

/**
 * 신탁 계좌(모의) 원장 — 시각 순, 줄마다 잔액(design.md 7.10).
 * 들어옴 · 나감은 열로 가르고 색을 쓰지 않는다. 신탁 줄에는 서명 · 탐색기가 없다 — 체인 줄만.
 */
export function TrustLedger({
  entries,
  summary,
  title = "신탁 계좌(모의)",
  trustee,
  asOf,
  meta,
  loading = false,
  emptyTitle = "아직 신탁에 들어온 돈이 없습니다",
  emptyText = "청약이 열리면 청약금이 여기에 쌓입니다.",
  highlightId,
  footer,
  headingLevel = 2,
  className,
}: TrustLedgerProps) {
  const H = headingLevel === 3 ? "h3" : "h2";
  return (
    <section className={cx("flex flex-col gap-3", className)}>
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="flex min-w-0 flex-col gap-0.5">
          <H className="m-0 text-h3 font-bold text-fg">{title}</H>
          {(trustee || asOf) && (
            <p className="m-0 text-xs text-fg-body">
              {trustee}
              {trustee && asOf && " · "}
              {asOf && <span className="tabular-nums text-fg-muted">{asOf}</span>}
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <FlagBadge kind="mock" label="신탁 · 모의 연동" />
          <FlagBadge kind="virtual" />
          {meta}
        </div>
      </div>

      {summary && (
        <dl className="m-0 grid grid-cols-1 gap-2 sm:grid-cols-3">
          <SummaryCell label="지금 잔액" value={summary.balance} />
          <SummaryCell label="들어온 돈" value={summary.totalIn} />
          <SummaryCell label="나간 돈" value={summary.totalOut} />
        </dl>
      )}

      {loading ? (
        <div aria-hidden className="flex flex-col gap-2">
          {[0, 1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-11 w-full" />
          ))}
        </div>
      ) : entries.length === 0 ? (
        <EmptyState icon={<Landmark />} title={emptyTitle} description={emptyText} />
      ) : (
        <Table caption={title} captionHidden density="compact">
          <THead>
            <TR>
              <TH>시각</TH>
              <TH>구분 · 상대</TH>
              <TH numeric>들어옴(원)</TH>
              <TH numeric>나감(원)</TH>
              <TH numeric>잔액(원)</TH>
              <TH>경로</TH>
            </TR>
          </THead>
          <TBody>
            {entries.map((e) => {
              const fresh = highlightId === e.id;
              return (
                <TR key={e.id} selected={fresh}>
                  <TD className="font-mono text-2xs whitespace-nowrap text-fg-muted">{e.at}</TD>
                  <TD className="min-w-48">
                    <span className="flex flex-wrap items-center gap-x-2 text-sm font-semibold text-fg">
                      {e.kind}
                      {fresh && <span className="text-2xs font-bold text-accent-text">방금</span>}
                    </span>
                    {(e.counterparty || e.memo) && (
                      <span className="block text-xs text-fg-body">
                        {e.counterparty}
                        {e.counterparty && e.memo && " · "}
                        {e.memo}
                      </span>
                    )}
                  </TD>
                  <TD numeric className="whitespace-nowrap">
                    <span className="sr-only">들어옴 </span>
                    <Amount value={e.inflow} />
                  </TD>
                  <TD numeric className="whitespace-nowrap">
                    <span className="sr-only">나감 </span>
                    <Amount value={e.outflow} />
                  </TD>
                  <TD numeric strong className="whitespace-nowrap">
                    <span className="sr-only">잔액 </span>
                    {formatWon(e.balance, { style: "exact", unit: false })}
                  </TD>
                  <TD>
                    <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <TrustChannelTag channel={e.channel} />
                      {e.channel === "chain" && e.signature && (
                        <span className="inline-flex items-center">
                          <code title={e.signature} className="font-mono text-2xs text-fg-body">
                            {shortenAddress(e.signature, 6, 6)}
                          </code>
                          <CopyButton value={e.signature} label="서명 복사" />
                        </span>
                      )}
                      {e.channel === "chain" && e.explorerUrl && (
                        <ExplorerLink href={e.explorerUrl}>탐색기</ExplorerLink>
                      )}
                      {e.href && (
                        <AppLink
                          href={e.href}
                          className="inline-flex min-h-8 items-center text-xs font-semibold text-fg underline underline-offset-2"
                        >
                          {e.hrefLabel ?? "분배 보기"}
                        </AppLink>
                      )}
                    </span>
                  </TD>
                </TR>
              );
            })}
          </TBody>
        </Table>
      )}
      {loading && (
        <span role="status" className="sr-only">
          신탁 원장을 불러오는 중
        </span>
      )}
      {footer && <div className="text-xs text-fg-body">{footer}</div>}
    </section>
  );
}
