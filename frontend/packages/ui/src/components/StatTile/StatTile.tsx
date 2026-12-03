import { AlertTriangle } from "lucide-react";
import type { ReactNode } from "react";
import { cx } from "../../utils/cx";

export interface StatTileProps {
  label: ReactNode;
  value: ReactNode;
  /** 값 뒤 단위(예: %, 억 원). 값과 같은 줄, 한 단계 작게 */
  unit?: ReactNode;
  /** 값 아래 설명(예: 이 아래면 원금 손실) */
  sub?: ReactNode;
  /** risk: 원금 손실 · 손익분기 같은 위험 기준. 수익 숫자보다 작게 두지 않는다 */
  tone?: "default" | "risk";
  size?: "md" | "lg";
  /** 라벨 옆 표시(예: <FlagBadge kind="mock" />) */
  meta?: ReactNode;
  className?: string;
}

/** 숫자 요약 칸 */
export function StatTile({
  label,
  value,
  unit,
  sub,
  tone = "default",
  size = "md",
  meta,
  className,
}: StatTileProps) {
  const risk = tone === "risk";
  return (
    <div
      className={cx(
        "flex flex-col gap-1 rounded-md bg-surface-2 p-3.5",
        risk && "border border-danger",
        className,
      )}
    >
      <div className="flex flex-wrap items-center gap-1.5">
        {risk && <AlertTriangle aria-hidden className="size-3.5 shrink-0 text-danger" />}
        <span className={cx("text-xs", risk ? "font-semibold text-fg" : "text-fg-muted")}>
          {label}
        </span>
        {meta}
      </div>
      <p className="m-0 flex items-baseline gap-1">
        <span
          className={cx(
            "font-bold tabular-nums tracking-tight text-fg",
            size === "lg" ? "text-h1" : "text-h2",
          )}
        >
          {value}
        </span>
        {unit && <span className="text-sm font-semibold text-fg-body">{unit}</span>}
      </p>
      {sub && <p className="m-0 text-xs text-fg-body">{sub}</p>}
    </div>
  );
}
