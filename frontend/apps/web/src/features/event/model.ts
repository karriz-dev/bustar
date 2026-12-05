import type { RecruitPhase, Scene } from "@bustar/ui";
import type { MockExtras } from "../../api/mock/events";
import type {
  EventScene,
  PublicBooking,
  PublicEvent,
  PublicMetrics,
  PublicSettlement,
  StatusCode,
  Threshold,
} from "../../api/types";

/** 공시 전 안내 — 서버가 문구를 주지 않을 때(옛 응답)만 쓴다 */
export const UNDISCLOSED_NOTICE = "증권신고서와 함께 공시";

/**
 * D-24 위험 숫자(@bustar/ui RiskSummary 의 state 와 값). 공시 여부는 서버가 정한다 — 화면은 판단 · 계산하지 않고
 * 받은 값만 옮긴다. 승인 전(또는 metrics 가 없는 옛 응답)에는 숫자 없이 안내 문구만.
 * 공시라도 세 값(손익분기 · 손실 시작 · 후순위) 중 하나가 빠지면 숫자를 지어내지 않고 공시 전처럼 둔다(안전한 쪽).
 * 수익률은 공개 종목 페이지에 두지 않는다(design.md 12.2 — 위험 칸 셋만).
 */
export type RiskView =
  | {
      disclosed: true;
      breakEven: Threshold;
      lossStart: Threshold;
      subordinated: number;
      /** 서버 고지 한 줄(예: 승인된 증권신고서의 값입니다 · 가상 데이터 · 원금 비보장) */
      notice: string | null;
    }
  | { disclosed: false; notice: string };

export function toRiskView(m: PublicMetrics | undefined): RiskView {
  if (m?.disclosed && m.breakEven && m.lossStart && typeof m.subordinatedAmount === "number") {
    return {
      disclosed: true,
      breakEven: m.breakEven,
      lossStart: m.lossStart,
      subordinated: m.subordinatedAmount,
      notice: m.notice || null,
    };
  }
  return { disclosed: false, notice: m?.notice || UNDISCLOSED_NOTICE };
}

/**
 * 화면이 그리는 꼴. 서버(또는 목업) 값을 옮겨 담기만 한다 — 수치를 만들지 않는다.
 * 판매율 공시는 실제 응답의 sales(§5.1, 승인 뒤 · 원장이 있을 때)를 옮긴다.
 * 계약에 아직 없는 칸(수시공시 · 혜택 · 보유)은 목업에서만 채워지고, 실제 응답이면 null
 * → 화면은 "공시 전"으로 보인다.
 * STAR Score(점수 · 판정 · 지표)는 투자자 앱에 싣지 않는다(D-25) — 이 꼴에 그 칸을 두지 않는다.
 */
export interface EventView {
  code: string;
  title: string;
  summary: string;
  scene: Scene;
  place: string;
  initials: string;
  phase: RecruitPhase;
  daysLeft?: number;
  raiseAmount: number;
  unitPrice: number;
  shares: number;
  /** 청산 예정(2027.09) */
  settleLabel?: string;
  /** 행사 기간(2027.08.07 ~ 08.08) */
  scheduleLabel?: string;
  disclosureLines: string[];
  principalProtected: boolean;
  risk: RiskView;
  /** notice: 서버 고지(가상 예매 데이터 · 모의 연동) — 숫자 옆에 그대로 */
  sales: {
    ticketSalesRate: number;
    sponsor: { confirmed: number; target: number };
    notice?: string;
  } | null;
  /** 정산 보고(§5.1 settlement) — 정산 뒤 서버 값 그대로. 없으면 null */
  settlement: PublicSettlement | null;
  notices: { date: string; title: string }[] | null;
  perks: string | null;
  holding: { shares: number; value: number } | null;
  /** 가상 예매처(§5.3.7). 옛 응답이면 null */
  booking: PublicBooking | null;
}

export type DataSource = "api" | "mock";

const sceneOf: Record<EventScene, Scene> = {
  FESTIVAL: "festival",
  STAGE: "stage",
  POP_UP: "popup",
};

/**
 * 상태(§1.7)를 모집 배지로: 청약 · 배정 = 모집중, 발행 뒤 = 마감, 그 전 = 오픈 예정. 표시만 바꾼다.
 * 2026-12-06 순서(승인 → 청약 · 배정 → 발행): 발행은 배정이 끝난 뒤라 마감 쪽이다.
 */
const closedStatuses: StatusCode[] = ["issued", "operating", "settled", "distributed", "closed"];
export function phaseOf(code: StatusCode): RecruitPhase {
  if (code === "subscription") return "open";
  if (closedStatuses.includes(code)) return "closed";
  return "upcoming";
}

/** 그림 자리의 이니셜(실제 로고를 쓰지 않는다): WAVE-27 → W27 */
export function initialsOf(code: string): string {
  const [head = "", ...rest] = code.split("-");
  return `${head.slice(0, 1)}${rest.join("")}`.slice(0, 4) || code.slice(0, 3);
}

/** "2027-09-22" → "2027.09" */
function monthLabel(date: string | undefined): string | undefined {
  const m = date && /^(\d{4})-(\d{2})/.exec(date);
  return m ? `${m[1]}.${m[2]}` : undefined;
}

/** "2027-08-07" ~ "2027-08-08" → "2027.08.07 ~ 08.08" */
function scheduleLabel(start: string | undefined, end: string | undefined): string | undefined {
  if (!start) return undefined;
  const s = start.replaceAll("-", ".");
  if (!end || end === start) return s;
  const e = end.slice(0, 4) === start.slice(0, 4) ? end.slice(5) : end;
  return `${s} ~ ${e.replaceAll("-", ".")}`;
}

export function toEventView(e: PublicEvent, extras: MockExtras | null): EventView {
  const settle = monthLabel(e.liquidationOn);
  const schedule = scheduleLabel(e.startsOn, e.endsOn);
  return {
    code: e.code,
    title: e.name,
    summary: e.summary,
    scene: sceneOf[e.scene],
    place: e.venueName,
    initials: initialsOf(e.code),
    phase: phaseOf(e.status.code),
    ...(extras?.daysLeft !== undefined ? { daysLeft: extras.daysLeft } : {}),
    raiseAmount: e.offering.amount,
    unitPrice: e.offering.unitPrice,
    shares: e.offering.units,
    ...(settle ? { settleLabel: settle } : {}),
    ...(schedule ? { scheduleLabel: schedule } : {}),
    disclosureLines: e.disclosure.lines,
    principalProtected: e.disclosure.principalProtected,
    risk: toRiskView(e.metrics),
    // 실제 응답의 판매율은 sales.sellThrough(§5.1) — 목업(extras)은 공개 주소가 없을 때만
    sales: e.sales
      ? {
          ticketSalesRate: e.sales.sellThrough.pct,
          sponsor: e.sales.sponsor,
          notice: e.sales.notice,
        }
      : (extras?.sales ?? null),
    settlement: e.settlement ?? null,
    notices: extras?.notices ?? null,
    perks: extras?.perks ?? null,
    holding: extras?.holding ?? null,
    booking: e.booking ?? null,
  };
}
