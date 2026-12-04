import { useQuery } from "@tanstack/react-query";
import { type DataSource, type EventView, toEventView } from "../../features/event/model";
import { ApiError, api } from "../client";
import { mockEvents } from "../mock/events";
import type { PublicEvent, PublicEventList } from "../types";

/*
 * 종목 조회 — 로그인 없이 읽는 공개 주소(docs/api.md §5.1, 공유 링크로 들어오는 홍보 페이지라서):
 *   GET /api/v1/public/events            → { items: PublicEvent[], page, pageSize, total }
 *   GET /api/v1/public/events/{code}     → PublicEvent
 * 그 주소가 없으면(404 NOT_FOUND — "없는 주소") [목업](api/mock/events.ts)으로 떨어지고 source "mock" 을 돌려준다.
 * 화면은 이때 "목업" 배지를 보인다. 종목이 없는 것(404 EVENT_NOT_FOUND)은 목업으로 떨어지지 않는다.
 */

export const eventKeys = {
  all: ["public-events"] as const,
  list: () => [...eventKeys.all, "list"] as const,
  detail: (code: string) => [...eventKeys.all, "detail", code] as const,
};

/** 공개 주소 자체가 없다(백엔드가 아직 안 만듦) — 종목이 없는 것과 가른다 */
export function isMissingRoute(e: unknown): boolean {
  return e instanceof ApiError && e.status === 404 && e.code !== "EVENT_NOT_FOUND";
}

export interface EventListResult {
  source: DataSource;
  items: EventView[];
}

export interface EventDetailResult {
  source: DataSource;
  event: EventView;
}

export function useEventList() {
  return useQuery({
    queryKey: eventKeys.list(),
    queryFn: async ({ signal }): Promise<EventListResult> => {
      try {
        const res = await api.get<PublicEventList>("/public/events?page=1&pageSize=50", {
          signal,
          auth: false,
        });
        return { source: "api", items: res.items.map((e) => toEventView(e, null)) };
      } catch (e) {
        if (!isMissingRoute(e)) throw e;
        const mock = await mockEvents.list(signal);
        return { source: "mock", items: mock.map((m) => toEventView(m.event, m.extras)) };
      }
    },
  });
}

export function useEventDetail(code: string) {
  return useQuery({
    queryKey: eventKeys.detail(code),
    queryFn: async ({ signal }): Promise<EventDetailResult> => {
      try {
        const e = await api.get<PublicEvent>(`/public/events/${encodeURIComponent(code)}`, {
          signal,
          auth: false,
        });
        return { source: "api", event: toEventView(e, null) };
      } catch (e) {
        if (!isMissingRoute(e)) throw e;
        const mock = await mockEvents.detail(code, signal);
        return { source: "mock", event: toEventView(mock.event, mock.extras) };
      }
    },
  });
}
