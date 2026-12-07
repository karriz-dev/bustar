import { CheckCircle2, CircleDashed, Clock, type LucideIcon, XCircle } from "lucide-react";
import type { ReactNode } from "react";
import { cx } from "../../utils/cx";

/** 요청 → 승인 상태 */
export type MakerCheckerStatus = "draft" | "requested" | "approved" | "rejected";

export interface MakerCheckerParty {
  /** 역할 이름(예: 발행인(SPC) · 신탁사 A (가상)) */
  who: ReactNode;
  /** 한 시각(예: 2027.08.17 10:02) */
  at?: string | null | undefined;
}

export interface MakerCheckerProps {
  status: MakerCheckerStatus;
  maker: MakerCheckerParty;
  checker: MakerCheckerParty;
  /** 공동 확인(예: 금융사 A 확인(모의)) — 표시만, done 으로 따로 */
  cosign?: { who: ReactNode; done: boolean; at?: string | null | undefined } | null | undefined;
  /** rejected 일 때 사유 */
  reason?: ReactNode;
  /** 칸 이름 — 기본 "요청 · Maker" · "승인 · Checker" · "공동 확인" */
  labels?: { maker?: string; checker?: string; cosign?: string };
  className?: string;
}

type PartState = "done" | "waiting" | "todo" | "rejected";

const partState: Record<PartState, { text: string; Icon: LucideIcon; icon: string }> = {
  done: { text: "완료", Icon: CheckCircle2, icon: "text-success" },
  waiting: { text: "대기", Icon: Clock, icon: "text-warning" },
  todo: { text: "아직", Icon: CircleDashed, icon: "text-fg-muted" },
  rejected: { text: "반려", Icon: XCircle, icon: "text-danger" },
};

function Part({
  head,
  who,
  at,
  state,
}: {
  head: string;
  who: ReactNode;
  at?: string | null | undefined;
  state: PartState;
}) {
  const s = partState[state];
  return (
    <div className="flex min-w-0 items-start gap-2">
      <s.Icon aria-hidden className={cx("mt-0.5 size-4 shrink-0", s.icon)} />
      <div className="flex min-w-0 flex-col">
        <dt className="text-2xs font-semibold text-fg-muted">{head}</dt>
        <dd className="m-0 flex flex-col">
          <span className="text-sm font-semibold text-fg">{who}</span>
          <span
            className={cx(
              "text-2xs",
              state === "done" && at ? "font-mono tabular-nums text-fg-muted" : "font-semibold",
              state === "waiting" && "text-warning",
              state === "rejected" && "text-danger",
              state === "todo" && "text-fg-muted",
              state === "done" && !at && "text-fg-muted",
            )}
          >
            {state === "done" && at ? (
              <>
                {at}
                <span className="sr-only"> 완료</span>
              </>
            ) : (
              s.text
            )}
          </span>
        </dd>
      </div>
    </div>
  );
}

/**
 * 요청(Maker) → 승인(Checker) 한 줄 — 누가 · 언제(design.md 7.10). 결재 목록 한 줄은 ApprovalItem,
 * 이것은 그 안 · 옆의 처리 주체 분리 표시다. 상태는 아이콘 모양 + 글자 + 색.
 */
export function MakerChecker({
  status,
  maker,
  checker,
  cosign,
  reason,
  labels,
  className,
}: MakerCheckerProps) {
  const makerState: PartState = status === "draft" ? "todo" : "done";
  const checkerState: PartState =
    status === "approved"
      ? "done"
      : status === "rejected"
        ? "rejected"
        : status === "requested"
          ? "waiting"
          : "todo";
  const cosignState: PartState = cosign?.done
    ? "done"
    : status === "requested"
      ? "waiting"
      : "todo";
  return (
    <div className={cx("flex flex-col gap-1.5", className)}>
      <dl className="m-0 flex flex-wrap gap-x-5 gap-y-2">
        <Part
          head={labels?.maker ?? "요청 · Maker"}
          who={maker.who}
          at={maker.at}
          state={makerState}
        />
        <Part
          head={labels?.checker ?? "승인 · Checker"}
          who={checker.who}
          at={checker.at}
          state={checkerState}
        />
        {cosign && (
          <Part
            head={labels?.cosign ?? "공동 확인"}
            who={cosign.who}
            at={cosign.at}
            state={cosignState}
          />
        )}
      </dl>
      {status === "rejected" && reason && (
        <p className="m-0 text-xs font-medium text-danger">{reason}</p>
      )}
    </div>
  );
}
