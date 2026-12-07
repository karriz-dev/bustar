import { cx } from "../../utils/cx";

/**
 * 트랜치 · 수혜자 계열색(design.md 3.8). 막대 조각 · 범례 점에만 — 글자 · 단추 · 카드 테두리에 쓰지 않는다.
 * 클래스 이름은 Tailwind 가 찾을 수 있게 글자 그대로 둔다.
 */
export type SeriesKey = "fan" | "fan-gain" | "fin" | "fin-gain" | "city" | "ops";

export const seriesBg: Record<SeriesKey, string> = {
  fan: "bg-fan",
  "fan-gain": "bg-fan-gain",
  fin: "bg-fin",
  "fin-gain": "bg-fin-gain",
  city: "bg-city",
  ops: "bg-ops",
};

/** 범례 점(원) · 사각(트랜치 칸 머리) — 그림일 뿐이라 aria-hidden, 이름은 옆 글자로 */
export interface SeriesDotProps {
  /** fan 관객 · fan-gain 관객 수익 · fin 금융사 · fin-gain 금융사 수익 · city 부산 기금 · ops 운영사 · neutral 그 밖 */
  series: SeriesKey | "neutral";
  /** dot 범례 점(10px) · square 트랜치 칸 머리(12px) */
  shape?: "dot" | "square";
  className?: string;
}

export function SeriesDot({ series, shape = "dot", className }: SeriesDotProps) {
  return (
    <span
      aria-hidden
      className={cx(
        "inline-block shrink-0",
        shape === "dot" ? "size-2.5 rounded-full" : "size-3 rounded-sm",
        series === "neutral" ? "bg-line-strong" : seriesBg[series],
        className,
      )}
    />
  );
}
