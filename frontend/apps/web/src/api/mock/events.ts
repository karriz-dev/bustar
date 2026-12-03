/**
 * [목업] 백엔드 API 가 아직 없어서 쓰는 앱 안의 가짜 응답이다 — 실제 서버 값이 아니다.
 * 값은 docs/concept.md §5.1(WAVE-27) · §5.2(영도 팝업)의 가상 데이터를 그대로 옮겼고, 여기서 계산하지 않는다.
 * docs/api.md 가 생기면 api/queries/events.ts 의 queryFn 을 api.get 으로 바꾸고 이 파일을 지운다.
 */
import { ApiError, newRequestId } from "../client";
import type { EventDetail, EventSummary } from "../types";

const MOCK_DELAY_MS = import.meta.env.MODE === "test" ? 0 : 250;

function delay<T>(value: T, signal?: AbortSignal): Promise<T> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => resolve(value), MOCK_DELAY_MS);
    signal?.addEventListener("abort", () => {
      clearTimeout(t);
      reject(new DOMException("Aborted", "AbortError"));
    });
  });
}

const wave27: EventDetail = {
  code: "WAVE-27",
  title: "광안리 썸머 웨이브 페스티벌 2027",
  summary: "해변 음악 페스티벌 · 2일",
  scene: "festival",
  place: "광안리",
  initials: "W27",
  phase: "open",
  daysLeft: 12,
  raiseAmount: 400_000_000,
  settleLabel: "2027.09",
  unitPrice: 10_000,
  shares: 40_000,
  subordinatedAmount: 200_000_000,
  breakEvenRate: 65.3,
  lossStartRate: 37.5,
  ticketSalesRate: 81.4,
  sponsor: { confirmed: 200_000_000, target: 200_000_000 },
  disclosures: [{ kind: "adhoc", date: "07.14", title: "헤드라이너 확정" }],
  perks: "선예매 · 굿즈",
  holding: { shares: 40, value: 400_000 },
};

const yeongdo: EventSummary = {
  code: "YEONGDO-POPUP",
  title: "영도 창고 로컬브랜드 팝업",
  scene: "popup",
  place: "영도",
  initials: "YD",
  phase: "upcoming",
  raiseAmount: 50_000_000,
  durationLabel: "3주",
};

function summaryOf(e: EventDetail): EventSummary {
  const { code, title, scene, place, initials, phase, daysLeft, raiseAmount, settleLabel } = e;
  return {
    code,
    title,
    scene,
    place,
    initials,
    phase,
    raiseAmount,
    ...(daysLeft !== undefined ? { daysLeft } : {}),
    ...(settleLabel !== undefined ? { settleLabel } : {}),
  };
}

export const mockEvents = {
  list(signal?: AbortSignal): Promise<EventSummary[]> {
    return delay([summaryOf(wave27), yeongdo], signal);
  },
  async detail(code: string, signal?: AbortSignal): Promise<EventDetail> {
    const found = code === wave27.code ? wave27 : undefined;
    const value = await delay(found, signal);
    if (!value) throw new ApiError({ status: 404, requestId: newRequestId() });
    return value;
  },
};
