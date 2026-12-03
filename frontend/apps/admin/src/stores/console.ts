import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

/**
 * 화면 상태: 지금 보는 종목(행사) id. 서버 값(종목 내용)은 여기에 두지 않는다 — id 만.
 * 메뉴를 옮겨도 같은 종목을 보게 하려고 둔다. 고르지 않았으면 목록의 첫 종목(최근 것)을 본다.
 */
interface ConsoleState {
  eventId: string | null;
  selectEvent: (id: string | null) => void;
}

export const useConsole = create<ConsoleState>()(
  persist(
    (set) => ({
      eventId: null,
      selectEvent: (eventId) => set({ eventId }),
    }),
    {
      name: "bustar-admin-console",
      storage: createJSONStorage(() => sessionStorage),
    },
  ),
);
