import { Select } from "@bustar/ui";
import { useEvent, useEvents } from "../../api/queries/events";
import { useConsole } from "../../stores/console";

/**
 * 지금 보는 종목. 고른 id(화면 상태)가 목록에 있으면 그것, 없으면 목록의 첫 종목(최근 것 — 시드에서는 WAVE-27).
 * 종목 내용은 서버 조회(TanStack Query)에서 읽는다.
 */
export function useCurrentEvent() {
  const list = useEvents();
  const stored = useConsole((s) => s.eventId);
  const items = list.data?.items;
  const id = items ? (items.find((e) => e.id === stored)?.id ?? items[0]?.id ?? null) : stored;
  const detail = useEvent(id);
  return { list, id, detail, event: detail.data };
}

/** 머리말의 종목 고르기 — 목록이 하나 이하이거나 불러오는 중이면 고를 것이 없어 숨긴다 */
export function EventPicker() {
  const { list, id } = useCurrentEvent();
  const selectEvent = useConsole((s) => s.selectEvent);
  const items = list.data?.items ?? [];
  if (items.length < 2 || !id) return null;
  return (
    <Select
      size="sm"
      aria-label="종목 고르기"
      value={id}
      onChange={(e) => selectEvent(e.currentTarget.value)}
      className="w-64"
    >
      {items.map((e) => (
        <option key={e.id} value={e.id}>
          {e.code} · {e.name}
        </option>
      ))}
    </Select>
  );
}
