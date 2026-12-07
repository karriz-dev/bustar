import { CloudOff, RotateCw, ShieldAlert } from "lucide-react";
import { type ReactNode, useEffect, useState } from "react";
import { cx } from "../../utils/cx";
import { Wordmark } from "../Brand/Wordmark";
import { Button } from "../Button/Button";

/** 스플래시를 적어도 이만큼 보인다(빨리 준비돼도 번쩍이지 않게) — design.md 7.5 · 12.15 */
export const SPLASH_MIN_MS = 800;
/** 사라지는 페이드 길이(= --bx-dur-base). 이 시간 뒤 쓰는 쪽이 뗀다 */
export const SPLASH_FADE_MS = 200;
/** 하단 규제 표시 기본 문구. 바꿀 수 있어도 지울 수 없다(9장) */
export const SPLASH_NOTICE_TEXT = "가상 데이터 · 모의 연동 · 원금 비보장";
/** 서버에 못 닿았을 때 기본 문장(8.4) */
export const SPLASH_ERROR_TEXT = "서버에 연결하지 못했습니다. 잠시 뒤 다시 시도해 주세요.";

/** 이만큼 넘게 불러오면 글자 "불러오는 중"을 보인다(11장 — 3초 넘으면 글자 안내) */
const SLOW_MS = 3000;
/** 덱 v2 표지 · concept.md 의 한 줄 — 새 주장을 만들지 않는다 */
const TAGLINE = "부산의 축제를 금융으로, 투자자를 관객으로";

export interface SplashScreenProps {
  /** loading(기본): 앱이 세션 · 서버를 확인하는 중 · error: 서버에 못 닿음(스스로 사라지지 않는다) */
  state?: "loading" | "error";
  /** error 일 때 보일 문장. 기본 SPLASH_ERROR_TEXT */
  message?: string;
  /** error 일 때 "다시 시도" 단추 */
  onRetry?: () => void;
  /** true 면 페이드로 걷힌다(움직임 줄이기면 바로). 그동안 누를 수 없고 낭독기에서 빠진다 */
  leaving?: boolean;
  /** 하단 규제 표시 바꾸기. 비우면(null · false · "") 기본 문구 — 지울 수 없다 */
  notice?: ReactNode;
  className?: string;
}

/**
 * 투자자 앱 시작 화면(design.md 7.5 · 12.15). 화면 전체를 덮는 층 하나 —
 * 워드마크 · 한 줄 · 상태(짧은 막대 / 오류 + 다시 시도) · 하단 규제 표시.
 * 시간(최소 0.8초 · 준비되면 leaving · 페이드 뒤 떼기)은 쓰는 쪽이 갖는다.
 */
export function SplashScreen({
  state = "loading",
  message,
  onRetry,
  leaving = false,
  notice,
  className,
}: SplashScreenProps) {
  const loading = state === "loading";
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    setSlow(false);
    if (!loading) return;
    const timer = window.setTimeout(() => setSlow(true), SLOW_MS);
    return () => window.clearTimeout(timer);
  }, [loading]);

  const noticeContent =
    notice === undefined || notice === null || notice === false || notice === ""
      ? SPLASH_NOTICE_TEXT
      : notice;

  return (
    <div
      data-state={state}
      data-leaving={leaving || undefined}
      aria-hidden={leaving || undefined}
      inert={leaving || undefined}
      className={cx(
        "fixed inset-x-0 top-0 z-(--bx-z-splash) flex h-dvh flex-col overflow-y-auto overflow-x-hidden bg-bg pt-safe pb-safe",
        "transition-opacity duration-(--bx-dur-base) ease-out motion-reduce:transition-none",
        leaving && "pointer-events-none opacity-0",
        className,
      )}
    >
      <div className="mx-auto flex w-full max-w-app flex-1 flex-col px-4">
        {/* 위 · 아래 빈 칸이 같은 몫을 나눠 워드마크가 두 상태에서 같은 자리(세로 가운데)에 선다 */}
        <div aria-hidden className="min-h-10 flex-1" />
        <div className="flex flex-col items-center gap-3 text-center">
          {/* 글자를 크게 키워 폭이 모자라면 별이 위로 내려앉는다(가로 넘침 없음) */}
          <Wordmark size="lg" className="max-w-full flex-wrap justify-center" />
          <p className="m-0 text-balance text-md text-fg-body">{TAGLINE}</p>
        </div>
        <div className="flex flex-1 flex-col items-center pt-10 pb-6 text-center">
          {loading ? (
            <div
              role="status"
              aria-label="BUSTAR 불러오는 중"
              className="flex flex-col items-center gap-3"
            >
              <span
                aria-hidden
                className="block h-0.5 w-16 overflow-hidden rounded-full bg-surface-3 motion-reduce:hidden"
              >
                <span className="block h-full w-3/8 animate-splash-bar rounded-full bg-accent" />
              </span>
              <span
                data-slow={slow || undefined}
                className={cx(
                  "text-xs text-fg-muted",
                  slow ? "block" : "hidden motion-reduce:block",
                )}
              >
                불러오는 중
              </span>
            </div>
          ) : (
            <div className="flex w-full flex-col items-center gap-5">
              <div role="alert" className="flex flex-col items-center gap-3">
                <CloudOff aria-hidden className="size-8 text-danger" />
                <p className="m-0 max-w-xs text-balance text-md font-semibold text-fg">
                  {message || SPLASH_ERROR_TEXT}
                </p>
              </div>
              {onRetry && (
                <Button onClick={onRetry} iconStart={<RotateCw />}>
                  다시 시도
                </Button>
              )}
            </div>
          )}
        </div>
        <div className="flex items-start justify-center gap-1.5 pb-4 text-center text-xs font-medium text-fg">
          <ShieldAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
          <div className="min-w-0">{noticeContent}</div>
        </div>
      </div>
    </div>
  );
}
