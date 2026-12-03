import type { HTMLAttributes, ReactNode, TdHTMLAttributes, ThHTMLAttributes } from "react";
import { cx } from "../../utils/cx";

export interface TableProps extends HTMLAttributes<HTMLTableElement> {
  /** 표 이름 — 낭독기에 꼭 필요하다. 화면에 제목이 따로 있으면 captionHidden */
  caption: ReactNode;
  captionHidden?: boolean;
  /** compact: 백오피스 밀도(행 36px) */
  density?: "comfortable" | "compact";
  children: ReactNode;
}

/** 표. 숫자 칸은 TD numeric 으로 오른쪽 정렬 · 고정폭 숫자 */
export function Table({
  caption,
  captionHidden = false,
  density = "comfortable",
  className,
  children,
  ...rest
}: TableProps) {
  return (
    <div className="w-full overflow-x-auto">
      <table
        data-density={density}
        className={cx("group/table w-full border-collapse text-left text-sm", className)}
        {...rest}
      >
        <caption
          className={cx(
            captionHidden ? "sr-only" : "mb-2 text-left text-sm font-bold text-fg caption-top",
          )}
        >
          {caption}
        </caption>
        {children}
      </table>
    </div>
  );
}

export function THead({ className, ...rest }: HTMLAttributes<HTMLTableSectionElement>) {
  return <thead className={cx("border-b border-line-strong", className)} {...rest} />;
}

export function TBody({ className, ...rest }: HTMLAttributes<HTMLTableSectionElement>) {
  return <tbody className={className} {...rest} />;
}

export interface TRProps extends HTMLAttributes<HTMLTableRowElement> {
  /** 강조 줄(예: 기본 시나리오). 배경만 바꾸지 말고 칸 안에 글자(기본)도 적는다 */
  selected?: boolean;
}

export function TR({ selected, className, ...rest }: TRProps) {
  return (
    <tr
      aria-selected={selected || undefined}
      className={cx(
        "border-b border-line last:border-b-0",
        selected && "bg-accent-soft",
        className,
      )}
      {...rest}
    />
  );
}

export interface THProps extends ThHTMLAttributes<HTMLTableCellElement> {
  numeric?: boolean;
}

export function TH({ numeric, scope = "col", className, ...rest }: THProps) {
  return (
    <th
      scope={scope}
      className={cx(
        "px-3 py-2 text-2xs font-bold whitespace-nowrap text-fg-muted",
        numeric && "text-right",
        className,
      )}
      {...rest}
    />
  );
}

export interface TDProps extends TdHTMLAttributes<HTMLTableCellElement> {
  numeric?: boolean;
  /** 줄의 이름 칸(굵게) */
  strong?: boolean;
}

export function TD({ numeric, strong, className, ...rest }: TDProps) {
  return (
    <td
      className={cx(
        "px-3 py-2.5 align-middle text-fg-body group-data-[density=compact]/table:py-1.5",
        numeric && "text-right tabular-nums",
        strong && "font-semibold text-fg",
        className,
      )}
      {...rest}
    />
  );
}
