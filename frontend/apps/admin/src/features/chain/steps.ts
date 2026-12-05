import type { ChainWrite } from "../../api/queries/chain";
import type { ChainOp } from "../../api/types";

/*
 * S7 시연 순서 — docs/chain-api.md §3.7 의 순서를 화면 단계로 옮겼다. 여기 있는 것은 "무엇을 보낼지"(요청)뿐이고,
 * 결과(성공 · 거부 · 어느 겹이 거부했나)는 모두 서버 · 체인이 정한다. 화면은 받은 결과를 그린다.
 * 지갑 이름은 chain-api.md §1.1, 수량은 덱 04②(투자자 A 40주)와 §3.7 의 시연 값.
 */

export interface LaunchStep {
  id: string;
  title: string;
  /** 무엇을 하는지(사람이 읽는 말) */
  description: string;
  /** 단추 글(동사) */
  action: string;
  write: ChainWrite;
  /** 서버 호출 기록(GET /chain)에서 이 단계의 줄을 찾는 법 */
  operation: string;
  wallet: string;
  /** 보낸 쪽 → 받는 쪽(전송만) */
  transfer?: { from: string; to: string; amount: number };
  /** 라이브가 막혔을 때 쓸 수 있는 대체 기록 장면(api.md §5.4 — 데모 모드, 발행 · 전송만) */
  replayScene?: string;
  /** 시연 준비 단계(작게 보인다) */
  prep?: boolean;
  /**
   * 이 지갑의 KYC 승인 "전" 기록만 이 단계의 결과로 본다(시각 순서로만 가른다 — 결과로 고르지 않는다).
   * KYC 뒤에 같은 지갑으로 다시 보낸 전송은 이 단계가 아니라 호출 기록 표에만 남는다.
   */
  beforeKyc?: boolean;
  /**
   * 거부를 보이는 것이 목적인 단계(Hook 거부 · 동결 거부) — 끝난 뒤에도 "다시" 단추를 남긴다(심사위원이 거부를 다시 볼 수 있게).
   * 그 밖의 쓰기 단계는 성공하면 단추를 숨긴다(다시 하려면 데모 리셋 — 메인 세션 결정 2026-12-06).
   */
  rejectionDemo?: boolean;
}

/** 성공한 뒤 "다시" 단추를 숨길 단계인가 */
export function hideAfterSuccess(step: Pick<LaunchStep, "rejectionDemo">, ok: boolean | undefined) {
  return ok === true && !step.rejectionDemo;
}

/** 원화 투자한도(시연 값) — 서버가 토큰 수량으로 바꾼다(api.md §5.4) */
export const DEMO_LIMIT_WON = 5_000_000;

export const issueStep: LaunchStep = {
  id: "issue",
  title: "발행(mint)",
  description:
    "승인된 값으로 Token-2022 종목을 발행합니다. 토큰 계정은 처음에 잠겨 있고(Default Frozen), 전송마다 Transfer Hook 이 허가 목록을 확인합니다.",
  action: "발행하기",
  write: { kind: "issue", body: {} },
  operation: "security.create",
  wallet: "issuer",
  replayScene: "security-create",
};

export const launchSteps: LaunchStep[] = [
  {
    id: "kyc-a",
    title: "KYC 승인 — investor-a",
    description:
      "KYC 를 마친 투자자 A 지갑을 이 종목의 허가 목록(KYC 화이트리스트)에 넣고 계정 잠김을 풉니다. 투자한도 500만 원(시연 값).",
    action: "KYC 승인",
    write: {
      kind: "kyc",
      body: { wallet: "investor-a", action: "approve", limitWon: DEMO_LIMIT_WON },
    },
    operation: "kyc.approve",
    wallet: "investor-a",
  },
  {
    id: "transfer-a",
    title: "인가 지갑 전송",
    description: "허가 목록에 있는 투자자 A 에게 보냅니다.",
    action: "전송하기",
    write: { kind: "transfer", body: { from: "issuer", to: "investor-a", amount: 40 } },
    operation: "transfer",
    wallet: "investor-a",
    transfer: { from: "issuer", to: "investor-a", amount: 40 },
    replayScene: "transfer-authorized",
  },
  {
    id: "prep-x",
    title: "시연 준비 — investor-x 계정 잠김 풀기",
    description:
      "KYC 를 하지 않은 지갑 X 의 토큰 계정을 열고 잠김만 풉니다. 허가 목록에는 넣지 않습니다 — 다음 전송을 Transfer Hook 이 판정하게 합니다.",
    action: "계정 열기",
    write: { kind: "token-account", body: { wallet: "investor-x", thaw: true } },
    operation: "token-account.open",
    wallet: "investor-x",
    prep: true,
  },
  {
    id: "transfer-x",
    title: "비인가 지갑 전송",
    description:
      "허가 목록 밖의 지갑 X 로 보냅니다. 화면은 막지 않고 그대로 보냅니다 — 판정은 체인(Transfer Hook)이 합니다.",
    action: "전송하기",
    write: { kind: "transfer", body: { from: "issuer", to: "investor-x", amount: 10 } },
    operation: "transfer",
    wallet: "investor-x",
    transfer: { from: "issuer", to: "investor-x", amount: 10 },
    replayScene: "transfer-unauthorized",
    rejectionDemo: true,
  },
  {
    id: "transfer-b",
    title: "KYC 승인 전 지갑 전송",
    description:
      "이 종목에서 아직 KYC 승인을 받지 않은 투자자 B 지갑으로 보냅니다. 계정이 잠긴 채라 Token-2022 가 먼저 판정합니다.",
    action: "전송하기",
    write: { kind: "transfer", body: { from: "issuer", to: "investor-b", amount: 10 } },
    operation: "transfer",
    wallet: "investor-b",
    transfer: { from: "issuer", to: "investor-b", amount: 10 },
    replayScene: "transfer-frozen",
    beforeKyc: true,
    rejectionDemo: true,
  },
];

/** 이 단계의 가장 최근 호출 기록(목록은 최근 것부터) */
export function latestOp(items: ChainOp[] | undefined, step: LaunchStep): ChainOp | undefined {
  const mine = items?.filter((op) => op.operation === step.operation && op.wallet === step.wallet);
  if (!step.beforeKyc) return mine?.[0];
  const kycAt = items
    ?.filter((op) => op.operation === "kyc.approve" && op.wallet === step.wallet && op.ok)
    .map((op) => op.createdAt)
    .sort()[0];
  return kycAt ? mine?.find((op) => op.createdAt < kycAt) : mine?.[0];
}

/** 호출 기록의 작업 이름(chain-api.md §3.2 operation) */
export const operationLabel: Record<string, string> = {
  "security.create": "발행(mint)",
  "kyc.approve": "KYC 승인",
  "kyc.revoke": "KYC 철회",
  "kyc.limit": "투자한도",
  "kyc.restriction": "처분 제한",
  "token-account.open": "토큰 계정 열기",
  transfer: "전송",
  distribution: "분배",
  burn: "소각",
};

/** 대체 기록 장면을 붙인 같은 요청(발행 · 전송만 — api.md §5.4) */
export function withReplay(w: ChainWrite, scene: string): ChainWrite {
  if (w.kind === "issue") return { kind: "issue", body: { ...w.body, replayScene: scene } };
  if (w.kind === "transfer") return { kind: "transfer", body: { ...w.body, replayScene: scene } };
  return w;
}
