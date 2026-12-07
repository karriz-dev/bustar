import {
  CheckCircle2,
  CheckSquare,
  Circle,
  Clock,
  Info,
  Lock,
  type LucideIcon,
  Square,
} from "lucide-react";
import { type ReactNode, useId } from "react";
import { cx } from "../../utils/cx";
import { formatWon } from "../../utils/format";
import { Badge, type BadgeTone, FlagBadge } from "../Badge/Badge";
import { MakerChecker, type MakerCheckerParty, type MakerCheckerStatus } from "./MakerChecker";

/** 마일스톤 인출 상태(design.md 7.10) */
export type DrawdownStatus = "locked" | "open" | "requested" | "approved";

export const drawdownStatus: Record<
  DrawdownStatus,
  { label: string; tone: BadgeTone; Icon: LucideIcon }
> = {
  locked: { label: "잠김", tone: "neutral", Icon: Lock },
  open: { label: "요청 전", tone: "neutral", Icon: Circle },
  requested: { label: "요청됨 · 신탁 승인 대기", tone: "warning", Icon: Clock },
  approved: { label: "승인됨 · 인출", tone: "success", Icon: CheckCircle2 },
};

/** 금융사 공동 확인 기본 글 — 금융사 A 는 계정이 없다(표시만) */
export const DRAWDOWN_COSIGN_TEXT = "금융사 A 확인(모의)";

export interface DrawdownEvidence {
  label: ReactNode;
  checked: boolean;
}

export interface DrawdownStep {
  key: string;
  /** 예: M2 */
  code: string;
  /** 예: 헤드라이너 출연 계약 · 공연 취소보험 */
  title: ReactNode;
  /** 예: D-45 */
  dday?: string | null | undefined;
  /** 예: 2027.08.17 */
  date?: string | null | undefined;
  /** 인출액(원) */
  amount: number;
  /** 누적(원) — 백엔드 값 */
  cumulative: number;
  /** 용도 한 줄 */
  items?: ReactNode;
  /** 받는 곳(예: 위탁 운영사 기획사 A (가상)) */
  recipient?: ReactNode;
  /** 근거 확인 체크 목록 */
  evidence?: DrawdownEvidence[];
  status: DrawdownStatus;
  /** 요청(Maker) · 승인(Checker) — who 가 없으면 기본 역할 이름 */
  maker?: Partial<MakerCheckerParty>;
  checker?: Partial<MakerCheckerParty>;
  /** 금융사 공동 확인 — 기본 { who: "금융사 A 확인(모의)", done: status === "approved" }. null 이면 숨김 */
  cosign?: { who?: ReactNode; done?: boolean; at?: string | null } | null;
  /** 쓰는 쪽 단추(발행인 "인출 요청" · 신탁 "인출 승인") */
  actions?: ReactNode;
  /** 단추가 없을 때 그 이유(잠김 · 409 백엔드 글) */
  actionNote?: ReactNode;
}

export interface DrawdownStepsProps {
  steps: DrawdownStep[];
  /** 사업비 합계 · 인출 누적(원) — 받은 값 */
  total?: number | null | undefined;
  drawn?: number | null | undefined;
  /** 제목(기본 "사업비 인출 — 마일스톤"). null 이면 머리 없음 */
  title?: ReactNode | null;
  /** 기본 역할 이름 */
  makerName?: ReactNode;
  checkerName?: ReactNode;
  /** 칸 제목 수준(기본 h3) */
  headingLevel?: 3 | 4;
  className?: string;
}

const MC_STATUS: Record<DrawdownStatus, MakerCheckerStatus> = {
  locked: "draft",
  open: "draft",
  requested: "requested",
  approved: "approved",
};

/** 요청됨 빗금(45° · warning 선 + surface-3 바탕) — 인쇄에도 남게 SVG 무늬로(WaterfallBar 와 같은 방식) */
function RequestedHatch() {
  const raw = useId();
  const id = `bx-dd-hatch-${raw.replace(/[^a-zA-Z0-9_-]/g, "")}`;
  return (
    <svg aria-hidden className="block size-full" preserveAspectRatio="none">
      <defs>
        <pattern
          id={id}
          width="6"
          height="6"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(45)"
        >
          <rect width="6" height="6" className="fill-surface-3" />
          <line x1="1" y1="0" x2="1" y2="6" strokeWidth="2" className="stroke-warning" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  );
}

/** 나눔 막대 — 너비만 화면이 계산한다(계획 금액 비율). 같은 내용이 아래 목록에 글자로 있어 aria-hidden */
function SplitBar({ steps }: { steps: DrawdownStep[] }) {
  const sum = steps.reduce((a, s) => a + Math.max(0, s.amount), 0);
  if (sum <= 0) return null;
  return (
    <div aria-hidden className="flex h-2.5 w-full gap-0.5 overflow-hidden rounded-sm">
      {steps.map((s) => (
        <span
          key={s.key}
          style={{ flexGrow: Math.max(0, s.amount), flexBasis: 0 }}
          className={cx(
            "block h-full min-w-1",
            s.status === "approved" ? "bg-fg-body" : "bg-surface-3",
          )}
        >
          {s.status === "requested" && <RequestedHatch />}
        </span>
      ))}
    </div>
  );
}

/**
 * 마일스톤 사업비 인출(design.md 7.10 · 부록 6). 사업비가 M1~M4 마다,
 * 발행인(SPC) 요청 → 신탁 승인(+ 금융사 A 확인(모의)) 뒤에만 나가는 것을 보인다 — 하방 방어 장치 ②.
 */
export function DrawdownSteps({
  steps,
  total,
  drawn,
  title = "사업비 인출 — 마일스톤",
  makerName = "발행인(SPC)",
  checkerName = "신탁사 A (가상)",
  headingLevel = 3,
  className,
}: DrawdownStepsProps) {
  const H = headingLevel === 4 ? "h4" : "h3";
  const currentIndex = steps.findIndex((s) => s.status !== "approved");
  return (
    <section className={cx("flex flex-col gap-3", className)}>
      {title !== null && (
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1.5">
            <h2 className="m-0 text-h3 font-bold text-fg">{title}</h2>
            <FlagBadge kind="mock" label="신탁 · 모의 연동" />
          </div>
          {total !== null && total !== undefined && (
            <p className="m-0 text-sm text-fg-body">
              사업비{" "}
              <strong className="font-bold tabular-nums text-fg">
                {formatWon(total, { digits: 2 })}
              </strong>{" "}
              중 인출{" "}
              <strong className="font-bold tabular-nums text-fg">
                {formatWon(drawn ?? 0, { digits: 2 })}
              </strong>
            </p>
          )}
          <SplitBar steps={steps} />
        </div>
      )}
      <ol aria-label="사업비 인출 마일스톤" className="m-0 flex list-none flex-col gap-2 p-0">
        {steps.map((step, i) => {
          const s = drawdownStatus[step.status];
          const current = i === currentIndex;
          const cosign =
            step.cosign === null
              ? null
              : {
                  who: step.cosign?.who ?? DRAWDOWN_COSIGN_TEXT,
                  done: step.cosign?.done ?? step.status === "approved",
                  at: step.cosign?.at,
                };
          return (
            <li
              key={step.key}
              aria-current={current ? "step" : undefined}
              className={cx(
                "flex flex-col gap-3 rounded-md border bg-surface p-4",
                current ? "border-line-strong" : "border-line",
              )}
            >
              <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center rounded-sm border border-line-strong px-1.5 py-0.5 font-mono text-2xs font-bold text-fg">
                      {step.code}
                    </span>
                    {(step.dday || step.date) && (
                      <span className="font-mono text-2xs tabular-nums text-fg-muted">
                        {step.dday}
                        {step.dday && step.date && " · "}
                        {step.date}
                      </span>
                    )}
                  </div>
                  <H className="m-0 text-md font-bold text-fg">
                    <span className="sr-only">{step.code} </span>
                    {step.title}
                  </H>
                </div>
                <Badge tone={s.tone} icon={<s.Icon />}>
                  {s.label}
                </Badge>
              </div>

              <dl className="m-0 grid grid-cols-2 gap-2">
                <div className="flex flex-col rounded-sm bg-surface-2 px-3 py-2">
                  <dt className="text-xs text-fg-body">인출액</dt>
                  <dd className="m-0 flex flex-col">
                    <span className="text-md font-bold tabular-nums text-fg">
                      {formatWon(step.amount, { digits: 2 })}
                    </span>
                    <span className="text-xs tabular-nums text-fg-muted">
                      {formatWon(step.amount, { style: "exact" })}
                    </span>
                  </dd>
                </div>
                <div className="flex flex-col rounded-sm bg-surface-2 px-3 py-2">
                  <dt className="text-xs text-fg-body">누적</dt>
                  <dd className="m-0 flex flex-col">
                    <span className="text-md font-bold tabular-nums text-fg-body">
                      {formatWon(step.cumulative, { digits: 2 })}
                    </span>
                    <span className="text-xs tabular-nums text-fg-muted">
                      {formatWon(step.cumulative, { style: "exact" })}
                    </span>
                  </dd>
                </div>
              </dl>

              {(step.items || step.recipient) && (
                <p className="m-0 text-sm text-fg-body">
                  {step.items}
                  {step.items && step.recipient && " · "}
                  {step.recipient && <>받는 곳 {step.recipient}</>}
                </p>
              )}

              {step.evidence && step.evidence.length > 0 && (
                <div className="flex flex-col gap-1">
                  <p className="m-0 text-2xs font-semibold text-fg-muted">근거 확인</p>
                  <ul className="m-0 flex list-none flex-wrap gap-x-4 gap-y-1 p-0">
                    {step.evidence.map((ev, j) => (
                      <li
                        // biome-ignore lint/suspicious/noArrayIndexKey: 고정 순서 체크 목록
                        key={j}
                        className="flex items-center gap-1.5 text-sm text-fg"
                      >
                        {ev.checked ? (
                          <CheckSquare aria-hidden className="size-4 shrink-0 text-success" />
                        ) : (
                          <Square aria-hidden className="size-4 shrink-0 text-fg-muted" />
                        )}
                        <span>{ev.label}</span>
                        <span className="sr-only">{ev.checked ? ": 확인함" : ": 확인 전"}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <MakerChecker
                status={MC_STATUS[step.status]}
                maker={{ who: step.maker?.who ?? makerName, at: step.maker?.at }}
                checker={{ who: step.checker?.who ?? checkerName, at: step.checker?.at }}
                cosign={cosign}
                className="border-t border-line pt-3"
              />

              {step.actions && <div className="flex flex-wrap gap-2">{step.actions}</div>}
              {!step.actions && step.actionNote && (
                <p className="m-0 flex items-start gap-1.5 text-xs text-fg-body">
                  <Info aria-hidden className="mt-0.5 size-3.5 shrink-0 text-fg-muted" />
                  <span>{step.actionNote}</span>
                </p>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
