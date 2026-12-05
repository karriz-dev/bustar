import type { ReactNode } from "react";
import { cx } from "../../utils/cx";
import { type Marker, MarkerLegend, markerBg, pct, WithheldMarkersNote } from "../_shared/markers";

export interface ProgressBarProps {
  /** 예: "티켓 판매율", "모집률" */
  label: ReactNode;
  value: number;
  max?: number;
  /** 오른쪽 값 글자(기본: 81.4%) */
  valueLabel?: ReactNode;
  /** 손익분기 · 원금 손실 시작 같은 기준선 */
  markers?: Marker[];
  /** 값의 출처(예: <FlagBadge kind="mock" label="예매처 · 모의 연동" />) */
  meta?: ReactNode;
  /** accent: 판매율처럼 지금 보는 숫자 · neutral: 목록 카드의 모집률 */
  tone?: "accent" | "neutral";
  size?: "sm" | "md";
  /** 카드 안에서 라벨 줄을 숨길 때(값은 낭독기에 남는다) */
  hideHeader?: boolean;
  /**
   * 승인 전(D-24): 기준선 · 범례를 그리지 않고 한 줄 안내.
   * true 면 "손익분기 · 원금 손실 시작 기준선은 증권신고서와 함께 공시합니다.", 글자를 주면 그 글자
   */
  markersWithheld?: boolean | ReactNode;
  className?: string;
}

/**
 * 모집률 · 판매율 막대. 막대는 그림일 뿐이고, 라벨 · 값 · 기준선 이름은 모두 글자로 나온다.
 */
export function ProgressBar({
  label,
  value,
  max = 100,
  valueLabel,
  markers = [],
  meta,
  tone = "accent",
  size = "md",
  hideHeader = false,
  markersWithheld,
  className,
}: ProgressBarProps) {
  const withheld =
    markersWithheld !== undefined && markersWithheld !== false && markersWithheld !== null;
  const visibleMarkers = withheld ? [] : markers;
  const p = pct(value, 0, max);
  const shown = valueLabel ?? `${Math.round(p * 10) / 10}%`;
  return (
    <div className={cx("flex flex-col gap-2", className)}>
      <div className={cx("flex items-end justify-between gap-3", hideHeader && "sr-only")}>
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <span className="text-sm font-semibold text-fg-body">{label}</span>
          {meta}
        </div>
        <span
          className={cx("font-bold tabular-nums text-fg", size === "md" ? "text-h3" : "text-sm")}
        >
          {shown}
        </span>
      </div>
      <div aria-hidden className={cx("relative", visibleMarkers.length > 0 && "py-1.5")}>
        <div
          className={cx(
            "relative overflow-hidden rounded-full bg-surface-3",
            size === "md" ? "h-2.5" : "h-1.5",
          )}
        >
          <div
            className={cx("h-full rounded-full", tone === "accent" ? "bg-accent" : "bg-fg-muted")}
            style={{ width: `${p}%` }}
          />
        </div>
        {visibleMarkers.map((m) => (
          <span
            key={`${m.label}-${m.value}`}
            className={cx(
              "absolute inset-y-0 w-0.5 -translate-x-1/2 rounded-full",
              markerBg[m.tone ?? "neutral"],
            )}
            style={{ left: `${pct(m.value, 0, max)}%` }}
          />
        ))}
      </div>
      <MarkerLegend markers={visibleMarkers} />
      {withheld && (
        <WithheldMarkersNote {...(markersWithheld !== true ? { text: markersWithheld } : {})} />
      )}
    </div>
  );
}
