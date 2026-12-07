import type { Event, StatusCode } from "../../api/types";
import { statusRank } from "../../lib/permissions";

/**
 * 백오피스 메뉴 — 덱 04① · 04② 와 design.md 12.3 기준. 라우트(routes.tsx)도 이 표에서 만든다.
 * 잠김 · 끝남은 지금 보는 종목의 상태(docs/api.md §1.7 전이 표)로 정한다: 그 단계의 행동이 시작되는 상태(어디서)
 * 전이면 잠김, 그 행동이 옮겨 놓는 상태(어디로)에 닿았으면 끝남(✓). 막는 것은 서버다.
 * `ready` 가 아닌 메뉴는 빈 상태 화면(무엇이 · 언제 생기는지)을 보인다.
 */
export interface MenuItem {
  id: string;
  label: string;
  path: string;
  step?: number;
  /** 화면 머리말 제목(없으면 label) */
  title?: string;
  /** 빈 상태 설명: 이 화면에 올 것 */
  plan: string;
  /** pmo/plan.md 작업 번호 · 예정 */
  task: string;
  ready?: boolean;
  /** 이 상태부터 열린다(§1.7 "어디서"). 없으면 종목 상태와 무관 */
  opensAt?: StatusCode;
  /** 이 상태에 닿으면 끝난 단계(§1.7 "어디로") */
  doneAt?: StatusCode;
  /** 잠겼을 때 이유(design.md 12.3) */
  lockedReason?: string;
  /** 누가 무엇을 하는가(Maker → Checker) — 빈 상태 화면에도 보인다(D-49) */
  who?: string;
}

export interface MenuGroup {
  label: string;
  items: MenuItem[];
}

export const menu: MenuGroup[] = [
  {
    label: "ISSUE",
    items: [
      {
        id: "register",
        label: "행사 등록",
        path: "/issue/register",
        plan: "사업비 · 조달 · 티켓 · 협찬 · 계약 근거를 넣으면 백엔드가 STAR Score 를 채점합니다.",
        task: "T05 · 12-06",
        ready: true,
      },
      {
        id: "score",
        label: "STAR Score",
        title: "① STAR Score",
        step: 1,
        path: "/issue/score",
        plan: "10지표 점수 · 판매율 시뮬레이션 · 보강 장치 재채점",
        task: "T05 · 12-06",
        ready: true,
        opensAt: "registered",
        doneAt: "scored",
      },
      {
        id: "structure",
        label: "구조 설계",
        title: "② 구조 설계",
        step: 2,
        path: "/issue/structure",
        plan: "구조 설계 확정(보강 적용)은 지금 ① STAR Score 의 보강 시뮬레이션에서 합니다. 이 화면의 범위는 확인 중입니다.",
        task: "범위 확인 필요(pmo)",
        opensAt: "scored",
        doneAt: "structured",
        lockedReason: "① 채점 뒤에 열립니다",
      },
      {
        id: "filing",
        label: "증권신고서",
        title: "③ 증권신고서",
        step: 3,
        path: "/issue/filing",
        plan: "STAR Agent 가 쓴 신고서 목차 · 누락 점검 · 정정 diff 를 보고 사람이 승인합니다.",
        task: "T08 · T09 · 12-07~08",
        ready: true,
        opensAt: "structured",
        doneAt: "filing_draft",
        lockedReason: "② 구조 설계 확정 뒤에 열립니다",
      },
      {
        id: "ad-review",
        label: "광고 심사",
        title: "④ 광고 심사",
        step: 4,
        path: "/issue/ad-review",
        plan: "홍보 문구를 행사 홍보 · 투자 광고(준법 심사) · 반려로 분류합니다.",
        task: "T10 · 12-07",
        ready: true,
        opensAt: "filing_draft",
        doneAt: "ad_review",
        lockedReason: "③ 신고서 작성 뒤에 열립니다",
      },
      {
        id: "approval",
        label: "승인 · 제출",
        title: "⑤ 승인 · 제출",
        step: 5,
        path: "/issue/approval",
        plan: "사람이 승인하면 발행 가능 상태가 됩니다. DART 제출은 모의 연동입니다.",
        task: "T11 · 12-06",
        ready: true,
        opensAt: "ad_review",
        doneAt: "approved",
        lockedReason: "④ 광고 심사 뒤에 열립니다",
      },
      {
        id: "launch",
        label: "STAR Launch",
        title: "STAR Launch",
        path: "/issue/launch",
        plan: "devnet 발행(mint) · 인가 지갑 전송 · 비인가 지갑 전송 거부의 서명 · 탐색기 링크(S7).",
        task: "T13 · 12-06",
        ready: true,
        opensAt: "approved",
        doneAt: "issued",
        lockedReason: "⑤ 승인 뒤에 열립니다",
      },
    ],
  },
  {
    label: "OPERATE",
    items: [
      {
        id: "kyc",
        label: "KYC · 허가 목록",
        path: "/operate/kyc",
        plan: "투자자의 데모 KYC 신청을 승인(체인 허가 목록 + 계정 잠김 풀기)하거나 철회합니다.",
        task: "D-30 · 12-06",
        ready: true,
      },
      {
        id: "subscription",
        label: "청약 · 배정",
        path: "/operate/subscription",
        plan: "청약 열기 → 청약 장부 → 배정 요청(Maker) · 승인(Checker) → 발행 → 배정분 전송(devnet).",
        task: "D-30 · 12-06",
        ready: true,
        opensAt: "approved",
        doneAt: "issued",
        lockedReason: "⑤ 승인 뒤에 열립니다",
      },
      {
        id: "sales",
        label: "매출 연동",
        path: "/operate/sales",
        plan: "가상 예매 데이터(모의 연동)로 판매율과 정산 원장이 쌓입니다.",
        task: "T16 · 12-07",
        ready: true,
        opensAt: "issued",
        doneAt: "settled",
        lockedReason: "STAR Launch 발행 뒤에 열립니다",
      },
      {
        id: "settlement",
        label: "정산 · 분배",
        path: "/operate/settlement",
        plan: "정산 계산 → 분배 트랜잭션 → 토큰 소각(Solana devnet).",
        task: "T17 · 12-07",
        ready: true,
        opensAt: "operating",
        doneAt: "closed",
        lockedReason: "매출 연동(가상 판매) 뒤에 열립니다",
      },
      {
        id: "disclosure",
        label: "공시",
        path: "/operate/disclosure",
        plan: "판매율 · 수시공시 · 정산 보고를 투자자 앱에 올립니다.",
        task: "T16 · 12-07",
        ready: true,
        opensAt: "approved",
        lockedReason: "⑤ 승인 뒤에 열립니다",
      },
    ],
  },
  {
    // D-49 신탁 · SPC(api.md §0.15 · design.md 12.19). 요청(Maker)과 승인(Checker)은 한 화면에서(계정을 바꿔 이어 하기)
    label: "TRUST · 신탁",
    items: [
      {
        id: "trust-ledger",
        label: "신탁 계좌",
        title: "신탁 계좌(모의)",
        path: "/trust/ledger",
        plan: "청약금 · 금융사 후순위 출자금 · 매출금 입금과 사업비 인출 · 정산 지급을 시각 순 원장과 잔액으로 봅니다(모의).",
        task: "D-49 · api.md §0.15.2",
        who: "보관 · 원장: 신탁사 A (가상) · 모두 볼 수 있음",
        ready: true,
        opensAt: "approved",
        lockedReason: "⑤ 승인 뒤에 열립니다",
      },
      {
        id: "trust-drawdown",
        label: "사업비 인출",
        title: "사업비 인출(마일스톤 M1~M4)",
        path: "/trust/drawdown",
        plan: "사업비는 한 번에 나가지 않습니다 — M1 발행 · 청약 완료 → M2 헤드라이너 계약 · 취소보험 → M3 판매 시작 → M4 행사. 발행인(SPC)이 근거를 붙여 인출을 요청하고 신탁사가 승인합니다(금융사 A 확인 — 모의).",
        task: "D-49 · api.md §0.15.3",
        who: "인출 요청(Maker): 발행인(SPC) → 인출 승인(Checker): 신탁사 A (가상)",
        ready: true,
        opensAt: "issued",
        doneAt: "settled",
        lockedReason: "STAR Launch 발행 뒤에 열립니다",
      },
      {
        id: "trust-settlement",
        label: "정산 확정",
        title: "정산 요청 · 확정",
        path: "/trust/settlement",
        plan: "판매 마감 뒤 발행인(SPC)이 정산을 요청하고 신탁사가 워터폴 정산을 확정합니다. 확정 뒤 체인 분배 · 소각은 플랫폼 운영자(정산 · 분배).",
        task: "D-49 · api.md §0.15.4",
        who: "정산 요청(Maker): 발행인(SPC) → 정산 확정(Checker): 신탁사 A (가상)",
        ready: true,
        opensAt: "operating",
        doneAt: "settled",
        lockedReason: "매출 연동(가상 판매) 뒤에 열립니다",
      },
    ],
  },
  {
    label: "STAR STAGE",
    items: [
      {
        id: "stage",
        label: "홍보 센터",
        title: "STAR Stage 홍보 센터",
        path: "/stage",
        plan: "캠페인 · 문구 분류 결과 · 지표(종목 페이지 조회 · 청약자 · 공유 경유 예매).",
        task: "여유 시 ③",
      },
    ],
  },
  {
    label: "OPS",
    items: [
      {
        id: "approvals",
        label: "결재함",
        title: "결재함 (Maker / Checker)",
        path: "/ops/approvals",
        plan: "요청한 사람(Maker)과 승인할 사람(Checker)을 나눠 결재합니다.",
        task: "여유 시 ②",
      },
      {
        id: "reconcile",
        label: "3자 대사",
        path: "/ops/reconcile",
        plan: "전자등록 계좌부 · Solana 공급량 · 신탁 청약금을 하루 한 번 맞춰 봅니다.",
        task: "여유 시 ①",
      },
    ],
  },
];

export const menuItems: MenuItem[] = menu.flatMap((g) => g.items);

export function menuItemFor(pathname: string): MenuItem | undefined {
  return menuItems.find((m) => pathname === m.path || pathname.startsWith(`${m.path}/`));
}

export type MenuStatus = { status?: "done" | "locked"; lockedReason?: string };

/** 지금 보는 종목(없으면 undefined)에 따른 메뉴 상태 */
export function menuStatus(item: MenuItem, event: Pick<Event, "status"> | undefined): MenuStatus {
  if (!item.opensAt) return {};
  if (!event) return { status: "locked", lockedReason: "행사를 먼저 등록하세요" };
  const rank = statusRank(event.status.code);
  if (rank < statusRank(item.opensAt)) {
    return { status: "locked", lockedReason: item.lockedReason ?? "앞 단계 뒤에 열립니다" };
  }
  if (item.doneAt && rank >= statusRank(item.doneAt)) return { status: "done" };
  return {};
}
