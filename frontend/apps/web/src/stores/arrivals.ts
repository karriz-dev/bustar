import { NOTIFICATION_TOAST_LIMIT } from "@bustar/ui";
import { create } from "zustand";

/**
 * 화면 상태: 도착 토스트(실시간 알림 — 머리말 바로 아래, design.md 12.16). 결과 토스트(stores/toast.ts — 아래 가운데)와 따로 둔다.
 * 최대 2개, 새것이 위, 넘치면 가장 오래된 것부터 빠진다(빠진 것은 알림 화면에 있다). 사라지는 시간은 토스트가 센다(6초,
 * 포인터 · 초점이 안에 있으면 멈춤). 서버 값(알림 목록 · 안 읽은 수)은 TanStack Query 에 — 여기에는 보이는 동안의 글만.
 */
export interface ArrivalItem {
  /** 알림 id */
  id: string;
  /** 알림 type(tone · 아이콘을 정한다) */
  type: string;
  title: string;
  body: string;
  /** 앱 안 경로(없으면 누를 수 없는 토스트) */
  href: string | null;
}

/** design.md 12.16 — NOTIFICATION_TOAST_LIMIT.app */
export const ARRIVAL_LIMIT = NOTIFICATION_TOAST_LIMIT.app;

interface ArrivalState {
  items: ArrivalItem[];
  push: (item: ArrivalItem) => void;
  dismiss: (id: string) => void;
  clear: () => void;
}

export const useArrivals = create<ArrivalState>((set, get) => ({
  items: [],
  push: (item) => {
    const rest = get().items.filter((t) => t.id !== item.id);
    set({ items: [item, ...rest].slice(0, ARRIVAL_LIMIT) });
  },
  dismiss: (id) => set({ items: get().items.filter((t) => t.id !== id) }),
  clear: () => set({ items: [] }),
}));
