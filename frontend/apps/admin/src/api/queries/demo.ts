import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "../client";
import type { DemoResetResponse } from "../types";

/** POST /admin/demo/reset — 운영자만, 데모 모드에서만(docs/api.md §7). 성공하면 모든 조회를 다시 읽는다 */
export function useDemoReset() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api.post<DemoResetResponse>("/admin/demo/reset"),
    onSuccess: () => queryClient.invalidateQueries(),
  });
}
