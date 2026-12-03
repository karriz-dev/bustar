import type { ElementType, HTMLAttributes, ReactNode } from "react";
import { cx } from "../../utils/cx";

export interface CardProps extends HTMLAttributes<HTMLElement> {
  as?: ElementType;
  /** default: 카드 · inset: 카드 안의 칸 · outline: 바탕 위 테두리만 */
  tone?: "default" | "inset" | "outline";
  padding?: "none" | "sm" | "md" | "lg";
}

const paddings = { none: "", sm: "p-3", md: "p-4", lg: "p-6" } as const;
const toneClass = {
  default: "bg-surface rounded-lg",
  inset: "bg-surface-2 rounded-md",
  outline: "border border-line rounded-lg",
} as const;

/** 정보 묶음. 그림자 · 그라데이션 · 왼쪽 굵은 테두리를 쓰지 않는다 */
export function Card({
  as: Tag = "div",
  tone = "default",
  padding = "md",
  className,
  ...rest
}: CardProps) {
  return <Tag className={cx(toneClass[tone], paddings[padding], className)} {...rest} />;
}

export interface CardHeaderProps {
  title: ReactNode;
  /** 제목 위 작은 영문 · 분류 표시(예: STAR SCORE) */
  eyebrow?: ReactNode;
  /** 오른쪽 보조 정보(예: Framework v1.0) */
  meta?: ReactNode;
  action?: ReactNode;
  /** 제목 요소 수준 — 화면 구조에 맞춘다 */
  level?: 2 | 3 | 4;
  className?: string;
}

export function CardHeader({
  title,
  eyebrow,
  meta,
  action,
  level = 3,
  className,
}: CardHeaderProps) {
  const Heading = `h${level}` as "h2" | "h3" | "h4";
  return (
    <div
      className={cx("mb-3 flex flex-wrap items-start justify-between gap-x-3 gap-y-1", className)}
    >
      <div className="min-w-0">
        {eyebrow && (
          <p className="mb-0.5 text-2xs font-bold uppercase tracking-eyebrow text-accent-text">
            {eyebrow}
          </p>
        )}
        <Heading className="m-0 text-h3 font-bold text-fg">{title}</Heading>
      </div>
      {(meta || action) && (
        <div className="flex shrink-0 items-center gap-2 text-xs text-fg-muted">
          {meta}
          {action}
        </div>
      )}
    </div>
  );
}
