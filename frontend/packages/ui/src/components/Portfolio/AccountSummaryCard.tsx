import { ShieldAlert } from "lucide-react";
import { type ReactNode, useId } from "react";
import { cx } from "../../utils/cx";
import { formatVkrw, formatWon } from "../../utils/format";
import { FlagBadge } from "../Badge/Badge";
import { PnlValue } from "./Pnl";

/** 계좌 요약 고지 첫 줄 기본 — 손익 숫자 바로 아래, 같은 굵기 · 진한 글자(design.md 12.11) */
export const PORTFOLIO_NOTICE_TEXT = "원금 비보장 · 평가는 예상";
/** 고지 둘째 줄 — 예수금(vKRW)이 있을 때(가상 원화 고지를 합친 줄) */
export const PORTFOLIO_VKRW_TEXT = "시장 가격 아님 · vKRW 는 실제 원화 아님";
/** 고지 둘째 줄 — 예수금이 없을 때 */
export const PORTFOLIO_DETAIL_TEXT = "시장 가격 아님 · 판매율에 따라 바뀜";

export interface AccountSummaryCardProps {
  /** 기본 "내 계좌" */
  title?: ReactNode;
  /** 오른쪽 위(기본 FlagBadge virtual "가상 데이터") */
  meta?: ReactNode;
  /** 총 자산(원) — 예수금 vKRW(1:1) + 평가 + 청약 중, 서버 합계 */
  totalAsset: number;
  /** 총 손익(원) — 서버 값 */
  totalPnl: number;
  /** 총 수익률(%) — 서버 값 */
  totalRate: number;
  /** 투자원금(원) */
  principal?: number | undefined;
  /** 평가금액(예상, 원) — 시장 가격 아님 */
  evaluation?: number | undefined;
  /** 평가손익(예상, 원) */
  unrealizedPnl?: number | undefined;
  /** 평가 수익률(%) — 주면 평가손익 뒤 괄호 */
  unrealizedRate?: number | undefined;
  /** 실현손익(받은 분배 기준, 원) */
  realizedPnl?: number | undefined;
  /** 예수금(vKRW) — 정수 문자열도 받는다 */
  cash?: number | string | undefined;
  /** 체인에서 못 읽어 지난 값이면 true → "지난 값" */
  cashStale?: boolean | undefined;
  /** 청약 중(배정 전, 신탁 보관 · 모의, 원) */
  pendingSubscription?: number | undefined;
  /** 고지 첫 줄 바꾸기. 비우면(null · false · "") 기본 — 지울 수 없다 */
  notice?: ReactNode;
  /** 기준 시각(예: 2026.12.06 15:30) */
  asOf?: string | undefined;
  /** 평가 기준 설명(서버 문장). 카드를 짧게 두려면 보유 목록 머리에 두고 여기는 비운다 */
  basisNote?: ReactNode;
  className?: string | undefined;
}

function Cell({ term, children }: { term: ReactNode; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col">
      <dt className="text-xs text-fg-body">{term}</dt>
      <dd className="m-0 text-sm font-semibold tabular-nums text-fg">{children}</dd>
    </div>
  );
}

/**
 * 내 투자 · 계좌 요약(D-35, design.md 7.6 · 12.11). 증권사 앱처럼 총 자산 · 총 손익 · 총 수익률을 크게 —
 * 그 바로 아래 같은 카드 안에 "원금 비보장 · 평가는 예상" 고지를 같은 굵기로, 아래는 촘촘한 2열 이름 · 값.
 * 값은 모두 서버 값이고 화면은 더하거나 나누지 않는다.
 */
export function AccountSummaryCard({
  title = "내 계좌",
  meta,
  totalAsset,
  totalPnl,
  totalRate,
  principal,
  evaluation,
  unrealizedPnl,
  unrealizedRate,
  realizedPnl,
  cash,
  cashStale = false,
  pendingSubscription,
  notice,
  asOf,
  basisNote,
  className,
}: AccountSummaryCardProps) {
  const titleId = useId();
  const noticeText =
    notice === undefined || notice === null || notice === false || notice === ""
      ? PORTFOLIO_NOTICE_TEXT
      : notice;
  const hasCash = cash !== undefined && cash !== null;
  return (
    <section
      aria-labelledby={titleId}
      className={cx("flex flex-col rounded-lg bg-surface p-4", className)}
    >
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <h2 id={titleId} className="m-0 text-md font-bold text-fg">
          {title}
        </h2>
        {asOf && <span className="text-xs tabular-nums text-fg-muted">{asOf} 기준</span>}
        <span className="ml-auto">{meta === undefined ? <FlagBadge kind="virtual" /> : meta}</span>
      </div>

      <p className="m-0 mt-2 text-sm text-fg-body">총 자산</p>
      <p className="m-0 text-h1 font-bold tabular-nums tracking-tight text-fg">
        {formatWon(totalAsset, { style: "exact" })}
      </p>
      <p className="m-0 mt-1 flex flex-wrap items-baseline gap-x-4 gap-y-0.5">
        <span className="inline-flex items-baseline gap-1.5">
          <span className="text-sm text-fg-body">총 손익</span>
          <PnlValue value={totalPnl} size="lg" label="총 손익" />
        </span>
        <span className="inline-flex items-baseline gap-1.5">
          <span className="text-sm text-fg-body">총 수익률</span>
          <PnlValue value={totalRate} kind="percent" size="lg" label="총 수익률" />
        </span>
      </p>

      {/* 고지 — 손익 숫자와 같은 카드 · 같은 굵기(700) · 진한 글자. 접거나 흐리게 하지 않는다(9장) */}
      <div className="mt-3 flex items-start gap-2 rounded-md border border-line-strong bg-surface-2 px-3 py-2">
        <ShieldAlert aria-hidden className="mt-0.5 size-5 shrink-0 text-fg" />
        <div className="min-w-0">
          <p className="m-0 text-md font-bold text-fg">{noticeText}</p>
          <p className="m-0 text-xs font-medium text-fg">
            {hasCash ? PORTFOLIO_VKRW_TEXT : PORTFOLIO_DETAIL_TEXT}
          </p>
        </div>
      </div>

      <dl className="m-0 mt-3 grid grid-cols-2 gap-x-4 gap-y-2">
        {principal !== undefined && (
          <Cell term="투자원금">{formatWon(principal, { style: "exact" })}</Cell>
        )}
        {evaluation !== undefined && (
          <Cell term="평가금액(예상)">{formatWon(evaluation, { style: "exact" })}</Cell>
        )}
        {unrealizedPnl !== undefined && (
          <Cell term="평가손익(예상)">
            <PnlValue value={unrealizedPnl} size="sm" label="평가손익" />
            {unrealizedRate !== undefined && (
              <>
                {" "}
                <PnlValue
                  value={unrealizedRate}
                  kind="percent"
                  size="sm"
                  parens
                  label="평가 수익률"
                />
              </>
            )}
          </Cell>
        )}
        {realizedPnl !== undefined && (
          <Cell term="실현손익(분배)">
            <PnlValue value={realizedPnl} size="sm" label="실현손익" />
          </Cell>
        )}
        {hasCash && (
          <Cell term="예수금(vKRW)">
            {formatVkrw(cash)}
            {cashStale && <span className="ml-1 text-xs font-medium text-fg-body">지난 값</span>}
          </Cell>
        )}
        {pendingSubscription !== undefined && (
          <Cell term="청약 중(신탁 · 모의)">
            {formatWon(pendingSubscription, { style: "exact" })}
          </Cell>
        )}
      </dl>

      {basisNote && <p className="m-0 mt-2 text-xs text-fg-body">{basisNote}</p>}
    </section>
  );
}
