/**
 * 시험 자료 — 체인 결과 칸(ChainTxCard) 시험용. 화면(번들)에서는 쓰지 않는다(STAR Launch 는 실제 API, docs/api.md §5.4).
 *
 * 값은 지어내지 않았다: docs/chain-api.md §2.1 · chain/gateway/replays.json 에 남은 **실제 devnet 기록**(2026-12-04,
 * mint GjWbin…)의 서명 · 탐색기 주소 · 오류(layer · code · reason · hookLog)를 그대로 옮겼다. 탐색기에서 같은 결과가 보인다.
 * 꼴은 api/types.ts 의 ChainResult(api.md §5.4 의 chain).
 */
import type { ChainResult } from "../../api/types";

const explorer = (sig: string) => `https://explorer.solana.com/tx/${sig}?cluster=devnet`;

const SIG_AUTHORIZED =
  "2JZxPAieLeQKNAjAFd4vfMBT1kedDPdGBGQ2uu1KDFiJmVwSWy5ujYs48DE4bAAM27ygyEfJeAf42r2iphCiJze9";
const SIG_HOOK =
  "3qKFW6BVhX2vCUBFjqsXDtMrzFiNZFiJAwuuhU8321tX59XTEkZS1aqMeHSXDsqiwD2dWj9dVQttURmZB3oW75o7";
const SIG_FROZEN =
  "4S4pkqucYqNqrzSsMucGm55agYLKZXuHTjVXXxC3U8MF5VRvj3R7is9QfCaBEygmvi1iuvyTGHUcHkQeFUx3SMPM";

const issuer = { label: "issuer", wallet: "Ff7UNND2HSiLfKN5nVit9wcxyyn5dHrqP7Gag4sjVEK9" };

export const authorizedTransfer: ChainResult = {
  ok: true,
  source: "live",
  operation: "transfer",
  signature: SIG_AUTHORIZED,
  explorerUrl: explorer(SIG_AUTHORIZED),
  commitment: "finalized",
  error: null,
  repeated: false,
  requestKey: "fixture.transfer.authorized",
  detail: {
    transfer: {
      from: issuer,
      to: { label: "investor-a", wallet: "6oMQ6S35NtNLfeYhTt6hXUY8dhwKGV6yB5wsuU8RsPKN" },
      amount: "100",
    },
  },
};

export const hookRejected: ChainResult = {
  ok: false,
  source: "live",
  operation: "transfer",
  signature: SIG_HOOK,
  explorerUrl: explorer(SIG_HOOK),
  commitment: "finalized",
  error: {
    layer: "hook",
    code: "RECIPIENT_NOT_WHITELISTED",
    reason:
      "AnchorError thrown in programs/bustar_hook/src/lib.rs:142. Error Code: RecipientNotWhitelisted. Error Number: 6001. Error Message: BUSTAR: recipient wallet is not on the KYC whitelist for this security.",
    message: "받는 지갑이 이 종목의 화이트리스트에 없습니다. Transfer Hook 이 거부했습니다.",
    hookLog:
      "BUSTAR_HOOK_REJECT code=RECIPIENT_NOT_WHITELISTED wallet=ALRdkSv6wgCdpkhnfrhgZMV5mN5nK9Ssa75xwoZQuUr9 amount=10",
  },
  repeated: false,
  requestKey: "fixture.transfer.unauthorized",
  detail: {
    transfer: {
      from: issuer,
      to: { label: "investor-x", wallet: "ALRdkSv6wgCdpkhnfrhgZMV5mN5nK9Ssa75xwoZQuUr9" },
      amount: "10",
    },
  },
};

export const frozenRejected: ChainResult = {
  ok: false,
  source: "live",
  operation: "transfer",
  signature: SIG_FROZEN,
  explorerUrl: explorer(SIG_FROZEN),
  commitment: "finalized",
  error: {
    layer: "token-2022",
    code: "ACCOUNT_FROZEN",
    reason: "Account is frozen",
    message: "토큰 계정이 동결되어 있습니다(KYC 승인 전). Token-2022 가 먼저 거부했습니다.",
    hookLog: null,
    frozen: { sender: false, recipient: true },
  },
  repeated: false,
  requestKey: "fixture.transfer.frozen",
  detail: {
    transfer: {
      from: issuer,
      to: { label: "investor-b", wallet: "6LRDxK89bj9P1LDix41TxWsoZiVtpDgE24mFUDVHdz8g" },
      amount: "50",
    },
  },
};

/** 라이브가 막혔을 때 백엔드가 고르는 대체 기록(chain-api.md §3.8) — 같은 꼴 + source "replay" */
export const hookRejectedReplay: ChainResult = {
  ...hookRejected,
  source: "replay",
  recordedAt: "2026-12-04T08:56:34+09:00",
  notice: "미리 실행해 devnet 에 남긴 기록입니다 — 방금 실행한 결과가 아닙니다.",
};
