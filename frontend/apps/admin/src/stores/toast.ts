import type { ToastTone } from "@bustar/ui";
import { create } from "zustand";

/** 화면 상태: 잠깐 뜨는 결과 알림(등록 · 확정 · 리셋). 서버 값은 여기에 두지 않는다 */
export interface ToastItem {
  id: number;
  tone: ToastTone;
  message: string;
}

interface ToastState {
  items: ToastItem[];
  show: (message: string, tone?: ToastTone) => void;
  dismiss: (id: number) => void;
}

const LIFETIME_MS = 3_000;
let seq = 0;

export const useToasts = create<ToastState>((set, get) => ({
  items: [],
  show: (message, tone = "info") => {
    seq += 1;
    const id = seq;
    // 같은 알림이 겹쳐 쌓이지 않게 최근 2개만 둔다
    set({ items: [...get().items.slice(-1), { id, tone, message }] });
    setTimeout(() => get().dismiss(id), LIFETIME_MS);
  },
  dismiss: (id) => set({ items: get().items.filter((t) => t.id !== id) }),
}));
