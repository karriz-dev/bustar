/**
 * 숫자 표기는 @bustar/ui 의 format*(design.md §4.5)를 쓴다. 여기에는 표 칸용 도우미만 둔다.
 * 계산하지 않는다 — 받은 값을 적는 모양만 바꾼다.
 */

const MINUS = "−";

/** 표 안 금액: 단위는 열 머리에, 소수 자리를 맞춘다. 손익이면 부호(+ / −)를 붙인다. 0 은 부호 없이 */
export function formatTableNumber(value: number, { digits = 1, signed = false } = {}): string {
  const body = Math.abs(value).toFixed(digits);
  if (Number(body) === 0) return body;
  const sign = value < 0 ? MINUS : signed ? "+" : "";
  return `${sign}${body}`;
}

/** "65.3%" → { value: "65.3", unit: "%" }, "4만 주" → { value: "4만", unit: "주" } — StatTile 의 값 · 단위 칸 */
export function splitUnit(text: string): { value: string; unit: string } {
  const m = /^([−+]?[\d.,]+(?:억|만)?)\s*(.*)$/.exec(text);
  if (!m) return { value: text, unit: "" };
  return { value: m[1] ?? text, unit: m[2] ?? "" };
}
