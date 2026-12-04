import type { RecruitPhase, Scene } from "@bustar/ui";
import type { MockExtras } from "../../api/mock/events";
import type { EventScene, PublicEvent, Rate, StatusCode } from "../../api/types";

/**
 * 화면이 그리는 꼴. 서버(또는 목업) 값을 옮겨 담기만 한다 — 수치를 만들지 않는다.
 * 계약에 아직 없는 칸(위험 기준선 · 판매율 공시 · 수시공시 · 혜택 · 보유)은 목업에서만 채워지고, 실제 응답이면 null
 * → 화면은 "공시 전"으로 보인다.
 */
export interface EventView {
  code: string;
  title: string;
  summary: string;
  scene: Scene;
  place: string;
  initials: string;
  phase: RecruitPhase;
  statusLabel: string;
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
  risk: { breakEven: Rate; lossStart: Rate; subordinated: number } | null;
  sales: { ticketSalesRate: number; sponsor: { confirmed: number; target: number } } | null;
  notices: { date: string; title: string }[] | null;
  perks: string | null;
  holding: { shares: number; value: number } | null;
}

export type DataSource = "api" | "mock";

const sceneOf: Record<EventScene, Scene> = {
  FESTIVAL: "festival",
  STAGE: "stage",
  POP_UP: "popup",
};

/** 상태(§1.7)를 모집 배지로: 청약 · 배정 = 모집중, 운영 뒤 = 마감, 그 전 = 오픈 예정. 표시만 바꾼다 */
const closedStatuses: StatusCode[] = ["operating", "settled", "distributed", "closed"];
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
    statusLabel: e.status.label,
    ...(extras?.daysLeft !== undefined ? { daysLeft: extras.daysLeft } : {}),
    raiseAmount: e.offering.amount,
    unitPrice: e.offering.unitPrice,
    shares: e.offering.units,
    ...(settle ? { settleLabel: settle } : {}),
    ...(schedule ? { scheduleLabel: schedule } : {}),
    disclosureLines: e.disclosure.lines,
    principalProtected: e.disclosure.principalProtected,
    risk: extras?.risk ?? null,
    sales: extras?.sales ?? null,
    notices: extras?.notices ?? null,
    perks: extras?.perks ?? null,
    holding: extras?.holding ?? null,
  };
}
