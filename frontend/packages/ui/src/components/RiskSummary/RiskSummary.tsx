import type { ReactNode } from "react";
import { cx } from "../../utils/cx";
import { formatPercent, formatWon } from "../../utils/format";
import { Alert } from "../Alert/Alert";
import { StatTile } from "../StatTile/StatTile";

/** pending: 증권신고서 승인(⑤) 전 — 숫자 대신 "증권신고서와 함께 공시"(D-24) · disclosed: 승인 뒤 */
export type RiskDisclosureState = "pending" | "disclosed";

interface RiskSummaryBase {
  /** 고지 제목(기본 "원금이 보장되지 않습니다") */
  title?: ReactNode;
  /** 고지 본문을 바꿀 때(기본 문구는 state 와 값으로 만든다 — design.md 7.2) */
  notice?: ReactNode;
  className?: string;
}

export interface RiskSummaryPendingProps extends RiskSummaryBase {
  state: "pending";
}

export interface RiskSummaryDisclosedProps extends RiskSummaryBase {
  state: "disclosed";
  /** 손익분기 판매율(%) — 백엔드 keyFigures.breakEven.sellThrough.pct */
  breakEven: number;
  /** 원금 손실 시작 판매율(%) — 이 값 "미만"에서 원금 손실 */
  lossStart: number;
  /** 발행인 후순위 자기투자(원) */
  subordinated: number;
}

export type RiskSummaryProps = RiskSummaryPendingProps | RiskSummaryDisclosedProps;

/** "65.3%" → ["65.3", "%"] */
function splitPercent(value: number): [string, string] {
  const text = formatPercent(value);
  return [text.slice(0, -1), "%"];
}

/** "2억 원" → ["2억", "원"] · "5,000만 원" → ["5,000만", "원"] */
function splitWon(value: number): [string, string] {
  const text = formatWon(value);
  const i = text.lastIndexOf(" ");
  return i > 0 ? [text.slice(0, i), text.slice(i + 1)] : [text.replace(/원$/, ""), "원"];
}

/**
 * 종목 페이지의 "위험 먼저" 묶음 — 원금 비보장 고지 + 손익분기 · 원금 손실 시작 · 발행인 후순위.
 * 승인 전(pending)에도 고지와 칸 셋을 같은 자리에 두고, 숫자 대신 "증권신고서와 함께 공시"를 적는다.
 * 판단은 백엔드가 종목 상태로 한다 — 이 컴포넌트는 받은 state 와 값만 그린다.
 */
export function RiskSummary(props: RiskSummaryProps) {
  const { title = "원금이 보장되지 않습니다", notice, className } = props;
  const disclosed = props.state === "disclosed";

  let body: ReactNode;
  let tiles: ReactNode;
  if (props.state === "disclosed") {
    const [be, beUnit] = splitPercent(props.breakEven);
    const [ls, lsUnit] = splitPercent(props.lossStart);
    const [sub, subUnit] = splitWon(props.subordinated);
    // 문장 안에서 "2억 원"이 줄 끝에서 갈라지지 않게(숫자와 단위 사이는 끊지 않는 공백)
    const subordinatedText = formatWon(props.subordinated).replace(" ", "\u00a0");
    body = (
      <p>
        투자계약증권은 원금 보장 상품이 아닙니다. 티켓 판매율이 {formatPercent(props.lossStart)}{" "}
        아래로 떨어지면 발행인 후순위 {subordinatedText}이 모두 쓰이고 투자자 원금 손실이
        시작됩니다.
      </p>
    );
    tiles = (
      <>
        <StatTile label="손익분기 판매율" value={be} unit={beUnit} sub="이 아래면 이익 분배 없음" />
        <StatTile
          label="원금 손실 시작"
          value={ls}
          unit={`${lsUnit} 미만`}
          sub={`후순위 ${subordinatedText} 소진 뒤`}
          tone="risk"
        />
        <StatTile
          className="col-span-2"
          label="발행인 후순위 자기투자"
          value={sub}
          unit={subUnit}
          sub="발행인이 먼저 손실을 흡수합니다. 보증이 아닙니다."
        />
      </>
    );
  } else {
    body = (
      <p>
        투자계약증권은 원금 보장 상품이 아닙니다. 손익분기 · 원금 손실 시작 판매율과 발행인 후순위
        금액은 증권신고서가 승인되면 함께 공시합니다.
      </p>
    );
    tiles = (
      <>
        <StatTile label="손익분기 판매율" withheld sub="이 아래면 이익 분배 없음" />
        <StatTile label="원금 손실 시작" withheld sub="후순위 소진 뒤 원금 손실" tone="risk" />
        <StatTile
          className="col-span-2"
          label="발행인 후순위 자기투자"
          withheld
          sub="발행인이 먼저 손실을 흡수합니다. 보증이 아닙니다."
        />
      </>
    );
  }

  return (
    <div
      className={cx("flex flex-col gap-2", className)}
      data-state={disclosed ? "disclosed" : "pending"}
    >
      <Alert variant="regulatory" title={title}>
        {notice ?? body}
      </Alert>
      <div className="grid grid-cols-2 gap-2">{tiles}</div>
    </div>
  );
}
