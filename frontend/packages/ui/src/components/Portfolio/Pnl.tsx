import { cx } from "../../utils/cx";
import { formatPercent, formatVkrw, formatWon } from "../../utils/format";

/** 손익 방향 — 화면에 적힌 값(반올림 뒤) 기준. 0 으로 적히면 zero("−0%" 를 만들지 않는다) */
export type PnlDirection = "gain" | "loss" | "zero";
/** won: +56,800원 · percent: +14.2% · vkrw: +11,420 vKRW */
export type PnlKind = "won" | "percent" | "vkrw";

export interface PnlFormatOptions {
  kind?: PnlKind | undefined;
  /** won 일 때 exact(기본 — 56,800원) · short(5.7만 원) */
  style?: "exact" | "short" | undefined;
  /** percent 소수 자리(기본 1) */
  digits?: number | undefined;
}

function isZero(value: number, { kind = "won", style = "exact", digits = 1 }: PnlFormatOptions) {
  const abs = Math.abs(value);
  if (kind === "percent") return Number(abs.toFixed(digits)) === 0;
  if (kind === "won" && style === "short" && abs >= 10_000) return false;
  return Math.trunc(Math.round(abs)) === 0;
}

/** 손익 방향(색 · 낭독기 말을 고르는 데). 값은 서버 값 그대로 — 화면이 손익을 계산하지 않는다 */
export function pnlDirection(value: number, options: PnlFormatOptions = {}): PnlDirection {
  if (!Number.isFinite(value) || isZero(value, options)) return "zero";
  return value > 0 ? "gain" : "loss";
}

function body(abs: number, { kind = "won", style = "exact", digits = 1 }: PnlFormatOptions) {
  if (kind === "percent") return formatPercent(abs, { digits });
  if (kind === "vkrw") return formatVkrw(Math.round(abs));
  return formatWon(Math.round(abs), { style });
}

/** 손익 글자 — +56,800원 · −12.5% · 0원. 음수 부호는 U+2212, 0 은 부호 없이(design.md 4.5) */
export function formatPnl(value: number, options: PnlFormatOptions = {}): string {
  const dir = pnlDirection(value, options);
  if (dir === "zero") return body(0, options);
  return `${dir === "gain" ? "+" : "−"}${body(Math.abs(value), options)}`;
}

const dirWord: Record<PnlDirection, string> = { gain: "이익", loss: "손실", zero: "손익 없음" };

const sizeClass = {
  sm: "text-sm font-semibold",
  md: "text-md font-bold",
  lg: "text-h3 font-bold tracking-tight",
  xl: "text-h2 font-bold tracking-tight",
} as const;

const toneClass: Record<PnlDirection, string> = {
  gain: "text-gain",
  loss: "text-loss",
  zero: "text-fg",
};

export interface PnlValueProps extends PnlFormatOptions {
  /** 손익 금액(원 · vKRW) 또는 수익률(%) — 서버 값 그대로 */
  value: number;
  /** sm 14px · 600 / md 16px · 700(기본) / lg 18px / xl 22px */
  size?: "sm" | "md" | "lg" | "xl" | undefined;
  /**
   * color(기본): 이익 gain 빨강 · 손실 loss 파랑 · 0 fg — **내 투자에서만**(D-35).
   * plain: 색 없이 부호와 글자만(내 투자 밖에서 손익을 적을 때 — 원칙 ③).
   */
  tone?: "color" | "plain" | undefined;
  /** 낭독기 앞말(예: "평가손익" → "평가손익 이익 56,800원") */
  label?: string | undefined;
  /** 괄호로 감싼다 — (+14.2%) */
  parens?: boolean | undefined;
  className?: string | undefined;
}

/**
 * 손익 숫자 하나(design.md 7.6 · 3.4 손익색). 부호(+ / −)는 늘 같이, 고정폭 숫자,
 * 낭독기는 부호 대신 "이익 · 손실 · 손익 없음" 글자로 읽는다(− 를 읽지 않는 낭독기가 있다).
 */
export function PnlValue({
  value,
  kind = "won",
  style = "exact",
  digits = 1,
  size = "md",
  tone = "color",
  label,
  parens = false,
  className,
}: PnlValueProps) {
  const options = { kind, style, digits };
  const dir = pnlDirection(value, options);
  const text = formatPnl(value, options);
  const spoken = `${label ? `${label} ` : ""}${dirWord[dir]} ${body(dir === "zero" ? 0 : Math.abs(value), options)}`;
  return (
    <span
      data-pnl={dir}
      className={cx(
        "whitespace-nowrap tabular-nums",
        sizeClass[size],
        tone === "color" ? toneClass[dir] : "text-fg",
        className,
      )}
    >
      <span aria-hidden="true">{parens ? `(${text})` : text}</span>
      <span className="sr-only">{spoken}</span>
    </span>
  );
}
