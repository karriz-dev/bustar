/**
 * [목업] 공개 읽기 주소(GET /api/v1/public/events …, docs/api.md §5.1)가 없을 때(404 NOT_FOUND — 옛 백엔드 ·
 * 다시 뜨는 중의 다른 판)만 쓰는 앱 안의 가짜 응답이다. 실제 서버 값이 아니다 — 화면은 이때 "목업" 배지를 보인다.
 *
 * - `event` 는 계약 꼴(docs/api.md §4.3 Event)로 적었다. 값은 docs/concept.md §5.1(WAVE-27) · §5.2(영도 팝업)의
 *   가상 데이터와 백엔드 시드(종목 코드 · 이름 · 날짜)를 옮겼고, 여기서 계산하지 않는다.
 * - `extras` 는 **계약에 아직 없는** 칸(위험 기준선 · 판매율 공시 · 수시공시 · 혜택 · 보유)이다. 덱 04② 화면을 그리려고
 *   목업에만 둔다. 실제 응답에는 없으니 그 자리는 "공시 전"으로 보인다 — [bustar-backend] 요청 대상.
 * 2026-12-04 공개 주소가 생겼다(§5.1). 데모 전 동결 점검(12-12)에서 이 대체 경로를 지울지 정한다.
 */
import { ApiError, newRequestId } from "../client";
import type { PublicEvent, Rate } from "../types";

export interface MockExtras {
  daysLeft?: number;
  risk?: { breakEven: Rate; lossStart: Rate; subordinated: number };
  sales?: { ticketSalesRate: number; sponsor: { confirmed: number; target: number } };
  notices?: { date: string; title: string }[];
  perks?: string;
  holding?: { shares: number; value: number };
}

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

const disclosure: PublicEvent["disclosure"] = {
  virtualData: true,
  mockIntegration: true,
  principalProtected: false,
  referralReward: "ticket_or_visit_only",
  lines: [
    "화면 예시 · 가상 데이터 · 모의 연동",
    "원금이 보장되지 않습니다.",
    "공유 보상은 예매 · 방문에만 연결되며 청약 전환에는 보상이 없습니다.",
  ],
};

const wave27: PublicEvent = {
  id: "e0000000-0000-4000-8000-000000000027",
  code: "WAVE-27",
  name: "광안리 썸머 웨이브 페스티벌 2027",
  scene: "FESTIVAL",
  venueName: "광안리 해변 특설무대",
  startsOn: "2027-08-07",
  endsOn: "2027-08-08",
  liquidationOn: "2027-09-22",
  summary: "해변 음악 페스티벌 2일(가상 데이터).",
  // 덱 04② 화면(모집중 D-12)을 그리려고 목업에서는 청약 단계로 둔다
  status: { code: "subscription", label: "청약 · 배정" },
  offering: { unitPrice: 10_000, units: 40_000, amount: 400_000_000 },
  disclosure,
  createdAt: "2026-12-03T00:00:00Z",
  updatedAt: "2026-12-03T00:00:00Z",
};

const wave27Extras: MockExtras = {
  daysLeft: 12,
  risk: {
    breakEven: { bp: 6528, pct: 65.3 },
    lossStart: { bp: 3750, pct: 37.5 },
    subordinated: 200_000_000,
  },
  sales: { ticketSalesRate: 81.4, sponsor: { confirmed: 200_000_000, target: 200_000_000 } },
  notices: [{ date: "07.14", title: "헤드라이너 확정" }],
  perks: "선예매 · 굿즈",
  holding: { shares: 40, value: 400_000 },
};

const yeongdo: PublicEvent = {
  id: "e0000000-0000-4000-8000-0000000000d0",
  code: "YEONGDO-27",
  name: "영도 창고 로컬브랜드 팝업",
  scene: "POP_UP",
  venueName: "영도 창고",
  startsOn: "2027-05-01",
  endsOn: "2027-05-21",
  liquidationOn: "2027-06-15",
  summary: "3주 팝업, 5,000만 원 소액공모(가상 데이터 · 오픈 예정).",
  status: { code: "scored", label: "채점" },
  offering: { unitPrice: 10_000, units: 5_000, amount: 50_000_000 },
  disclosure,
  createdAt: "2026-12-03T00:00:00Z",
  updatedAt: "2026-12-03T00:00:00Z",
};

const all: { event: PublicEvent; extras: MockExtras }[] = [
  { event: wave27, extras: wave27Extras },
  { event: yeongdo, extras: {} },
];

export const mockEvents = {
  list(signal?: AbortSignal) {
    return delay(all, signal);
  },
  async detail(code: string, signal?: AbortSignal) {
    const found = all.find((e) => e.event.code === code);
    const value = await delay(found, signal);
    if (!value) {
      throw new ApiError({
        status: 404,
        requestId: newRequestId(),
        code: "EVENT_NOT_FOUND",
        serverMessage: "종목을 찾지 못했습니다.",
      });
    }
    return value;
  },
};
