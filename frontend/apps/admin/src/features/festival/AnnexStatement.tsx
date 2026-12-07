import { FinancialStatement } from "@bustar/ui";
import type { AnnexTable } from "../../api/types";
import { annexStatement } from "./adapters";

/**
 * 신고서 부록 표 하나(§0.12) → @bustar/ui FinancialStatement.
 * keyValue 는 items(항목 · 값 2열 표, 단위 줄 없음), 숫자 표는 원 단위 금액을 백만 원으로 줄여 적는다.
 */

/**
 * 글자 열(kind text — 용도 · 통제 · 기록)은 줄을 바꾼다. 라이브러리 칸이 모두 nowrap 이라
 * A4 인쇄에서 오른쪽이 잘렸다(부록 2 · 6 · 7). [임시] 라이브러리가 글자 열을 줄바꿈하면 뺀다([bustar-designer])
 */
const WRAP_TEXT_CELLS = "[&_td.text-left]:whitespace-normal";
export function AnnexStatement({
  table,
  headingLevel = 3,
}: {
  table: AnnexTable;
  headingLevel?: 2 | 3 | 4;
}) {
  const t = annexStatement(table);
  if (t.kind === "items") {
    return (
      <FinancialStatement
        title={t.title}
        items={t.items}
        notes={t.notes}
        headingLevel={headingLevel}
      />
    );
  }
  return (
    <FinancialStatement
      title={t.title}
      columns={t.columns}
      rows={t.rows}
      notes={t.notes}
      labelHeader={t.labelHeader}
      divisor={t.divisor}
      headingLevel={headingLevel}
      unit={t.unit}
      className={WRAP_TEXT_CELLS}
    />
  );
}
