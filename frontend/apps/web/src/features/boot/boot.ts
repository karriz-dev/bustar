import { SPLASH_FADE_MS, SPLASH_MIN_MS } from "@bustar/ui";
import type { QueryClient } from "@tanstack/react-query";
import { create } from "zustand";
import { errorMessage } from "../../api/client";
import { demoInvestorsQuery, publicConfigQuery, verifySession } from "../../api/queries/auth";
import { hasLiveSession, useSession } from "../../stores/session";

/*
 * 앱 부팅(스플래시, design.md 12.15) — 앱을 한 번 열 때(새 탭 · 새로고침) 한 번만 돈다. 화면 이동마다 다시 돌지 않는다.
 *   1) GET /public/config(로그인 화면이 같은 캐시를 쓴다)  2) 남은 세션이 있으면 GET /auth/me  3) 첫 화면 코드 조각
 *   를 함께 끝내고, 최소 SPLASH_MIN_MS(0.8초) 보인 뒤 SPLASH_FADE_MS(0.2초) 페이드로 걷힌다(leaving → ready).
 * - 서버에 못 닿으면 error(다시 시도 — 최소 시간을 다시 세지 않는다). 401 은 실패가 아니라 "로그인 안 됨"이다
 *   (세션을 지우고 관문이 로그인으로 보낸다).
 * - 스플래시는 주소가 아니다(history 에 남지 않는다). 부팅이 끝나기 전에는 화면(라우트)을 그리지 않는다 —
 *   확인 안 된 세션으로 관문이 판단하거나 내 정보를 부르지 않게.
 * - 화면 상태라 Zustand 에 둔다. 서버 값(설정 · 계정)은 TanStack Query 와 세션 저장소에.
 */

export type BootPhase = "booting" | "error" | "leaving" | "ready";

interface BootState {
  phase: BootPhase;
  /** error 일 때 화면에 보일 말 */
  error: string | null;
}

export const useBoot = create<BootState>()(() => ({ phase: "booting", error: null }));

/** 부팅이 끝나 화면(라우트)을 그려도 되는가 — 사라지는 중에도 밑에 그려 둔다 */
export function isBooted(s: Pick<BootState, "phase">): boolean {
  return s.phase === "leaving" || s.phase === "ready";
}

const timing = { minMs: SPLASH_MIN_MS, fadeMs: SPLASH_FADE_MS };

/** 시험용 — 기다림을 줄인다 */
export function configureBootTiming(next: Partial<typeof timing>): void {
  Object.assign(timing, next);
}

interface BootContext {
  queryClient: QueryClient;
  /** 함께 기다릴 것(첫 화면 코드 조각 등) */
  waitFor: Promise<unknown> | undefined;
  /** 앱을 연 시각(performance.now) — 최소 시간을 여기서 잰다 */
  startedAt: number;
}

let ctx: BootContext | null = null;
let runId = 0;

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, Math.max(0, ms)));

async function work(c: BootContext): Promise<void> {
  // 로그인이 안 된 채 열었으면 로그인 화면의 데모 계정도 미리 받아 둔다(실패해도 부팅은 막지 않는다)
  if (!hasLiveSession(useSession.getState())) void c.queryClient.prefetchQuery(demoInvestorsQuery);
  await Promise.all([c.queryClient.fetchQuery(publicConfigQuery), verifySession(), c.waitFor]);
}

async function run(minUntil: number): Promise<void> {
  const c = ctx;
  if (!c) return;
  const id = ++runId;
  try {
    await Promise.all([work(c), sleep(minUntil - performance.now())]);
    if (id !== runId) return;
    useBoot.setState({ phase: "leaving", error: null });
    setTimeout(() => {
      if (id === runId) useBoot.setState({ phase: "ready" });
    }, timing.fadeMs);
  } catch (e) {
    if (id !== runId) return;
    useBoot.setState({ phase: "error", error: errorMessage(e) });
  }
}

/** 앱 시작(main.tsx)에서 한 번. 두 번 불러도 한 번만 돈다 */
export function startBoot(
  queryClient: QueryClient,
  options: { waitFor?: Promise<unknown>; startedAt?: number } = {},
): void {
  if (ctx) return;
  const startedAt = options.startedAt ?? performance.now();
  ctx = { queryClient, waitFor: options.waitFor, startedAt };
  useBoot.setState({ phase: "booting", error: null });
  void run(startedAt + timing.minMs);
}

/** 스플래시의 "다시 시도" */
export function retryBoot(): void {
  if (!ctx || useBoot.getState().phase !== "error") return;
  useBoot.setState({ phase: "booting", error: null });
  void run(0);
}

/** 시험용 — 처음 상태로 */
export function resetBoot(): void {
  ctx = null;
  runId++;
  useBoot.setState({ phase: "booting", error: null });
}
