import { AlertTriangle, FileText } from "lucide-react";
import type { ReactNode } from "react";
import { cx } from "../../utils/cx";

/** 공시 전 값 자리의 기본 글자(D-24) */
export const WITHHELD_TEXT = "증권신고서와 함께 공시";

export interface StatTileProps {
  label: ReactNode;
  /** 숫자(글자). withheld 면 쓰지 않는다 */
  value?: ReactNode;
  /** 값 뒤 단위(예: %, 억 원). 값과 같은 줄, 한 단계 작게 */
  unit?: ReactNode;
  /** 값 아래 설명(예: 이 아래면 원금 손실) */
  sub?: ReactNode;
  /** risk: 원금 손실 · 손익분기 같은 위험 기준. 수익 숫자보다 작게 두지 않는다 */
  tone?: "default" | "risk";
  size?: "md" | "lg";
  /** 라벨 옆 표시(예: <FlagBadge kind="mock" />) */
  meta?: ReactNode;
  /**
   * 공시 전(D-24 — 승인 전 위험 숫자). 값 자리에 서류 아이콘 + 글자.
   * true 면 "증권신고서와 함께 공시", 글자를 주면 그 글자. 라벨 · 설명 · risk 모양은 그대로 둔다
   */
  withheld?: boolean | ReactNode;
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
  withheld,
  className,
}: StatTileProps) {
  const risk = tone === "risk";
  const held = withheld !== undefined && withheld !== false && withheld !== null;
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
      {held ? (
        <p
          className={cx(
            "m-0 flex items-center gap-1.5 text-sm font-semibold text-fg",
            size === "lg" ? "min-h-9" : "min-h-7.5",
          )}
        >
          <FileText aria-hidden className="size-4 shrink-0 text-fg-muted" />
          <span className="text-balance">{withheld === true ? WITHHELD_TEXT : withheld}</span>
        </p>
      ) : (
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
      )}
      {sub && <p className="m-0 text-xs text-fg-body">{sub}</p>}
    </div>
  );
}
