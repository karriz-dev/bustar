import { BadgeCheck, CircleDashed } from "lucide-react";
import { type ReactNode, useId } from "react";
import { cx } from "../../utils/cx";
import { formatWon } from "../../utils/format";
import { SeriesDot } from "../_shared/series";
import { Badge } from "../Badge/Badge";

/* ---------- NextRoundRight ---------- */

export const NEXT_ROUND_NOTE_TEXT =
  "다음 회차 청약을 먼저 할 수 있는 순서입니다. 수익 · 혜택이 아닙니다.";

export interface NextRoundRightProps {
  /** 다음 회차 종목 코드(예: "BRF-28") */
  code: string;
  /** 권리 이름(기본 "우선 청약권") */
  label?: ReactNode;
  /** holder 보유자 · none 해당 없음 — 백엔드 값 */
  status?: "holder" | "none";
  /** 설명(기본 NEXT_ROUND_NOTE_TEXT, false 면 뺀다) */
  note?: ReactNode | false;
  className?: string;
}

/** 다음 회차 우선 청약권 한 줄(design.md 7.8 · 원칙 ⑨) — 수익 · 혜택이 아니라 청약 순서 */
export function NextRoundRight({
  code,
  label = "우선 청약권",
  status = "holder",
  note,
  className,
}: NextRoundRightProps) {
  const holder = status === "holder";
  const noteText = note === false ? null : (note ?? NEXT_ROUND_NOTE_TEXT);
  return (
    <div className={cx("flex flex-col gap-1", className)}>
      <p className="m-0 text-2xs font-bold text-fg-muted">다음 회차</p>
      <div className="flex flex-wrap items-center gap-2">
        <p className="m-0 text-sm text-fg">
          <span className="font-mono font-bold">{code}</span> <span>{label}</span>
        </p>
        <Badge tone="neutral" className="ml-auto" icon={holder ? <BadgeCheck /> : <CircleDashed />}>
          {holder ? "보유자" : "해당 없음"}
        </Badge>
      </div>
      {noteText && <p className="m-0 text-xs text-fg-body">{noteText}</p>}
    </div>
  );
}

/* ---------- FestivalReturnCard ---------- */

export interface FestivalReturnPart {
  label: ReactNode;
  /** 금액(원) */
  amount: number;
}

export interface FestivalReturnCardProps {
  /** 머리 제목(기본 "내가 키운 내년 축제") */
  title?: ReactNode;
  /** 머리 오른쪽 표시(예: <FlagBadge kind="virtual" />) */
  meta?: ReactNode;
  /** 큰 금액 이름(기본 "부산 축제기금 환원") */
  amountLabel?: ReactNode;
  /** 환원 금액(원) — 백엔드 값(화면이 parts 를 더하지 않는다) */
  amount: number;
  /** 식의 조각(예: 로열티 · 초과이익 기금) */
  parts: FestivalReturnPart[];
  /** 화살표 뒤 쓰임(예: "2028 Baseline 재원") */
  target?: ReactNode;
  /** 기준 줄(예: "판매율 85% 가정 · 정산 기준") */
  basis?: ReactNode;
  /** 다음 회차 우선 청약권(있으면 아래에) */
  nextRound?: NextRoundRightProps;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/**
 * "내가 키운 내년 축제"(design.md 7.8 · 원칙 ⑨, 덱 v7 10장 셋째 화면).
 * 부산 축제기금 환원액 = 로열티 + 초과이익 기금 → 다음 해 Baseline. 금액은 fg(초록 글자 금지), 초록은 기금 계열 점에만.
 */
export function FestivalReturnCard({
  title = "내가 키운 내년 축제",
  meta,
  amountLabel = "부산 축제기금 환원",
  amount,
  parts,
  target,
  basis,
  nextRound,
  headingLevel = 3,
  className,
}: FestivalReturnCardProps) {
  const id = useId();
  const Heading = `h${headingLevel}` as "h2" | "h3" | "h4";
  const text = formatWon(amount);
  const i = text.lastIndexOf(" ");
  const [value, unit] = i > 0 ? [text.slice(0, i), text.slice(i + 1)] : [text, ""];
  return (
    <section
      aria-labelledby={`${id}-title`}
      className={cx("flex flex-col gap-3 rounded-lg bg-surface p-4", className)}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Heading id={`${id}-title`} className="m-0 text-md font-bold text-fg">
          {title}
        </Heading>
        {meta}
      </div>
      <div className="flex flex-col gap-1.5 rounded-md bg-surface-2 p-3.5">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <span className="inline-flex items-center gap-2 text-sm font-semibold text-fg">
            <SeriesDot series="city" />
            {amountLabel}
          </span>
          <span className="inline-flex items-baseline gap-1">
            <span className="text-h2 font-bold tabular-nums tracking-tight text-fg">{value}</span>
            {unit && <span className="text-sm font-semibold text-fg-body">{unit}</span>}
          </span>
        </div>
        <p className="m-0 text-sm text-fg-body">
          {parts.map((p, n) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: 정적 목록
            <span key={n}>
              {n > 0 && " + "}
              {p.label}{" "}
              <span className="font-semibold tabular-nums text-fg">{formatWon(p.amount)}</span>
            </span>
          ))}
          {target && (
            <>
              {" "}
              <span aria-hidden>→</span>
              <span className="sr-only">,</span>{" "}
              <span className="font-semibold text-fg">{target}</span>
            </>
          )}
        </p>
        {basis && <p className="m-0 text-xs text-fg-body">{basis}</p>}
      </div>
      {nextRound && <NextRoundRight {...nextRound} className="border-t border-line pt-3" />}
    </section>
  );
}
