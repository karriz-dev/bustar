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

/** §5.1 정산 보고서 공시(S9, 2026-12-06) — 정산 뒤에만. 금액은 원 정수, 수치는 서버 값 그대로 */
export interface PublicSettlement {
  createdAt: string;
  /** 서버 고지(가상 매출 원장 · 모의 연동 · 원금 비보장) — 숫자 옆에 그대로 */
  notice: string;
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
  zone: "profit" | "absorbed" | "loss";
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
  /** §5.1 정산 보고(2026-12-06) — 정산 뒤에만. 없으면 null */
  settlement?: PublicSettlement | null;
  /** §5.3.7 가상 예매처(늘 싣는다 — 옛 응답에는 없을 수 있다) */
  booking?: PublicBooking;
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

/** §5.3.7 PublicEvent.booking — 가상 예매처(모의). open false 면 예매를 잠근다 */
export interface PublicBooking {
  mock: boolean;
  provider: string;
  label: string;
  ticketPrice: number;
  maxQuantity: number;
  open: boolean;
  notice: string;
}

/* ---------- 인증 · 계정(§3 · §5.3.1) ---------- */

/** `{ code, label }` 꼴 상태 */
export interface CodeLabel<C extends string = string> {
  code: C;
  label: string;
}

export type Role = "operator" | "issuer" | "broker" | "trustee" | "investor";
/** §3 — rejected(반려됨 — 승인 전 거절) · revoked(철회됨 — 승인 뒤 취소)는 2026-12-06 더함. 둘 다 다시 신청 가능 */
export type KycCode = "verified" | "pending" | "rejected" | "revoked" | "none";

/** §3 user + 2026-12-06 더한 칸(authProvider · email · kycStatus pending) */
export interface User {
  id: string;
  username: string;
  displayName: string;
  role: Role;
  roleLabel: string;
  kycStatus: KycCode | "n/a";
  walletLabel: string;
  authProvider?: "password" | "google";
  email?: string;
}

export interface LoginResponse {
  accessToken: string;
  tokenType: "Bearer";
  expiresAt: string;
  user: User;
}

/** POST /auth/google — 로그인 응답 + 첫 로그인 여부 · 지갑 */
export interface GoogleLoginResponse extends LoginResponse {
  created: boolean;
  wallet: Wallet;
}

/** GET /auth/me(§3) — 지금 토큰의 계정 · 만료 */
export interface MeResponse {
  user: User;
  expiresAt: string;
}

export interface DemoAccountsResponse {
  demo: boolean;
  accounts: User[];
}

/** GET /public/config — google.enabled false 면 clientId 칸이 없다 */
export interface PublicConfig {
  demo: boolean;
  google: { enabled: boolean; clientId?: string };
}

/* ---------- 내 지갑(§5.3.2) ---------- */

export interface Wallet {
  /** ready(사용 가능) · pending(생성 대기 — publicKey · explorerUrl null, retryPath 있음) */
  status: CodeLabel<"ready" | "pending">;
  /** custodial(Google 투자자의 수탁형) · demo(데모 투자자 — 게이트웨이 이름 지갑) */
  custody: "custodial" | "demo";
  custodyNote: string;
  /** 데모 지갑 이름. 사용자(수탁형) 지갑은 "" 또는 null(chain-api §3.12) — 이름 대신 줄인 공개키 · "내 지갑" */
  label: string | null;
  publicKey: string | null;
  cluster: string;
  explorerUrl: string | null;
  createdAt: string | null;
  retryPath: string | null;
}

export interface KycInfo {
  status: CodeLabel<KycCode>;
  appliedAt: string | null;
  decidedAt: string | null;
  notice: string;
}

export interface EventBrief {
  id: string;
  code: string;
  name: string;
  status: { code: StatusCode; label: string };
}

export type ChainSource = "live" | "replay";

/** 근거 서명(배정분 전송 등) */
export interface TxRef {
  signature: string;
  explorerUrl: string | null;
  source: ChainSource;
  at: string;
}

export interface Holding {
  event: EventBrief;
  /** 화면에 쓸 값(source 가 chain 이면 체인 잔고, 아니면 원장) */
  units: number;
  amount: number;
  source: "chain" | "ledger";
  /** 체인에서 못 읽으면 null */
  chainUnits: number | null;
  ledgerUnits: number;
  mint: string | null;
  mintExplorerUrl: string | null;
  whitelisted: boolean | null;
  /**
   * Token-2022 토큰 계정 잠김(KYC 전 동결) — 2026-12-06 실제 응답에 있고 api.md 글에는 아직 없다.
   * 원장 대체(source ledger)일 때 null → 줄을 그리지 않는다. 없으면(옛 응답) 그리지 않는다
   */
  frozen?: boolean | null;
  lastTransfer: TxRef | null;
  metrics?: PublicMetrics;
}

export interface PayoutToken {
  symbol: string;
  virtual: boolean;
  note: string;
}

export interface ReceivedDistribution {
  event: EventBrief;
  units: number;
  perUnitPayout: number;
  amount: number;
  signature: string | null;
  explorerUrl: string | null;
  source: ChainSource;
  at: string;
  payoutToken: PayoutToken;
}

/** GET /me/wallet — 지갑 대기 · 체인 실패여도 200(status · source 로 가른다) */
export interface MyWallet {
  user: {
    id: string;
    username: string;
    displayName: string;
    email: string;
    authProvider: "password" | "google";
    kycStatus: CodeLabel<KycCode>;
  };
  kyc: KycInfo;
  wallet: Wallet;
  balances: {
    source: "chain" | "ledger";
    asOf: string | null;
    /**
     * true 면 게이트웨이 캐시의 "잠시 전 값"(chain-api §3.12 cache.stale). 2026-12-06 실제 응답에 있고
     * api.md §5.3.2 글에는 아직 없다 — 칸이 바뀌면 이 한 곳만 맞춘다
     */
    stale?: boolean;
    error: { code: string; message: string } | null;
    vkrw: {
      amount: number | string;
      source: string;
      symbol: string;
      virtual: boolean;
      note: string;
    };
  };
  holdings: Holding[];
  distributions: ReceivedDistribution[];
  disclosure: Disclosure;
}

/* ---------- 청약(§5.3.4) ---------- */

export type SubscriptionCode = "applied" | "allocated" | "refunded";

export interface Subscription {
  id: string;
  event: EventBrief;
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

export interface SubscriptionList {
  items: Subscription[];
  page: number;
  pageSize: number;
  total: number;
}

export interface SubscribeResponse {
  subscription: Subscription;
  disclosure: Disclosure;
}

/* ---------- 체인 결과(§5.4 chain 꼴) · 보내기(§5.3.6) ---------- */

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
  message?: string;
  reason?: string;
  customCode?: number;
  hookLog?: string | null;
  preflight?: boolean;
  frozen?: { sender: boolean; recipient: boolean };
}

/** ok:false 여도 HTTP 200 — 체인이 거부한 것도 결과(서명 · 사유가 남는다) */
export interface ChainResult {
  operation: string;
  ok: boolean;
  source: ChainSource;
  signature: string | null;
  explorerUrl: string | null;
  commitment: string | null;
  slot?: number;
  mint?: string;
  error: ChainError | null;
  repeated: boolean;
  requestKey: string;
  notice?: string;
  recordedAt?: string;
}

export interface TransferRequest {
  eventCode: string;
  /** 데모 지갑 이름(investor-a · investor-b · investor-x) 또는 devnet 공개키 */
  to: string;
  units: number;
}

export interface TransferResponse {
  event: EventBrief;
  chain: ChainResult;
  disclosure: Disclosure;
}

/* ---------- 예매 · 공유 링크(§5.3.7) ---------- */

export interface ShareReward {
  scope: string;
  note: string;
}

export interface ShareLink {
  code: string;
  url: string;
  event: { id: string; code: string; name: string };
  /** 이 링크로 들어온 가상 예매 수 · 장 수 */
  stats: { bookings: number; tickets: number };
  createdAt: string;
}

export interface ShareLinkResponse {
  shareLink: ShareLink;
  reward: ShareReward;
}

export interface ShareLinkList {
  items: ShareLink[];
  reward: ShareReward;
}

export interface BookingRequest {
  eventCode: string;
  quantity: number;
  shareCode?: string;
}

export interface BookingResponse {
  booking: {
    id: string;
    eventCode: string;
    quantity: number;
    amount: number;
    viaShare: boolean;
    createdAt: string;
  };
  notice: string;
  reward: ShareReward;
}

/* ---------- 알림 · 실시간(2026-12-06 계약 — 메인 세션이 bustar-backend 와 함께 정함, api.md 반영 전) ---------- */

/** 알림 종류. title · body 는 서버 문구를 그대로 쓴다(화면이 종류로 글을 짓지 않는다) */
export type NotificationType =
  | "kyc.verified"
  | "kyc.rejected"
  | "kyc.revoked"
  | "subscription.allocated"
  | "allocation.delivered"
  | "distribution.paid"
  | "transfer.received"
  | "holding.burned"
  | "wallet.ready";

/** 알림 한 건 — GET /me/notifications 의 items[] · 스트림 `event: notification` 의 data 가 같은 꼴 */
export interface AppNotification {
  id: string;
  /** 모르는 종류가 와도 버리지 않는다(기본 꼴로 그림) */
  type: NotificationType | (string & {});
  title: string;
  body: string;
  eventCode: string | null;
  /** 앱 안 경로(예: "/wallet"). 없으면 누를 곳 없음 */
  link: string | null;
  data: Record<string, unknown>;
  createdAt: string;
  readAt: string | null;
}

/** GET /me/notifications?limit=&before= */
export interface NotificationList {
  items: AppNotification[];
  unread: number;
  /** 다음 쪽(더 보기)의 before. 없으면 끝 */
  nextBefore: string | null;
}

/** POST /me/notifications/read */
export type MarkNotificationsRead = { ids: string[] } | { all: true };

export interface MarkNotificationsReadResponse {
  unread: number;
}

/** GET /me/stream 의 `event: ready` */
export interface StreamReady {
  unread: number;
  serverTime: string;
}
