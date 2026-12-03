/**
 * 계약 타입 — 정본은 docs/api.md(bustar-backend).
 *
 * [잠정] 2026-12-03 현재 docs/api.md 가 없다. 아래는 화면을 먼저 그리려고 앱이 정한 **목업용 꼴**이다.
 * 계약이 나오면 이 파일을 계약대로 바꾸고, 어긋나는 화면을 고친다(서버에 이 꼴을 강요하지 않는다).
 * 수치는 서버가 정한다 — 화면은 받은 값을 @bustar/ui 의 format* 규칙으로만 적는다.
 */
import type { RecruitPhase, Scene } from "@bustar/ui";

/** 홈 목록의 종목 한 줄 */
export interface EventSummary {
  /** 종목 코드(예: WAVE-27) */
  code: string;
  title: string;
  scene: Scene;
  place: string;
  /** 자리 표시 그림의 이니셜(실제 사진 · 로고를 쓰지 않는다) */
  initials: string;
  phase: RecruitPhase;
  /** 모집 마감까지 남은 날(phase 가 open 일 때) */
  daysLeft?: number;
  /** 모집 금액(원) */
  raiseAmount: number;
  /** 청산 예정(예: 2027.09) — 없으면 기간을 보인다 */
  settleLabel?: string;
  /** 행사 기간(예: 3주) */
  durationLabel?: string;
}

export interface Disclosure {
  /** 수시공시 · 판매율 공시 · 정산 보고 */
  kind: "adhoc" | "sales" | "settlement";
  date: string;
  title: string;
}

/** 종목 페이지(행사 랜딩) */
export interface EventDetail extends EventSummary {
  summary: string;
  /** 1주 금액(원) */
  unitPrice: number;
  /** 모집 수량(주) */
  shares: number;
  /** 발행인 후순위 자기투자(원) — 손실을 먼저 흡수한다 */
  subordinatedAmount: number;
  /** 손익분기 판매율(%) */
  breakEvenRate: number;
  /** 원금 손실 시작 판매율(%) — 이 값 미만이면 원금 손실 */
  lossStartRate: number;
  /** 티켓 판매율(%) · 예매처 모의 연동 */
  ticketSalesRate: number;
  sponsor: { confirmed: number; target: number };
  disclosures: Disclosure[];
  /** 투자자 혜택(증권과 별도) */
  perks: string;
  /** 내 보유 — 로그인 전 · 미보유면 없음 */
  holding?: { shares: number; value: number };
}
