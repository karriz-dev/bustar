/**
 * 숫자 표기는 @bustar/ui 의 format*(design.md §4.5)를 쓴다. 여기에는 화면 조립용 도우미만 둔다.
 * 계산하지 않는다 — 받은 값을 적는 모양만 바꾼다.
 */

/** "65.3%" → { value: "65.3", unit: "%" }, "4만 주" → { value: "4만", unit: "주" } — StatTile 의 값 · 단위 칸 */
export function splitUnit(text: string): { value: string; unit: string } {
  const m = /^([−+]?[\d.,]+(?:억|만)?)\s*(.*)$/.exec(text);
  if (!m) return { value: text, unit: "" };
  return { value: m[1] ?? text, unit: m[2] ?? "" };
}
