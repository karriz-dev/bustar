import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useConsole } from "../../stores/console";
import { api } from "../client";
import type { DemoResetResponse, EventList } from "../types";
import { eventKeys } from "./events";

/**
 * POST /admin/demo/reset — 운영자만, 데모 모드에서만(docs/api.md §7).
 * 성공하면: 고른 종목을 풀고 → 목록을 먼저 다시 읽고 → 리셋으로 지워진 종목의 조회는 버리고(지워진 id 로 다시 불러
 * 404 를 내지 않게) → 나머지를 모두 다시 읽는다.
 */
export function useDemoReset() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api.post<DemoResetResponse>("/admin/demo/reset"),
    onSuccess: async () => {
      useConsole.getState().selectEvent(null);
      await queryClient.invalidateQueries({ queryKey: eventKeys.list() });
      const alive = new Set(
        queryClient.getQueryData<EventList>(eventKeys.list())?.items.map((e) => e.id) ?? [],
      );
      const gone = (key: readonly unknown[]) =>
        key[0] === eventKeys.all[0] && key[1] === "detail" && !alive.has(String(key[2]));
      queryClient.removeQueries({ predicate: (q) => gone(q.queryKey) });
      await queryClient.invalidateQueries({
        predicate: (q) => !(q.queryKey[0] === eventKeys.all[0] && q.queryKey[1] === "list"),
      });
    },
  });
}
