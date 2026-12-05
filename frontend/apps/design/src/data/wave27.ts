/**
 * 갤러리 예시 값 — docs/concept.md §3.1 · §3.2 · §5.1 의 가상 데이터를 그대로 옮겼다.
 * 화면 예시일 뿐 계산하지 않는다(점수 · 손익은 백엔드가 정한다).
 */
import type { ChecklistStatus, ScoreGrade } from "@bustar/ui";

export const wave27 = {
  code: "WAVE-27",
  title: "광안리 썸머 웨이브 페스티벌 2027",
  summary: "해변 음악 페스티벌 · 2일",
  place: "광안리",
  raise: 400_000_000,
  unitPrice: 10_000,
  shares: 40_000,
  settle: "2027.09",
  daysLeft: 12,
  ticketRate: 81.4,
  breakEven: 65.3,
  lossStart: 37.5,
  subordinated: 200_000_000,
  sponsor: { confirmed: 200_000_000, target: 200_000_000 },
  disclosure: { date: "07.14", title: "헤드라이너 확정" },
  perks: "선예매 · 굿즈",
  holding: { shares: 40, value: 400_000 },
  promo: { views: 182_000, subscribers: 3_420, perPerson: 117_000, sharedBookings: 2_860 },
} as const;

export const score = {
  base: 72,
  boosted: 78,
  grade: "조건부추진" as ScoreGrade,
  groups: [
    {
      title: "자산안정성",
      max: 35,
      base: 20,
      items: [
        { label: "자산위험", max: 10, base: 6, boost: 0 },
        { label: "현금흐름 안정성", max: 15, base: 6, boost: 4 },
        { label: "거래상대방 신용", max: 10, base: 8, boost: 0 },
      ],
    },
    {
      title: "구조화",
      max: 35,
      base: 28,
      items: [
        { label: "신용보강", max: 20, base: 15, boost: 2 },
        { label: "구조 적합성", max: 10, base: 9, boost: 0 },
        { label: "만기 · 상환", max: 5, base: 4, boost: 0 },
      ],
    },
    {
      title: "실행가능성",
      max: 30,
      base: 24,
      items: [
        { label: "발행 실행가능성", max: 10, base: 8, boost: 0 },
        { label: "규제 적합성", max: 10, base: 7, boost: 0 },
        { label: "상품 시장성", max: 5, base: 5, boost: 0 },
        { label: "확장 가능성", max: 5, base: 4, boost: 0 },
      ],
    },
  ],
};

/** 05A 판매율 민감도(덱 값 — 계산 방식은 decisions D-18 결정 뒤 백엔드 값으로 바뀐다) */
export const sensitivity = [
  { rate: 100, revenue: "10.0", profit: "+2.5", investor: "+25.0%", loss: false, base: false },
  { rate: 85, revenue: "8.9", profit: "+1.4", investor: "+14.0%", loss: false, base: true },
  {
    rate: 60,
    revenue: "7.1",
    profit: "−0.4",
    investor: "0%",
    note: "후순위 흡수",
    loss: false,
    base: false,
  },
  { rate: 30, revenue: "5.0", profit: "−2.5", investor: "−12.5%", loss: true, base: false },
];

export const filing: { label: string; status: ChecklistStatus }[] = [
  { label: "요약정보 · 핵심투자위험", status: "done" },
  { label: "모집 또는 매출에 관한 사항", status: "done" },
  { label: "공동사업의 내용 · 수익 배분 순서", status: "done" },
  { label: "투자위험(판매 부진 · 우천 · 출연 취소)", status: "review" },
  { label: "사업 실재성(공연장 대관 · 출연 계약)", status: "evidence" },
  { label: "청약금 · 매출금 제3자 보관(신탁)", status: "done" },
  { label: "이해상충 · 발행인 후순위 투자", status: "missing" },
  { label: "수시공시 사유 · 정산 · 청산 절차", status: "done" },
];

/** 예시 주소 · 서명 — 실제 devnet 값이 아니다(체인 담당이 정하면 바꾼다) */
export const demoChain = {
  wallet: "DEMoWaLLeTxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx9fQ",
  sigOk: "DEMoSigxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxok1",
  sigFail:
    "DEMoSigxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxNo2",
  explorer: "https://explorer.solana.com/?cluster=devnet",
};
