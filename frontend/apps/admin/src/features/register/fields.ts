import type { EventScene, ScoreInput } from "../../api/types";

/** 폼이 다루는 입력 칸(§4.1) — v7 input.festival 은 빠진다 */
export type FormKey = Exclude<keyof ScoreInput, "festival">;

/*
 * 채점 입력 칸(docs/api.md §4.1) — 이름 · 단위 · 묶음을 계약 표 그대로 옮겼다.
 * 화면은 값의 꼴(숫자인가)만 본다. 범위 · 조건 검사는 서버(422 VALIDATION_FAILED)가 하고, 그 문장을 칸 옆에 보인다.
 */

export type FieldKind = "won" | "count" | "bp" | "int" | "bool" | "enum";

export interface FieldDef {
  key: FormKey;
  label: string;
  kind: FieldKind;
  /** 입력 뒤 단위 글자 */
  unit?: string;
  hint?: string;
  options?: { value: string; label: string }[];
}

export interface FieldGroup {
  title: string;
  fields: FieldDef[];
}

const partyOptions = [
  { value: "confirmed", label: "확정" },
  { value: "negotiating", label: "협의 중" },
  { value: "none", label: "없음" },
];

export const fieldGroups: FieldGroup[] = [
  {
    title: "사업 · 매출",
    fields: [
      { key: "projectCost", label: "사업비", kind: "won", unit: "원" },
      { key: "ticketCapacity", label: "판매 가능 티켓", kind: "count", unit: "장" },
      { key: "ticketPrice", label: "티켓 평균 단가", kind: "won", unit: "원" },
      { key: "sponsorRevenue", label: "협찬 매출 총액(선입금 포함)", kind: "won", unit: "원" },
      { key: "fnbMdRevenue", label: "F&B · MD 매출", kind: "won", unit: "원" },
      { key: "baseSellThroughBp", label: "기본 판매율 가정", kind: "bp", unit: "%" },
      {
        key: "prevYearSellThroughBp",
        label: "전년 동급 행사 판매율",
        kind: "bp",
        unit: "%",
        hint: "실적이 없으면 0",
      },
    ],
  },
  {
    title: "조달 · 구조",
    fields: [
      { key: "unitPrice", label: "1주 가격", kind: "won", unit: "원" },
      { key: "units", label: "모집 주수", kind: "count", unit: "주" },
      { key: "subordinatedAmount", label: "발행인 후순위 자기투자", kind: "won", unit: "원" },
      {
        key: "sponsorPrepayAmount",
        label: "협찬 선입금",
        kind: "won",
        unit: "원",
        hint: "협찬 매출 총액 이하",
      },
      { key: "investorProfitShareBp", label: "이익 중 투자자 몫", kind: "bp", unit: "%" },
      { key: "termMonths", label: "발행부터 청산까지", kind: "int", unit: "개월", hint: "1~120" },
      { key: "sponsorPrepayConfirmed", label: "협찬 선입금 확정(끄면 LOI)", kind: "bool" },
      { key: "rainInsurance", label: "우천 · 취소 보험", kind: "bool" },
      { key: "milestoneDrawdown", label: "신탁 보관 + 마일스톤별 사업비 인출", kind: "bool" },
      { key: "thirdPartyCustody", label: "청약금 · 매출금 제3자(신탁) 보관", kind: "bool" },
      { key: "principalFirst", label: "투자자 원금 우선 회수 순서 명시", kind: "bool" },
      { key: "salesDataLinked", label: "예매처 · PG 매출 연동 공시", kind: "bool" },
      { key: "settlementProcedure", label: "정산 · 분배 · 소각 절차 명시", kind: "bool" },
      { key: "refundOnUndersubscription", label: "모집 미달 시 전액 반환", kind: "bool" },
    ],
  },
  {
    title: "위험 · 거래상대방",
    fields: [
      {
        key: "venue",
        label: "실내 · 야외",
        kind: "enum",
        options: [
          { value: "outdoor", label: "야외" },
          { value: "indoor", label: "실내" },
        ],
      },
      { key: "eventDays", label: "행사 일수", kind: "int", unit: "일" },
      { key: "issuerPriorEditions", label: "발행인 동급 행사 개최 실적", kind: "int", unit: "회" },
      {
        key: "sponsorTier",
        label: "협찬사 구분",
        kind: "enum",
        options: [
          { value: "listed_or_public", label: "상장사 · 공공기관" },
          { value: "general", label: "일반" },
          { value: "none", label: "없음" },
        ],
      },
      { key: "brokerStatus", label: "증권사(계좌관리기관)", kind: "enum", options: partyOptions },
      { key: "trusteeStatus", label: "신탁(청약금 보관)", kind: "enum", options: partyOptions },
      {
        key: "headlinerConfirmed",
        label: "핵심 콘텐츠(헤드라이너 · 입점 브랜드) 확정",
        kind: "bool",
      },
      { key: "artistContractSigned", label: "출연 · 입점 계약 체결", kind: "bool" },
      { key: "venueContractSigned", label: "대관(장소) 계약 체결", kind: "bool" },
    ],
  },
  {
    title: "규제 · 공시",
    fields: [
      { key: "conflictDisclosed", label: "이해상충 · 발행인 후순위 투자 기재", kind: "bool" },
      { key: "perksSeparated", label: "투자자 혜택을 증권과 분리", kind: "bool" },
      { key: "referralTicketOnly", label: "공유 보상은 예매 · 방문에만", kind: "bool" },
      {
        key: "riskDisclosureWritten",
        label: "원금 비보장 · 손실 시작 판매율 위험 고지",
        kind: "bool",
      },
    ],
  },
  {
    title: "시장 · 확장",
    fields: [
      { key: "recurring", label: "정례 개최", kind: "bool" },
      { key: "localTourismLinked", label: "부산 관광 · 지역 연계", kind: "bool" },
    ],
  },
];

export const allFields: FieldDef[] = fieldGroups.flatMap((g) => g.fields);

export const sceneOptions: { value: EventScene; label: string }[] = [
  { value: "FESTIVAL", label: "FESTIVAL" },
  { value: "STAGE", label: "STAGE" },
  { value: "POP_UP", label: "POP-UP" },
];

/* ---------- 폼 값(화면 상태) ↔ 계약 값 ---------- */

/** 숫자 칸은 적는 중인 글자 그대로, 켜기 · 고르기 칸은 값 그대로 */
/** 폼 칸(§4.1). v7 축제 가정값(input.festival)은 폼 칸이 아니다 — 저장할 때 받은 값을 그대로 돌려보낸다 */
export type InputDraft = Record<FormKey, string | boolean>;

/** bp 는 % 로 적는다(8500 → "85"). 단위 바꿈일 뿐 계산이 아니다 */
export function toDraft(input: ScoreInput): InputDraft {
  const out = {} as InputDraft;
  for (const f of allFields) {
    const v = input[f.key];
    if (f.kind === "bool") out[f.key] = Boolean(v);
    else if (f.kind === "enum") out[f.key] = String(v);
    else if (f.kind === "bp") out[f.key] = String(Number(v) / 100);
    else out[f.key] = String(v);
  }
  return out;
}

/** 새 행사의 빈 폼 — 숫자는 비우고, 고르기 칸은 첫 값, 켜기 칸은 끔 */
export function emptyDraft(): InputDraft {
  const out = {} as InputDraft;
  for (const f of allFields) {
    if (f.kind === "bool") out[f.key] = false;
    else if (f.kind === "enum") out[f.key] = f.options?.[0]?.value ?? "";
    else out[f.key] = "";
  }
  return out;
}

/** 쉼표 · 띄어쓰기를 빼고 읽는다 */
function readNumber(text: string): number | null {
  const t = text.replace(/[,\s]/g, "");
  if (t === "" || !/^-?\d+(\.\d+)?$/.test(t)) return null;
  return Number(t);
}

/** 적은 글자를 계약 값으로. 숫자가 아닌 칸은 errors 에 담는다(범위 검사는 서버) */
export function fromDraft(draft: InputDraft): {
  input: ScoreInput | null;
  errors: Partial<Record<FormKey, string>>;
} {
  const errors: Partial<Record<FormKey, string>> = {};
  const out: Record<string, number | string | boolean> = {};
  for (const f of allFields) {
    const v = draft[f.key];
    if (f.kind === "bool" || f.kind === "enum") {
      out[f.key] = v;
      continue;
    }
    const n = readNumber(String(v));
    if (n === null) {
      errors[f.key] = `${f.label}을(를) 숫자로 적어 주세요(없으면 0).`;
      continue;
    }
    if (f.kind === "bp") {
      // % 를 bp 정수로(85.3 → 8530). 소수 둘째 자리까지 받는다
      out[f.key] = Math.round(n * 100);
    } else if (!Number.isInteger(n)) {
      errors[f.key] = `${f.label}은(는) 소수 없이 정수로 적어 주세요.`;
    } else {
      out[f.key] = n;
    }
  }
  if (Object.keys(errors).length > 0) return { input: null, errors };
  return { input: out as unknown as ScoreInput, errors };
}

/** 422 의 field("input.projectCost" · "projectCost" · "code")를 폼 칸 이름으로 */
export function fieldKeyOf(field: string): string {
  return field.startsWith("input.") ? field.slice("input.".length) : field;
}

/** 바뀐 칸 수(저장 전 표시용) */
export function changedCount(a: InputDraft, b: InputDraft): number {
  return allFields.filter((f) => String(a[f.key]) !== String(b[f.key])).length;
}

/**
 * 덱 v7 축제 종목(D-36 · D-38) — 같은 입력 칸을 서버가 축제 뜻으로 쓴다(api.md §0.5).
 * 이름은 서버 "출처" 이름과 같게 둔다(정본 backend/internal/score/fields.go FestivalFieldLabels — 근거 문장 ·
 * 신고서 점검의 출처가 이 칸을 가리키도록). 서버가 이름 목록을 주지 않아 화면에 옮겨 적었다 — 바뀌면 함께 고친다.
 */
export const FESTIVAL_LABELS: Partial<Record<FormKey, string>> = {
  projectCost: "Upside 사업비(글로벌 스테이지 · 확장 존)",
  ticketCapacity: "업그레이드권 판매 가능 수량",
  ticketPrice: "업그레이드권 단가",
  sponsorRevenue: "협찬 매출(Baseline — 증권 무관)",
  fnbMdRevenue: "확장 존 F&B · MD 수익",
  baseSellThroughBp: "업그레이드권 기본 판매율",
  prevYearSellThroughBp: "전년 유료 관객 실적 기준 판매율",
  units: "관객 선순위 발행 주수",
  subordinatedAmount: "금융사 후순위 출자",
  sponsorPrepayAmount: "협찬 선입금(Baseline — 증권 무관)",
  sponsorPrepayConfirmed: "협찬 선입금 확정(Baseline — 증권 무관)",
  investorProfitShareBp: "워터폴 배분(관객 선순위 몫)",
  rainInsurance: "공연 취소보험",
  principalFirst: "관객 원금 우선 회수(워터폴 1순위)",
  salesDataLinked: "예매처 · 확장 존 POS 매출 연동 공시",
  eventDays: "축제 일수",
  headlinerConfirmed: "헤드라이너 출연 계약(D-45 수시공시)",
  issuerPriorEditions: "운영사(위탁 기획사) 동급 축제 운영 실적",
  artistContractSigned: "서브헤드라이너 · 무대 제작 계약",
  venueContractSigned: "장소 사용 · 다년 개최 협약",
  conflictDisclosed: "이해상충 3원칙 · 금융사 후순위 기재",
  riskDisclosureWritten: "원금 비보장 · 관객 손실 시작 판매율 위험 고지",
  refundOnUndersubscription: "모집 미달 시 청약금 전액 반환",
};
