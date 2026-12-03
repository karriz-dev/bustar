import { AlertOctagon, CheckCircle2 } from "lucide-react";
import type { ReactNode } from "react";
import { cx } from "../../utils/cx";
import { StatTile } from "../StatTile/StatTile";

export interface ReconcileSummaryProps {
  /** 세 장부(전자등록 계좌부 · Solana 공급량 · 신탁 청약금) */
  items: { label: ReactNode; value: ReactNode; meta?: ReactNode }[];
  matched: boolean;
  /** 대사 시각(예: 2027.07.15 18:00) */
  time: string;
  /** 불일치일 때 다음 할 일 */
  note?: ReactNode;
  className?: string;
}

/** 일 1회 3자 대사 결과 */
export function ReconcileSummary({ items, matched, time, note, className }: ReconcileSummaryProps) {
  return (
    <div className={cx("flex flex-col gap-2", className)}>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        {items.map((it, i) => (
          <StatTile
            // biome-ignore lint/suspicious/noArrayIndexKey: 세 칸 고정 순서
            key={i}
            label={it.label}
            value={it.value}
            {...(it.meta ? { meta: it.meta } : {})}
          />
        ))}
      </div>
      <p
        className={cx(
          "m-0 flex items-center justify-center gap-2 rounded-md px-3 py-2.5 text-sm font-bold",
          matched ? "bg-success-soft text-success" : "bg-danger-soft text-danger",
        )}
      >
        {matched ? (
          <CheckCircle2 aria-hidden className="size-4" />
        ) : (
          <AlertOctagon aria-hidden className="size-4" />
        )}
        <span>
          3자 대사 {matched ? "일치" : "불일치"} · <span className="tabular-nums">{time}</span>
        </span>
      </p>
      {note && !matched && <p className="m-0 text-xs text-fg-body">{note}</p>}
    </div>
  );
}
