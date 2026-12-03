/**
 * 계약 타입 — 정본은 docs/api.md(bustar-backend, 2026-12-03 판: 공통 · 인증 · M1).
 * 계약에 적힌 칸만 둔다. 응답에 있어도 계약에 없는 칸은 읽지 않는다(바뀔 수 있다).
 * 점수 · 판정 · 수익률 · 기준선 · 구간은 모두 서버 값이다. 화면은 다시 계산하지 않고 적기만 한다.
 */

/* ---------- 공통 (§1) ---------- */

/** §1.2 비율 — bp(0.01%) 와 이미 반올림한 pct. 화면은 pct 를 formatPercent 로 적기만 한다 */
export interface Rate {
  bp: number;
  pct: number;
}

/** §1.6 규제 표시 */
export interface Disclosure {
  virtualData: boolean;
  mockIntegration: boolean;
  principalProtected: boolean;
  referralReward: string;
  lines: string[];
}

/** §1.4 역할 */
export type Role = "operator" | "issuer" | "broker" | "trustee" | "investor";

export interface User {
  id: string;
  username: string;
  displayName: string;
  role: Role;
  roleLabel: string;
  kycStatus: "verified" | "none" | "n/a";
  walletLabel: string;
}

/* ---------- 인증 (§3) ---------- */

export interface LoginRequest {
  username: string;
  password: string;
}

export interface LoginResponse {
  accessToken: string;
  tokenType: "Bearer";
  expiresAt: string;
  user: User;
}

export interface MeResponse {
  user: User;
  expiresAt: string;
}

export interface DemoAccountsResponse {
  demo: boolean;
  accounts: User[];
}

/* ---------- 종목 상태 (§1.7) ---------- */

/** 순서가 곧 상태 전이 순서다(§1.7 표) */
export const STATUS_ORDER = [
  "registered",
  "scored",
  "structured",
  "filing_draft",
  "ad_review",
  "approved",
  "issued",
  "subscription",
  "operating",
  "settled",
  "distributed",
  "closed",
] as const;

export type StatusCode = (typeof STATUS_ORDER)[number];

export interface EventStatus {
  code: StatusCode;
  label: string;
}

export type EventAction =
  | "update_input"
  | "score"
  | "structure"
  | "draft_filing"
  | "submit_ads"
  | "approve"
  | "issue"
  | "open_subscribe"
  | "start_ops"
  | "settle"
  | "distribute"
  | "close";

/* ---------- 채점 입력 (§4.1) ---------- */

export type Venue = "indoor" | "outdoor";
export type SponsorTier = "listed_or_public" | "general" | "none";
export type PartyStatus = "confirmed" | "negotiating" | "none";

export interface ScoreInput {
  // 사업 · 매출
  projectCost: number;
  ticketCapacity: number;
  ticketPrice: number;
  sponsorRevenue: number;
  fnbMdRevenue: number;
  baseSellThroughBp: number;
  prevYearSellThroughBp: number;
  // 조달 · 구조
  unitPrice: number;
  units: number;
  subordinatedAmount: number;
  sponsorPrepayAmount: number;
  sponsorPrepayConfirmed: boolean;
  investorProfitShareBp: number;
  rainInsurance: boolean;
  milestoneDrawdown: boolean;
  thirdPartyCustody: boolean;
  principalFirst: boolean;
  salesDataLinked: boolean;
  termMonths: number;
  settlementProcedure: boolean;
  refundOnUndersubscription: boolean;
  // 위험 · 거래상대방
  venue: Venue;
  eventDays: number;
  headlinerConfirmed: boolean;
  issuerPriorEditions: number;
  artistContractSigned: boolean;
  venueContractSigned: boolean;
  sponsorTier: SponsorTier;
  brokerStatus: PartyStatus;
  trusteeStatus: PartyStatus;
  // 규제 · 공시
  conflictDisclosed: boolean;
  perksSeparated: boolean;
  referralTicketOnly: boolean;
  riskDisclosureWritten: boolean;
  // 시장 · 확장
  recurring: boolean;
  localTourismLinked: boolean;
}

/* ---------- 종목 (§4.3) ---------- */

export type EventScene = "FESTIVAL" | "STAGE" | "POP_UP";

export interface LatestScore {
  kind: "base" | "structured";
  total: number;
  /** 판정 코드(proceed · conditional · restructure · hold) */
  verdict: string;
  inputVersion: number;
  /** true 면 채점 뒤 입력이 바뀌었다 — 다시 채점해야 한다 */
  stale: boolean;
  createdAt: string;
}

export interface Offering {
  unitPrice: number;
  units: number;
  amount: number;
}

export interface Event {
  id: string;
  code: string;
  name: string;
  scene: EventScene;
  venueName: string;
  startsOn?: string;
  endsOn?: string;
  liquidationOn?: string;
  summary: string;
  status: EventStatus;
  allowedActions: EventAction[];
  inputVersion: number;
  isSeed: boolean;
  offering: Offering;
  latestScore: LatestScore | null;
  /** 상세 · 등록 · 입력 수정 응답에만 */
  input?: ScoreInput;
  disclosure: Disclosure;
  createdAt: string;
  updatedAt: string;
}

export interface EventList {
  items: Event[];
  page: number;
  pageSize: number;
  total: number;
}

/** §4.5 행사 등록 요청 */
export interface CreateEventRequest {
  code: string;
  name: string;
  scene: EventScene;
  venueName: string;
  startsOn?: string;
  endsOn?: string;
  liquidationOn?: string;
  summary: string;
  input: ScoreInput;
}

/** 채점 · 보강 · 시뮬 응답에 실리는 종목 요약(§4.8 event) */
export interface EventRef {
  id: string;
  code: string;
  status: EventStatus;
  inputVersion: number;
  allowedActions: EventAction[];
}

/* ---------- 채점 (§4.2 · §4.8) ---------- */

export interface Verdict {
  code: "proceed" | "conditional" | "restructure" | "hold";
  label: string;
  shortLabel: string;
  guidance: string;
}

export interface ScoreItem {
  key: string;
  label: string;
  points: number;
  maxPoints: number;
  detail: string;
}

export interface ScoreIndicator {
  key: string;
  name: string;
  group: string;
  score: number;
  max: number;
  /** 만점의 50% 미만(서버 판단) */
  weak: boolean;
  /** 규칙 기반 근거 — 합 = 지표 점수 */
  items: ScoreItem[];
}

export interface ScoreGroup {
  key: string;
  name: string;
  score: number;
  max: number;
  indicators: ScoreIndicator[];
}

/** 기준선 — exists false 면 0~100% 안에 없다(note 에 까닭) */
export interface Threshold {
  exists: boolean;
  sellThrough: Rate;
  note: string;
}

export interface KeyFigures {
  baseSellThrough: Rate;
  baseReturn: Rate;
  breakEven: Threshold;
  /** 이 판매율 미만에서 원금 손실 */
  lossStart: Threshold;
}

export interface ScoreResult {
  rulesVersion: string;
  total: number;
  max: number;
  verdict: Verdict;
  bands: number[];
  groups: ScoreGroup[];
  keyFigures: KeyFigures;
}

/** §4.10 · §4.11 보강 토글(빠진 칸은 저장된 입력값, 본문이 비면 덱 기본 보강) */
export interface Reinforcement {
  subordinatedAmount?: number;
  rainInsurance?: boolean;
  sponsorPrepayConfirmed?: boolean;
}

export interface ScoreRun {
  id: string;
  eventId: string;
  kind: "base" | "structured";
  inputVersion: number;
  inputHash: string;
  stale: boolean;
  createdBy: string;
  createdAt: string;
  /** 구조 설계(§4.11) 기록에만 */
  reinforcement?: Reinforcement;
}

export interface ScoreResponse {
  event: EventRef;
  run: ScoreRun;
  result: ScoreResult;
  source: "rules";
  disclosure: Disclosure;
}

export interface ScoreDelta {
  key: string;
  name: string;
  before: number;
  after: number;
  delta: number;
}

export interface ReinforceResponse {
  event: EventRef;
  comparison: {
    applied: Reinforcement;
    before: ScoreResult;
    after: ScoreResult;
    totalDelta: number;
    /** 바뀐 지표만 */
    deltas: ScoreDelta[];
  };
  source: "rules";
  disclosure: Disclosure;
}

/* ---------- 판매율 시뮬레이션 (§4.12) ---------- */

export type SimMarker = "base" | "breakEven" | "lossStart";
export type SimZone = "profit" | "absorbed" | "loss";

export interface SimRow {
  sellThrough: Rate;
  ticketsSold: number;
  ticketRevenue: number;
  sponsorRevenue: number;
  fnbMdRevenue: number;
  totalRevenue: number;
  projectCost: number;
  operatingProfit: number;
  subordinatedAbsorbed: number;
  investorProfit: number;
  investorPayout: number;
  investorReturn: Rate;
  zone: SimZone;
  markers: SimMarker[];
}

export interface Simulation {
  offering: number;
  subordinated: number;
  sponsorPrepay: number;
  fundingTotal: number;
  projectCost: number;
  fundingGap: number;
  investorProfitShare: Rate;
  baseSellThrough: Rate;
  breakEven: Threshold;
  lossStart: Threshold;
  base: SimRow;
  /** 100 · 기본 · 60 · 30%(내림차순) */
  sensitivity: SimRow[];
  stepBp: number;
  /** 오름차순, 기준선 행이 끼어 있다 */
  rows: SimRow[];
  assumptions: string[];
}

export interface SimulationResponse {
  event: EventRef;
  inputVersion: number;
  simulation: Simulation;
  disclosure: Disclosure;
}

/* ---------- 데모 리셋 (§7) ---------- */

export interface DemoResetResponse {
  ok: boolean;
  events: string[];
  chainReset: boolean;
  note: string;
}
