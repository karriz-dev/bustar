import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "../client";
import type { BookingRequest, BookingResponse } from "../types";
import { meKeys } from "./me";

/*
 * 가상 예매(§5.3.7) — 로그인 없음, 모의(실제 결제 · 발권 없음).
 *   POST /public/bookings { eventCode, quantity(1~4), shareCode? }
 * 공유 경유 예매는 홍보 지표로만 센다(판매율 · 청약과 섞지 않는다 — 서버).
 */
export function useBook() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: BookingRequest) =>
      api.post<BookingResponse>("/public/bookings", body, { auth: false }),
    // 내 공유 링크 집계가 바뀔 수 있다(내가 공유한 링크로 들어온 예매)
    onSuccess: () => queryClient.invalidateQueries({ queryKey: meKeys.shareLinks() }),
  });
}
