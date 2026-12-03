import { cx } from "../../utils/cx";

export type MarkerTone = "danger" | "warning" | "neutral";

export interface Marker {
  value: number;
  /** 예: "손익분기", "원금 손실 시작" */
  label: string;
  tone?: MarkerTone;
  /** 범례에 보일 값 글자(기본: 값 + %) */
  valueLabel?: string;
}

export const markerBg: Record<MarkerTone, string> = {
  danger: "bg-danger",
  warning: "bg-warning",
  neutral: "bg-fg-muted",
};

export function pct(value: number, min: number, max: number): number {
  if (max <= min) return 0;
  return Math.min(100, Math.max(0, ((value - min) / (max - min)) * 100));
}

/** 막대 아래 범례 — 선의 색만으로 구분하지 않도록 이름과 값을 글자로 적는다 */
export function MarkerLegend({ markers, className }: { markers: Marker[]; className?: string }) {
  if (markers.length === 0) return null;
  return (
    <ul
      className={cx(
        "m-0 flex list-none flex-wrap gap-x-4 gap-y-1 p-0 text-xs text-fg-body",
        className,
      )}
    >
      {markers.map((m) => (
        <li key={`${m.label}-${m.value}`} className="inline-flex items-center gap-1.5">
          <span
            aria-hidden
            className={cx("inline-block h-3 w-0.5 rounded-full", markerBg[m.tone ?? "neutral"])}
          />
          <span>{m.label}</span>
          <span className="font-bold tabular-nums text-fg">{m.valueLabel ?? `${m.value}%`}</span>
        </li>
      ))}
    </ul>
  );
}
