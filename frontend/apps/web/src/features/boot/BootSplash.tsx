import { SplashScreen } from "@bustar/ui";
import { retryBoot, useBoot } from "./boot";

/**
 * 앱을 열 때의 스플래시(design.md 12.15) — 라우터 바깥에 겹쳐 둔다(주소가 아니라 history 에 남지 않는다).
 * 부팅이 끝나면(leaving) 페이드로 걷히고, ready 면 뗀다. 하단 규제 표시는 SplashScreen 기본 문구
 * (가상 데이터 · 모의 연동 · 원금 비보장)를 그대로 쓴다.
 */
export function BootSplash() {
  const phase = useBoot((s) => s.phase);
  const error = useBoot((s) => s.error);
  if (phase === "ready") return null;
  return (
    <SplashScreen
      state={phase === "error" ? "error" : "loading"}
      {...(phase === "error" && error ? { message: error } : {})}
      onRetry={retryBoot}
      leaving={phase === "leaving"}
    />
  );
}
