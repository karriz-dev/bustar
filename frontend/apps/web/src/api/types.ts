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
