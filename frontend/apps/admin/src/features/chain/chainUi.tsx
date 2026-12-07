import { Alert, Button } from "@bustar/ui";
import { History, RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";
import { ApiError, errorMessage } from "../../api/client";

/*
 * 체인 쓰기 화면 도우미 — STAR Launch(S7) · 정산 · 분배 · 소각(S9)이 함께 쓴다.
 * 체인 거부(200 + ok:false)는 결과 칸(ChainTxCard)으로, HTTP 오류(게이트웨이 · RPC · 상태 충돌 · 응답 없음)는 여기로.
 */

/** 진행 시간(초) — 처리 중일 때만 센다 */
export function useElapsed(active: boolean): number {
  const [secs, setSecs] = useState(0);
  useEffect(() => {
    if (!active) {
      setSecs(0);
      return;
    }
    const started = Date.now();
    const t = setInterval(() => setSecs(Math.floor((Date.now() - started) / 1000)), 1000);
    return () => clearInterval(t);
  }, [active]);
  return secs;
}

/** 쓰기 실패(HTTP 오류)의 화면 말 — 체인 거부(200 + ok:false)는 여기 오지 않는다 */
export function ChainWriteError({
  error,
  onRetry,
  onReplay,
  retrying,
}: {
  error: unknown;
  onRetry: () => void;
  onReplay: (() => void) | undefined;
  retrying: boolean;
}) {
  const e = error instanceof ApiError ? error : undefined;
  const layer = typeof e?.details?.layer === "string" ? e.details.layer : undefined;
  const code = typeof e?.details?.code === "string" ? e.details.code : undefined;
  // 프로그램 오류 번호(502 CHAIN_FAILED details.customCode — §5.4). 서버 값 그대로, 없으면 빼기
  const customCode =
    typeof e?.details?.customCode === "number" ? String(e.details.customCode) : undefined;
  // 응답을 받지 못함(터널 시간 초과 · 끊김) — 서버는 끝까지 처리한다. 다시 보내기 전에 기록부터
  const noAnswer = !e || e.status === 0 || e.status === 504 || e.status === 524;
  const chainDown = e?.code === "CHAIN_FAILED" || e?.code === "CHAIN_UNAVAILABLE";
  const title = noAnswer
    ? "응답을 받지 못했습니다"
    : chainDown
      ? layer === "rpc"
        ? "체인 응답 없음 — 서명 없음"
        : "체인에 보내지 못함 — 서명 없음"
      : "실행하지 못했습니다";
  return (
    <Alert
      variant="danger"
      title={title}
      live
      action={
        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            size="sm"
            iconStart={<RefreshCw />}
            onClick={onRetry}
            loading={retrying}
          >
            다시 시도
          </Button>
          {onReplay && (
            <Button
              variant="ghost"
              size="sm"
              iconStart={<History />}
              onClick={onReplay}
              disabled={retrying}
            >
              사전 실행 기록으로 보이기
            </Button>
          )}
        </div>
      }
    >
      <p className="m-0">
        {noAnswer
          ? "서버는 요청을 끝까지 처리합니다. 아래 체인 호출 기록이 새로 읽힐 때 결과가 보이면 다시 보내지 마세요."
          : errorMessage(error)}
      </p>
      {(layer || code || customCode) && (
        <p className="m-0 mt-1 font-mono text-xs text-fg-muted">
          {[layer, code, customCode].filter(Boolean).join(" · ")}
        </p>
      )}
      {onReplay && (
        <p className="m-0 mt-1 text-xs text-fg-muted">
          "사전 실행 기록으로 보이기"는 라이브를 한 번 더 시도하고, 그래도 막히면 미리 실행해 devnet
          에 남긴 기록을 "사전 실행" 표시와 함께 보입니다.
        </p>
      )}
      {e && e.status >= 500 && (
        <p className="m-0 mt-1 font-mono text-xs text-fg-muted">요청 번호 {e.requestId}</p>
      )}
    </Alert>
  );
}
