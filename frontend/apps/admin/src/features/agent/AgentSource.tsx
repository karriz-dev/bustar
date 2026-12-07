import { FlagBadge } from "@bustar/ui";
import type { AgentInfo } from "../../api/types";
import { formatDateTime } from "../../lib/format";

/*
 * STAR Agent 응답의 출처(docs/api.md §6.1 agent.source) 표시 — R0.5 "대체 경로를 쓰면 배지".
 *   live     → AI 초안(사람 승인 전)
 *   cache    → AI 초안 + 캐시 응답
 *   fallback → 대체 응답 · 규칙 문장(AI 가 쓰지 않음 — AI 초안 배지를 달지 않는다)
 *   fallback + seed → "데모 시작 상태"(리셋 프리셋의 시드 — 경고가 아님, AI 초안으로 보이지 않게)
 *   대체 응답이면 FlagBadge kind="fallback" 하나만(규칙 문장) — AI 초안 배지와 함께 달지 않는다.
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
  seed: "데모 시작 상태(리셋 프리셋이 넣은 고정 본문 · 규칙 분류)",
};

/** 데모 리셋 프리셋이 넣은 시드(§6.1 fallbackReason "seed") — "대체 응답" 경고가 아니라 시작 상태로 */
export function isSeed(agent: AgentInfo): boolean {
  return agent.source === "fallback" && agent.fallbackReason === "seed";
}

export function fallbackReasonText(reason: string): string {
  return fallbackReasons[reason] ?? (reason || "사유 없음");
}

/** 출처 배지 묶음 */
export function AgentSourceBadges({ agent }: { agent: AgentInfo }) {
  if (isSeed(agent)) return <FlagBadge kind="pre-executed" label="데모 시작 상태" />;
  if (agent.source === "fallback")
    return <FlagBadge kind="fallback" label="대체 응답 · 규칙 문장" />;
  return (
    <>
      <FlagBadge kind="ai-draft" />
      {agent.source === "cache" && <FlagBadge kind="cached" />}
    </>
  );
}

/** 출처 한 줄 설명: 모델 · 시간 · 대체 사유 */
export function agentMeta(agent: AgentInfo): string {
  if (isSeed(agent)) return "데모 시작 상태 — 리셋 프리셋이 넣은 규칙 문장(AI 가 쓰지 않음)";
  if (agent.source === "fallback") {
    return `규칙 기반 대체 응답 — ${fallbackReasonText(agent.fallbackReason)}`;
  }
  const when = formatDateTime(agent.generatedAt);
  if (agent.source === "cache") return `${agent.model} · 같은 입력의 이전 응답(${when} 생성)`;
  const secs = (agent.latencyMs / 1000).toFixed(1);
  return `${agent.model} · 방금 생성 · ${secs}초`;
}
