import {
  Alert,
  BottomSheet,
  Button,
  CustodialWalletNotice,
  cx,
  type DemoAccount,
  DemoAccountList,
  GoogleSignInSlot,
  IconButton,
  Logo,
  Skeleton,
  toKycStatus,
} from "@bustar/ui";
import { ChevronLeft, ShieldAlert, UsersRound } from "lucide-react";
import { useEffect, useState } from "react";
import { Navigate, useNavigate, useSearchParams } from "react-router";
import { ApiError, errorMessage } from "../../api/client";
import {
  useDemoInvestors,
  useDemoLogin,
  useGoogleLogin,
  usePublicConfig,
} from "../../api/queries/auth";
import type { User } from "../../api/types";
import { safeNext } from "../../lib/next";
import { hasLiveSession, useSession } from "../../stores/session";
import { NOTICE_ITEMS } from "../shell/NoticeFooter";
import { useGoogleButton } from "./google";

/*
 * 투자자 로그인 겸 가입(/login, design.md 12.8 · D-31 · D-26) — 앱의 첫 화면처럼(머리말 · 하단 탭 없음).
 * 배치는 스플래시(SplashScreen)와 같은 뼈대다: 위 빈 칸 · 로고 + 한 줄 · 아래 칸 · 고지 한 줄. 위 · 아래 칸이 같은 몫을
 * 나눠 로고가 스플래시와 같은 자리에 서고, 스플래시가 걷히면 아래 칸의 막대 자리에 로그인 행동이 드러난다.
 * - Google: /public/config 의 google.enabled 일 때만 공식 단추(GIS, "Google 계정으로 계속하기") → ID 토큰 → POST /auth/google.
 *   꺼져 있으면 Google 자리를 통째로 빼고 "데모 계정으로 둘러보기"가 주 단추가 된다.
 * - 데모 투자자 A · B · X: 하단 시트에서 고르면 공개 데모 비밀번호로 바로 로그인(D-26). 비밀번호는 화면에 보이지 않는다.
 * - 고지: 첫 화면(360 × 740) 안에 늘 두 줄 — "데모 서비스 · 실제 금융 계정이 아닙니다" + 공통 고지(가상 데이터 · 모의 연동 ·
 *   원금 비보장 · 예시). 긴 설명(Google 비밀번호 · 수탁형 지갑)은 "자세히" 시트로.
 * - 성공하면 Google 첫 로그인(가입) · 지갑 대기는 첫 지갑 화면, 아니면 보던 곳(?next=, 없으면 홈) — 모두 replace.
 * - 뒤로 단추는 앱 안에서 넘어왔을 때만(공유 페이지에서 청약하려다 온 경우 등).
 */

/** 스플래시와 같은 한 줄(덱 v2 표지 · concept.md) — 새 주장을 만들지 않는다 */
const TAGLINE = "부산의 무대를 금융으로, 투자자를 관객으로";

/** 데모 투자자 설명(design.md 12.8 — 이 계정으로 볼 수 있는 것) */
const demoText: Record<string, { name: string; description: string }> = {
  "investor-a": { name: "데모 투자자 A", description: "청약 · 배정 · 분배를 받은 투자자" },
  "investor-b": { name: "데모 투자자 B", description: "보내기를 받을 수 있는 지갑" },
  "investor-x": { name: "데모 투자자 X", description: "허가 목록 밖 — 보내면 체인이 거부" },
};

function toDemoAccount(u: User): DemoAccount {
  const t = demoText[u.username];
  return {
    id: u.username,
    name: t?.name ?? u.displayName,
    ...(t ? { description: t.description } : {}),
    kyc: toKycStatus(u.kycStatus),
  };
}

function loginError(e: unknown, what: "google" | "demo"): { title: string; body: string } {
  if (e instanceof ApiError && e.status === 429) {
    const wait = e.retryAfter ? ` ${e.retryAfter}초 뒤 다시 시도해 주세요.` : "";
    return { title: "요청이 많아 잠시 막혔습니다", body: `${e.message}${wait}` };
  }
  if (what === "google" && e instanceof ApiError && e.status === 401)
    return {
      title: "Google 계정을 확인하지 못했습니다",
      body: "다시 시도해 주세요. 계속되면 데모 계정으로 둘러볼 수 있습니다.",
    };
  return {
    title:
      what === "google" ? "Google 로 로그인하지 못했습니다" : "데모 계정으로 들어가지 못했습니다",
    body: errorMessage(e),
  };
}

function ErrorAlert({ err }: { err: { title: string; body: string } }) {
  return (
    <Alert variant={err.title.startsWith("요청이") ? "warning" : "danger"} title={err.title} live>
      <p>{err.body}</p>
    </Alert>
  );
}

/** Google 공식 단추(GIS 가 그린다 — 흰 단추 + G 표시, 글은 Google 번역 "Google 계정으로 계속하기") */
function GoogleBlock({
  clientId,
  onCredential,
  disabled,
}: {
  clientId: string;
  onCredential: (t: string) => void;
  disabled: boolean;
}) {
  const { slotRef, state } = useGoogleButton(clientId, onCredential, { text: "continue_with" });
  // Google 단추 iframe 은 밝은 문서다. 앱(color-scheme dark) 안에서는 브라우저가 iframe 바탕을 흰 사각으로 칠하므로
  // iframe 에만 light 를 준다(단추는 Google 이 그린 그대로). [bustar-designer] GoogleSignInSlot 으로 옮길 것
  return (
    <div
      className={cx(
        "flex justify-center [&_iframe]:[color-scheme:light]",
        disabled && "pointer-events-none opacity-60",
      )}
      aria-busy={disabled}
    >
      <GoogleSignInSlot slotRef={slotRef} state={state} note={null} />
    </div>
  );
}

/** 브랜드 그림 대신 조용한 한 줄 — 3 Scenes(홈 목록의 세 갈래). 장면 점 색은 토큰, 누르는 자리가 아니다 */
function ScenesLine() {
  const scenes = [
    { label: "FESTIVAL", dot: "bg-scene-festival" },
    { label: "STAGE", dot: "bg-scene-stage" },
    { label: "POP-UP", dot: "bg-scene-popup" },
  ];
  return (
    <p className="m-0 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-2xs font-bold tracking-eyebrow text-fg-muted">
      <span className="sr-only">부산 이번 주 — </span>
      {scenes.map((s) => (
        <span key={s.label} className="inline-flex items-center gap-1.5">
          <span aria-hidden className={cx("size-1.5 rounded-full", s.dot)} />
          {s.label}
        </span>
      ))}
    </p>
  );
}

/** "자세히" — 로그인 · 가입 · 지갑에 대한 긴 설명(첫 화면에서 뺀 것) */
function AboutSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="데모 서비스입니다 — 실제 금융 계정이 아닙니다"
      footer={
        <Button block onClick={onClose}>
          확인
        </Button>
      }
    >
      {open && (
        <div className="flex flex-col gap-4 text-sm text-fg">
          <ul className="m-0 flex list-disc flex-col gap-2 pl-5">
            <li>종목 · 수치는 가상 데이터이고, 예매 · 신탁 · 결제는 모의 연동입니다.</li>
            <li>투자계약증권은 원금이 보장되지 않습니다.</li>
            <li>
              Google 로 처음 들어오면 바로 가입되고, Solana devnet(시험용 네트워크)에 내 수탁형
              지갑이 만들어집니다.
            </li>
            <li>Google 비밀번호는 BUSTAR 에 오지 않습니다. 이메일 확인은 Google 이 합니다.</li>
            <li>데모 계정은 가입 없이 준비된 가상 투자자입니다(공개 데모 계정).</li>
          </ul>
          <CustodialWalletNotice variant="box" />
        </div>
      )}
    </BottomSheet>
  );
}

export function LoginPage() {
  const [params] = useSearchParams();
  const next = safeNext(params.get("next"));
  const navigate = useNavigate();
  const live = useSession(hasLiveSession);
  const config = usePublicConfig();
  const demo = useDemoInvestors();
  const demoLogin = useDemoLogin();
  const google = useGoogleLogin();
  const [sheet, setSheet] = useState<"demo" | "about" | null>(null);
  const googleOn = config.data?.google.enabled === true && Boolean(config.data.google.clientId);
  const demoOn = (demo.data?.length ?? 0) > 0;
  const busy = demoLogin.isPending || google.isPending;
  const canGoBack = ((window.history.state as { idx?: number } | null)?.idx ?? 0) > 0;
  const loadingWays = config.isPending || demo.isPending;

  // 시트를 연 채 화면을 떠나면(로그인 성공 → 이동) <dialog> 의 close 가 오지 않아 문서 스크롤 잠금이 남는다 — 떠날 때 푼다
  useEffect(
    () => () => {
      document.documentElement.style.overflow = "";
    },
    [],
  );

  // 로그인 성공 직후에는 아래 onSuccess 가 갈 곳을 정한다(여기서 먼저 되돌리지 않게)
  if (live && !demoLogin.isSuccess && !google.isSuccess) return <Navigate to={next} replace />;

  const onCredential = (idToken: string) =>
    google.mutate(idToken, {
      onSuccess: (res) => {
        const firstWallet = res.created || res.wallet.status.code !== "ready";
        navigate(firstWallet ? `/onboarding/wallet?next=${encodeURIComponent(next)}` : next, {
          replace: true,
        });
      },
    });

  const googleErr = google.isError ? loginError(google.error, "google") : null;
  const demoErr = demoLogin.isError ? loginError(demoLogin.error, "demo") : null;

  return (
    <div className="relative flex min-h-dvh flex-col overflow-x-hidden bg-bg pt-safe pb-safe">
      {canGoBack && (
        <div className="absolute inset-x-0 top-0 pt-safe">
          <div className="mx-auto w-full max-w-app px-2 pt-1">
            <IconButton label="뒤로" icon={<ChevronLeft />} onClick={() => navigate(-1)} />
          </div>
        </div>
      )}
      <main className="mx-auto flex w-full max-w-app flex-1 flex-col px-4">
        {/*
         * 스플래시와 같은 뼈대 — 위 빈 칸과 아래 칸이 남는 높이를 같은 몫으로 나눠 로고가 스플래시와 같은 자리에 선다.
         * 바탕 높이가 min-h(정해지지 않음)라 flex-1(0%)은 내용 높이로 풀린다 → 길이 basis 로 준다.
         * 위 칸 basis 40px = 이 화면 고지(세 줄)와 스플래시 고지(한 줄)의 높이 차이 — 그만큼 위를 더 비워 로고 자리를 맞춘다.
         */}
        <div aria-hidden className="min-h-10 grow basis-10" />
        <div className="flex flex-col items-center gap-3 text-center">
          <h1 className="sr-only">BUSTAR 투자자 로그인</h1>
          <Logo size="xl" tone="auto" decorative className="max-w-full flex-wrap justify-center" />
          <p className="m-0 text-balance text-md text-fg-body">{TAGLINE}</p>
        </div>
        <div className="flex grow basis-0 flex-col gap-6 pt-10 pb-6">
          <ScenesLine />
          <div className="mt-auto flex flex-col gap-3">
            {googleErr && <ErrorAlert err={googleErr} />}
            {loadingWays ? (
              <div aria-hidden className="flex flex-col gap-3">
                <Skeleton className="h-11 w-full" />
                <Skeleton className="h-11 w-full" />
                <span role="status" className="sr-only">
                  로그인 방법을 불러오는 중
                </span>
              </div>
            ) : (
              <>
                {googleOn && config.data?.google.clientId && (
                  <GoogleBlock
                    clientId={config.data.google.clientId}
                    onCredential={onCredential}
                    disabled={busy}
                  />
                )}
                {demoOn && (
                  <Button
                    variant={googleOn ? "secondary" : "primary"}
                    block
                    iconStart={<UsersRound />}
                    onClick={() => setSheet("demo")}
                    disabled={busy}
                    aria-haspopup="dialog"
                  >
                    데모 계정으로 둘러보기
                  </Button>
                )}
                {!googleOn && !demoOn && (
                  <Alert variant="warning" title="지금은 로그인할 수 없습니다">
                    <p>
                      {demo.isError
                        ? errorMessage(demo.error)
                        : "데모 계정을 불러오지 못했습니다. 잠시 뒤 다시 시도해 주세요."}
                    </p>
                  </Alert>
                )}
              </>
            )}
            <p className="m-0 flex flex-wrap items-center justify-center gap-x-1 text-center text-xs text-fg-body">
              {googleOn
                ? "처음이면 바로 가입되고 devnet 수탁 지갑이 만들어집니다."
                : "가입 없이 준비된 가상 투자자로 둘러봅니다."}
              <button
                type="button"
                onClick={() => setSheet("about")}
                aria-haspopup="dialog"
                className="inline-flex min-h-(--bx-touch) items-center rounded-sm px-1 font-semibold text-fg underline underline-offset-2"
              >
                자세히
              </button>
            </p>
          </div>
        </div>
        {/* 규제 표시(design.md 9) — 첫 화면 안에 늘. 스플래시 고지 줄과 같은 자리 · 모양 */}
        <p className="m-0 pb-4 text-center text-xs font-medium text-fg">
          <span className="inline-flex items-center gap-1.5 font-bold">
            <ShieldAlert aria-hidden className="size-4 shrink-0" />
            데모 서비스 · 실제 금융 계정이 아닙니다
          </span>
          {/* 항목 사이에서만 줄을 바꾼다(" · 예시"가 줄 머리에 남지 않게) */}
          <span className="block">
            {NOTICE_ITEMS.map((t, i) => (
              <span key={t}>
                <span className="whitespace-nowrap">{t}</span>
                {/* 점 앞은 붙는 빈칸(줄 머리에 점이 오지 않게), 점 뒤에서만 줄을 바꾼다 */}
                {i < NOTICE_ITEMS.length - 1 ? "\u00a0· " : ""}
              </span>
            ))}
          </span>
        </p>
      </main>

      <BottomSheet
        open={sheet === "demo"}
        onClose={() => setSheet(null)}
        title="데모 계정으로 둘러보기"
        description="가입 없이 준비된 가상 투자자로 바로 들어갑니다. 실제 금융 계정이 아닙니다."
      >
        {sheet === "demo" && (
          <div className="flex flex-col gap-3">
            {demoErr && <ErrorAlert err={demoErr} />}
            <DemoAccountList
              title="공개 데모 계정"
              note={null}
              accounts={(demo.data ?? []).map(toDemoAccount)}
              pendingId={demoLogin.isPending ? demoLogin.variables : null}
              disabled={busy}
              onSelect={(username) =>
                demoLogin.mutate(username, { onSuccess: () => navigate(next, { replace: true }) })
              }
            />
          </div>
        )}
      </BottomSheet>
      <AboutSheet open={sheet === "about"} onClose={() => setSheet(null)} />
    </div>
  );
}
