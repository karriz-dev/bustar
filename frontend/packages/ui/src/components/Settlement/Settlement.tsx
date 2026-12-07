import { AlertTriangle, ArrowRight, CheckCircle2, Coins } from "lucide-react";
import type { ReactNode } from "react";
import { cx } from "../../utils/cx";
import { formatShares, formatVkrw, formatWon, shortenAddress } from "../../utils/format";
import { Badge, FlagBadge } from "../Badge/Badge";
import { StatTile } from "../StatTile/StatTile";
import { Table, TBody, TD, TH, THead, TR } from "../Table/Table";
import {
  ChainAddress,
  CopyButton,
  ExplorerLink,
  TxSignature,
  type TxSource,
  type TxStatus,
  txStatus,
} from "../TxSignature/TxSignature";

/* ---------- 가상 원화 고지 ---------- */

/** 가상 원화 고지 기본 글 */
export const VIRTUAL_CURRENCY_TEXT =
  "분배 금액은 Solana devnet 의 가상 원화 토큰(vKRW)입니다. 실제 원화가 아니며 1 vKRW 는 가상의 1원입니다.";

export interface VirtualCurrencyNoticeProps {
  /** 문장을 바꿀 때(지울 수는 없다) */
  children?: ReactNode;
  className?: string;
}

/** "가상 원화(vKRW) · 실제 원화 아님" — vKRW 금액이 보이는 묶음마다 하나(design.md 9) */
export function VirtualCurrencyNotice({ children, className }: VirtualCurrencyNoticeProps) {
  return (
    <div
      role="note"
      className={cx(
        "flex items-start gap-2.5 rounded-md border border-line-strong bg-surface-2 px-3.5 py-3",
        className,
      )}
    >
      <Coins aria-hidden className="mt-0.5 size-4 shrink-0 text-fg-body" />
      <div className="flex min-w-0 flex-col gap-1.5">
        <span className="flex flex-wrap items-center gap-2">
          <FlagBadge kind="virtual" label="가상 원화(vKRW)" />
          <span className="text-sm font-bold text-fg">실제 원화 아님</span>
        </span>
        <p className="m-0 text-sm text-fg">{children ?? VIRTUAL_CURRENCY_TEXT}</p>
      </div>
    </div>
  );
}

/* ---------- 정산 요약 ---------- */

export interface SettlementRow {
  label: ReactNode;
  /** 원 정수(백엔드 정산 원장 값 — 화면이 더하지 않는다) */
  amount: number;
  /** 설명(예: 1.6만 장 × 판매율 85% × 4.5만 원) */
  note?: ReactNode;
  /** item(기본) · subtotal(굵게) · total(굵게 + 위 선) */
  kind?: "item" | "subtotal" | "total";
  /** + 를 붙일 때(이익). 음수는 늘 − */
  signed?: boolean;
  /** 빼는 줄(사업비 등 — 백엔드가 양수로 준 값을 "−" 붙여 적는다) */
  deduct?: boolean;
}

export interface SettlementPayout {
  /** 보유자 이름(예: 투자자 A · 발행인) */
  holder: ReactNode;
  /** 지갑 공개키 */
  wallet?: string;
  /** 분배 때 보유 주수 */
  units?: number | string;
  /** 받은 vKRW(게이트웨이 holders[].amount — 정수 문자열 그대로 가능) */
  amount: number | string;
  status: TxStatus;
  /** 그 보유자에게 지급한 트랜잭션(holders[].signature) */
  signature?: string;
  explorerUrl?: string;
  source?: TxSource;
}

/** 체인 트랜잭션 한 건(api.md §5.4 chain 에서 고른 칸) */
export interface SettlementTx {
  status: TxStatus;
  signature?: string;
  explorerUrl?: string;
  source?: TxSource;
  time?: string;
  /** 칸 이름을 바꿀 때 */
  label?: ReactNode;
}

export interface SettlementBurn extends SettlementTx {
  /** 소각 전 공급량(chain.detail.burn.supplyBefore, 주) — 없으면 뒤 값만 */
  supplyBefore?: number | string;
  /** 소각 뒤 공급량(api.md §5.7 supply.supply) */
  supplyAfter: number | string;
  /** 공급량을 탐색기에서 확인(supply.explorerUrl) */
  supplyExplorerUrl?: string;
  /** 공급량 0 까지 갔나(supply.supply === "0") */
  complete?: boolean;
}

export interface SettlementSummaryProps {
  /** 기본: 정산 요약 */
  title?: ReactNode;
  /** 제목 수준(단계 제목은 한 단계 아래) */
  level?: 2 | 3;
  /** 머리 오른쪽 배지(예: 가상 데이터 · 모의 연동) */
  meta?: ReactNode;
  /** 기준 시각(예: 2027.09.21 18:00) */
  asOf?: string;
  /** ① 정산 원장 합계 — 매출 항목 · 비용 · 영업이익(합계 줄도 받은 값) */
  ledger: SettlementRow[];
  /** ① 출처 배지(예: 가상 예매 데이터 · PG 모의 연동) */
  ledgerMeta?: ReactNode;
  /** ② 투자자 배분 — 원금 · 이익 중 투자자 몫 · 배분 합계 */
  allocation: SettlementRow[];
  allocationMeta?: ReactNode;
  /** ③ 분배 — 보유자별 지급 서명 */
  payouts?: SettlementPayout[];
  /** ③ 분배 기록 계정(게이트웨이 distribution.address) */
  distribution?: { address: string; explorerUrl?: string };
  /** ③ 1주당 배분액(api.md §5.7 distribution.perUnitPayout) — "1주당 11,420 vKRW" */
  perUnit?: number | string;
  /** ③ 분배 전 발행인 잔량 소각(api.md §5.7 preBurn) — 표 위에 */
  preBurn?: SettlementTx;
  /** ③ 체인 밖 배정분(api.md §5.7 distribution.offChain) — 계좌부 · 신탁 지급(모의), 원 */
  offChain?: { units: number | string; amount: number; note?: ReactNode };
  /** ③ 지급 합계(api.md §5.7 distribution.totalAmount) */
  payoutTotal?: number | string;
  /** ③ 단수(게이트웨이 dust — treasury 로 환급) */
  dust?: number | string;
  /** ③ 분배 전 안내 */
  payoutsEmpty?: ReactNode;
  /** ③ 분배 실행 단추 */
  distributeAction?: ReactNode;
  /** ④ 소각 */
  burn?: SettlementBurn;
  burnEmpty?: ReactNode;
  burnAction?: ReactNode;
  /** 가상 원화 고지 문장을 바꿀 때(지울 수는 없다) */
  currencyNotice?: ReactNode;
  network?: string;
  className?: string;
}

function units(v: number | string): string {
  return typeof v === "number" ? formatShares(v) : `${formatVkrw(v, { unit: false })}주`;
}

function Step({
  no,
  title,
  level,
  meta,
  action,
  children,
}: {
  no: number;
  title: ReactNode;
  level: 3 | 4;
  meta?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
}) {
  const H = level === 3 ? "h3" : "h4";
  return (
    <li className="flex flex-col gap-2.5">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <span
          aria-hidden
          className="inline-flex size-6 shrink-0 items-center justify-center rounded-full border border-line-strong text-2xs font-bold tabular-nums text-fg"
        >
          {no}
        </span>
        <H className="m-0 text-sm font-bold text-fg">
          <span className="sr-only">{no}단계 </span>
          {title}
        </H>
        {meta && <span className="flex flex-wrap items-center gap-1.5">{meta}</span>}
        {action && <span className="ml-auto">{action}</span>}
      </div>
      <div className="flex flex-col gap-2.5 sm:pl-9">{children}</div>
    </li>
  );
}

function AmountTable({ caption, rows }: { caption: string; rows: SettlementRow[] }) {
  return (
    <Table caption={caption} captionHidden density="compact">
      <THead>
        <TR>
          <TH>항목</TH>
          <TH numeric>금액</TH>
        </TR>
      </THead>
      <TBody>
        {rows.map((r, i) => {
          const strong = r.kind === "total" || r.kind === "subtotal";
          return (
            <TR
              // biome-ignore lint/suspicious/noArrayIndexKey: 원장 줄 — 받은 순서 그대로
              key={i}
              className={cx(r.kind === "total" && "border-t border-line-strong")}
            >
              <TD strong={strong}>
                <span className="block">{r.label}</span>
                {r.note && (
                  <span className="block text-xs font-regular text-fg-muted">{r.note}</span>
                )}
              </TD>
              <TD numeric strong={strong} className={cx(r.kind === "total" && "text-fg")}>
                {formatWon(r.deduct ? -Math.abs(r.amount) : r.amount, {
                  style: "exact",
                  signed: r.signed ?? false,
                })}
              </TD>
            </TR>
          );
        })}
      </TBody>
    </Table>
  );
}

function Empty({ children }: { children: ReactNode }) {
  return (
    <p className="m-0 rounded-md border border-line px-3 py-3 text-sm text-fg-body">{children}</p>
  );
}

/**
 * S9 정산 요약 1장: ① 정산 원장 합계 → ② 투자자 배분 → ③ 분배(보유자별 서명) → ④ 소각 → 공급량.
 * 값은 모두 백엔드 · 게이트웨이 값 — 합계 · 비율 · 지급액을 화면이 계산하지 않는다(design.md 7.4).
 */
export function SettlementSummary({
  title = "정산 요약",
  level = 2,
  meta,
  asOf,
  ledger,
  ledgerMeta,
  allocation,
  allocationMeta,
  payouts = [],
  distribution,
  perUnit,
  preBurn,
  offChain,
  payoutTotal,
  dust,
  payoutsEmpty = "아직 분배 전입니다. 정산을 확정한 뒤 분배를 실행합니다.",
  distributeAction,
  burn,
  burnEmpty = "아직 소각 전입니다. 분배가 끝나면 소각해 공급량을 0 으로 만듭니다.",
  burnAction,
  currencyNotice,
  network = "devnet",
  className,
}: SettlementSummaryProps) {
  const H = level === 2 ? "h2" : "h3";
  const stepLevel = level === 2 ? 3 : 4;
  return (
    <section className={cx("flex flex-col gap-5", className)}>
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
        <H className="m-0 text-h3 font-bold text-fg">{title}</H>
        <span className="flex flex-wrap items-center gap-2">
          {meta}
          {asOf && <span className="text-xs tabular-nums text-fg-muted">기준 {asOf}</span>}
        </span>
      </div>
      <VirtualCurrencyNotice>{currencyNotice}</VirtualCurrencyNotice>

      <ol className="m-0 flex list-none flex-col gap-6 p-0">
        <Step no={1} title="정산 원장 합계" level={stepLevel} meta={ledgerMeta}>
          <AmountTable caption="정산 원장 합계(원)" rows={ledger} />
        </Step>

        <Step no={2} title="투자자 배분" level={stepLevel} meta={allocationMeta}>
          <AmountTable caption="투자자 배분(원)" rows={allocation} />
        </Step>

        <Step
          no={3}
          title="분배 — 보유자별 서명"
          level={stepLevel}
          meta={<FlagBadge kind="virtual" label="가상 원화(vKRW)" />}
          action={payouts.length === 0 ? distributeAction : undefined}
        >
          {preBurn && (
            <TxSignature
              label={preBurn.label ?? "분배 전 발행인 잔량 소각"}
              status={preBurn.status}
              {...(preBurn.signature ? { signature: preBurn.signature } : {})}
              {...(preBurn.explorerUrl ? { explorerUrl: preBurn.explorerUrl } : {})}
              {...(preBurn.source ? { source: preBurn.source } : {})}
              {...(preBurn.time ? { time: preBurn.time } : {})}
              network={network}
            />
          )}
          {(distribution || perUnit !== undefined) && (
            <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
              {perUnit !== undefined && (
                <span className="text-sm text-fg-body">
                  1주당{" "}
                  <strong className="font-bold tabular-nums text-fg">{formatVkrw(perUnit)}</strong>
                </span>
              )}
              {distribution && (
                <ChainAddress
                  label="분배 기록 계정"
                  address={distribution.address}
                  {...(distribution.explorerUrl ? { explorerUrl: distribution.explorerUrl } : {})}
                  network={network}
                />
              )}
            </div>
          )}
          {payouts.length === 0 ? (
            <Empty>{payoutsEmpty}</Empty>
          ) : (
            <Table caption="보유자별 분배(vKRW)" captionHidden density="compact">
              <THead>
                <TR>
                  <TH>보유자</TH>
                  <TH numeric>보유</TH>
                  <TH numeric>받은 금액(vKRW)</TH>
                  <TH>서명</TH>
                  <TH>상태</TH>
                </TR>
              </THead>
              <TBody>
                {payouts.map((p, i) => {
                  const s = txStatus[p.status];
                  const replay = p.source === "replay" || p.status === "substituted";
                  return (
                    // biome-ignore lint/suspicious/noArrayIndexKey: 보유자 순서(게이트웨이 index)
                    <TR key={i}>
                      <TD strong>
                        <span className="block whitespace-nowrap">{p.holder}</span>
                        {p.wallet && (
                          <code
                            title={p.wallet}
                            className="block font-mono text-2xs font-regular whitespace-nowrap text-fg-muted"
                          >
                            <span aria-hidden>{shortenAddress(p.wallet)}</span>
                            <span className="sr-only">지갑 {p.wallet}</span>
                          </code>
                        )}
                      </TD>
                      <TD numeric>{p.units !== undefined ? units(p.units) : ""}</TD>
                      <TD numeric strong>
                        {formatVkrw(p.amount, { unit: false })}
                      </TD>
                      <TD>
                        {p.signature ? (
                          <span className="inline-flex flex-wrap items-center gap-x-1">
                            <code title={p.signature} className="font-mono text-xs text-fg">
                              <span aria-hidden>{shortenAddress(p.signature, 6, 6)}</span>
                              <span className="sr-only">{p.signature}</span>
                            </code>
                            <CopyButton value={p.signature} label="분배 서명 복사" />
                            {p.explorerUrl && (
                              <ExplorerLink href={p.explorerUrl}>탐색기</ExplorerLink>
                            )}
                          </span>
                        ) : (
                          <span className="text-xs text-fg-muted">
                            {p.status === "pending" ? "체인 응답 대기" : "서명 없음"}
                          </span>
                        )}
                      </TD>
                      <TD>
                        <span className="inline-flex flex-wrap items-center gap-1.5">
                          <Badge
                            tone={s.tone}
                            icon={
                              <s.Icon
                                className={p.status === "pending" ? "animate-spin" : undefined}
                              />
                            }
                          >
                            {s.label}
                          </Badge>
                          {replay && <FlagBadge kind="pre-executed" />}
                        </span>
                      </TD>
                    </TR>
                  );
                })}
                {payoutTotal !== undefined && (
                  <TR className="border-t border-line-strong">
                    <TD strong className="whitespace-nowrap">
                      체인 지급 합계
                    </TD>
                    <TD />
                    <TD numeric strong className="text-fg">
                      {formatVkrw(payoutTotal, { unit: false })}
                    </TD>
                    <TD colSpan={2}>
                      {dust !== undefined && (
                        <span className="text-xs text-fg-muted">
                          단수 {formatVkrw(dust)} — treasury 로 환급
                        </span>
                      )}
                    </TD>
                  </TR>
                )}
              </TBody>
            </Table>
          )}
          {offChain && (
            <p className="m-0 flex flex-wrap items-center gap-x-2 gap-y-1 rounded-md border border-line px-3 py-2.5 text-xs text-fg-body">
              <span className="font-semibold text-fg">체인 밖 배정분</span>
              <span className="tabular-nums">
                {units(offChain.units)} · {formatWon(offChain.amount, { style: "exact" })}
              </span>
              <span>
                — {offChain.note ?? "devnet 데모 지갑 밖 배정분 — 계좌부 · 신탁 지급(모의)"}
              </span>
              <FlagBadge kind="mock" label="계좌부 · 신탁 모의 연동" />
            </p>
          )}
        </Step>

        <Step no={4} title="소각 → 공급량" level={stepLevel} action={burn ? undefined : burnAction}>
          {burn ? (
            <>
              <TxSignature
                label={burn.label ?? "소각 (Permanent Delegate)"}
                status={burn.status}
                {...(burn.signature ? { signature: burn.signature } : {})}
                {...(burn.explorerUrl ? { explorerUrl: burn.explorerUrl } : {})}
                {...(burn.source ? { source: burn.source } : {})}
                {...(burn.time ? { time: burn.time } : {})}
                network={network}
              />
              <div className="flex flex-wrap items-stretch gap-2">
                {burn.supplyBefore !== undefined && (
                  <>
                    <StatTile
                      label="소각 전 공급량"
                      value={units(burn.supplyBefore)}
                      className="min-w-40 flex-1"
                    />
                    <span aria-hidden className="flex items-center text-fg-muted">
                      <ArrowRight className="size-5" />
                    </span>
                  </>
                )}
                <StatTile
                  label="소각 뒤 공급량"
                  value={units(burn.supplyAfter)}
                  className="min-w-40 flex-1"
                  {...(burn.supplyExplorerUrl
                    ? {
                        sub: (
                          <ExplorerLink href={burn.supplyExplorerUrl}>탐색기에서 확인</ExplorerLink>
                        ),
                      }
                    : {})}
                />
              </div>
              {burn.complete !== undefined &&
                (burn.complete ? (
                  <p className="m-0 flex items-center gap-2 rounded-md bg-success-soft px-3 py-2.5 text-sm font-bold text-success">
                    <CheckCircle2 aria-hidden className="size-4 shrink-0" />
                    공급량 0 — 모든 토큰이 소각되어 종목이 종료되었습니다
                  </p>
                ) : (
                  <p className="m-0 flex items-center gap-2 rounded-md bg-warning-soft px-3 py-2.5 text-sm font-bold text-warning">
                    <AlertTriangle aria-hidden className="size-4 shrink-0" />
                    공급량이 남았습니다 — 소각 결과를 확인해 주세요
                  </p>
                ))}
            </>
          ) : (
            <Empty>{burnEmpty}</Empty>
          )}
        </Step>
      </ol>
    </section>
  );
}
