import type { ReactNode } from "react";
import { cx } from "../../utils/cx";

export interface DiffBlockProps {
  /** 예: 정정 diff v2 → v3. 없고 from · to 가 있으면 "정정 diff v{from} → v{to}" */
  title?: ReactNode;
  /** 비교한 판 번호(api.md §6.6 from.version · to.version) */
  from?: number;
  to?: number;
  /** 판 이름(api.md §6.6 kindLabel — 발행사 원안 · STAR Agent 초안) */
  fromLabel?: ReactNode;
  toLabel?: ReactNode;
  /**
   * 바뀐 줄 수(백엔드 값, api.md §6.6 summary) — 머리에 "바뀜 1 · 추가 1 · 삭제 0" 글자로.
   * changed · added · removed 는 summary 이름 그대로, add · remove 는 이전 이름
   */
  counts?: { changed?: number; added?: number; removed?: number; add?: number; remove?: number };
  meta?: ReactNode;
  /** 줄(DiffSection · DiffLine). 없으면 emptyText */
  children?: ReactNode;
  /** 바뀐 줄이 없을 때(기본: 바뀐 줄이 없습니다.) */
  emptyText?: ReactNode;
  className?: string;
}

function hasContent(children: ReactNode): boolean {
  if (children === null || children === undefined || children === false) return false;
  if (Array.isArray(children)) return children.some(hasContent);
  return true;
}

/** 정정 이력 보기. 모노 글꼴, 줄마다 +/− 와 글자(추가 · 삭제)로 구분 */
export function DiffBlock({
  title,
  from,
  to,
  fromLabel,
  toLabel,
  counts,
  meta,
  children,
  emptyText = "바뀐 줄이 없습니다.",
  className,
}: DiffBlockProps) {
  const heading =
    title ??
    (from !== undefined && to !== undefined ? (
      <>
        정정 diff v{from}
        {fromLabel && <span className="font-sans text-fg-body"> {fromLabel}</span>} → v{to}
        {toLabel && <span className="font-sans text-fg-body"> {toLabel}</span>}
      </>
    ) : undefined);
  const added = counts?.added ?? counts?.add;
  const removed = counts?.removed ?? counts?.remove;
  const countText =
    counts &&
    [
      counts.changed !== undefined ? `바뀜 ${counts.changed}` : null,
      added !== undefined ? `추가 ${added}` : null,
      removed !== undefined ? `삭제 ${removed}` : null,
    ]
      .filter(Boolean)
      .join(" · ");
  const filled = hasContent(children);
  return (
    <figure className={cx("m-0 overflow-hidden rounded-md border border-line bg-bg", className)}>
      {(heading || meta || countText) && (
        <figcaption className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-line px-3 py-2 font-mono text-xs text-fg">
          <span>{heading}</span>
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1 font-sans text-fg-muted">
            {countText && (
              <span className="font-semibold tabular-nums text-fg-body">{countText}</span>
            )}
            {meta && <span>{meta}</span>}
          </span>
        </figcaption>
      )}
      {filled ? (
        <div className="py-1.5">{children}</div>
      ) : (
        <p className="m-0 px-3 py-3 text-xs text-fg-muted">{emptyText}</p>
      )}
    </figure>
  );
}

export interface DiffSectionProps {
  /** 신고서 목차 이름(예: 요약정보 · 핵심투자위험) */
  title: ReactNode;
  /** 목차 번호 */
  no?: number;
  /** 오른쪽 표시(예: 출처 배지) */
  meta?: ReactNode;
}

/** diff 안의 목차 머리 줄 — 바뀐 줄을 신고서 항목별로 묶는다 */
export function DiffSection({ title, no, meta }: DiffSectionProps) {
  return (
    <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 border-y border-line bg-surface px-3 py-1 font-sans text-2xs font-bold text-fg-body first:mt-0 first:border-t-0">
      <span>
        <span className="sr-only">신고서 항목 </span>
        {no !== undefined && <span className="tabular-nums">{no}. </span>}
        {title}
      </span>
      {meta && <span className="flex items-center gap-1.5 font-semibold">{meta}</span>}
    </div>
  );
}

/** 줄 종류. api.md §6.6 의 op(added · removed · same)를 그대로 넘겨도 된다 */
export type DiffLineKind = "add" | "remove" | "context" | "added" | "removed" | "same";

export interface DiffLineProps {
  kind: DiffLineKind;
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

const alias = { added: "add", removed: "remove", same: "context" } as const;

export function DiffLine({ kind, children, note }: DiffLineProps) {
  const k = kinds[kind === "added" || kind === "removed" || kind === "same" ? alias[kind] : kind];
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

/** 줄 안에서 바뀐 낱말(95% → 85%). 색을 더하지 않고 굵게 + 밑줄 */
export function DiffMark({ children }: { children: ReactNode }) {
  return (
    <mark className="bg-transparent font-bold text-inherit underline decoration-1 underline-offset-2">
      {children}
    </mark>
  );
}
