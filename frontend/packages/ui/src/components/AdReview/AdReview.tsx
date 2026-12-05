import { Ban, CheckCircle2, Clock, Loader2, type LucideIcon, Scale } from "lucide-react";
import { Fragment, type ReactNode } from "react";
import { cx } from "../../utils/cx";
import { Alert } from "../Alert/Alert";
import { Badge, type BadgeTone } from "../Badge/Badge";

/** 홍보 문구 분류(STAR Agent). 분류 = 투자 광고, 처리 = 준법 심사(decisions D-11 기본안) */
export type AdClass = "event-promo" | "investment-ad" | "rejected";

export const adClass: Record<AdClass, { label: string; tone: BadgeTone; Icon: LucideIcon }> = {
  "event-promo": { label: "행사 홍보", tone: "success", Icon: CheckCircle2 },
  "investment-ad": { label: "투자 광고 · 준법 심사", tone: "warning", Icon: Scale },
  rejected: { label: "반려", tone: "danger", Icon: Ban },
};

/**
 * 서버 분류 코드(api.md §5.5 review.category.code — event_promo · investment_ad · rejected) → 화면 분류.
 * review 가 null(아직 심사 전)이면 null 을 넘겨 "unreviewed"
 */
export function toAdClass(code: string | null | undefined): AdClass | "unreviewed" {
  if (code === "event_promo" || code === "event-promo") return "event-promo";
  if (code === "investment_ad" || code === "investment-ad") return "investment-ad";
  if (code === "rejected") return "rejected";
  return "unreviewed";
}

/** 문구 안의 규칙 표현(matched)을 굵게 + 밑줄로. 글이 문자열일 때만 */
function highlight(text: ReactNode, matched: string[] | undefined): ReactNode {
  if (typeof text !== "string" || !matched || matched.length === 0) return text;
  const words = [...new Set(matched.filter((w) => w.length > 0))].sort(
    (a, b) => b.length - a.length,
  );
  if (words.length === 0) return text;
  const escaped = words.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const parts = text.split(new RegExp(`(${escaped.join("|")})`, "g"));
  return parts.map((part, i) =>
    words.includes(part) ? (
      <mark
        // biome-ignore lint/suspicious/noArrayIndexKey: 한 문장을 나눈 조각 — 순서가 곧 정체
        key={i}
        className="bg-transparent font-bold text-inherit underline decoration-1 underline-offset-2"
      >
        {part}
      </mark>
    ) : (
      // biome-ignore lint/suspicious/noArrayIndexKey: 한 문장을 나눈 조각 — 순서가 곧 정체
      <Fragment key={i}>{part}</Fragment>
    ),
  );
}

export interface AdReviewItemProps {
  /** 예: PRM-031 */
  code: string;
  /** 홍보 문구 원문 */
  text: ReactNode;
  /**
   * 분류. "pending" = 지금 분류하는 중(도는 아이콘) · "unreviewed" = 아직 심사 전(api.md review: null — 미심사).
   * 서버 코드는 toAdClass(review?.category.code)
   */
  kind: AdClass | "pending" | "unreviewed";
  /** 분류 이유(예: 수익률 언급 — 투자 광고 규정 위반) */
  reason?: ReactNode;
  /** 오른쪽 끝 표시(예: <FlagBadge kind="ai-draft" />) */
  meta?: ReactNode;
  /** 원문을 인용부호(“ ”) 안에 — 심사 대상 원문임을 보인다. 반려 문구는 꼭 켠다 */
  quote?: boolean;
  /** 형식 · 매체(예: 라인업 숏폼 · 배너 문구 · 청약 안내) */
  format?: ReactNode;
  /**
   * 투자 위험 고지 본문 — kind="investment-ad" 일 때만 문구 바로 아래 규제 고지 상자로 붙는다(design.md 9).
   * 다른 분류에는 주어도 그리지 않는다
   */
  riskNotice?: ReactNode;
  /** 줄 끝 행동(예: 준법 심사로 보내기 · 다시 분류) */
  actions?: ReactNode;
  /** 규칙이 찾은 표현(api.md §5.5 review.matched) — 문구 안에서 굵게 + 밑줄(text 가 문자열일 때) */
  matched?: string[];
  /** 반려 문구를 고쳐 쓴 예(api.md §5.5 review.suggestion) — 빈 글이면 보이지 않는다 */
  suggestion?: ReactNode;
  className?: string;
}

export function AdReviewItem({
  code,
  text,
  kind,
  reason,
  meta,
  quote = false,
  format,
  riskNotice,
  actions,
  matched,
  suggestion,
  className,
}: AdReviewItemProps) {
  const k = kind === "pending" || kind === "unreviewed" ? null : adClass[kind];
  const body = highlight(text, matched);
  return (
    <div
      className={cx(
        "flex flex-wrap items-start gap-x-3 gap-y-1 border-b border-line py-2.5 last:border-b-0",
        className,
      )}
    >
      <code className="order-1 w-20 shrink-0 pt-0.5 font-mono text-xs text-fg-muted">{code}</code>
      {/* 문구 · 이유 · 고지는 둘째 줄 전체 폭(접수번호 칸만큼 들여쓰기) — 배지 줄이 고지 상자를 누르지 않게 */}
      <div className="order-3 w-full min-w-0 sm:pl-23">
        <p className="m-0 text-sm text-fg">
          {quote ? <span>“{body}”</span> : body}
          {format && <span className="ml-1.5 text-xs text-fg-muted">{format}</span>}
        </p>
        {reason && <p className="m-0 mt-0.5 text-xs text-fg-muted">{reason}</p>}
        {suggestion && (
          <p className="m-0 mt-1 text-xs text-fg-body">
            <span className="font-semibold text-fg">고쳐 쓴 예</span> “{suggestion}”
          </p>
        )}
        {kind === "investment-ad" && riskNotice && (
          <Alert variant="regulatory" title="투자 위험 고지" className="mt-2">
            {riskNotice}
          </Alert>
        )}
      </div>
      <div className="order-2 ml-auto flex min-w-0 flex-wrap items-center justify-end gap-2">
        {meta}
        {k ? (
          <Badge tone={k.tone} icon={<k.Icon />}>
            {k.label}
          </Badge>
        ) : kind === "pending" ? (
          <Badge tone="neutral" icon={<Loader2 className="animate-spin" />} role="status">
            분류하는 중
          </Badge>
        ) : (
          <Badge tone="neutral" icon={<Clock />}>
            미심사
          </Badge>
        )}
        {actions && <div className="flex gap-2">{actions}</div>}
      </div>
    </div>
  );
}
