/**
 * 계약 타입 — 정본은 docs/api.md(bustar-backend). 투자자 앱은 로그인 없이 공개 읽기 주소를 쓴다(§5.1):
 *   GET /api/v1/public/events?page=&pageSize=   · GET /api/v1/public/events/{code}(대소문자 무관, 없으면 404 EVENT_NOT_FOUND)
 * `PublicEvent` 는 인증된 Event(§4.3)에서 내부 칸(input · latestScore · allowedActions · inputVersion · isSeed)을 뺀 허용 목록이다.
 * 수치는 서버가 정한다 — 화면은 받은 값을 format* 규칙으로만 적는다.
 */

/** §1.2 비율 — pct 는 서버가 반올림한 표시용 값 */
export interface Rate {
  bp: number;
  pct: number;
}

/** §1.6 규제 표시 — 화면은 지우거나 흐리게 하지 않는다 */
export interface Disclosure {
  virtualData: boolean;
  mockIntegration: boolean;
  principalProtected: boolean;
  referralReward: string;
  lines: string[];
}

/** §1.7 상태 코드 */
export type StatusCode =
  | "registered"
  | "scored"
  | "structured"
  | "filing_draft"
  | "ad_review"
  | "approved"
  | "issued"
  | "subscription"
  | "operating"
  | "settled"
  | "distributed"
  | "closed";

export type EventScene = "FESTIVAL" | "STAGE" | "POP_UP";

/** §4.8 keyFigures 의 기준선 — exists false 면 0~100% 안에 없다(note 에 까닭) */
export interface Threshold {
  exists: boolean;
  sellThrough: Rate;
  note: string;
}

/**
 * D-24 공개 투자 정보(pmo/decisions.md, 2026-12-05).
 * 12-05 실제 공개 응답과 맞췄다(api.md §5.1 글에는 아직 없다). 바뀌면 이 타입과 features/event/model.ts 의
 * toRiskView 한 곳만 맞춘다. 서버는 baseReturn · sensitivity 등도 싣지만 공개 종목 페이지는 위험 칸 셋만 그린다
 * (design.md 12.2) — 쓰지 않는 칸은 타입에 두지 않는다.
 * - 공시 여부(`disclosed`)는 서버가 종목 상태로 정한다(승인 ⑤ 뒤 true). 화면은 다시 판단 · 계산하지 않는다.
 * - 승인 전에는 숫자 칸이 비고 안내 문구(`notice`, 예: "증권신고서와 함께 공시")만 온다.
 */
export interface PublicMetrics {
  disclosed: boolean;
  /** 승인 전 "증권신고서와 함께 공시" · 승인 뒤 "승인된 증권신고서의 값입니다 · …" */
  notice?: string;
  /** 공시 전 까닭(예: before_approval) */
  reason?: string;
  asOf?: string;
  breakEven?: Threshold | null;
  lossStart?: Threshold | null;
  /** 발행인 후순위 자기투자(원) */
  subordinatedAmount?: number | null;
}

/** §5.1 공개 판매율(가상 판매 배치 · 모의 연동). 판매율은 서버가 원장에서 계산한 값 */
export interface PublicSales {
  virtual: boolean;
  notice: string;
  asOf: string | null;
  sellThrough: Rate;
  ticketsSold: number;
  ticketCapacity: number;
  breakEven: Threshold;
  sponsor: { confirmed: number; target: number };
}

/** §5.1 PublicEvent */
export interface PublicEvent {
  id: string;
  code: string;
  name: string;
  scene: EventScene;
  venueName: string;
  startsOn?: string;
  endsOn?: string;
  liquidationOn?: string;
  summary: string;
  status: { code: StatusCode; label: string };
  offering: { unitPrice: number; units: number; amount: number };
  /** D-24 [임시 꼴] — 없으면(옛 응답) 공시 전으로 본다. 숫자를 지어내지 않는다 */
  metrics?: PublicMetrics;
  /** §5.1 판매율 공시(2026-12-06) — 승인 뒤 · 매출 원장이 있을 때만. 없으면 null */
  sales?: PublicSales | null;
  /** §1.6 — 늘 싣는다 */
  disclosure: Disclosure;
  createdAt: string;
  updatedAt: string;
}

export interface PublicEventList {
  items: PublicEvent[];
  page: number;
  pageSize: number;
  total: number;
}
