import { FlagBadge } from "@bustar/ui";
import { ListChecks } from "lucide-react";
import type { AgentInfo } from "../../api/types";
import { formatDateTime } from "../../lib/format";

/*
 * STAR Agent 응답의 출처(docs/api.md §6.1 agent.source) 표시 — R0.5 "대체 경로를 쓰면 배지".
 *   live     → AI 초안(사람 승인 전)
 *   cache    → AI 초안 + 캐시 응답
 *   fallback → 대체 응답 · 규칙 문장(AI 가 쓰지 않음 — AI 초안 배지를 달지 않는다)
 * [임시] @bustar/ui FlagBadge 에 "대체 응답" 종류가 없어 같은 모양(테두리 사각 + 아이콘)을 앱 안에 두었다
 *   — [bustar-designer] FlagBadge kind="fallback" 요청.
 */

const fallbackReasons: Record<string, string> = {
  unconfigured: "AI 키 없음",
  cache_only: "캐시 전용 모드",
  limit_user: "계정 하루 상한",
  limit_global: "전체 하루 상한",
  timeout: "AI 응답 시간 초과",
  upstream_error: "AI 서버 오류",
  invalid_output: "AI 응답이 검사를 통과하지 못함",
  refusal: "AI 가 답하지 않음",
  not_generated: "아직 AI 문장을 만들지 않음",
  mock: "서버 연결 전 목업",
};

export function fallbackReasonText(reason: string): string {
  return fallbackReasons[reason] ?? (reason || "사유 없음");
}

/** 대체 응답 배지 — FlagBadge 와 같은 모양(임시) */
export function FallbackBadge({ label = "대체 응답 · 규칙 문장" }: { label?: string }) {
  return (
    <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-sm border border-line-strong px-1.5 py-0.5 text-2xs font-semibold text-fg-body">
      <ListChecks aria-hidden className="size-3" />
      {label}
    </span>
  );
}

/** 출처 배지 묶음 */
export function AgentSourceBadges({ agent }: { agent: AgentInfo }) {
  if (agent.source === "fallback") return <FallbackBadge />;
  return (
    <>
      <FlagBadge kind="ai-draft" />
      {agent.source === "cache" && <FlagBadge kind="cached" />}
    </>
  );
}

/** 출처 한 줄 설명: 모델 · 시간 · 대체 사유 */
export function agentMeta(agent: AgentInfo): string {
  if (agent.source === "fallback") {
    return `규칙 기반 대체 응답 — ${fallbackReasonText(agent.fallbackReason)}`;
  }
  const when = formatDateTime(agent.generatedAt);
  if (agent.source === "cache") return `${agent.model} · 같은 입력의 이전 응답(${when} 생성)`;
  const secs = (agent.latencyMs / 1000).toFixed(1);
  return `${agent.model} · 방금 생성 · ${secs}초`;
}
