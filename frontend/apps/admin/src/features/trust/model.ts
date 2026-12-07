import type { DrawdownStatus, DrawdownStep, FundFlowKey, TrustLedgerEntry } from "@bustar/ui";
import type {
  Drawdown,
  DrawdownStatusCode,
  TrustEntry,
  TrustResponse,
  TrustStageCode,
} from "../../api/types";
import { formatDateTime } from "../../lib/format";

/*
 * 신탁 응답(api.md §0.15) → @bustar/ui 신탁 컴포넌트(design.md 7.10) 꼴. 금액 · 잔액 · 누적 · 합계는 받은 값 그대로 옮긴다
 * (더하거나 빼지 않는다). 여기서 하는 일은 이름 · 모양 바꾸기뿐이다.
 */

/**
 * 머리 자금 흐름 띠의 지금 칸 — 서버 신탁 단계(stage.code)를 띠 칸 이름으로 옮긴다(design.md 12.19).
 * 청약 중 → 청약금 · 배정 확정 ~ M4 → 마일스톤 인출 · 판매 → 매출 집계(정산 요청이 있으면 워터폴 정산) · 정산 확정 → 워터폴 정산 ·
 * 분배 끝 → 지급 · 소각. 기록이 없으면 지금 칸 없음(설명용).
 */
export function flowCurrent(
  stage: TrustStageCode,
  settlementRequested: boolean,
): FundFlowKey | undefined {
  switch (stage) {
    case "empty":
      return undefined;
    case "subscribing":
      return "subscribe";
    case "funded":
    case "drawing":
      return "drawdown";
    case "drawn":
    case "collecting":
      return settlementRequested ? "settle" : "revenue";
    case "settled":
      return "settle";
    case "closed":
      return "payout";
  }
}

/** 체인 줄(관객 분배)만 서명 · 탐색기를 단다 — 신탁 줄은 모의라 체인 증거가 없다 */
export function ledgerEntryOf(e: TrustEntry): TrustLedgerEntry {
  const chain = e.link?.type === "chain" ? e.link : null;
  return {
    id: String(e.seq),
    at: formatDateTime(e.at),
    kind: e.kind.label,
    ...(e.counterparty ? { counterparty: e.counterparty } : {}),
    ...(e.memo ? { memo: e.memo } : {}),
    ...(e.direction === "in" ? { inflow: e.amount } : { outflow: e.amount }),
    balance: e.balance,
    channel: chain ? "chain" : "trust",
    ...(chain?.signature ? { signature: chain.signature } : {}),
    ...(chain?.signature && chain.explorerUrl ? { explorerUrl: chain.explorerUrl } : {}),
    ...(chain ? { href: "/operate/settlement", hrefLabel: "분배 보기" } : {}),
  };
}

const STEP_STATUS: Record<DrawdownStatusCode, DrawdownStatus> = {
  locked: "locked",
  ready: "open",
  requested: "requested",
  approved: "approved",
};

/** "2027-08-17" → "2027.08.17"(날짜만 — 시각 없음) */
export function dateText(date: string | null): string | null {
  return date ? date.replaceAll("-", ".") : null;
}

/** 서버 이름 "M2 헤드라이너 …" 에서 앞 코드를 떼어 칸 제목으로(코드는 배지로 따로 보인다) */
export function milestoneTitle(d: Pick<Drawdown, "label" | "no">): string {
  const prefix = `M${d.no} `;
  return d.label.startsWith(prefix) ? d.label.slice(prefix.length) : d.label;
}

/**
 * 인출 칸의 바탕(단추 · 이유는 화면이 더한다). 근거 체크 표시는 요청에 실린 키(승인 뒤에도 그대로).
 * Maker · Checker 이름은 서버 by.roleLabel, 없으면 컴포넌트 기본 이름(발행인(SPC) · 신탁사 A (가상)).
 */
export function drawdownStepOf(d: Drawdown): DrawdownStep {
  const requested = new Set(d.request?.evidence ?? []);
  return {
    key: d.milestone,
    code: `M${d.no}`,
    title: milestoneTitle(d),
    dday: d.dday,
    date: dateText(d.date),
    amount: d.amount,
    cumulative: d.cumulative,
    items: d.items,
    recipient: d.payee,
    evidence: d.evidence.map((ev) => ({ label: ev.label, checked: requested.has(ev.key) })),
    status: STEP_STATUS[d.status.code],
    maker: {
      ...(d.request?.by?.roleLabel ? { who: d.request.by.roleLabel } : {}),
      at: d.request ? formatDateTime(d.request.at) : null,
    },
    checker: {
      ...(d.approval?.by?.roleLabel ? { who: d.approval.by.roleLabel } : {}),
      at: d.approval ? formatDateTime(d.approval.at) : null,
    },
    cosign: {
      who: d.coSign.label,
      done: d.coSign.confirmed,
      at: d.coSign.confirmed && d.approval ? formatDateTime(d.approval.at) : null,
    },
  };
}

/** 사업비 합계(대사 "사업비 인출 합계 = 사업비"의 기대값 — 서버 값). 없으면 마지막 마일스톤 누적(역시 서버 값) */
export function capexOf(t: Pick<TrustResponse, "checks" | "drawdowns">): number | null {
  const check = t.checks.find((c) => c.key === "drawdownsEqualCapex");
  if (check) return check.expected;
  return t.drawdowns.at(-1)?.cumulative ?? null;
}

/** 정산 확정 뒤 원장의 지급 줄(design.md 12.19 "지급") — 고르기만 한다 */
export const PAYOUT_KINDS = new Set([
  "royalty_payment",
  "junior_payout",
  "operator_bonus",
  "city_fund",
  "senior_distribution",
]);
