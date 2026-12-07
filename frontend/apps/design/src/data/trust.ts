/**
 * 갤러리 예시 값 — BRF-27 신탁 계좌(모의) · 마일스톤 사업비 인출(D-49).
 * 인출액: 신고서 부록 6 `drawdownPlan`(사업비 8줄을 마일스톤으로 나눈 값 — 합계 = 사업비 24.32억).
 * 매출 · 지급: 기본 시나리오(판매율 85%) 회수재원 · 워터폴(brf27.ts — 1만 원 단위로 반올림한 예시 값).
 * 청약 합계 160,015주 · 환급 15주는 데모 투자자 A 65주 청약 → 50주 배정 흐름을 보이려는 예시다.
 * 앱에서는 백엔드 원장 값을 그대로 그린다 — 화면은 더하지 않는다.
 */
import type { DrawdownStep, TrustLedgerEntry, TrustLedgerSummary } from "@bustar/ui";

const TRUSTEE = "신탁사 A (가상)";
const OPERATOR = "위탁 운영사 기획사 A (가상)";

export const trustLedgerEntries: TrustLedgerEntry[] = [
  {
    id: "t1",
    at: "2027.06.14",
    kind: "청약금 입금",
    counterparty: "관객 선순위 청약자",
    memo: "청약 160,015주(예시)",
    inflow: 1_600_150_000,
    balance: 1_600_150_000,
    channel: "trust",
  },
  {
    id: "t2",
    at: "2027.06.15",
    kind: "초과 청약 환급",
    counterparty: "데모 투자자 A",
    memo: "청약 65주 → 배정 50주 · 15주",
    outflow: 150_000,
    balance: 1_600_000_000,
    channel: "trust",
  },
  {
    id: "t3",
    at: "2027.06.15",
    kind: "후순위 출자금 입금",
    counterparty: "금융사 A (가상)",
    memo: "배정 확정 = M1",
    inflow: 832_000_000,
    balance: 2_432_000_000,
    channel: "trust",
  },
  {
    id: "t4",
    at: "2027.06.15",
    kind: "사업비 인출 M1",
    counterparty: "공급사(발행 · 신탁 · 공시)",
    outflow: 80_000_000,
    balance: 2_352_000_000,
    channel: "trust",
  },
  {
    id: "t5",
    at: "2027.08.17",
    kind: "사업비 인출 M2",
    counterparty: OPERATOR,
    memo: "섭외 계약금 50% · 공연 취소보험 · 해외 마케팅 50%",
    outflow: 817_000_000,
    balance: 1_535_000_000,
    channel: "trust",
  },
  {
    id: "t6",
    at: "2027.09.01",
    kind: "사업비 인출 M3",
    counterparty: OPERATOR,
    memo: "스테이지 제작 50% · 해외 마케팅 50%",
    outflow: 275_000_000,
    balance: 1_260_000_000,
    channel: "trust",
  },
  {
    id: "t7",
    at: "2027.09.24",
    kind: "사업비 인출 M4",
    counterparty: OPERATOR,
    memo: "섭외 잔금 · 항공 · 숙박 · 라이더 · 제작 잔금 · 존 운영",
    outflow: 1_260_000_000,
    balance: 0,
    channel: "trust",
  },
  {
    id: "t8",
    at: "2027.10.04",
    kind: "매출금 집계 · 업그레이드권",
    counterparty: "예매처 A (모의)",
    memo: "판매 마감 85% · 수수료 · 로열티 뺌",
    inflow: 2_865_270_000,
    balance: 2_865_270_000,
    channel: "trust",
  },
  {
    id: "t9",
    at: "2027.10.04",
    kind: "매출금 집계 · 확장 존",
    counterparty: "F&B 입점수수료 · MD 마진",
    inflow: 312_380_000,
    balance: 3_177_650_000,
    channel: "trust",
  },
  {
    id: "t10",
    at: "2027.11.17",
    kind: "관객 분배",
    counterparty: "관객 선순위 160,000주",
    memo: "원금 + 목표수익 + 초과이익 몫 · 플랫폼 운영자 실행",
    outflow: 1_895_770_000,
    balance: 1_281_880_000,
    channel: "chain",
    signature: "DEMo4qY7sV1mNbC2xR9tL8kPzW3hJ6fGdA5eU0oIyTqXnB1cMvS7rK2pQ9wE4tZ",
    explorerUrl: "https://explorer.solana.com/?cluster=devnet",
    href: "?screen=settle",
  },
  {
    id: "t11",
    at: "2027.11.17",
    kind: "정산 지급 · 금융사 후순위",
    counterparty: "금융사 A (가상)",
    memo: "원금 + 목표수익 + 초과이익 몫",
    outflow: 1_095_770_000,
    balance: 186_110_000,
    channel: "trust",
  },
  {
    id: "t12",
    at: "2027.11.17",
    kind: "정산 지급 · 운영사 성과보수",
    counterparty: OPERATOR,
    outflow: 74_565_000,
    balance: 111_545_000,
    channel: "trust",
  },
  {
    id: "t13",
    at: "2027.11.17",
    kind: "정산 지급 · 부산 축제기금",
    counterparty: "부산시 축제기금",
    memo: "초과이익 50%",
    outflow: 111_540_000,
    balance: 5_000,
    channel: "trust",
  },
];

export const trustLedgerSummary: TrustLedgerSummary = {
  balance: 5_000,
  totalIn: 5_609_800_000,
  totalOut: 5_609_795_000,
};

/** 청약 · 인출 중(M2 요청됨) 시점 — 줄 넷까지 */
export const trustLedgerMidEntries = trustLedgerEntries.slice(0, 4);
export const trustLedgerMidSummary: TrustLedgerSummary = {
  balance: 2_352_000_000,
  totalIn: 2_432_150_000,
  totalOut: 80_150_000,
};

export const drawdownTotal = 2_432_000_000;

type Phase = "m2-requested" | "all-approved";

/** 마일스톤 넷 — phase 로 상태만 바꾼다 */
export function drawdownSteps(phase: Phase): DrawdownStep[] {
  const done = phase === "all-approved";
  return [
    {
      key: "m1",
      code: "M1",
      title: "발행 · 청약 완료",
      dday: "D-120",
      date: "2027.06.03",
      amount: 80_000_000,
      cumulative: 80_000_000,
      items: "발행 · 신탁 · 공시",
      recipient: "공급사",
      evidence: [
        { label: "청약 마감 · 배정 확정", checked: true },
        { label: "후순위 출자금 입금", checked: true },
      ],
      status: "approved",
      maker: { at: "2027.06.15 10:02" },
      checker: { at: "2027.06.15 11:40" },
    },
    {
      key: "m2",
      code: "M2",
      title: "헤드라이너 출연 계약 · 공연 취소보험",
      dday: "D-45",
      date: "2027.08.17",
      amount: 817_000_000,
      cumulative: 897_000_000,
      items: "섭외 계약금 50% · 공연 취소보험 · 해외 마케팅 50%",
      recipient: OPERATOR,
      evidence: [
        { label: "출연 계약서 확인", checked: true },
        { label: "보험 증권 확인", checked: true },
        { label: "수시공시 게시", checked: true },
      ],
      status: done ? "approved" : "requested",
      maker: { at: "2027.08.17 10:02" },
      ...(done ? { checker: { at: "2027.08.17 15:20" } } : {}),
    },
    {
      key: "m3",
      code: "M3",
      title: "업그레이드권 판매 시작",
      dday: "D-30",
      date: "2027.09.01",
      amount: 275_000_000,
      cumulative: 1_172_000_000,
      items: "스테이지 제작 50% · 해외 마케팅 50%",
      recipient: OPERATOR,
      evidence: [
        { label: "판매 시작 · 판매율 공시 시작", checked: done },
        { label: "제작 계약서 확인", checked: done },
      ],
      status: done ? "approved" : "locked",
      ...(done ? { maker: { at: "2027.09.01 09:30" }, checker: { at: "2027.09.01 13:05" } } : {}),
    },
    {
      key: "m4",
      code: "M4",
      title: "행사",
      dday: "D-7 ~ D-DAY",
      date: "2027.09.24",
      amount: 1_260_000_000,
      cumulative: 2_432_000_000,
      items: "섭외 잔금 · 항공 · 숙박 · 라이더 · 제작 잔금 · 존 운영",
      recipient: OPERATOR,
      evidence: [
        { label: "출연 확인", checked: done },
        { label: "현장 점검", checked: done },
      ],
      status: done ? "approved" : "locked",
      ...(done ? { maker: { at: "2027.09.24 09:10" }, checker: { at: "2027.09.24 16:45" } } : {}),
    },
  ];
}

export const TRUSTEE_NAME = TRUSTEE;
