import { SPLASH_FADE_MS, SPLASH_MIN_MS, SplashScreen } from "@bustar/ui";
import { useEffect, useState } from "react";
import { InvestorLogin } from "./InvestorAccount";

export type SplashDemo = "loading" | "error" | "boot";

/** 갤러리가 흉내 내는 "앱 준비" 시간(세션 · 서버 확인). 실제 앱은 응답이 오는 때 */
const FAKE_READY_MS = 1200;

type Phase = "loading" | "error" | "leaving" | "gone";

/**
 * 투자자 앱 · 앱 시작 — design.md 12.15 의 예시.
 * loading: 멈춘 채로(3초가 넘으면 "불러오는 중" 글자) · error: 서버에 못 닿음 → 다시 시도 → 걷힘
 * boot: 최소 0.8초 · 준비되면 leaving(200ms 페이드) → 떼고 로그인(시작 경로 — 뒤로 단추 없음)
 * 다음 화면은 준비된 뒤(leaving)에 그린다 — 스플래시가 덮는 동안 아래에 화면을 두지 않는다.
 */
export function InvestorSplash({ demo = "boot" }: { demo?: SplashDemo }) {
  const [phase, setPhase] = useState<Phase>(demo === "error" ? "error" : "loading");

  useEffect(() => {
    if (demo === "loading") return;
    if (phase === "loading") {
      const t = window.setTimeout(
        () => setPhase("leaving"),
        Math.max(SPLASH_MIN_MS, FAKE_READY_MS),
      );
      return () => window.clearTimeout(t);
    }
    if (phase === "leaving") {
      const t = window.setTimeout(() => setPhase("gone"), SPLASH_FADE_MS);
      return () => window.clearTimeout(t);
    }
  }, [demo, phase]);

  return (
    <>
      {(phase === "leaving" || phase === "gone") && <InvestorLogin start />}
      {phase !== "gone" && (
        <SplashScreen
          state={phase === "error" ? "error" : "loading"}
          leaving={phase === "leaving"}
          onRetry={() => setPhase("loading")}
        />
      )}
    </>
  );
}
