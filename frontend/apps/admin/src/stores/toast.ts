import type { ToastTone } from "@bustar/ui";
import { create } from "zustand";

/**
 * 화면 상태: 잠깐 뜨는 알림 — 결과(등록 · 확정 · 리셋, 3초 · 최근 2개)와 실시간 신호(design.md 12.16 — 6초 · 최대 3개,
 * 같은 열쇠의 토스트가 떠 있으면 새로 쌓지 않고 그것을 바꾼다). 서버 값은 여기에 두지 않는다.
 */
export interface ToastItem {
  id: number;
  tone: ToastTone;
  message: string;
  /** 굵은 첫 줄(실시간 신호) */
  title?: string;
  /** 누르면 갈 콘솔 화면(실시간 신호) */
  href?: string;
  /** 아이콘을 정하는 값(notificationTone 에 넘길 topic) */
  iconOf?: string;
  /** 같은 것을 묶는 열쇠(실시간 신호) — 있으면 토스트가 시간을 센다(duration) */
  key?: string;
  /** 이 열쇠로 몇 번 왔나 */
  count: number;
}

export type SignalToast = Omit<ToastItem, "id" | "key" | "count">;

interface ToastState {
  items: ToastItem[];
  show: (message: string, tone?: ToastTone) => void;
  /** 실시간 신호 — 같은 열쇠가 떠 있으면 바꾸고(횟수 +1, 시간 다시), 없으면 새로(최대 3개, 오래된 것부터 빠짐) */
  signal: (key: string, make: (count: number) => SignalToast) => void;
  dismiss: (id: number) => void;
}

const LIFETIME_MS = 3_000;
export const SIGNAL_TOAST_LIMIT = 3;
let seq = 0;

export const useToasts = create<ToastState>((set, get) => ({
  items: [],
  show: (message, tone = "info") => {
    seq += 1;
    const id = seq;
    // 같은 알림이 겹쳐 쌓이지 않게 최근 2개만 둔다
    set({ items: [...get().items.slice(-1), { id, tone, message, count: 1 }] });
    setTimeout(() => get().dismiss(id), LIFETIME_MS);
  },
  signal: (key, make) => {
    seq += 1;
    const items = get().items;
    const prev = items.find((t) => t.key === key);
    const count = (prev?.count ?? 0) + 1;
    // 새 id — 토스트가 다시 그려지며 6초를 처음부터 센다
    const next: ToastItem = { ...make(count), id: seq, key, count };
    if (prev) {
      set({ items: items.map((t) => (t === prev ? next : t)) });
      return;
    }
    set({ items: [...items, next].slice(-SIGNAL_TOAST_LIMIT) });
  },
  dismiss: (id) => set({ items: get().items.filter((t) => t.id !== id) }),
}));
