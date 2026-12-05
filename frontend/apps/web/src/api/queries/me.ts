import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { hasLiveSession, useSession } from "../../stores/session";
import { ApiError, api } from "../client";
import type {
  MyWallet,
  ShareLinkList,
  ShareLinkResponse,
  SubscribeResponse,
  SubscriptionList,
  TransferRequest,
  TransferResponse,
  Wallet,
} from "../types";

/*
 * 내 정보 — docs/api.md §5.3(투자자 M4). 로그인한 투자자만(세션이 없으면 부르지 않는다).
 *   GET  /me/wallet            지갑 · KYC · 보유(체인에서 읽음) · 받은 분배(vKRW)
 *   POST /me/wallet            지갑 만들기 · 다시 시도(Google 계정)
 *   POST /me/kyc               데모 KYC 신청(none → pending)
 *   GET  /me/subscriptions     내 청약 · 배정 결과
 *   POST /me/subscriptions     { eventCode, units } — 청약(KYC 완료만)
 *   POST /me/transfers         { eventCode, to, units } — 보내기(devnet, 거부도 200 + 서명)
 *   GET  /me/share-links · POST /me/share-links { eventCode }
 * - 쓰기 뒤에는 관련 조회를 다시 읽는다(낙관적 갱신 없음). 체인 쓰기는 실패에도 다시 읽는다(서버가 끝까지 처리).
 * - 주소가 아직 없으면(404 NOT_FOUND) 화면은 "서버 준비 중" — 목업 값을 지어내지 않는다(isMissingRoute).
 */

export const meKeys = {
  all: ["me"] as const,
  wallet: () => ["me", "wallet"] as const,
  subscriptions: () => ["me", "subscriptions"] as const,
  shareLinks: () => ["me", "share-links"] as const,
};

/** 주소 자체가 없다(백엔드 배포 전) — 계정 · 종목이 없는 것과 가른다 */
export function isMissingRoute(e: unknown): boolean {
  return e instanceof ApiError && e.status === 404 && (e.code === "NOT_FOUND" || !e.code);
}

function useLoggedIn(): boolean {
  return useSession(hasLiveSession);
}

export function useMyWallet() {
  const live = useLoggedIn();
  return useQuery({
    queryKey: meKeys.wallet(),
    queryFn: ({ signal }) => api.get<MyWallet>("/me/wallet", { signal }),
    enabled: live,
    // 체인에서 읽는 값 — 화면에 돌아올 때 새로
    staleTime: 10_000,
  });
}

export function useCreateWallet() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api.post<{ wallet: Wallet }>("/me/wallet"),
    onSettled: () => queryClient.invalidateQueries({ queryKey: meKeys.wallet() }),
  });
}

export function useApplyKyc() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api.post<{ kyc: MyWallet["kyc"] }>("/me/kyc"),
    onSettled: () => queryClient.invalidateQueries({ queryKey: meKeys.wallet() }),
  });
}

export function useMySubscriptions() {
  const live = useLoggedIn();
  return useQuery({
    queryKey: meKeys.subscriptions(),
    queryFn: ({ signal }) =>
      api.get<SubscriptionList>("/me/subscriptions?page=1&pageSize=50", { signal }),
    enabled: live,
  });
}

export function useSubscribe() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: { eventCode: string; units: number }) =>
      api.post<SubscribeResponse>("/me/subscriptions", body),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: meKeys.subscriptions() }),
        queryClient.invalidateQueries({ queryKey: meKeys.wallet() }),
      ]),
  });
}

export function useTransfer() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: TransferRequest) => api.post<TransferResponse>("/me/transfers", body),
    // 거부여도 잔고를 다시 읽어 "그대로"임을 보인다
    onSettled: () => queryClient.invalidateQueries({ queryKey: meKeys.wallet() }),
  });
}

export function useMyShareLinks() {
  const live = useLoggedIn();
  return useQuery({
    queryKey: meKeys.shareLinks(),
    queryFn: ({ signal }) => api.get<ShareLinkList>("/me/share-links", { signal }),
    enabled: live,
  });
}

export function useCreateShareLink() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (eventCode: string) =>
      api.post<ShareLinkResponse>("/me/share-links", { eventCode }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: meKeys.shareLinks() }),
  });
}
