import { Ban, CheckCircle2, type LucideIcon, Scale } from "lucide-react";
import type { ReactNode } from "react";
import { cx } from "../../utils/cx";
import { Badge, type BadgeTone } from "../Badge/Badge";

/** 홍보 문구 분류(STAR Agent). 분류 = 투자 광고, 처리 = 준법 심사(decisions D-11 기본안) */
export type AdClass = "event-promo" | "investment-ad" | "rejected";

export const adClass: Record<AdClass, { label: string; tone: BadgeTone; Icon: LucideIcon }> = {
  "event-promo": { label: "행사 홍보", tone: "success", Icon: CheckCircle2 },
  "investment-ad": { label: "투자 광고 · 준법 심사", tone: "warning", Icon: Scale },
  rejected: { label: "반려", tone: "danger", Icon: Ban },
};

export interface AdReviewItemProps {
  /** 예: PRM-031 */
  code: string;
  /** 홍보 문구 원문 */
  text: ReactNode;
  kind: AdClass;
  /** 분류 이유(예: 수익률 언급 — 투자 광고 규정 위반) */
  reason?: ReactNode;
  /** 오른쪽 끝 표시(예: <FlagBadge kind="ai-draft" />) */
  meta?: ReactNode;
  className?: string;
}

export function AdReviewItem({ code, text, kind, reason, meta, className }: AdReviewItemProps) {
  const k = adClass[kind];
  return (
    <div
      className={cx(
        "flex flex-wrap items-start gap-x-3 gap-y-1 border-b border-line py-2.5 last:border-b-0",
        className,
      )}
    >
      <code className="w-20 shrink-0 pt-0.5 font-mono text-xs text-fg-muted">{code}</code>
      <div className="min-w-0 flex-1">
        <p className="m-0 text-sm text-fg">{text}</p>
        {reason && <p className="m-0 mt-0.5 text-xs text-fg-muted">{reason}</p>}
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {meta}
        <Badge tone={k.tone} icon={<k.Icon />}>
          {k.label}
        </Badge>
      </div>
    </div>
  );
}
