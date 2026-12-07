import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { AgentInfo } from "../../api/types";
import { AgentSourceBadges, agentMeta } from "./AgentSource";

afterEach(cleanup);

const seed: AgentInfo = {
  source: "fallback",
  fallbackReason: "seed",
  task: "filing",
  model: "rules",
  promptVersion: "",
  generatedAt: "2026-12-07T00:00:00Z",
  latencyMs: 0,
  usage: { inputTokens: 0, outputTokens: 0 },
};

describe("STAR Agent 출처 — 데모 리셋 시드(§6.1 fallbackReason seed)", () => {
  it("대체 응답 경고가 아니라 '데모 시작 상태' 배지 하나, AI 초안으로 보이지 않는다", () => {
    render(<AgentSourceBadges agent={seed} />);
    expect(screen.getByText("데모 시작 상태")).toBeTruthy();
    expect(screen.queryByText("AI 초안")).toBeNull();
    expect(screen.queryByText(/대체 응답/)).toBeNull();
    expect(agentMeta(seed)).toContain("AI 가 쓰지 않음");
  });
});
