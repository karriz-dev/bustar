import { describeChainRejection, TxSignature, type TxSignatureProps } from "@bustar/ui";
import type { ReactNode } from "react";
import type { ChainError, ChainSource } from "../../api/types";
import { formatDateTime } from "../../lib/format";

/*
 * 체인 결과 칸 — docs/api.md §5.4 · docs/chain-api.md §3.3 · §3.8, design.md 8.5 · 10. @bustar/ui TxSignature 에 맡긴다.
 * - 서명 · 탐색기 링크는 서버가 준 값만 보인다(꾸미지 않는다). 실패도 서명 · 탐색기와 함께 또렷하게.
 * - 거부는 error.layer 로 두 겹(rejection): token-2022 → "KYC 전 — 계정 잠김"(① 거부 · ② 가지 않음),
 *   hook → "허가 목록 거부"(① 통과 · ② 거부). 문구는 라이브러리 describeChainRejection(design.md 8.5 정본).
 * - source "replay" 는 상태(성공 · 실패)를 그대로 두고 "사전 실행" 배지 · 안내 줄 · 기록 시각(recordedAt).
 */

/** 쓰기 응답(ChainResult)과 호출 기록(ChainOp)이 함께 가진 칸 */
export interface ChainView {
  ok: boolean;
  /** none = 체인에 가지 못함(호출 기록에만) */
  source: ChainSource | "none";
  signature: string | null;
  explorerUrl: string | null;
  error: (Pick<ChainError, "layer" | "code"> & Partial<ChainError>) | null;
  recordedAt?: string | undefined;
  notice?: string | undefined;
  commitment?: string | null | undefined;
  slot?: number | undefined;
  repeated?: boolean | undefined;
}

/** ACCOUNT_FROZEN 에서 잠긴 쪽 — 서버 error.frozen 이 없으면 고르지 않는다(지어내지 않음) */
function frozenSide(e: Partial<ChainError>): "sender" | "recipient" | undefined {
  if (e.frozen?.recipient) return "recipient";
  if (e.frozen?.sender) return "sender";
  return undefined;
}

export function toRejection(
  e: NonNullable<ChainView["error"]>,
): NonNullable<TxSignatureProps["rejection"]> {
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

export function ChainTxCard({
  title,
  result: r,
  transfer,
  time,
  meta,
}: {
  /** 무엇(예: 비인가 지갑 전송) */
  title: string;
  result: ChainView;
  /** 보낸 쪽 → 받는 쪽 · 수량(요청 또는 게이트웨이 detail.transfer) */
  transfer?: { from: string; to: string; amount?: string | number | undefined } | undefined;
  /** 라이브 결과의 시각(호출 기록 createdAt) */
  time?: string | undefined;
  /** 라벨 옆 덧붙임 */
  meta?: ReactNode;
}) {
  const label = (
    <span className="flex flex-col gap-1">
      <span className="flex flex-wrap items-center gap-1.5">
        {title}
        {meta}
      </span>
      {transfer && (
        <span className="text-xs font-normal text-fg-body">
          <span className="font-mono">{transfer.from}</span> →{" "}
          <span className="font-mono">{transfer.to}</span>
          {transfer.amount !== undefined && <> · {String(transfer.amount)}주</>}
        </span>
      )}
    </span>
  );
  const replay = r.source === "replay";
  const shownTime = replay ? r.recordedAt : time;
  return (
    <article aria-label={`${title} 결과`}>
      <TxSignature
        label={label}
        status={r.ok ? "success" : "failed"}
        source={replay ? "replay" : "live"}
        {...(r.signature ? { signature: r.signature } : {})}
        {...(r.signature && r.explorerUrl ? { explorerUrl: r.explorerUrl } : {})}
        {...(r.error ? { rejection: toRejection(r.error) } : {})}
        {...(!r.ok && !r.error ? { reason: "체인에서 실패했습니다(사유 없음)" } : {})}
        {...(shownTime ? { time: formatDateTime(shownTime) } : {})}
        {...(replay && r.notice ? { replayNotice: r.notice } : {})}
        {...(r.commitment ? { commitment: r.commitment } : {})}
        {...(r.slot !== undefined ? { slot: r.slot } : {})}
        {...(r.repeated ? { repeated: true } : {})}
      />
    </article>
  );
}

/** 처리 중 칸 — 체인 응답을 기다리는 동안(수십 초 걸릴 수 있다) */
export function ChainPendingCard({ title, seconds }: { title: string; seconds: number }) {
  return (
    <article aria-label={`${title} 처리 중`} aria-busy="true">
      <TxSignature
        label={title}
        status="pending"
        // 라이브러리가 "체인 응답을 기다리는 중입니다." 를 이미 적는다 — 여기서는 지난 시간 · 안내만(같은 말 두 번 X)
        reason={`${seconds}초 지남 — devnet 착지 확인까지 수십 초 걸릴 수 있습니다. 화면을 떠나도 서버가 끝까지 처리합니다.`}
      />
    </article>
  );
}
