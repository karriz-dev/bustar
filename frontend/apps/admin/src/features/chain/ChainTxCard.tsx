import { TxSignature, type TxSignatureProps } from "@bustar/ui";
import type { ReactNode } from "react";
import type { ChainError, ChainTxResult } from "../../api/types";
import { formatDateTime } from "../../lib/format";

/*
 * 체인 결과 칸 — T13 대비(docs/chain-api.md §3.3 · §3.8, design.md 8.5 · 10). @bustar/ui TxSignature 에 맡긴다.
 * - 서명 · 탐색기 링크는 서버가 준 값만 보인다(꾸미지 않는다). 실패도 서명 · 탐색기와 함께 또렷하게.
 * - 거부는 error.layer 로 두 겹(rejection): token-2022 → "KYC 전 — 계정 잠김"(① 거부 · ② 가지 않음),
 *   hook → "허가 목록 거부"(① 통과 · ② 거부). 문구는 라이브러리 describeChainRejection(design.md 8.5 정본).
 * - source "replay" 는 상태(성공 · 실패)를 그대로 두고 "사전 실행" 배지 · 안내 줄 · 기록 시각(recordedAt).
 */

/** ACCOUNT_FROZEN 에서 잠긴 쪽 — 서버 error.frozen 이 없으면 고르지 않는다(지어내지 않음) */
function frozenSide(e: ChainError): "sender" | "recipient" | undefined {
  if (e.frozen?.recipient) return "recipient";
  if (e.frozen?.sender) return "sender";
  return undefined;
}

export function toRejection(e: ChainError): NonNullable<TxSignatureProps["rejection"]> {
  const side = frozenSide(e);
  const log = e.hookLog ?? e.reason ?? undefined;
  return {
    layer: e.layer,
    code: e.code,
    ...(side ? { side } : {}),
    ...(log ? { log } : {}),
  };
}

export function ChainTxCard({
  title,
  result: r,
  meta,
}: {
  /** 무엇(예: 비인가 지갑 전송) */
  title: string;
  result: ChainTxResult;
  /** 라벨 옆 덧붙임(예: 목업 배지) */
  meta?: ReactNode;
}) {
  const t = r.transfer;
  const label = (
    <span className="flex flex-col gap-1">
      <span className="flex flex-wrap items-center gap-1.5">
        {title}
        {meta}
      </span>
      {t && (
        <span className="text-xs font-normal text-fg-body">
          <span className="font-mono">{t.from.label}</span> →{" "}
          <span className="font-mono">{t.to.label}</span> · {t.amount}주
        </span>
      )}
    </span>
  );
  const replay = r.source === "replay";
  return (
    <article aria-label={`${title} 결과`}>
      <TxSignature
        label={label}
        status={r.ok ? "success" : "failed"}
        source={r.source}
        {...(r.signature ? { signature: r.signature } : {})}
        {...(r.explorerUrl ? { explorerUrl: r.explorerUrl } : {})}
        {...(r.error ? { rejection: toRejection(r.error) } : {})}
        {...(!r.ok && !r.error ? { reason: "체인에서 실패했습니다(사유 없음)" } : {})}
        {...(replay && r.recordedAt ? { time: formatDateTime(r.recordedAt) } : {})}
        {...(replay && r.notice ? { replayNotice: r.notice } : {})}
      />
    </article>
  );
}
