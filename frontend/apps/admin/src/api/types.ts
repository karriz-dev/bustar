/**
 * 계약 타입 — 정본은 docs/api.md(bustar-backend). 2026-12-06 판: 공통 · 인증 · M1 · §5.1 metrics · §5.2 승인 · §5.4 체인 · §6 · §7.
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
  /** pending(확인 대기) · revoked(철회됨)는 2026-12-06 더함 */
  kycStatus: KycCode | "n/a";
  walletLabel: string;
  /** 2026-12-06 더함(§1.4) — 옛 응답에는 없을 수 있다 */
  authProvider?: "password" | "google";
  email?: string;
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
  // 2026-12-06 바뀜(api.md §1.7): 승인 → 청약 · 배정 → 발행 → 운영("배정 후 발행", concept.md D-60)
  "subscription",
  "issued",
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
  | "close"
  // D-49(api.md §0.15.5) — 상태를 바꾸지 않는 Maker/Checker 단계. 역할은 따로 거른다(lib/permissions.ts)
  | "allocation_request"
  | "allocation_approve"
  | "drawdown_request"
  | "drawdown_approve"
  | "settlement_request";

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
  /** §0.5(v7) 축제 종목의 덱 11장 가정값 — 있으면 서버가 예전 칸 일부를 덮어쓴다 */
  festival?: FestivalInput | null;
}

/** §0.5 input.festival — 원 · bp · 명 단위 */
export interface FestivalInput {
  headlinerFee: number;
  headlinerCount: number;
  subHeadlinerFee: number;
  subHeadlinerCount: number;
  upgradePrice: number;
  dailyCapacity: number;
  days: number;
  seniorAmount: number;
  seniorTargetBp: number;
  juniorTargetBp: number;
  cityFundBp: number;
  royaltyBp: number;
  fnbSpendPerHead: number;
  fnbCommissionBp: number;
  mdSpendPerHead: number;
  mdMarginBp: number;
  travelRiderBp: number;
  insuranceBp: number;
  stageCost: number;
  zoneOpsCost: number;
  marketingCost: number;
  issuanceCost: number;
  platformFeeBp: number;
  operatorShareBp: number;
  operatorCap: number;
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
  /** §0.4(v7) 축제 종목만 객체 — 예전 종목 · 옛 응답은 null/없음 */
  festival?: Festival | null;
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

/* ---------- 덱 v7 축제 종목 꼴(§0.4 Event.festival) ---------- */

export interface FestivalLayer {
  label: string;
  summary: string;
  what: string[];
  fundedBy: string[];
  revenue?: string[];
  note?: string;
}

export interface FestivalTranche {
  key: "senior" | "junior" | (string & {});
  label: string;
  holder: string;
  amount: number;
  share: Rate;
  unitPrice: number | null;
  units: number | null;
  targetReturn: Rate;
  rank: number;
  absorbsLossFirst: boolean;
  onChain: boolean;
  record: string;
  note: string;
}

export interface FestivalNextRound {
  code: string;
  label: string;
  eligibility: string;
  displayOnly: boolean;
  note?: string;
}

export interface Festival {
  model: string;
  shortName?: string;
  area?: string;
  subtitle?: string;
  example?: { isExample: boolean; notice: string; realEventName?: string } | null;
  media?: {
    card?: string | null;
    hero?: string | null;
    cardFallback?: string | null;
    heroFallback?: string | null;
    alt?: string;
    credit?: string;
    aiGenerated?: boolean;
    past?: {
      label: string;
      src: string;
      fallback?: string | null;
      alt: string;
      caption: string;
      credit: string;
      aiGenerated: boolean;
    } | null;
  } | null;
  openingSoon?: boolean;
  /** §0.4 단계 이름(서버가 상태로 정함) — opening_soon · preparing · subscription_soon · recruiting · operating · settled · closed */
  phase?: CodeLabel | null;
  /** 콘솔 역할은 늘 disclosed true(승인 전 공개 응답만 숫자를 지운다) */
  investmentInfo?: { disclosed: boolean; notice: string } | null;
  intro?: string;
  cardLine?: string;
  zone?: {
    label: string;
    parts: { key: string; label: string; items: string[]; rule: string }[];
    note?: string;
  } | null;
  riskCases?: { key: string; title: string; kind: string; source: string; text: string }[];
  baseline?: FestivalLayer | null;
  upside?: FestivalLayer | null;
  capex?: number;
  tranches?: FestivalTranche[];
  upgradePass?: {
    name: string;
    price: number;
    vatIncluded: boolean;
    days: number;
    dailyCapacity: number;
    maxTickets: number;
    includes?: string;
    baseTicketNote?: string;
  } | null;
  revenueSources?: { key: string; label: string }[];
  deductions?: string[];
  waterfall?: { no: number; key: string; label: string; detail: string }[];
  schedule?: { key: string; dday: string; date: string; label: string; kind: string }[];
  perks?: { outsideSecurity: boolean; items: string[]; note: string } | null;
  publicSupport?: { label: string; items: string[]; note: string } | null;
  nextRound?: FestivalNextRound | null;
  recruit?: { rate: Rate; virtual: boolean; label: string } | null;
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
  /** v7 축제 종목은 관객 선순위 수익률 */
  baseReturn: Rate;
  breakEven: Threshold;
  /** 이 판매율 미만에서 원금 손실(v7: 관객 원금 손실 시작) */
  lossStart: Threshold;
  /** §0.6(v7) — 예전 종목은 null/없음 */
  juniorReturn?: Rate | null;
  cityReturn?: number | null;
  businessProfit?: number | null;
  capex?: number | null;
  senior?: number | null;
  junior?: number | null;
}

/** §0.6 발행 게이트 — 손익분기 ≤ 80% 일 때만 발행 */
export interface IssueGate {
  passed: boolean;
  code: "issue" | "no_issue" | (string & {});
  label: string;
  breakEven: Threshold;
  limit: Rate;
  rule: string;
  reason: string;
}

export interface ScoreResult {
  rulesVersion: string;
  total: number;
  max: number;
  verdict: Verdict;
  bands: number[];
  groups: ScoreGroup[];
  keyFigures: KeyFigures;
  /** §0.6(v7) 모든 채점 결과에 — 옛 응답에는 없을 수 있다 */
  gate?: IssueGate | null;
  /** §0.6 festival_v7 · legacy */
  model?: string;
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
    /** §0.6(v7) 프리셋 비교면 그 코드 */
    preset?: string;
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
  /** v7: "current"(at 쿼리 행)도 온다 */
  markers: (SimMarker | "current" | (string & {}))[];
  /** §0.7(v7) 축제 종목만 — 예전 종목 null */
  festival?: SimRowFestival | null;
}

/** §0.7 Row.festival — 원 단위 정수, 서버 계산 */
export interface SimRowFestival {
  upgradeSold: number;
  grossSales: number;
  vat: number;
  netSales: number;
  platformFee: number;
  royalty: number;
  fnbIncome: number;
  mdIncome: number;
  recoveryPool: number;
  capex: number;
  businessProfit: number;
  waterfall: {
    seniorPrincipal: number;
    juniorPrincipal: number;
    operatorBonus: number;
    seniorTarget: number;
    juniorTarget: number;
    cityFund: number;
    seniorExcess: number;
    juniorExcess: number;
    unrecovered: number;
  };
  senior: {
    principal: number;
    payout: number;
    profit: number;
    return: Rate;
    perUnitPayout: number;
  };
  junior: { principal: number; payout: number; profit: number; return: Rate };
  operator: { bonus: number };
  city: { royalty: number; fund: number; total: number };
}

export type PresetCode = "base" | "conservative" | "optimistic";

/** §0.7 simulation.festival.presets[] — 점수 없는 요약 */
export interface PresetSummary {
  code: PresetCode | (string & {});
  label: string;
  breakEven: Threshold;
  lossStart: Threshold;
  gate: IssueGate;
  capex: number;
}

/** §0.7 simulation.festival */
export interface SimulationFestival {
  model: string;
  preset: { code: string; label: string } | null;
  costs: { key: string; label: string; amount: number }[];
  capex: number;
  senior: number;
  junior: number;
  seniorUnits: number;
  unitPrice: number;
  upgradePrice: number;
  maxTickets: number;
  terms: {
    seniorTarget: Rate;
    juniorTarget: Rate;
    cityFund: Rate;
    royalty: Rate;
    platformFee: Rate;
    operatorShare: Rate;
    operatorCap: number;
  };
  gate: IssueGate;
  presets: PresetSummary[];
  waterfallOrder: string;
  notes: string[];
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
  /** §0.7(v7) 축제 종목만 */
  festival?: SimulationFestival | null;
}

/** §0.6 GET /events/{id}/presets 한 줄 */
export interface PresetDetail extends PresetSummary {
  description: string;
  overrides: Partial<FestivalInput>;
  senior: number;
  junior: number;
  score: { total: number; verdict: Verdict };
  base: SimRow;
}

export interface PresetsResponse {
  event: EventRef;
  current: PresetCode | "custom" | (string & {});
  presets: PresetDetail[];
  source: "rules";
  disclosure: Disclosure;
}

export interface SimulationResponse {
  event: EventRef;
  inputVersion: number;
  simulation: Simulation;
  disclosure: Disclosure;
}

/* ---------- 데모 리셋 (§7) ---------- */

/**
 * §7 · §0.14 preset — default: BRF-27 등록 · BIFF-27 오픈 예정 · scored: BRF-27 채점(기본 프리셋) · approved: BRF-27 승인
 * · subscription: 승인 + 청약 열림 + 시드 청약(투자자 A 65주), 배정 요청 전
 */
export type DemoPreset = "default" | "scored" | "approved" | "subscription";

export interface DemoResetResponse {
  ok: boolean;
  preset?: string;
  events: string[];
  statuses?: EventStatus[];
  chainReset: boolean;
  note: string;
}

/* ---------- STAR Agent 공통 (§6.1) ---------- */

/** live = 이번에 Claude 를 불렀다 · cache = 같은 입력의 이전 응답 · fallback = 규칙 기반 대체 응답 */
export type AgentSource = "live" | "cache" | "fallback";

export interface AgentInfo {
  source: AgentSource;
  /** fallback 일 때만: unconfigured · cache_only · limit_user · limit_global · timeout · upstream_error · invalid_output · refusal · not_generated · issuer_original · seed(데모 리셋 시드) */
  fallbackReason: string;
  task: string;
  /** 쓴 모델. fallback 이면 "rules" */
  model: string;
  promptVersion: string;
  generatedAt: string;
  latencyMs: number;
  usage: { inputTokens: number; outputTokens: number };
}

/** 근거 · 문단의 출처 — field 는 §4.1 입력 칸 이름 */
export interface FieldSource {
  field: string;
  label: string;
}

/* ---------- T07 지표별 근거 문장 (§6.4 초안 — 12-05 실제 응답과 맞춤, api.md 글은 아직 초안) ---------- */

export interface EvidenceSentence {
  text: string;
  sources: FieldSource[];
  /** 문장을 쓴 쪽(예: rules · llm) */
  origin?: string;
}

export interface EvidenceIndicator {
  key: string;
  name: string;
  /** 채점 기록 그대로 — 근거 문장이 점수를 바꾸지 않는다 */
  score: number;
  max: number;
  sentences: EvidenceSentence[];
}

export interface EvidenceResponse {
  event: EventRef;
  runId: string;
  kind?: string;
  inputVersion: number;
  total: number;
  indicators: EvidenceIndicator[];
  agent: AgentInfo;
  disclosure: Disclosure;
}

/* ---------- T08 증권신고서 목차 · 누락 점검 (§6.5 초안 — 12-05 실제 응답과 맞춤, api.md 글은 아직 초안) ---------- */

/** done 작성완료 · check 확인필요 · evidence 근거첨부 · missing 누락 (R2.1) */
export type FilingSectionCode = "done" | "check" | "evidence" | "missing";

export interface FilingSection {
  key: string;
  no: number;
  title: string;
  status: { code: FilingSectionCode; label: string };
  /** 항목별 초안 문단(LLM 또는 대체 응답). 누락이면 비어 있다 */
  paragraphs: string[];
  sources: FieldSource[];
  /** 문단을 쓴 쪽(예: llm · rules) */
  origin?: string;
}

export interface FilingCheck {
  key: string;
  label: string;
  ok: boolean;
  severity: string;
  message: string;
  /** 고치는 자리(예: facts.conflictDisclosed). 통과면 null */
  fix?: { field: string } | null;
  /** 관련 목차 항목 key */
  section?: string;
}

/** S3 기재 사항 — 점수 입력이 아니다(§4.11). 신고서 판에만 저장되고 점검표에만 반영된다 */
export interface FilingFacts {
  conflictDisclosed?: boolean;
}

/** §6.5(2026-12-06) 정정 diff 가 비교하는 기재 사항 줄 */
export interface FilingStatement {
  key: string;
  section: string;
  label: string;
  text: string;
  value: Rate | null;
  source: { field: string; label: string; from: "scoreRun" | "facts" | "issuer" | string };
}

export interface Filing {
  version: number;
  /** draft = STAR Agent 초안 · issuer_original = 발행인(SPC) 원안(LLM 없음, 규칙 문단) */
  kind?: "draft" | "issuer_original" | string;
  kindLabel?: string;
  statements?: FilingStatement[];
  /** 이 판이 쓴 채점 기록 */
  scoreRunId?: string;
  createdAt: string;
  /** 만든 사용자 id(이름은 아직 응답에 없다) */
  createdBy: string;
  facts: FilingFacts;
  sections: FilingSection[];
  checks: FilingCheck[];
  summary: {
    sections: number;
    done: number;
    check: number;
    evidence: number;
    missing: number;
    failedChecks?: number;
  };
  /** §0.12(v7 · D-38) 가상 발행인 · 재무제표 부록 — 예전 종목 null */
  annex?: FilingAnnex | null;
}

/** §0.12 annex 표 칸 값 — type 에 따라 text 문자열 · won/count 정수 · rate Rate · date 문자열 */
export type AnnexCell = string | number | Rate | null;

export interface AnnexColumn {
  key: string;
  label: string;
  type: "text" | "won" | "rate" | "count" | "date" | (string & {});
}

export interface AnnexKeyValueTable {
  key: string;
  no: string;
  title: string;
  kind: "keyValue";
  items: { label: string; value: string }[];
  notes?: string[];
}

export interface AnnexGridTable {
  key: string;
  no: string;
  title: string;
  kind: "table";
  unit?: string;
  columns: AnnexColumn[];
  rows: {
    key: string;
    cells: Record<string, AnnexCell>;
    emphasis?: boolean;
    /** 그 줄의 숫자 칸 꼴(열 type 보다 앞선다 — §0.12: upgradeSold count · seniorReturn · juniorReturn rate) */
    type?: AnnexColumn["type"];
  }[];
  notes?: string[];
}

export type AnnexTable = AnnexKeyValueTable | AnnexGridTable;

export interface FilingAnnex {
  virtual: boolean;
  notice: string;
  asOf: string;
  tables: AnnexTable[];
}

export interface FilingResponse {
  event: EventRef;
  filing: Filing;
  agent: AgentInfo;
  disclosure: Disclosure;
}

/** GET /filing/checks — 계약은 "filing.checks 와 같은 꼴의 점검표"까지만 적혀 있어 checks 만 읽는다 */
export interface FilingChecksResponse {
  checks: FilingCheck[];
}

export interface DraftFilingRequest {
  facts?: FilingFacts;
}

/* ---------- T09 정정 diff (§6.6) ---------- */

export interface FilingDiffSide {
  version: number;
  kind: string;
  kindLabel: string;
  createdAt: string;
  summary: Filing["summary"];
}

export type DiffOp = "changed" | "added" | "removed";

export interface FilingDiffChange {
  key: string;
  section: string;
  label: string;
  op: DiffOp;
  before: string | null;
  after: string | null;
  beforeValue: Rate | null;
  afterValue: Rate | null;
  source: FilingStatement["source"] | null;
}

export interface FilingDiffSection {
  key: string;
  no: number;
  title: string;
  statusBefore: { code: FilingSectionCode; label: string } | null;
  statusAfter: { code: FilingSectionCode; label: string } | null;
  changed: boolean;
  lines: { op: "same" | "removed" | "added"; text: string }[];
}

export interface FilingDiffResponse {
  event: EventRef;
  from: FilingDiffSide;
  to: FilingDiffSide;
  basis: {
    runId: string;
    kind: string;
    baseSellThrough: Rate;
    prevYearSellThrough: Rate;
    breakEven: Threshold;
    lossStart: Threshold;
  };
  changes: FilingDiffChange[];
  sections: FilingDiffSection[];
  summary: { changed: number; added: number; removed: number; sectionsChanged: number };
  disclosure: Disclosure;
}

/* ---------- 공개 종목 metrics (§5.1, D-24) ---------- */

/** §5.1 민감도 표 한 줄(§4.12 sensitivity 와 같은 값 + isBase) */
export interface MetricsSensitivityRow {
  sellThrough: Rate;
  totalRevenue: number;
  operatingProfit: number;
  investorReturn: Rate;
  zone: SimZone;
  isBase: boolean;
}

/** 승인 전: 값 칸이 아예 없다. notice 를 숫자 자리에 그대로 */
export interface MetricsWithheld {
  disclosed: false;
  notice: string;
  /** before_approval · not_available */
  reason: string;
}

/** 승인 뒤: 저장된 구조 설계 확정 채점 기록의 값 그대로 */
export interface MetricsDisclosed {
  disclosed: true;
  notice: string;
  asOf: string;
  baseSellThrough: Rate;
  baseReturn: Rate;
  breakEven: Threshold;
  lossStart: Threshold;
  subordinatedAmount: number;
  investorProfitShare: Rate;
  sensitivity: MetricsSensitivityRow[];
}

export type PublicMetrics = MetricsWithheld | MetricsDisclosed;

/** §5.1 공개 종목(허용 목록) — 백오피스는 "투자자 앱에 무엇이 공시됐나"를 보일 때만 읽는다 */
export interface PublicEvent {
  id: string;
  code: string;
  name: string;
  scene: EventScene;
  venueName: string;
  status: EventStatus;
  offering: Offering;
  metrics: PublicMetrics;
  /** 판매율 공시(§5.1 sales, 2026-12-06) — 승인 뒤 · 원장이 있을 때만 */
  sales?: PublicSales | null;
  /** 정산 보고서 공시(§5.1 settlement) — 정산 뒤에만 */
  settlement?: PublicSettlement | null;
  disclosure: Disclosure;
}

export interface PublicSales {
  virtual: boolean;
  notice: string;
  asOf: string | null;
  sellThrough: Rate;
  ticketsSold: number;
  ticketCapacity: number;
  breakEven: Threshold;
  /** §0.8(v7) 관객 원금 손실 시작 — 두 번째 기준선 */
  lossStart?: Threshold | null;
  /** §0.8(v7) 판매 대상(upgrade_pass · ticket) */
  product?: { code: string; label: string } | null;
  sponsor: { confirmed: number; target: number };
  history: { batchNo: number; label: string; at: string; sellThrough: Rate }[];
}

export interface PublicSettlement {
  revenue: { ticket: number; sponsor: number; fnbMd: number; total: number };
  projectCost: number;
  operatingProfit: number;
  investor: {
    principal: number;
    profit: number;
    payout: number;
    return: Rate;
    perUnitPayout: number;
  };
  zone: SimZone;
  createdAt: string;
  notice: string;
}

/* ---------- 광고 심사로 · 승인 (§5.2, T11) ---------- */

export interface SubmitAdsResponse {
  event: EventRef;
  filing: { version: number; summary: Filing["summary"] };
  disclosure: Disclosure;
}

export interface Approval {
  filingVersion: number;
  /** 사용자 id — 화면에 그대로 보이지 않는다(이름 칸이 없다) */
  makerId: string;
  checkerId: string;
  approvedAt: string;
}

/**
 * GET /events/{id}/approval(§5.2.1, 2026-12-06) — 승인 기록. 사람 이름 · 계정 id 없이 역할만. 승인 전이면 approval null.
 * source seed(데모 리셋 프리셋)면 maker · checker 가 null, 신고서 판이 없으면 filingVersion null.
 */
export interface ApprovalRecord {
  filingVersion: number | null;
  approvedAt: string;
  maker: RoleRef | null;
  checker: RoleRef | null;
  source: "workflow" | "seed" | (string & {});
}

export interface ApprovalRecordResponse {
  event: Event;
  approval: ApprovalRecord | null;
  disclosure: Disclosure;
}

export interface ApproveResponse {
  event: EventRef;
  approval: Approval;
  metrics: PublicMetrics;
  /** §5.5 summary 와 같은 꼴(2026-12-06) */
  ads?: PromoSummary;
  disclosure: Disclosure;
}

/* ---------- 체인 · STAR Launch (§5.4, docs/chain-api.md §3.3) ---------- */

/** 누가 거부했나 — token-2022(동결 = KYC 전) · hook(허가 목록 규칙) · distribution · 그 밖 실패 · 체인에 가지 않음 */
export type ChainErrorLayer =
  | "token-2022"
  | "hook"
  | "distribution"
  | "associated-token"
  | "system"
  | "runtime"
  | "gateway"
  | "rpc";

export interface ChainError {
  layer: ChainErrorLayer;
  code: string;
  /** 기본 한국어 문구(화면 문구의 정본은 design.md 8.5 — code 로 바꿔 쓴다) */
  message?: string;
  /** 체인 로그 그대로(영문) */
  reason?: string;
  customCode?: number;
  hookLog?: string | null;
  /** true 면 착지 전 시뮬레이션에서 거부(서명 없음) */
  preflight?: boolean;
  /** ACCOUNT_FROZEN 일 때 잠긴 쪽(chain-api §3.3) */
  frozen?: { sender: boolean; recipient: boolean };
}

export type ChainSource = "live" | "replay";

export interface ChainParty {
  label: string;
  wallet?: string;
}

/** §5.4 쓰기 응답의 chain — ok:false 여도 HTTP 200(체인 거부도 결과) */
export interface ChainResult {
  operation: string;
  ok: boolean;
  /** live = 이번에 devnet 에 씀 · replay = 대체 기록(화면에 "사전 실행") */
  source: ChainSource;
  /** 체인에 쓸 일이 없었거나 사전 시뮬레이션에서 막혔으면 빈 값 */
  signature: string | null;
  explorerUrl: string | null;
  commitment: string | null;
  slot?: number;
  mint?: string;
  error: ChainError | null;
  repeated: boolean;
  requestKey: string;
  /** replay 일 때 안내 */
  notice?: string;
  recordedAt?: string;
  /** 게이트웨이 꼴 그대로(chain-api §3.5) — 화면은 transfer 의 from · to · amount, burn 의 공급량만 읽는다 */
  detail?: {
    transfer?: { from?: ChainParty; to?: ChainParty; amount?: string | number };
    burn?: {
      supplyBefore?: string;
      supplyAfter?: string;
      totalBurned?: string;
      complete?: boolean;
      holders?: { label?: string; amount?: string; signature?: string | null }[];
    };
  };
}

export interface ChainWriteResponse {
  event: EventRef;
  chain: ChainResult;
  /** 발행 응답에만(§5.4, 2026-12-06 더함) — investor-x 계정 열기 · 동결 해제(시연 준비). replay 발행이면 null */
  prepare?: IssuePrepare | null;
  disclosure: Disclosure;
}

/** done · already(이미 열림) · failed(그 단계를 수동으로 다시) · skipped(시간 예산 부족) */
export interface IssuePrepare {
  wallet: string;
  status: { code: "done" | "already" | "failed" | "skipped"; label: string };
  note?: string;
  chain: ChainResult | null;
}

/** POST /events/{id}/issue 본문(선택) */
export interface IssueRequest {
  replayScene?: string;
}

/** POST /events/{id}/chain/kyc */
export interface KycRequest {
  wallet: string;
  action: "approve" | "revoke";
  limitWon?: number;
  freeze?: boolean;
}

/** POST /events/{id}/chain/token-accounts */
export interface TokenAccountRequest {
  wallet: string;
  thaw: boolean;
}

/** POST /events/{id}/chain/transfers */
export interface TransferRequest {
  from: string;
  to: string;
  amount: number;
  replayScene?: string;
}

/** GET /events/{id}/chain 의 호출 기록 한 줄 */
export interface ChainOp {
  id: string;
  operation: string;
  ok: boolean;
  /** live · replay · none(체인에 가지 못함) */
  source: ChainSource | "none";
  httpStatus: number;
  mint: string;
  wallet: string;
  signature: string | null;
  explorerUrl: string | null;
  commitment: string | null;
  slot?: number;
  /**
   * 호출 응답의 chain.error 와 같은 칸(§5.4 — 2026-12-07 더함): reason · customCode(Hook 6001 · Token-2022 17) · hookLog · preflight.
   * 게이트웨이에 닿지 못한 기록(UNREACHABLE · TIMEOUT)은 layer · code · message 만
   */
  error:
    | (Pick<ChainError, "layer" | "code" | "message"> &
        Partial<Pick<ChainError, "reason" | "customCode" | "hookLog" | "preflight" | "frozen">>)
    | null;
  repeated: boolean;
  requestKey: string;
  attempts: number;
  createdAt: string;
}

export interface ChainMint {
  address: string;
  explorerUrl: string;
  signature: string | null;
  source: ChainSource;
  createdAt: string;
}

export interface ChainHistoryResponse {
  cluster: string;
  /** 발행 전 null */
  mint: ChainMint | null;
  items: ChainOp[];
  page: number;
  pageSize: number;
  total: number;
}

/* ---------- 홍보 문구 3분류 (§5.5, T10) ---------- */

export type PromoCategoryCode = "event_promo" | "investment_ad" | "rejected";
export type PromoHandlingCode = "publish" | "compliance_review" | "reject";

export interface PromoReview {
  category: { code: PromoCategoryCode; label: string };
  handling: { code: PromoHandlingCode; label: string };
  /** 분류 까닭(LLM, 대체 응답이면 규칙 문장) */
  reason: string;
  /** 규칙이 찾은 표현 */
  matched: string[];
  /** 투자 광고에 붙일 위험 고지(규칙). 그 밖은 "" */
  requiredNotice: string;
  /** 반려일 때 고쳐 쓸 문구 예(없으면 "") */
  suggestion: string;
  ruleCategory: string;
  /** 대체 응답이면 "" */
  llmCategory: string;
  reviewedAt: string;
  /** 사용자 id — 화면에 그대로 보이지 않는다 */
  reviewedBy: string;
  agent: AgentInfo;
}

export interface Promo {
  code: string;
  format: string;
  text: string;
  isSeed: boolean;
  createdAt: string;
  /** 아직 심사하지 않았으면 null */
  review: PromoReview | null;
}

export interface PromoSummary {
  total: number;
  eventPromo: number;
  investmentAd: number;
  rejected: number;
  pending: number;
}

export interface PromoListResponse {
  event: EventRef;
  items: Promo[];
  summary: PromoSummary;
  disclosure: Disclosure;
}

export interface PromoReviewRequest {
  codes?: string[];
}

export interface PromoCreateRequest {
  text: string;
  format?: string;
}

export interface PromoCreateResponse {
  event: EventRef;
  item: Promo;
  summary: PromoSummary;
  disclosure: Disclosure;
}

/* ---------- 매출 연동 · 판매율 (§5.6, S8) ---------- */

export interface SalesHistoryRow {
  batchNo: number;
  label: string;
  at: string;
  ticketsSold: number;
  sellThrough: Rate;
  revenueTotal: number;
}

export interface Sales {
  virtual: boolean;
  notice: string;
  /** 원장이 비어 있으면 null(실제 응답) */
  asOf: string | null;
  ticketCapacity: number;
  ticketsSold: number;
  sellThrough: Rate;
  baseSellThrough: Rate;
  breakEven: Threshold;
  lossStart: Threshold;
  zone: SimZone;
  revenue: { ticket: number; sponsor: number; fnbMd: number; total: number };
  sponsor: { confirmed: number; target: number };
  batchesDone: number;
  batchesTotal: number;
  /** 다 끝났으면 null */
  nextBatch: { batchNo: number; label: string; sellThrough: Rate } | null;
  complete: boolean;
  history: SalesHistoryRow[];
  /** §0.8(v7) 판매 대상 — upgrade_pass "업그레이드권" · ticket "티켓" */
  product?: { code: string; label: string } | null;
  /** §0.8(v7) 축제 종목만 */
  festival?: {
    grossSales: number;
    vat: number;
    netSales: number;
    platformFee: number;
    royalty: number;
    zoneIncome: number;
    recoveryPool: number;
    capex: number;
    seniorCovered: Rate;
  } | null;
}

export interface LedgerEntry {
  batchNo: number;
  entryNo: number;
  channel: { code: string; label: string };
  label: string;
  quantity: number;
  amount: number;
  createdAt: string;
}

export interface SalesResponse {
  event: EventRef;
  sales: Sales;
  ledger: LedgerEntry[];
  disclosure: Disclosure;
}

export interface SalesBatchResponse extends SalesResponse {
  added: { batchNo: number; label: string; entries: LedgerEntry[] }[];
}

/* ---------- 정산 · 분배 · 소각 (§5.7, S9) ---------- */

export interface Settlement {
  id: string;
  createdAt: string;
  virtual: boolean;
  notice: string;
  ledger: {
    entries: number;
    batches: number;
    ticketsSold: number;
    ticketCapacity: number;
    sellThrough: Rate;
  };
  revenue: { ticket: number; sponsor: number; fnbMd: number; total: number };
  projectCost: number;
  operatingProfit: number;
  subordinated: { amount: number; absorbed: number };
  investor: {
    units: number;
    principal: number;
    profitShare: Rate;
    profit: number;
    payout: number;
    return: Rate;
    perUnitPayout: number;
    dust: number;
  };
  zone: SimZone;
  check: {
    simulationSellThrough: Rate;
    simulationInvestorPayout: number;
    matchesSimulation: boolean;
  };
  /** §0.9(v7) 축제 종목만 */
  waterfall?: SettlementWaterfall | null;
  /** D-49(§0.15.4) 발행인(SPC)의 정산 요청(Maker). 요청 미리보기면 null */
  request?: SettlementRequest | null;
  /** D-49 정산을 확정한 신탁(Checker) */
  confirmedBy?: RoleRef | null;
}

export interface WaterfallStep {
  no: number;
  key: string;
  label: string;
  to: "senior" | "junior" | "operator" | "city" | (string & {});
  cap: number | null;
  amount: number;
}

export interface SettlementWaterfall {
  model: string;
  grossSales: number;
  vat: number;
  netSales: number;
  platformFee: number;
  royalty: number;
  fnbIncome: number;
  mdIncome: number;
  recoveryPool: number;
  capex: number;
  businessProfit: number;
  steps: WaterfallStep[];
  unrecovered: number;
  senior: {
    label: string;
    units: number;
    principal: number;
    payout: number;
    profit: number;
    return: Rate;
    perUnitPayout: number;
    dust: number;
    channel: CodeLabel;
  };
  junior: {
    label: string;
    holder: string;
    principal: number;
    payout: number;
    profit: number;
    return: Rate;
    channel: CodeLabel;
  };
  operator: { label: string; holder: string; amount: number; channel: CodeLabel };
  city: {
    label: string;
    holder: string;
    royalty: number;
    fund: number;
    total: number;
    note: string;
    channel: CodeLabel;
  };
  nextRound: FestivalNextRound | null;
}

/** §0.9 distribution.ledgerPayments — 체인 밖 지급 기록(모의) */
export interface LedgerPayment {
  key: string;
  label: string;
  holder: string;
  amount: number;
  status: CodeLabel;
}

export interface DistributionHolder {
  label: string;
  wallet: string;
  units: number;
  amount: number;
  signature: string | null;
  explorerUrl: string | null;
}

export interface Distribution {
  address: string;
  explorerUrl: string;
  payoutToken: { symbol: string; virtual: boolean; note: string };
  perUnitPayout: number;
  totalAmount: number;
  onChainUnits: number;
  holders: DistributionHolder[];
  offChain: { units: number; amount: number; note: string } | null;
  dust: number;
  source: ChainSource;
  /** 모든 보유자에게 지급했나(2026-12-06) */
  complete?: boolean;
  /** §0.9(v7) 금융사 후순위 · 운영사 · 부산 축제기금 지급 기록(계좌부 · 신탁, 모의) */
  ledgerPayments?: LedgerPayment[] | null;
}

export interface Supply {
  mint: string;
  supply: string;
  explorerUrl: string;
  source: ChainSource;
}

export interface SettleResponse {
  event: EventRef;
  settlement: Settlement;
  disclosure: Disclosure;
}

export interface SettlementResponse {
  event: EventRef;
  settlement: Settlement;
  distribution: Distribution | null;
  preBurn: ChainResult | null;
  burn: ChainResult | null;
  supply: Supply | null;
  disclosure: Disclosure;
}

export interface DistributeResponse {
  event: EventRef;
  /** 분배 열기 결과. 발행인 잔량 소각이 거부되면 그 소각 결과(operation burn, ok false) */
  chain: ChainResult;
  preBurn: ChainResult | null;
  /** 잔량 소각이 거부되면 null(상태는 정산 그대로) */
  distribution: Distribution | null;
  disclosure: Disclosure;
}

export interface CloseResponse {
  event: EventRef;
  chain: ChainResult;
  supply: Supply;
  disclosure: Disclosure;
}

/* ---------- 투자자 M4 — KYC · 청약 · 배정(§5.3, 2026-12-06 구현판) ---------- */

/** `{ code, label }` 꼴 상태(§1.7 와 같은 모양) */
export interface CodeLabel<C extends string = string> {
  code: C;
  label: string;
}

/** §3 — rejected(반려됨 — 승인 전 거절) · revoked(철회됨 — 승인 뒤 취소)는 2026-12-06 더함. 둘 다 다시 신청 가능 */
export type KycCode = "verified" | "pending" | "rejected" | "revoked" | "none";

/** 콘솔이 보는 투자자 — Google 계정의 이름 · 이메일은 서버가 가려서 준다(홍** · gi***@gmail.com) */
export interface InvestorRef {
  id: string;
  displayName: string;
  username: string;
  email: string;
  authProvider: "password" | "google";
  isDemo: boolean;
}

export interface WalletBrief {
  status: CodeLabel<"ready" | "pending">;
  publicKey: string | null;
  explorerUrl?: string | null;
}

/** GET /admin/kyc 한 줄 */
export interface KycItem {
  user: InvestorRef;
  kycStatus: CodeLabel<KycCode>;
  appliedAt: string | null;
  decidedAt: string | null;
  wallet: WalletBrief;
  /** 승인 · 철회가 막힌 계정(investor-x — "비인가 시연 계정"). 옛 응답에는 없다 */
  locked?: boolean;
  lockedReason?: string | null;
}

export interface KycListResponse {
  items: KycItem[];
  page: number;
  pageSize: number;
  total: number;
}

/** POST /admin/kyc/{userId}/approve · revoke 응답 — chain 은 지금 mint 가 있는 종목마다(비어 있을 수 있다) */
export interface KycDecisionResponse {
  user: InvestorRef;
  kycStatus: CodeLabel<KycCode>;
  chain: { event: { id: string; code: string }; chain: ChainResult }[];
  note: string;
}

export type BookStatusCode = "not_open" | "open" | "requested" | "confirmed";

export interface PersonRef {
  id: string;
  displayName: string;
  role: Role;
}

export interface Tally {
  subscribers: number;
  units: number;
  amount: number;
}

/** 청약 장부 머리(§5.3.5 book) — 수치는 모두 서버 값 */
export interface SubscriptionBook {
  status: CodeLabel<BookStatusCode>;
  offering: Offering;
  applied: Tally;
  /** 시드 종목의 가상 청약(다른 채널 · 모의) — 아니면 null */
  virtual: (Tally & { note: string }) | null;
  total: Tally;
  /** 경쟁률(청약 합계 ÷ 모집 주수) */
  demand: Rate;
  custody: { label: string; deposited: number; refund: number; mock: boolean };
  request: {
    id: string;
    version: number;
    requestedBy: PersonRef;
    requestedAt: string;
    ratio: Rate;
    method: string;
    /** 실제 청약 줄에 배정된 수량(체인으로 보낸다) */
    allocatedUnits: number;
    /** 가상 청약 몫(체인 밖) — 옛 응답에는 없을 수 있다 */
    virtualAllocatedUnits?: number;
    unallocatedUnits: number;
  } | null;
  approval: { approvedBy: PersonRef; approvedAt: string; requestId: string } | null;
  delivery: { lines: number; delivered: number; failed: number; pending: number };
}

export type SubscriptionCode = "applied" | "allocated" | "refunded";

/** §5.3.4 Subscription */
export interface Subscription {
  id: string;
  event: { id: string; code: string; name: string; status: EventStatus };
  units: number;
  amount: number;
  status: CodeLabel<SubscriptionCode>;
  custody: {
    label: string;
    deposited: number;
    refund: number;
    refundStatus: CodeLabel;
    mock: boolean;
  };
  allocation: {
    units: number;
    amount: number;
    refund: number;
    ratio: Rate;
    method: string;
    confirmedAt: string;
  } | null;
  token: {
    mint: string;
    units: number;
    signature: string | null;
    explorerUrl: string | null;
    source: ChainSource;
    at: string;
  } | null;
  isSeed: boolean;
  createdAt: string;
}

/** 청약 장부 한 줄 = Subscription + 투자자(가림) */
export interface BookItem extends Subscription {
  investor: InvestorRef & {
    /** 계약 예시에 꼴이 없다 — 문자열(§1.4) 또는 { code, label } 모두 읽는다 */
    kycStatus: KycCode | CodeLabel<KycCode>;
    wallet: WalletBrief;
  };
}

/** GET /events/{id}/subscriptions — 청약 열기 · 배정 요청 · 승인도 같은 꼴 */
export interface SubscriptionBookResponse {
  event: EventRef;
  book: SubscriptionBook;
  items: BookItem[];
  page: number;
  pageSize: number;
  total: number;
  disclosure: Disclosure;
}

/** pending = 이번 요청의 체인 시간 예산이 모자라 시작하지 않은 줄(다시 누르면 보낸다, §5.3.5) */
export type DeliverCode = "delivered" | "already" | "failed" | "skipped" | "pending";

export interface DeliverLine {
  subscriptionId: string;
  investor: { id: string; displayName: string; isDemo: boolean };
  units: number;
  result: CodeLabel<DeliverCode>;
  /** skipped 일 때 까닭 */
  reason?: string;
  /** 그 mint 에 KYC 승인(이미 승인이면 null) */
  kyc: ChainResult | null;
  transfer: ChainResult | null;
}

/** POST /events/{id}/allocation/deliver */
export interface DeliverResponse {
  event: EventRef;
  lines: DeliverLine[];
  summary: { lines: number; delivered: number; failed: number; skipped: number; pending: number };
  disclosure: Disclosure;
}

/* ---------- 실시간 신호(2026-12-06 계약 — 메인 세션이 bustar-backend 와 함께 정함, api.md 반영 전) ---------- */

/** GET /admin/stream 의 `event: ops` 주제 */
export type OpsTopic = "kyc" | "subscription" | "allocation" | "booking" | "approval" | "chain";

/**
 * 저장 없는 신호 — "무엇이 바뀌었다"만 알린다. 화면은 이것으로 해당 목록을 다시 읽는다(값은 조회 응답이 정본).
 * action 예: kyc/applied, subscription/created · cancelled, allocation/requested · approved · delivered,
 * booking/created, approval/requested
 */
export interface OpsSignal {
  topic: OpsTopic | (string & {});
  action: string;
  eventCode: string | null;
  /** 서버가 쓴 한 줄(토스트에 그대로) */
  summary: string;
  at: string;
}

/* ---------- 신탁 · SPC (§0.15, D-49) — 신탁 · 계좌부는 모의, 주체는 모두 가상 ---------- */

/** 역할 + 표시 이름(서버 글 그대로) */
export interface RoleRef {
  role: Role;
  roleLabel: string;
}

/** §0.15.2 stage.code */
export type TrustStageCode =
  | "empty"
  | "subscribing"
  | "funded"
  | "drawing"
  | "drawn"
  | "collecting"
  | "settled"
  | "closed";

/** 원장 합계 — 서버가 기록에서 계산(화면은 더하지 않는다) */
export interface TrustSummary {
  deposits: number;
  refunds: number;
  juniorIn: number;
  drawn: number;
  collections: number;
  payouts: number;
  balance: number;
  /** 들어온 줄 합 · 나간 줄 합(12-07 밤 더함) — 늘 balance = totalIn − totalOut(서버 값) */
  totalIn: number;
  totalOut: number;
}

/** 원장 줄이 가리키는 기록. 체인 줄(관객 분배)만 서명 · 탐색기가 있다 */
export type TrustEntryLink =
  | { type: "allocation" }
  | { type: "drawdown"; milestone: string }
  | { type: "sales_batch"; batchNo: number }
  | {
      type: "chain";
      operation: string;
      signature: string | null;
      explorerUrl: string | null;
    };

export interface TrustEntry {
  seq: number;
  at: string;
  kind: CodeLabel;
  direction: "in" | "out";
  amount: number;
  /** 이 줄 뒤 잔액 */
  balance: number;
  counterparty: string;
  memo: string;
  milestone: string | null;
  link: TrustEntryLink | null;
}

export type DrawdownStatusCode = "locked" | "ready" | "requested" | "approved";

export interface Drawdown {
  milestone: string;
  no: number;
  label: string;
  dday: string;
  date: string | null;
  amount: number;
  /** 누적 — 서버 값 */
  cumulative: number;
  items: string;
  payee: string;
  evidence: { key: string; label: string }[];
  status: CodeLabel<DrawdownStatusCode>;
  request: { at: string; by: RoleRef | null; evidence: string[] } | null;
  approval: { at: string; by: RoleRef | null } | null;
  /** 금융사 A 확인(모의) — 표시만(계정 없음) */
  coSign: { label: string; holder: string; confirmed: boolean };
}

export interface SettlementRequest {
  requestedAt: string;
  requestedBy: RoleRef | null;
  /** 서버가 확인한 근거 */
  evidence: { key: string; label: string; ok: boolean }[];
  confirmed: boolean;
  confirmedAt: string | null;
  confirmedBy: RoleRef | null;
}

export interface TrustCheck {
  key: string;
  label: string;
  /** null = 아직 그 단계 전 */
  ok: boolean | null;
  expected: number;
  actual: number;
}

export interface TrustState {
  balance: number;
  summary: TrustSummary;
  stage: CodeLabel<TrustStageCode>;
}

/** GET /events/{id}/trust */
export interface TrustResponse extends TrustState {
  event: EventRef;
  account: { trustee: string; name: string; kind: string; mock: boolean; note: string };
  entries: TrustEntry[];
  drawdowns: Drawdown[];
  settlementRequest: SettlementRequest | null;
  /** 정산 요청 뒤 · 확정 전 미리보기(§0.15.4 — 요청 응답 preview 와 같은 꼴, 저장 안 함). 그 밖에는 null */
  settlementPreview?: Settlement | null;
  checks: TrustCheck[];
  disclosure: Disclosure;
}

/** POST /drawdowns · /drawdowns/{m}/approve */
export interface DrawdownWriteResponse {
  event: EventRef;
  drawdown: Drawdown;
  trust: TrustState;
  disclosure: Disclosure;
}

/** POST /settlement/request — preview 는 확정 전 계산(저장 안 함) */
export interface SettlementRequestResponse {
  event: EventRef;
  settlementRequest: SettlementRequest;
  preview: Settlement;
  disclosure: Disclosure;
}
