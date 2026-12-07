import { CheckCircle2, XCircle } from "lucide-react";
import { type ReactNode, useId } from "react";
import { cx } from "../../utils/cx";
import { formatPercent } from "../../utils/format";
import { Badge } from "../Badge/Badge";

export type IssueGateVerdict = "pass" | "fail";

export interface IssueGateCardProps {
  /** 판정 — 백엔드 값(화면이 손익분기와 기준으로 다시 정하지 않는다) */
  verdict: IssueGateVerdict;
  /** 이 시나리오의 손익분기 판매율(%) */
  breakEven: number;
  /** 게이트 기준(%, 기본 80) */
  threshold?: number;
  /** 시나리오 이름(예: "기본" · "보수") */
  scenario: ReactNode;
  /** 시나리오 가정 한 줄(예: "개런티 5억 / 2억 · 가격 8만 원 · 관객 16억") */
  assumptions?: ReactNode;
  /** 관객 원금 손실 시작(%) — 주면 한 줄 더 */
  lossStart?: number;
  className?: string;
}

/**
 * STAR Score 발행 게이트 카드(design.md 7.8, 덱 v7 12장) — 이 라인업이면 증권이 되는가.
 * 콘솔 · 신고서 전용(STAR Score 의 일부 — 투자자 앱에 두지 않는다, D-25).
 * "발행하지 않음"도 같은 크기로 — 숫자가 안 맞으면 발행하지 않는 것이 신뢰다.
 */
export function IssueGateCard({
  verdict,
  breakEven,
  threshold = 80,
  scenario,
  assumptions,
  lossStart,
  className,
}: IssueGateCardProps) {
  const id = useId();
  const pass = verdict === "pass";
  const be = formatPercent(breakEven);
  return (
    <article
      aria-labelledby={`${id}-verdict ${id}-scenario`}
      className={cx(
        "flex flex-col gap-2 rounded-lg border bg-surface-2 p-4",
        pass ? "border-line" : "border-danger",
        className,
      )}
      data-verdict={verdict}
    >
      <div className="flex flex-col items-start gap-1.5">
        <Badge
          id={`${id}-verdict`}
          tone={pass ? "success" : "danger"}
          size="md"
          icon={pass ? <CheckCircle2 /> : <XCircle />}
        >
          {pass ? "발행 적합" : "발행하지 않음"}
        </Badge>
        <span id={`${id}-scenario`} className="text-xs font-semibold text-fg-body">
          {scenario} 시나리오
        </span>
      </div>
      <p className="m-0 flex items-baseline gap-1.5">
        <span className="text-display font-bold tabular-nums tracking-tight text-fg">
          {be.slice(0, -1)}
        </span>
        <span className="text-sm font-semibold text-fg-body">% 손익분기</span>
      </p>
      <p className="m-0 text-sm font-semibold text-fg">
        {pass
          ? `손익분기 ${be} · 기준 ${formatPercent(threshold)} 이하`
          : `손익분기 ${be} (기준 ${formatPercent(threshold)} 초과)`}
      </p>
      {lossStart !== undefined && (
        <p className="m-0 text-xs text-fg-body">
          관객 원금 손실 시작{" "}
          <span className="font-semibold tabular-nums text-fg">
            {formatPercent(lossStart)} 미만
          </span>
        </p>
      )}
      {assumptions && <p className="m-0 text-xs text-fg-body">{assumptions}</p>}
    </article>
  );
}
