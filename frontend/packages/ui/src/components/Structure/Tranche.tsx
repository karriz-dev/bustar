import { ListOrdered, ShieldAlert } from "lucide-react";
import { type ReactNode, useId } from "react";
import { cx } from "../../utils/cx";
import { formatPercent, formatWon } from "../../utils/format";
import { SeriesDot } from "../_shared/series";
import { Badge } from "../Badge/Badge";

/** fan 관객 선순위 · fin 금융사 후순위(design.md 1.1 · 3.8) */
export type TrancheKey = "fan" | "fin";

export const trancheName: Record<TrancheKey, string> = {
  fan: "관객 선순위",
  fin: "금융사 후순위",
};

/** 조달 막대 아래 고정 한 줄 — 바꿀 수 있어도 지울 수 없다(design.md 9장 "금융사 후순위 = 보증 아님") */
export const TRANCHE_LOSS_TEXT = "손실은 금융사 후순위가 먼저 흡수합니다 — 보증이 아닙니다.";

/** "16억 원" → ["16억", "원"] */
function splitWon(value: number): [string, string] {
  const text = formatWon(value);
  const i = text.lastIndexOf(" ");
  return i > 0 ? [text.slice(0, i), text.slice(i + 1)] : [text.replace(/원$/, ""), "원"];
}

/* ---------- TrancheBar ---------- */

export interface TrancheSlice {
  key: TrancheKey;
  /** 금액(원) — 백엔드 값 */
  amount: number;
  /** 이름(기본 "관객 선순위" · "금융사 후순위") */
  label?: ReactNode;
  /** 범례 아래 한 줄(예: "1만 원 × 16만 주 · 목표 15%") */
  note?: ReactNode;
}

export interface TrancheBarProps {
  /** 왼쪽부터 — 보통 관객 선순위 → 금융사 후순위 */
  tranches: TrancheSlice[];
  /** 합계(원, 예: 사업비 24.3억) — 백엔드 값. 화면이 더하지 않는다 */
  total?: number;
  /** 합계 이름(기본 "사업비") */
  totalLabel?: ReactNode;
  /** 머리 제목(기본 "조달 구조") */
  title?: ReactNode;
  /** 머리 오른쪽 표시(예: <FlagBadge kind="virtual" />) */
  meta?: ReactNode;
  /** 아래 고정 한 줄(기본 TRANCHE_LOSS_TEXT — 비우면 기본 문구) */
  lossNote?: ReactNode;
  className?: string;
}

/**
 * 조달 구조 막대(덱 v7 09장 아래 막대) — 사업비 = 관객 선순위 + 금융사 후순위.
 * 조각 폭은 금액 비율(그림일 뿐), 이름 · 금액은 범례 글자로.
 */
export function TrancheBar({
  tranches,
  total,
  totalLabel = "사업비",
  title = "조달 구조",
  meta,
  lossNote,
  className,
}: TrancheBarProps) {
  const note =
    lossNote === undefined || lossNote === null || lossNote === "" || lossNote === false
      ? TRANCHE_LOSS_TEXT
      : lossNote;
  return (
    <div className={cx("@container flex flex-col gap-3", className)}>
      <div className="flex flex-wrap items-end justify-between gap-x-3 gap-y-1">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <span className="text-sm font-semibold text-fg">{title}</span>
          {meta}
        </div>
        {total !== undefined && (
          <p className="m-0 text-sm text-fg-body">
            {totalLabel} <span className="font-bold tabular-nums text-fg">{formatWon(total)}</span>
          </p>
        )}
      </div>
      <div aria-hidden className="flex h-3 gap-0.5 overflow-hidden rounded-full">
        {tranches.map((t) => (
          <span
            key={t.key}
            className={cx("h-full", t.key === "fan" ? "bg-fan" : "bg-fin")}
            style={{ flex: `${Math.max(t.amount, 0)} 1 0` }}
          />
        ))}
      </div>
      <ul className="m-0 grid list-none grid-cols-1 gap-x-6 gap-y-2 p-0 @md:grid-cols-2">
        {tranches.map((t) => (
          <li key={t.key} className="flex min-w-0 flex-col gap-0.5">
            <span className="flex items-center gap-2 text-sm text-fg">
              <SeriesDot series={t.key} />
              <span className="font-semibold">{t.label ?? trancheName[t.key]}</span>
              <span className="ml-auto font-bold tabular-nums">{formatWon(t.amount)}</span>
            </span>
            {t.note && <span className="pl-4.5 text-xs text-fg-body">{t.note}</span>}
          </li>
        ))}
      </ul>
      <p className="m-0 flex items-start gap-1.5 text-sm font-semibold text-fg">
        <ShieldAlert aria-hidden className="mt-0.5 size-4 shrink-0 text-fg-body" />
        <span>{note}</span>
      </p>
    </div>
  );
}

/* ---------- TrancheCard ---------- */

const rankDefault: Record<TrancheKey, string> = {
  fan: "원금을 가장 먼저 돌려받습니다",
  fin: "손실을 먼저 흡수 · 보증 아님",
};

export interface TrancheCardProps {
  tranche: TrancheKey;
  /** 이름(기본 "관객 선순위" · "금융사 후순위") */
  name?: ReactNode;
  /** 금액(원) — 백엔드 값 */
  amount: number;
  /** 목표수익(원금의 %까지 — 상한) */
  target: number;
  /** 금액 아래 한 줄(예: "1만 원 × 16만 주") */
  detail?: ReactNode;
  /** 순위 줄(기본 fan "원금을 가장 먼저 돌려받습니다" · fin "손실을 먼저 흡수 · 보증 아님" — fin 은 비우면 기본 문구) */
  rank?: ReactNode;
  /** 기록 줄(예: <NetworkTag /> · <FlagBadge kind="mock" label="계좌부 · 신탁 모의 연동" />) */
  record?: ReactNode;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/** 트랜치 한 칸(덱 v7 08장 SPC 안 두 칸) — 이름 · 금액 · 목표수익(상한) · 순위 · 기록 */
export function TrancheCard({
  tranche,
  name,
  amount,
  target,
  detail,
  rank,
  record,
  headingLevel = 3,
  className,
}: TrancheCardProps) {
  const id = useId();
  const Heading = `h${headingLevel}` as "h2" | "h3" | "h4";
  const [value, unit] = splitWon(amount);
  const rankText =
    rank === undefined || rank === null || rank === "" || rank === false
      ? rankDefault[tranche]
      : rank;
  const fin = tranche === "fin";
  return (
    <article
      aria-labelledby={`${id}-name`}
      className={cx(
        "flex flex-col gap-2.5 rounded-md border border-line bg-surface-2 p-4",
        className,
      )}
      data-tranche={tranche}
    >
      <div className="flex flex-wrap items-center gap-2">
        <SeriesDot series={tranche} shape="square" />
        <Heading id={`${id}-name`} className="m-0 text-md font-bold text-fg">
          {name ?? trancheName[tranche]}
        </Heading>
        <Badge tone="neutral" className="ml-auto">
          {fin ? "후순위" : "선순위"}
        </Badge>
      </div>
      <div>
        <p className="m-0 flex items-baseline gap-1">
          <span className="text-h2 font-bold tabular-nums tracking-tight text-fg">{value}</span>
          <span className="text-sm font-semibold text-fg-body">{unit}</span>
        </p>
        {detail && <p className="m-0 text-xs text-fg-body">{detail}</p>}
      </div>
      <p className="m-0 flex flex-wrap items-baseline gap-x-2 text-sm">
        <span className="text-fg-muted">목표수익</span>
        <span className="font-semibold tabular-nums text-fg">
          원금의 {formatPercent(target)}까지
        </span>
      </p>
      <p className="m-0 flex items-start gap-1.5 text-sm font-semibold text-fg">
        {fin ? (
          <ShieldAlert aria-hidden className="mt-0.5 size-4 shrink-0 text-fg-body" />
        ) : (
          <ListOrdered aria-hidden className="mt-0.5 size-4 shrink-0 text-fg-body" />
        )}
        <span>{rankText}</span>
      </p>
      {record && (
        <div className="flex flex-wrap items-center gap-2 text-xs text-fg-body">{record}</div>
      )}
    </article>
  );
}
