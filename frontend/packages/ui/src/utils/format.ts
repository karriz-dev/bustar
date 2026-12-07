/**
 * 숫자 표기 — design.md 「4.4 숫자 표기」 그대로. 화면은 다시 계산하지 않고, 받은 값을 이 규칙으로만 적는다.
 * - 아라비아 숫자 바로 뒤 단위는 붙인다: 400,000원 · 40주 · 85%
 * - 한글 수 단위(만 · 억) 뒤 단위는 띄운다: 4억 원 · 40만 원 · 4만 주
 * - 음수 부호는 U+2212(−), 양수는 손익을 말할 때만 + 를 붙인다
 */

const MINUS = "−";

function trimZero(text: string): string {
  return text.includes(".") ? text.replace(/\.?0+$/, "") : text;
}

function group(n: number, digits = 0): string {
  return n.toLocaleString("ko-KR", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

export interface WonOptions {
  /** "exact" 400,000,000원 · "short" 4억 원 / 5,000만 원 / 11.7만 원 */
  style?: "exact" | "short";
  /** short 의 소수 자리(기본 1, 끝의 0 은 지움) */
  digits?: number;
  /** 손익처럼 + 를 붙여야 할 때 */
  signed?: boolean;
  /** 표 안에서 단위를 열 머리에 적었을 때 "원" 을 뺀다 */
  unit?: boolean;
}

export function formatWon(value: number, options: WonOptions = {}): string {
  const { style = "short", digits = 1, signed = false, unit = true } = options;
  const sign = value < 0 ? MINUS : signed && value > 0 ? "+" : "";
  const abs = Math.abs(value);
  if (style === "exact" || abs < 10_000) {
    return `${sign}${group(abs)}${unit ? "원" : ""}`;
  }
  if (abs >= 100_000_000) {
    const eok = trimZero((abs / 100_000_000).toFixed(digits));
    return `${sign}${eok}억${unit ? " 원" : ""}`;
  }
  const man = abs / 10_000;
  const manText = Number.isInteger(man) ? group(man) : trimZero(man.toFixed(digits));
  return `${sign}${manText}만${unit ? " 원" : ""}`;
}

export interface PercentOptions {
  digits?: number;
  /** 표에서 자리 맞춤이 필요하면 true(끝의 0 을 남긴다) */
  fixed?: boolean;
  signed?: boolean;
}

export function formatPercent(value: number, options: PercentOptions = {}): string {
  const { digits = 1, fixed = false, signed = false } = options;
  const sign = value < 0 ? MINUS : signed && value > 0 ? "+" : "";
  const body = Math.abs(value).toFixed(digits);
  return `${sign}${fixed ? body : trimZero(body)}%`;
}

export function formatShares(value: number, style: "exact" | "short" = "exact"): string {
  if (style === "short" && value >= 10_000 && value % 1_000 === 0) {
    return `${trimZero((value / 10_000).toFixed(1))}만 주`;
  }
  return `${group(value)}주`;
}

export function formatCount(value: number, unit: string): string {
  return `${group(value)}${unit}`;
}

/** D-12 · D-day · D+3 */
export function formatDday(daysLeft: number): string {
  if (daysLeft === 0) return "D-day";
  return daysLeft > 0 ? `D-${daysLeft}` : `D+${Math.abs(daysLeft)}`;
}

/** 5Kx4…a9fQ — 앞 4 · 뒤 4 글자 */
export function shortenAddress(value: string, head = 4, tail = 4): string {
  if (value.length <= head + tail + 1) return value;
  return `${value.slice(0, head)}…${value.slice(-tail)}`;
}

/**
 * 가상 원화(분배 토큰) — 456,000,000 vKRW. 체인 값(정수 문자열 "456000000")도 그대로 받는다(큰 수도 자리 잃지 않게).
 * "원"을 쓰지 않는다 — 같은 묶음에 VirtualCurrencyNotice 를 둔다(design.md 4.5 · 9)
 */
export function formatVkrw(value: number | string, options: { unit?: boolean } = {}): string {
  const { unit = true } = options;
  const raw = typeof value === "number" ? Math.trunc(value).toString() : value.trim();
  const negative = raw.startsWith("-") || raw.startsWith(MINUS);
  const digits = negative ? raw.slice(1) : raw;
  const body = /^\d+$/.test(digits) ? digits.replace(/\B(?=(\d{3})+(?!\d))/g, ",") : digits;
  return `${negative ? MINUS : ""}${body}${unit ? " vKRW" : ""}`;
}

export interface EokOptions {
  /** 손익처럼 + 를 붙여야 할 때 */
  signed?: boolean;
  /** 소수 자리(기본 1 — 표는 자리를 맞춘다) */
  digits?: number;
}

/**
 * 억 원 표 칸 — 24.3 · +7.5 · −5.6 · 0.0 (design.md 4.5 "억 원 표").
 * 받은 원 값을 1억으로 나눠 적기만 한다(단위는 열 머리 · 표 위에). 반올림해 0 이면 부호 없이 0.0
 */
export function formatEok(value: number, options: EokOptions = {}): string {
  const { signed = false, digits = 1 } = options;
  const eok = value / 100_000_000;
  const body = Math.abs(eok).toFixed(digits);
  if (Number(body) === 0) return (0).toFixed(digits);
  const sign = eok < 0 ? MINUS : signed ? "+" : "";
  return `${sign}${body}`;
}

/**
 * 표 안 수익률 — +18.5% · −67.6% · 0.0% (design.md 4.5 "표 안 수익률"). 부호 + 소수 자리 고정, 반올림해 0 이면 부호 없이
 */
export function formatSignedPercent(value: number, digits = 1): string {
  const body = Math.abs(value).toFixed(digits);
  if (Number(body) === 0) return `${(0).toFixed(digits)}%`;
  return `${value < 0 ? MINUS : "+"}${body}%`;
}
