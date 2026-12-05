import { Alert, Badge, type BadgeTone, Button, formatPercent, type ScoreGrade } from "@bustar/ui";
import { AlertOctagon, AlertTriangle, CheckCircle2, CircleDot, Coins } from "lucide-react";
import type { ReactNode } from "react";
import { ApiError, errorMessage } from "../../api/client";
import type {
  EventStatus,
  Reinforcement,
  ScoreInput,
  ScoreResult,
  SimZone,
  Threshold,
  Verdict,
} from "../../api/types";
import { statusRank } from "../../lib/permissions";

/*
 * 서버 값을 글자 · 색 · 아이콘으로 옮기는 표만 둔다. 판정 · 구간 · 수치는 만들지 않는다.
 */

const grades: readonly ScoreGrade[] = ["적극추진", "조건부추진", "구조보완", "보류"];
const gradeByCode: Record<Verdict["code"], ScoreGrade> = {
  proceed: "적극추진",
  conditional: "조건부추진",
  restructure: "구조보완",
  hold: "보류",
};

/** 서버 판정(label)을 점수판 배지로. 라벨이 표와 다르면 코드로 찾는다 */
export function gradeOf(v: Verdict): ScoreGrade {
  return grades.find((g) => g === v.label) ?? gradeByCode[v.code];
}

/** 묶음 소계 한 줄: 자산안정성 20/35 · 구조화 28/35 · 실행가능성 24/30 */
export function breakdownOf(r: ScoreResult): string {
  return r.groups.map((g) => `${g.name} ${g.score}/${g.max}`).join(" · ");
}

/** 서버가 정한 판매율 구간(§4.12 zone)의 이름 · 색 · 아이콘 */
export const zoneView: Record<SimZone, { label: string; tone: BadgeTone; icon: ReactNode }> = {
  loss: { label: "원금 손실 구간", tone: "danger", icon: <AlertOctagon /> },
  absorbed: {
    label: "후순위 흡수 구간 · 투자자 이익 없음",
    tone: "warning",
    icon: <AlertTriangle />,
  },
  profit: { label: "이익 분배 구간", tone: "neutral", icon: <Coins /> },
};

/** 기준선 글자: "65.3%" · "37.5% 미만" · 없으면 서버 까닭 */
export function thresholdText(t: Threshold, suffix = ""): string {
  if (!t.exists) return t.note || "구간 안에 없음";
  return `${formatPercent(t.sellThrough.pct)}${suffix}`;
}

export function StatusBadge({ status }: { status: EventStatus }) {
  const done = statusRank(status.code) >= statusRank("structured");
  return (
    <Badge tone={done ? "success" : "accent"} icon={done ? <CheckCircle2 /> : <CircleDot />}>
      {status.label}
    </Badge>
  );
}

/* ---------- 보강 토글 ---------- */

/** 화면의 보강 선택 — 늘 세 칸을 다 보낸다(빠진 칸 · 빈 본문의 뜻이 서버에서 달라서) */
export type BoostSelection = Required<Reinforcement>;

export function savedSelection(input: ScoreInput): BoostSelection {
  return {
    subordinatedAmount: input.subordinatedAmount,
    rainInsurance: input.rainInsurance,
    sponsorPrepayConfirmed: input.sponsorPrepayConfirmed,
  };
}

export function sameSelection(a: BoostSelection, b: BoostSelection): boolean {
  return (
    a.subordinatedAmount === b.subordinatedAmount &&
    a.rainInsurance === b.rainInsurance &&
    a.sponsorPrepayConfirmed === b.sponsorPrepayConfirmed
  );
}

/** 저장된 선택에서 보강을 켜기만 했나(끈 것이 없다) — 비교 기준을 "보강 전"이라 불러도 되는지 */
export function addsOnly(sel: BoostSelection, saved: BoostSelection): boolean {
  return (
    !(saved.rainInsurance && !sel.rainInsurance) &&
    !(saved.sponsorPrepayConfirmed && !sel.sponsorPrepayConfirmed) &&
    sel.subordinatedAmount >= saved.subordinatedAmount
  );
}

/**
 * 점수판 비교 칸의 말 — 기준(cmp.before)은 늘 "저장된 입력"의 점수다.
 * 구조 설계 확정 뒤에는 그 값이 확정 구조(보강 포함)라 "보강 전"이라 부르면 거꾸로 읽힌다(78 이 "보강 전"으로 보임).
 */
export function comparisonLabels(
  structured: boolean,
  sel: BoostSelection,
  saved: BoostSelection,
): { dial: string; baseline: string } {
  if (structured) return { dial: "비교 점수(저장 안 함)", baseline: "확정 구조" };
  return addsOnly(sel, saved)
    ? { dial: "보강 비교 점수", baseline: "보강 전" }
    : { dial: "비교 점수(저장 안 함)", baseline: "저장된 입력" };
}

/* ---------- 오류 ---------- */

export function LoadError({
  what,
  error,
  retry,
}: {
  what: string;
  error: unknown;
  retry: () => void;
}) {
  const serverSide = error instanceof ApiError && error.status >= 500;
  return (
    <Alert
      variant="danger"
      title={`${what}을(를) 불러오지 못했습니다`}
      action={
        <Button variant="secondary" size="sm" onClick={retry}>
          다시 시도
        </Button>
      }
    >
      <p>{errorMessage(error)}</p>
      {serverSide && error instanceof ApiError && (
        <p className="m-0 mt-1 font-mono text-xs text-fg-muted">요청 번호 {error.requestId}</p>
      )}
    </Alert>
  );
}
