import { type RecruitPhase, recruitPhaseFromCode, type Scene } from "@bustar/ui";
import type { MockExtras } from "../../api/mock/events";
import type {
  EventScene,
  PublicBooking,
  PublicEvent,
  PublicFestival,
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
  /** 서버 단계 이름(festival.phase.label — "준비 중" · "모집 중" …). 배지 글자를 이것으로 */
  phaseLabel?: string;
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
    /** v7 판매 대상 이름(업그레이드권). 없으면 티켓 */
    productLabel?: string;
    /** 마지막 갱신(서버 asOf) */
    asOf?: string | null;
  } | null;
  /** 정산 보고(§5.1 settlement) — 정산 뒤 서버 값 그대로. 없으면 null */
  settlement: PublicSettlement | null;
  notices: { date: string; title: string }[] | null;
  perks: string | null;
  holding: { shares: number; value: number } | null;
  /** 가상 예매처(§5.3.7). 옛 응답이면 null */
  booking: PublicBooking | null;
  /** 덱 v7 축제 종목(§0.4) — 예전 종목 · 옛 응답이면 null. 서버 값 그대로(계산 없음) */
  festival: PublicFestival | null;
  /** 부제(글로벌 스테이지 · 관객 선순위) — festival.subtitle */
  subtitle?: string;
  /** 모집률(가상) — festival.recruit, 청약 · 배정 상태에서만 */
  recruit?: {
    pct: number;
    label: string;
    /** "데모 시계 기준(가상)" — 남은 날 · 기간이 실제 달력이 아님을 작게 */
    clockNote?: string;
    /** 청약 기간 "2027.06.03 ~ 06.16"(서버 opensOn · closesOn) */
    period?: string;
    /** "D-12"(서버 dday) */
    dday?: string;
  };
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
export function phaseOf(code: StatusCode, openingSoon = false): RecruitPhase {
  if (openingSoon) return "upcoming";
  if (code === "subscription") return "open";
  if (closedStatuses.includes(code)) return "closed";
  return "upcoming";
}

/** 그림 자리의 이니셜(실제 로고를 쓰지 않는다): BRF-27 → B27 */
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
    // 축제 종목은 서버 단계 이름(§0.4 festival.phase)을 그대로 — 없으면 예전 상태 대응
    phase: e.festival?.phase?.code
      ? recruitPhaseFromCode(e.festival.phase.code)
      : phaseOf(e.status.code, e.festival?.openingSoon === true),
    // 배지 글: 모집 중이면 서버 badge("모집중 D-12", 데모 시계 고정값) 그대로 — 남은 날을 따로 붙이지 않는다
    ...(e.festival?.recruit?.badge
      ? { phaseLabel: e.festival.recruit.badge }
      : e.festival?.phase?.label
        ? { phaseLabel: e.festival.phase.label }
        : {}),
    ...(extras?.daysLeft !== undefined && !e.festival?.recruit?.badge
      ? { daysLeft: extras.daysLeft }
      : {}),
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
          ...(e.sales.product?.label ? { productLabel: e.sales.product.label } : {}),
          asOf: e.sales.asOf,
        }
      : (extras?.sales ?? null),
    settlement: e.settlement ?? null,
    notices: extras?.notices ?? null,
    perks: e.festival?.perks?.items.length
      ? e.festival.perks.items.join(" · ")
      : (extras?.perks ?? null),
    holding: extras?.holding ?? null,
    booking: e.booking ?? null,
    festival: e.festival ?? null,
    ...(e.festival?.subtitle ? { subtitle: e.festival.subtitle } : {}),
    ...(e.festival?.recruit
      ? {
          recruit: {
            pct: e.festival.recruit.rate.pct,
            label: e.festival.recruit.label,
            ...(e.festival.recruit.clockNote ? { clockNote: e.festival.recruit.clockNote } : {}),
            ...(e.festival.recruit.opensOn && e.festival.recruit.closesOn
              ? { period: scheduleLabel(e.festival.recruit.opensOn, e.festival.recruit.closesOn) }
              : {}),
            ...(e.festival.recruit.dday ? { dday: e.festival.recruit.dday } : {}),
          },
        }
      : {}),
  };
}

/** 행사 이미지(§0.4 media) — 경로가 없으면 null(자리 표시). 출처 문구는 서버 값, AI 생성이면 고정 문구 */
export interface EventImage {
  src: string;
  alt: string;
  credit: string;
  /** WebP 를 못 여는 웹뷰용 jpg(§0.4 media.*Fallback) — 있으면 EventCover 가 <picture> 로 */
  fallbackSrc?: string;
}

export const AI_IMAGE_CREDIT = "예시 이미지 · AI 생성";

export function imageOf(e: EventView, kind: "card" | "hero"): EventImage | null {
  const m = e.festival?.media;
  if (!m) return null;
  // 고른 그림과 짝인 대체 jpg 를 함께(카드가 없어 히어로를 쓰면 히어로의 대체)
  const pick: [string | null | undefined, string | null | undefined][] =
    kind === "card"
      ? [
          [m.card, m.cardFallback],
          [m.hero, m.heroFallback],
        ]
      : [
          [m.hero, m.heroFallback],
          [m.card, m.cardFallback],
        ];
  const [src, fallback] = pick.find(([s]) => Boolean(s)) ?? [null, null];
  if (!src) return null;
  const credit = m.aiGenerated ? AI_IMAGE_CREDIT : m.credit?.trim() || "참고 이미지";
  return {
    src,
    alt: m.alt?.trim() || `${e.title} 행사 이미지`,
    credit,
    ...(fallback ? { fallbackSrc: fallback } : {}),
  };
}

/** 예시 표시(실제 행사 이름을 빌린 종목) — 서버 문구 그대로 */
export function exampleNoticeOf(e: EventView): string | null {
  const x = e.festival?.example;
  return x?.isExample ? x.notice || "예시 · 주최 측과 협의된 상품 아님" : null;
}
