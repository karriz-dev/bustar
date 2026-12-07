import { type ReactNode, useId } from "react";
import { cx } from "../../utils/cx";
import { FlagBadge } from "../Badge/Badge";

/** 표 아래 고정 한 줄 — 바꿀 수 있어도 지울 수 없다(design.md 9장 "가상 재무", D-38) */
export const FINANCIAL_VIRTUAL_TEXT =
  "이 표의 회사 · 숫자는 해커톤 시연용 가상 데이터입니다 — 실제 회사 · 재무가 아닙니다.";

/** section 섹션 머리(값 없음) · item 항목 · subtotal 소계 · total 합계 · grand-total 맨 끝 합계(두 줄 밑선) */
export type FinancialRowKind = "section" | "item" | "subtotal" | "total" | "grand-total";

export interface FinancialColumn {
  key: string;
  /** 열 이름(예: "제1기", "판매율 85% · 기본") */
  label: ReactNode;
  /** 둘째 줄(예: "2027.06.30 현재") */
  sub?: ReactNode;
  /** number(기본 — 오른쪽 정렬 · 쉼표 · 괄호 음수) · text(집행 시점 같은 글자) */
  kind?: "number" | "text";
}

export interface FinancialRow {
  /** 과목 이름 */
  label: ReactNode;
  /** 열 순서대로 — 표의 단위로 받은 값(백만 원 정수). null · undefined 는 "—" */
  values?: (number | string | null | undefined)[];
  kind?: FinancialRowKind;
  /** 들여쓰기 0~2(16px 씩) */
  indent?: 0 | 1 | 2;
  /** 주석 칸(예: "주1") */
  note?: ReactNode;
}

/** 항목 · 값 표의 한 줄(annex kind "keyValue" — 발행인 개요 · 외부감사) */
export interface FinancialItem {
  label: ReactNode;
  value: ReactNode;
}

export interface FinancialStatementProps {
  /** 표 이름(예: "재무상태표") */
  title: ReactNode;
  /** 표 이름 아래(예: "제1기 2027.06.30 현재 · 삼락글로벌스테이지 유한회사(가상)") */
  subtitle?: ReactNode;
  /**
   * 단위(숫자 표 기본 "백만 원") → "(단위: 백만 원)". false 면 숨긴다.
   * 항목 · 값 표(items)는 기본으로 숨기고, 주면 보인다
   */
  unit?: ReactNode | false;
  /** 숫자 표의 열(items 를 쓰면 필요 없음) */
  columns?: FinancialColumn[];
  /** 숫자 표의 줄(items 를 쓰면 필요 없음) */
  rows?: FinancialRow[];
  /** 항목 · 값 표 — 주면 columns · rows 대신 2열 표(같은 머리 · 각주 · 가상 고지) */
  items?: FinancialItem[];
  /** 각주(예: "주1) 청약금 · 매출금은 독립 신탁(신탁사 A)에 보관합니다.") */
  notes?: ReactNode[];
  /** 가상 표시 배지 글(기본 "가상 발행인 · 가상 재무") */
  virtualLabel?: string;
  /** 표 아래 고정 한 줄(기본 FINANCIAL_VIRTUAL_TEXT — 비우면 기본 문구) */
  virtualNotice?: ReactNode;
  /** 음수 표기 — parens(기본, 회계 관례 "(1,120)") · minus("−1,120") */
  negative?: "parens" | "minus";
  /** 소수 자리(기본 0) */
  digits?: number;
  /** 원 단위로 받았을 때 나눌 수(예: 백만 원 표 = 1_000_000). 표시만 나눠 반올림 — 기본 1(받은 그대로) */
  divisor?: number;
  /** 과목 열 머리(기본 "과목") */
  labelHeader?: ReactNode;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

const indentClass = ["pl-3", "pl-7", "pl-11"] as const;

function group(n: number, digits: number): string {
  return n.toLocaleString("ko-KR", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

/** 숫자 칸 — 쉼표 · 괄호 음수(낭독기 "마이너스") · 값 없음 "—" */
function Amount({
  value: raw,
  negative,
  digits,
  divisor,
}: {
  value: number | string | null | undefined;
  negative: "parens" | "minus";
  digits: number;
  divisor: number;
}) {
  const value = typeof raw === "number" && divisor !== 1 && divisor > 0 ? raw / divisor : raw;
  if (value === null || value === undefined || value === "") {
    return (
      <>
        <span aria-hidden>—</span>
        <span className="sr-only">없음</span>
      </>
    );
  }
  if (typeof value === "string") return <>{value}</>;
  const abs = group(Math.abs(value), digits);
  if (Number(abs.replace(/,/g, "")) === 0) return <>{group(0, digits)}</>;
  if (value >= 0) return <>{abs}</>;
  return (
    <>
      <span aria-hidden>{negative === "parens" ? `(${abs})` : `−${abs}`}</span>
      <span className="sr-only">마이너스 {abs}</span>
    </>
  );
}

const rowClass: Record<FinancialRowKind, string> = {
  section: "border-b border-line font-bold text-fg",
  item: "border-b border-line text-fg",
  subtotal: "border-y border-line-strong font-semibold text-fg",
  total: "border-y border-line-strong font-bold text-fg",
  "grand-total":
    "border-t border-line-strong border-b-4 border-double border-b-line-strong font-bold text-fg",
};

/**
 * 증권신고서의 재무제표 표(design.md 7.8 · 12.18, D-38) — 재무상태표 · 추정 손익 · 사업비 집행 계획 · 자금 조달.
 * 회계 표의 관례(단위 표기 · 괄호 음수 · 합계 줄 · 두 줄 밑선)를 따르고, 가상 표시는 지울 수 없다.
 * 값은 백엔드가 표의 단위로 준 고정 데이터 — 화면이 단위를 바꾸거나 합계를 더하지 않는다.
 * 인쇄(A4 · 라이트 토큰)에서 줄이 쪽에서 갈라지지 않고 머리 줄이 쪽마다 반복된다.
 */
export function FinancialStatement({
  title,
  subtitle,
  unit,
  columns = [],
  rows = [],
  items,
  notes = [],
  virtualLabel = "가상 발행인 · 가상 재무",
  virtualNotice,
  negative = "parens",
  digits = 0,
  divisor = 1,
  labelHeader = "과목",
  headingLevel = 3,
  className,
}: FinancialStatementProps) {
  const id = useId();
  const Heading = `h${headingLevel}` as "h2" | "h3" | "h4";
  const keyValue = items !== undefined;
  const unitText =
    unit === false || unit === null || unit === "" ? null : (unit ?? (keyValue ? null : "백만 원"));
  const hasNote = rows.some((r) => r.note !== undefined && r.note !== null && r.note !== "");
  const notice =
    virtualNotice === undefined ||
    virtualNotice === null ||
    virtualNotice === "" ||
    virtualNotice === false
      ? FINANCIAL_VIRTUAL_TEXT
      : virtualNotice;
  return (
    <figure
      aria-labelledby={`${id}-title`}
      className={cx("m-0 flex flex-col gap-2 break-inside-avoid-page", className)}
      data-kind={keyValue ? "key-value" : "table"}
    >
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1 break-after-avoid">
        <div className="flex min-w-0 flex-col gap-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <Heading id={`${id}-title`} className="m-0 text-h3 font-bold text-fg">
              {title}
            </Heading>
            <FlagBadge kind="virtual" label={virtualLabel} />
          </div>
          {subtitle && <p className="m-0 text-sm text-fg-body">{subtitle}</p>}
        </div>
        {unitText && <p className="m-0 text-xs text-fg-body">(단위: {unitText})</p>}
      </div>
      {keyValue ? (
        <div className="w-full overflow-x-auto break-before-avoid">
          <table className="w-full border-collapse border-y border-line-strong text-sm">
            <caption className="sr-only">
              {title}
              {unitText ? ` — 단위 ${unitText}` : ""}, {virtualLabel}
            </caption>
            <tbody>
              {items.map((it, i) => (
                <tr
                  // biome-ignore lint/suspicious/noArrayIndexKey: 받은 순서 그대로의 정적 표
                  key={i}
                  className="break-inside-avoid border-b border-line last:border-b-0"
                >
                  <th
                    scope="row"
                    className="w-32 py-1.5 pr-3 pl-3 text-left align-top text-xs font-bold text-fg"
                  >
                    {it.label}
                  </th>
                  <td className="px-3 py-1.5 align-top text-fg">{it.value}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="w-full overflow-x-auto break-before-avoid">
          <table className="w-full border-collapse border-b border-line-strong text-sm tabular-nums">
            <caption className="sr-only">
              {title}
              {unitText ? ` — 단위 ${unitText}` : ""}, {virtualLabel}
            </caption>
            <thead>
              <tr className="border-y border-line-strong">
                <th scope="col" className="px-3 py-2 text-left text-xs font-bold text-fg">
                  {labelHeader}
                </th>
                {hasNote && (
                  <th scope="col" className="px-2 py-2 text-center text-xs font-bold text-fg">
                    주석
                  </th>
                )}
                {columns.map((c) => (
                  <th
                    key={c.key}
                    scope="col"
                    className={cx(
                      "px-3 py-2 text-xs font-bold text-fg",
                      c.kind === "text" ? "text-left" : "text-right",
                    )}
                  >
                    <span className="block whitespace-nowrap">{c.label}</span>
                    {c.sub && (
                      <span className="block whitespace-nowrap font-semibold text-fg-body">
                        {c.sub}
                      </span>
                    )}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => {
                const kind = r.kind ?? "item";
                const section = kind === "section";
                return (
                  <tr
                    // biome-ignore lint/suspicious/noArrayIndexKey: 받은 순서 그대로의 정적 표
                    key={i}
                    className={cx("break-inside-avoid", rowClass[kind])}
                    data-kind={kind}
                  >
                    <th
                      scope="row"
                      className={cx(
                        "py-1.5 pr-3 text-left align-top",
                        indentClass[r.indent ?? 0],
                        kind === "item" ? "font-regular text-fg-body" : "",
                      )}
                    >
                      {r.label}
                    </th>
                    {hasNote && (
                      <td className="px-2 py-1.5 text-center align-top text-xs text-fg-body">
                        {r.note}
                      </td>
                    )}
                    {columns.map((c, n) => (
                      <td
                        key={c.key}
                        className={cx(
                          "px-3 py-1.5 align-top whitespace-nowrap",
                          c.kind === "text" ? "text-left" : "text-right",
                        )}
                      >
                        {section ? null : (
                          <Amount
                            value={r.values?.[n]}
                            negative={negative}
                            digits={digits}
                            divisor={divisor}
                          />
                        )}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {(notes.length > 0 || notice) && (
        <figcaption className="flex flex-col gap-1 text-xs text-fg-body break-before-avoid">
          {notes.map((n, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: 정적 각주
            <p key={i} className="m-0">
              {n}
            </p>
          ))}
          <p className="m-0 font-semibold text-fg">{notice}</p>
        </figcaption>
      )}
    </figure>
  );
}
