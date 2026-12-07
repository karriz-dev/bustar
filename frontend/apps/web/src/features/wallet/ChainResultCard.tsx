import { describeChainRejection, TxSignature, type TxSignatureProps } from "@bustar/ui";
import type { ReactNode } from "react";
import type { ChainError, ChainResult } from "../../api/types";
import { formatDateTime } from "../../lib/datetime";

/*
 * 체인 결과 칸 — 서버가 준 서명 · 탐색기(?cluster=devnet) · 거부만 그린다(꾸미지 않는다).
 * 거부는 error.layer 두 겹: token-2022 → "KYC 전 — 계정 잠김"(① 거부), hook → "허가 목록 거부"(① 통과 · ② 거부).
 * 문구는 @bustar/ui(describeChainRejection, design.md 8.5). source replay 는 "사전 실행" 배지 · 안내.
 */

function frozenSide(e: ChainError): "sender" | "recipient" | undefined {
  if (e.frozen?.recipient) return "recipient";
  if (e.frozen?.sender) return "sender";
  return undefined;
}

export function toRejection(e: ChainError): NonNullable<TxSignatureProps["rejection"]> {
  const side = frozenSide(e);
  const log = e.hookLog || e.reason || undefined;
  // 프로그램 오류 번호(서버 error.customCode — Hook 6001 · Token-2022 17)를 제목에 함께. 없으면 덧붙이지 않는다
  const program =
    e.layer === "hook" ? "Transfer Hook" : e.layer === "token-2022" ? "Token-2022" : null;
  const title =
    program && typeof e.customCode === "number"
      ? `${describeChainRejection(e.layer, e.code, side).title} · ${program} 오류 ${e.customCode}`
      : undefined;
  return {
    layer: e.layer,
    code: e.code,
    ...(side ? { side } : {}),
    ...(log ? { log } : {}),
    ...(title ? { title } : {}),
  };
}

export function ChainResultCard({
  label,
  result: r,
  at,
  children,
}: {
  label: ReactNode;
  result: ChainResult;
  /** 응답을 받은 시각(RFC 3339) */
  at?: string | undefined;
  children?: ReactNode;
}) {
  const replay = r.source === "replay";
  const time = formatDateTime(replay ? r.recordedAt : at);
  return (
    <TxSignature
      label={label}
      status={r.ok ? "success" : "failed"}
      source={replay ? "replay" : "live"}
      {...(r.signature ? { signature: r.signature } : {})}
      {...(r.signature && r.explorerUrl ? { explorerUrl: r.explorerUrl } : {})}
      {...(r.error ? { rejection: toRejection(r.error) } : {})}
      {...(!r.ok && !r.error ? { reason: "체인에서 실패했습니다(사유 없음)" } : {})}
      {...(time ? { time } : {})}
      {...(replay && r.notice ? { replayNotice: r.notice } : {})}
      {...(r.commitment ? { commitment: r.commitment } : {})}
      {...(r.slot !== undefined ? { slot: r.slot } : {})}
      {...(r.repeated ? { repeated: true } : {})}
    >
      {children}
    </TxSignature>
  );
}
