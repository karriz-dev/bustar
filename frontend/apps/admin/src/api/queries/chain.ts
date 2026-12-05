import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../client";
import type {
  ChainHistoryResponse,
  ChainWriteResponse,
  IssueRequest,
  KycRequest,
  TokenAccountRequest,
  TransferRequest,
} from "../types";
import { eventKeys } from "./events";

/*
 * STAR Launch(S7) — docs/api.md §5.4. 쓰기는 운영자만이고 막는 것은 서버다.
 *   POST /events/{id}/issue                 발행(승인 → 발행, 새 mint). 본문(선택) { replayScene }
 *   POST /events/{id}/chain/kyc             KYC 승인(허가 목록 + 잠김 풀기) · 철회
 *   POST /events/{id}/chain/token-accounts  토큰 계정 열기(시연 준비)
 *   POST /events/{id}/chain/transfers       전송 { from, to, amount, replayScene? }
 *   GET  /events/{id}/chain                 mint · 호출 기록(최근 것부터)
 * - 체인 거부는 오류가 아니라 200 + chain.ok:false — 결과로 그린다. 쓰기는 수십 초 걸릴 수 있다(진행 표시는 화면).
 * - 낙관적 갱신 없음. 쓰기가 끝나면(성공 · 실패 모두) 종목 · 체인 기록을 다시 읽는다 — 응답을 못 받은 경우(524 등)에도
 *   서버는 끝까지 처리하므로 기록을 다시 읽어 결과를 확인한다.
 * - 같은 요청을 다시 보낼지는 사람이 정한다(자동 재시도 없음 — 전송은 다시 보내면 새 회차가 될 수 있다).
 */

export const chainKeys = {
  history: (id: string) => [...eventKeys.detail(id), "chain"] as const,
};

export function useChainHistory(eventId: string, enabled = true) {
  return useQuery({
    queryKey: chainKeys.history(eventId),
    queryFn: ({ signal }) =>
      api.get<ChainHistoryResponse>(`/events/${eventId}/chain?page=1&pageSize=50`, { signal }),
    enabled,
  });
}

export type ChainWrite =
  | { kind: "issue"; body: IssueRequest }
  | { kind: "kyc"; body: KycRequest }
  | { kind: "token-account"; body: TokenAccountRequest }
  | { kind: "transfer"; body: TransferRequest };

const paths: Record<ChainWrite["kind"], string> = {
  issue: "issue",
  kyc: "chain/kyc",
  "token-account": "chain/token-accounts",
  transfer: "chain/transfers",
};

/** 체인 쓰기 한 번. 단계마다 따로 쓴다(진행 표시 · 결과가 단계 칸에 남는다) */
export function useChainWrite(eventId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (w: ChainWrite) =>
      api.post<ChainWriteResponse>(
        `/events/${eventId}/${paths[w.kind]}`,
        w.kind === "issue" && !w.body.replayScene ? undefined : w.body,
      ),
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: eventKeys.all }),
        queryClient.invalidateQueries({ queryKey: ["public"] }),
      ]),
  });
}
