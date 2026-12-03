import { useQuery } from "@tanstack/react-query";
import { api } from "../client";

/*
 * 백엔드 연결 확인 — GET /api/v1/health (실제 호출, 목업 아님).
 * 응답 본문의 꼴은 docs/api.md 가 정한다. 계약 전이라 HTTP 성공 여부만 보고, 본문은 읽지 않는다.
 */
export function useHealth() {
  return useQuery({
    queryKey: ["health"],
    queryFn: ({ signal }) => api.get<unknown>("/health", { signal, auth: false }),
    refetchInterval: 15_000,
    refetchOnWindowFocus: true,
    retry: false,
    staleTime: 0,
  });
}
