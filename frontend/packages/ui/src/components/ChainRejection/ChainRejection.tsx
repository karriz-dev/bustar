import { CheckCircle2, ChevronRight, CircleDashed, type LucideIcon, XCircle } from "lucide-react";
import type { ReactNode } from "react";
import { cx } from "../../utils/cx";

/** 게이트웨이 error.layer(docs/chain-api.md §3.3) */
export type ChainErrorLayer =
  | "token-2022"
  | "hook"
  | "associated-token"
  | "system"
  | "runtime"
  | "gateway"
  | "rpc";

/** 검사 한 칸의 결과 */
export type ChainCheckState = "pass" | "reject" | "skipped";

export interface ChainRejectionText {
  /** 마침표 없는 제목(예: "허가 목록 거부") */
  title: string;
  /** 문장 설명 */
  detail: string;
  /** 검사 순서(① Token-2022 · ② Transfer Hook). 체인 검사 밖의 실패는 null */
  checks: { token: ChainCheckState; hook: ChainCheckState } | null;
  /** 체인에 트랜잭션이 남지 않는 오류(gateway · rpc) — 서명이 없다 */
  offChain: boolean;
}

const TOKEN_REJECT = { token: "reject", hook: "skipped" } as const;
const HOOK_REJECT = { token: "pass", hook: "reject" } as const;
const HOOK_SAID = "Transfer Hook 이 거부했습니다.";

/** hook 층 코드별 문구 — design.md 8.5 */
const hookText: Record<string, { title: string; detail: string }> = {
  RECIPIENT_NOT_WHITELISTED: {
    title: "허가 목록 거부",
    detail: `받는 지갑이 이 종목의 허가 목록(KYC 화이트리스트)에 없습니다. ${HOOK_SAID}`,
  },
  SENDER_NOT_WHITELISTED: {
    title: "허가 목록 거부",
    detail: `보내는 지갑이 이 종목의 허가 목록(KYC 화이트리스트)에 없습니다(KYC 철회 등). ${HOOK_SAID}`,
  },
  RECIPIENT_LIMIT_EXCEEDED: {
    title: "보유 한도 초과",
    detail: `전송 뒤 받는 지갑의 보유 수량이 한도를 넘습니다. ${HOOK_SAID}`,
  },
  SENDER_RESTRICTED: {
    title: "처분 제한",
    detail: `보내는 지갑의 보유분에 처분 제한이 걸려 있습니다. ${HOOK_SAID}`,
  },
  NOT_TRANSFERRING: {
    title: "우회 호출 차단",
    detail: "토큰 전송 밖에서 Transfer Hook 을 부른 시도를 막았습니다.",
  },
  UNAUTHORIZED: {
    title: "권한 없음",
    detail: "권한자가 아닌 서명으로 허가 목록을 바꾸려 했습니다.",
  },
};

/**
 * 게이트웨이 error.layer · error.code → 화면 문구(design.md 8.5 가 정본).
 * side: ACCOUNT_FROZEN 일 때 어느 쪽 계정이 잠겼나(게이트웨이 error.frozen).
 */
export function describeChainRejection(
  layer: string,
  code?: string,
  side?: "sender" | "recipient",
): ChainRejectionText {
  if (layer === "token-2022") {
    if (code === "ACCOUNT_FROZEN") {
      const who = side === "sender" ? "보내는 지갑의 " : side === "recipient" ? "받는 지갑의 " : "";
      return {
        title: "KYC 전 — 계정 잠김",
        detail: `${who}토큰 계정이 잠겨 있습니다(KYC 승인 전 동결). Transfer Hook 까지 가지 않았습니다.`,
        checks: TOKEN_REJECT,
        offChain: false,
      };
    }
    if (code === "INSUFFICIENT_FUNDS") {
      return {
        title: "보유 수량 부족",
        detail: "보내는 지갑의 보유 수량이 모자랍니다.",
        checks: TOKEN_REJECT,
        offChain: false,
      };
    }
    return {
      title: "Token-2022 거부",
      detail: "토큰 프로그램이 전송을 거부했습니다. 체인 로그를 확인해 주세요.",
      checks: TOKEN_REJECT,
      offChain: false,
    };
  }
  if (layer === "hook") {
    const t = (code && hookText[code]) || {
      title: "Transfer Hook 거부",
      detail: "Transfer Hook 규칙이 전송을 거부했습니다. 체인 로그를 확인해 주세요.",
    };
    return { ...t, checks: HOOK_REJECT, offChain: false };
  }
  if (layer === "gateway") {
    return {
      title: "체인에 보내지 못함",
      detail: "요청이 체인에 가기 전에 멈췄습니다. 서명은 없습니다.",
      checks: null,
      offChain: true,
    };
  }
  if (layer === "rpc") {
    return {
      title: "체인 응답 없음",
      detail:
        "체인(RPC)이 응답하지 않아 결과를 확인하지 못했습니다. 같은 요청으로 다시 시도해 주세요. 서명은 없습니다.",
      checks: null,
      offChain: true,
    };
  }
  return {
    title: "체인 실행 실패",
    detail: "트랜잭션이 체인에서 실패했습니다. 체인 로그를 확인해 주세요.",
    checks: null,
    offChain: false,
  };
}

const checkState: Record<ChainCheckState, { text: string; Icon: LucideIcon; cls: string }> = {
  pass: { text: "통과", Icon: CheckCircle2, cls: "border-line-strong text-success" },
  reject: { text: "거부", Icon: XCircle, cls: "border-danger text-danger" },
  skipped: { text: "가지 않음", Icon: CircleDashed, cls: "border-line text-fg-muted" },
};

function CheckStep({
  step,
  name,
  rule,
  state,
}: {
  step: number;
  name: string;
  rule: string;
  state: ChainCheckState;
}) {
  const s = checkState[state];
  return (
    <div
      className={cx(
        "flex min-w-0 flex-1 flex-col gap-0.5 rounded-md border bg-bg px-2.5 py-2",
        s.cls,
      )}
    >
      <span className="text-xs font-semibold text-fg">
        <span aria-hidden>{step === 1 ? "①" : "②"} </span>
        <span className="sr-only">{step}단계 </span>
        {name}
      </span>
      <span className="flex items-center gap-1 text-2xs font-semibold">
        <s.Icon aria-hidden className="size-3.5 shrink-0" />
        <span>
          <span className="text-fg-body">{rule}</span>
          <span className="sr-only"> 검사:</span>
          <span aria-hidden className="text-fg-muted">
            {" "}
            ·{" "}
          </span>
          {s.text}
        </span>
      </span>
    </div>
  );
}

export interface ChainRejectionProps {
  /** 게이트웨이 error.layer — 누가 거부했나 */
  layer: ChainErrorLayer | (string & {});
  /** 게이트웨이 error.code(예: RECIPIENT_NOT_WHITELISTED · ACCOUNT_FROZEN) */
  code?: string;
  /** ACCOUNT_FROZEN 에서 잠긴 쪽(게이트웨이 error.frozen) */
  side?: "sender" | "recipient";
  /** 제목을 바꿀 때(기본: design.md 8.5) */
  title?: ReactNode;
  /** 설명을 바꿀 때(기본: design.md 8.5) */
  detail?: ReactNode;
  /** 체인 로그 한 줄(hookLog 또는 reason) — 증거로 그대로 */
  log?: string;
  className?: string;
}

/**
 * 체인 거부를 두 겹으로 — ① Token-2022(계정 잠김) → ② Transfer Hook(허가 목록).
 * 어느 겹이 거부했는지 · 문구 · 코드 · 체인 로그를 함께 둔다. TxSignature 의 rejection 이 이것을 그린다.
 */
export function ChainRejection({
  layer,
  code,
  side,
  title,
  detail,
  log,
  className,
}: ChainRejectionProps) {
  const t = describeChainRejection(layer, code, side);
  return (
    <div className={cx("flex flex-col gap-2", className)}>
      <div>
        <p className="m-0 flex items-start gap-1.5 text-sm font-bold text-danger">
          <XCircle aria-hidden className="mt-0.5 size-4 shrink-0" />
          <span>{title ?? t.title}</span>
        </p>
        <p className="m-0 mt-0.5 text-xs text-fg-body">{detail ?? t.detail}</p>
      </div>
      {t.checks && (
        <ol aria-label="전송 검사 순서" className="m-0 flex list-none items-stretch gap-1.5 p-0">
          <li className="flex min-w-0 flex-1">
            <CheckStep step={1} name="Token-2022" rule="계정 잠김" state={t.checks.token} />
          </li>
          <li aria-hidden className="flex shrink-0 items-center text-fg-muted">
            <ChevronRight className="size-4" />
          </li>
          <li className="flex min-w-0 flex-1">
            <CheckStep step={2} name="Transfer Hook" rule="허가 목록" state={t.checks.hook} />
          </li>
        </ol>
      )}
      {(code || log) && (
        <div className="flex flex-col gap-0.5">
          {code && (
            <p className="m-0 text-2xs text-fg-muted">
              코드 <code className="font-mono text-xs text-fg-body">{code}</code>
            </p>
          )}
          {log && (
            <p className="m-0 break-all font-mono text-xs text-fg-muted">
              <span className="sr-only">체인 로그: </span>
              {log}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
