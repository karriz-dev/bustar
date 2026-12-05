import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

/**
 * 화면 상태: 공유 링크(`?s=`)로 들어온 종목 — 예매할 때 shareCode 로 함께 보낸다(api.md §5.3.7).
 * 예매 · 방문 집계에만 쓰이고 청약과는 잇지 않는다. 서버 값이 아니라 들어온 길만 적어 둔다(탭을 닫으면 끝).
 */
interface AttributionState {
  byEvent: Record<string, string>;
  remember: (eventCode: string, shareCode: string) => void;
}

export const useAttribution = create<AttributionState>()(
  persist(
    (set, get) => ({
      byEvent: {},
      remember: (eventCode, shareCode) =>
        set({ byEvent: { ...get().byEvent, [eventCode.toUpperCase()]: shareCode } }),
    }),
    { name: "bustar-web-share", storage: createJSONStorage(() => sessionStorage) },
  ),
);

/** 공유 코드 모양(s_ + 영숫자) — 다른 값은 버린다(서버가 다시 검사한다) */
export function isShareCode(v: string | null): v is string {
  return Boolean(v && /^s_[A-Za-z0-9_-]{4,40}$/.test(v));
}
