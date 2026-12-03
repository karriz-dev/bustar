import { Badge } from "@bustar/ui";
import { AlertTriangle, CheckCircle2, Loader2, RefreshCw } from "lucide-react";
import { ApiError } from "../../api/client";
import { useHealth } from "../../api/queries/health";

function detailOf(error: unknown): string {
  if (error instanceof ApiError) return error.status === 0 ? "응답 없음" : `HTTP ${error.status}`;
  return "응답 없음";
}

/** API 연결 상태 — 색 + 아이콘 + 글자. 백엔드가 안 떠 있으면 "연결 안 됨"으로 조용히 보인다 */
export function HealthStatus() {
  const health = useHealth();
  const checking = health.isFetching;
  return (
    <div className="flex flex-col gap-0.5">
      <div className="flex items-center gap-2">
        <span className="text-2xs font-bold uppercase tracking-eyebrow text-fg-muted">API</span>
        <span aria-live="polite" className="flex min-w-0 flex-1">
          {health.isPending ? (
            <Badge tone="neutral" icon={<Loader2 className="animate-spin" />}>
              확인 중
            </Badge>
          ) : health.isError ? (
            <Badge tone="warning" icon={<AlertTriangle />}>
              연결 안 됨
            </Badge>
          ) : (
            <Badge tone="success" icon={<CheckCircle2 />}>
              연결됨
            </Badge>
          )}
        </span>
        <button
          type="button"
          onClick={() => health.refetch()}
          disabled={checking}
          aria-label="API 연결 다시 확인"
          title="다시 확인"
          className="-mr-1.5 inline-flex size-8 shrink-0 items-center justify-center rounded-md text-fg-muted hover:bg-surface-3 hover:text-fg disabled:cursor-wait"
        >
          <RefreshCw aria-hidden className={checking ? "size-3.5 animate-spin" : "size-3.5"} />
        </button>
      </div>
      <span className="text-xs text-fg-muted">
        /api/v1/health{health.isError ? ` · ${detailOf(health.error)}` : ""}
      </span>
    </div>
  );
}
