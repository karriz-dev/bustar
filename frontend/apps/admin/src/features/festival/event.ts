import type { Event } from "../../api/types";

/** 덱 v7 축제 종목인가(§0.4 festival 객체 또는 §0.5 input.festival) — 응답 칸만 본다 */
export function isFestival(e: Pick<Event, "festival" | "input"> | undefined | null): boolean {
  return Boolean(e?.festival || e?.input?.festival);
}
