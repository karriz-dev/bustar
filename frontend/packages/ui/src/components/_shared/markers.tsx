import { FileText } from "lucide-react";
import type { ReactNode } from "react";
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

/** 승인 전(D-24) 기준선 자리의 기본 글 */
export const MARKERS_WITHHELD_TEXT =
  "손익분기 · 원금 손실 시작 기준선은 증권신고서와 함께 공시합니다.";

/** 승인 전 기준선 자리 — 선 · 범례 대신 서류 아이콘 + 한 줄(왜 없는지 글자로) */
export function WithheldMarkersNote({ text, className }: { text?: ReactNode; className?: string }) {
  return (
    <p className={cx("m-0 flex items-start gap-1.5 text-xs text-fg-body", className)}>
      <FileText aria-hidden className="mt-0.5 size-3.5 shrink-0 text-fg-muted" />
      <span>{text ?? MARKERS_WITHHELD_TEXT}</span>
    </p>
  );
}
