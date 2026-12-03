import type { ReactNode } from "react";
import { cx } from "../../utils/cx";

export interface DiffBlockProps {
  /** 예: 정정 diff v2 → v3 */
  title?: ReactNode;
  meta?: ReactNode;
  children: ReactNode;
  className?: string;
}

/** 정정 이력 보기. 모노 글꼴, 줄마다 +/− 와 글자(추가 · 삭제)로 구분 */
export function DiffBlock({ title, meta, children, className }: DiffBlockProps) {
  return (
    <figure className={cx("m-0 overflow-hidden rounded-md border border-line bg-bg", className)}>
      {(title || meta) && (
        <figcaption className="flex items-center justify-between gap-2 border-b border-line px-3 py-2 font-mono text-xs text-fg">
          <span>{title}</span>
          {meta && <span className="font-sans text-fg-muted">{meta}</span>}
        </figcaption>
      )}
      <div className="py-1.5">{children}</div>
    </figure>
  );
}

export interface DiffLineProps {
  kind: "add" | "remove" | "context";
  children: ReactNode;
  /** 바꾼 근거(예: 근거: 전년 동급 행사 판매율) */
  note?: ReactNode;
}

const kinds = {
  add: {
    sign: "+",
    sr: "추가: ",
    cls: "bg-success-soft text-success",
    Tag: "ins",
    deco: "no-underline",
  },
  remove: {
    sign: "−",
    sr: "삭제: ",
    cls: "bg-danger-soft text-danger",
    Tag: "del",
    deco: "line-through",
  },
  context: { sign: " ", sr: "", cls: "text-fg-body", Tag: "span", deco: "" },
} as const;

export function DiffLine({ kind, children, note }: DiffLineProps) {
  const k = kinds[kind];
  const Tag = k.Tag;
  return (
    <div className={cx("flex gap-2 px-3 py-0.5 font-mono text-xs", k.cls)}>
      <span aria-hidden className="w-3 shrink-0 select-none">
        {k.sign}
      </span>
      <span className="min-w-0">
        {k.sr && <span className="sr-only">{k.sr}</span>}
        <Tag className={k.deco}>{children}</Tag>
        {note && <span className="ml-2 font-sans text-fg-muted">({note})</span>}
      </span>
    </div>
  );
}
