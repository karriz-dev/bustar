import { AlertOctagon } from "lucide-react";
import type { ReactNode } from "react";
import { cx } from "../../utils/cx";
import { formatCount, formatEok, formatSignedPercent } from "../../utils/format";
import { SeriesDot } from "../_shared/series";
import { Badge, type SellThroughZone } from "../Badge/Badge";
import { Table, TBody, TD, TH, THead, TR } from "../Table/Table";

/** 줄 표시 — current 현재 · base 기본(강조 줄) · break-even 손익분기 · loss-start 관객 손실 시작 */
export type SensitivityTag = "current" | "base" | "break-even" | "loss-start";

const tagText: Record<SensitivityTag, string> = {
  current: "현재",
  base: "기본",
  "break-even": "손익분기",
  "loss-start": "관객 손실 시작",
};

export interface SensitivityRow {
  /** 판매율(%) */
  rate: number;
  tags?: SensitivityTag[];
  /** 매수(장) */
  tickets: number;
  /** 총판매(원) */
  gross: number;
  /** 사업 손익(원) */
  profit: number;
  /** 관객(선순위) 수익률(%) */
  fan: number;
  /** 금융사(후순위) 수익률(%) */
  fin: number;
  /** 부산시 환원(원) — 로열티 + 초과이익 기금 */
  city: number;
  /** 이 판매율의 구간(백엔드 zone) — loss 면 관객 칸에 "원금 손실" */
  zone?: SellThroughZone | (string & {});
}

export const SENSITIVITY_UNIT_TEXT =
  "금액 단위 억 원. 손익은 부호로 읽습니다. 관객 원금 손실만 위험 색과 글자로 표시합니다.";

export interface SensitivityTableProps {
  /** 백엔드 줄 그대로(화면이 만들거나 지우지 않는다) */
  rows: SensitivityRow[];
  /** 표 이름(기본 "판매율 민감도") */
  caption?: ReactNode;
  captionHidden?: boolean;
  /** 표 아래 한 줄(기본 SENSITIVITY_UNIT_TEXT) */
  unitNote?: ReactNode;
  density?: "comfortable" | "compact";
  className?: string;
}

/**
 * 판매율 민감도 표(design.md 7.8, 덱 v7 11 · 12장). 손익은 부호로 읽고(원칙 ③),
 * 관객 칸만 zone="loss" 일 때 "원금 손실" 배지 — 금융사 −100% 는 숫자 그대로.
 */
export function SensitivityTable({
  rows,
  caption = "판매율 민감도",
  captionHidden = false,
  unitNote = SENSITIVITY_UNIT_TEXT,
  density = "compact",
  className,
}: SensitivityTableProps) {
  return (
    <div className={cx("flex flex-col gap-2", className)}>
      <Table caption={caption} captionHidden={captionHidden} density={density}>
        <THead>
          <tr>
            <TH>판매율</TH>
            <TH numeric>매수</TH>
            <TH numeric>총판매(억 원)</TH>
            <TH numeric>사업 손익(억 원)</TH>
            <TH numeric>
              <span className="inline-flex items-center gap-1.5">
                <SeriesDot series="fan" />
                관객(선순위)
              </span>
            </TH>
            <TH numeric>
              <span className="inline-flex items-center gap-1.5">
                <SeriesDot series="fin" />
                금융사(후순위)
              </span>
            </TH>
            <TH numeric>
              <span className="inline-flex items-center gap-1.5">
                <SeriesDot series="city" />
                부산시 환원(억 원)
              </span>
            </TH>
          </tr>
        </THead>
        <TBody>
          {rows.map((r) => {
            const tags = r.tags ?? [];
            const selected = tags.includes("current") || tags.includes("base");
            const loss = r.zone === "loss";
            return (
              <TR key={`${r.rate}-${tags.join("-")}`} selected={selected}>
                <TD strong className="whitespace-nowrap">
                  <span className="tabular-nums">{r.rate.toFixed(1)}%</span>
                  {tags.length > 0 && (
                    <span className="ml-1.5 text-xs font-bold text-fg">
                      · {tags.map((t) => tagText[t]).join(" · ")}
                    </span>
                  )}
                </TD>
                <TD numeric>{formatCount(r.tickets, "")}</TD>
                <TD numeric>{formatEok(r.gross)}</TD>
                <TD numeric>{formatEok(r.profit, { signed: true })}</TD>
                <TD numeric className="whitespace-nowrap">
                  <span className={cx(loss && "font-bold text-fg")}>
                    {formatSignedPercent(r.fan)}
                  </span>
                  {loss && (
                    <Badge tone="danger" icon={<AlertOctagon />} className="ml-1.5">
                      원금 손실
                    </Badge>
                  )}
                </TD>
                <TD numeric>{formatSignedPercent(r.fin)}</TD>
                <TD numeric>{formatEok(r.city)}</TD>
              </TR>
            );
          })}
        </TBody>
      </Table>
      {unitNote && <p className="m-0 text-xs text-fg-body">{unitNote}</p>}
    </div>
  );
}
