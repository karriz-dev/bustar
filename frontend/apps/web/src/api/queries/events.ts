import { useQuery } from "@tanstack/react-query";
import { mockEvents } from "../mock/events";

/*
 * 종목 조회. 지금은 [목업](api/mock/events.ts) — 백엔드 계약(docs/api.md, M4 는 12-07 예정)이 생기면
 * queryFn 만 바꾼다. 예상 자리(계약 확정 전, 요청만 함):
 *   GET /api/v1/events            → EventSummary[]
 *   GET /api/v1/events/{code}     → EventDetail
 */

export const eventKeys = {
  all: ["events"] as const,
  list: () => [...eventKeys.all, "list"] as const,
  detail: (code: string) => [...eventKeys.all, "detail", code] as const,
};

export function useEventList() {
  return useQuery({
    queryKey: eventKeys.list(),
    queryFn: ({ signal }) => mockEvents.list(signal),
  });
}

export function useEventDetail(code: string) {
  return useQuery({
    queryKey: eventKeys.detail(code),
    queryFn: ({ signal }) => mockEvents.detail(code, signal),
  });
}
