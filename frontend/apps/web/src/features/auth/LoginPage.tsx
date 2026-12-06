import {
  Alert,
  AppHeader,
  AuthDivider,
  CustodialWalletNotice,
  cx,
  type DemoAccount,
  DemoAccountList,
  GoogleSignInSlot,
  toKycStatus,
  Wordmark,
} from "@bustar/ui";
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
import { NoticeFooter } from "../shell/NoticeFooter";
import { useGoogleButton } from "./google";

/*
 * 투자자 로그인 겸 가입(/login, design.md 12.8 · D-31 · D-26). 하단 탭 없음. 앱을 열면 스플래시 뒤 로그인 안 됐으면 여기로 온다.
 * - Google: /public/config 의 google.enabled 일 때만 공식 단추(GIS) → ID 토큰 → POST /auth/google.
 *   처음이면 그대로 가입 + devnet 수탁 지갑(단추 아래 한 줄). 꺼져 있으면 Google 자리를 통째로 빼고 데모 투자자만.
 * - 데모 투자자 A · B · X: 공개 데모 비밀번호로 바로 로그인(D-26). 비밀번호는 화면에 보이지 않는다.
 * - Google 첫 로그인(가입) · 지갑 대기면 첫 지갑 화면으로, 아니면 보던 곳(?next=, 없으면 홈)으로 — 모두 replace(뒤로 가기에 로그인이 남지 않게).
 * - 뒤로 단추는 앱 안에서 넘어왔을 때만(공유 페이지에서 청약하려다 온 경우 등). 앱을 열자마자 온 경우엔 돌아갈 곳이 없다.
 */

/** Google 단추 아래 한 줄 — 처음이면 가입 + 수탁 지갑 */
const GOOGLE_SIGNUP_NOTE =
  "처음이면 이 단추로 바로 가입되고, Solana devnet 에 내 수탁형 지갑이 만들어집니다. Google 비밀번호는 BUSTAR 에 오지 않습니다.";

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
      body: "다시 시도해 주세요. 계속되면 데모 투자자로 둘러볼 수 있습니다.",
    };
  return {
    title:
      what === "google" ? "Google 로 로그인하지 못했습니다" : "데모 투자자로 들어가지 못했습니다",
    body: errorMessage(e),
  };
}

function GoogleBlock({
  clientId,
  onCredential,
  disabled,
}: {
  clientId: string;
  onCredential: (t: string) => void;
  disabled: boolean;
}) {
  const { slotRef, state } = useGoogleButton(clientId, onCredential);
  // Google 단추 iframe 은 밝은 문서다. 앱(color-scheme dark) 안에서는 브라우저가 iframe 바탕을 흰 사각으로 칠하므로
  // iframe 에만 light 를 준다(단추는 Google 이 그린 그대로). [bustar-designer] GoogleSignInSlot 으로 옮길 것
  return (
    <div
      className={cx(
        "[&_iframe]:[color-scheme:light]",
        disabled && "pointer-events-none opacity-60",
      )}
      aria-busy={disabled}
    >
      <GoogleSignInSlot slotRef={slotRef} state={state} note={GOOGLE_SIGNUP_NOTE} />
    </div>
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
  const googleOn = config.data?.google.enabled === true && Boolean(config.data.google.clientId);
  const busy = demoLogin.isPending || google.isPending;
  const canGoBack = ((window.history.state as { idx?: number } | null)?.idx ?? 0) > 0;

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

  const err = google.isError
    ? loginError(google.error, "google")
    : demoLogin.isError
      ? loginError(demoLogin.error, "demo")
      : null;

  return (
    <div className="mx-auto flex min-h-dvh max-w-app flex-col bg-bg">
      <AppHeader title="로그인" {...(canGoBack ? { onBack: () => navigate(-1) } : {})} />
      <main className="flex flex-1 flex-col gap-5 px-4 pt-4 pb-8">
        <div className="flex flex-col gap-2">
          <Wordmark />
          <h1 className="m-0 text-h2 font-bold text-fg">BUSTAR 투자자 로그인</h1>
          <p className="m-0 text-sm text-fg-body">
            부산의 공연 · 행사 종목을 보고 데모로 청약 흐름을 해 볼 수 있습니다.
          </p>
        </div>
        <Alert variant="regulatory" title="데모 서비스입니다 — 실제 금융 계정이 아닙니다">
          <p>
            종목 · 수치는 가상 데이터이고, 지갑은 Solana devnet(시험용 네트워크)에 만들어집니다.
            투자계약증권은 원금이 보장되지 않습니다.
          </p>
        </Alert>
        {err && (
          <Alert
            variant={err.title.startsWith("요청이") ? "warning" : "danger"}
            title={err.title}
            live
          >
            <p>{err.body}</p>
          </Alert>
        )}
        {googleOn && config.data?.google.clientId && (
          <>
            <GoogleBlock
              clientId={config.data.google.clientId}
              onCredential={onCredential}
              disabled={busy}
            />
            <AuthDivider />
          </>
        )}
        {demo.data && demo.data.length > 0 ? (
          <DemoAccountList
            accounts={demo.data.map(toDemoAccount)}
            pendingId={demoLogin.isPending ? demoLogin.variables : null}
            disabled={busy}
            onSelect={(username) =>
              demoLogin.mutate(username, { onSuccess: () => navigate(next, { replace: true }) })
            }
          />
        ) : demo.isPending || config.isPending ? (
          <p className="m-0 text-sm text-fg-muted" role="status">
            로그인 방법을 불러오는 중…
          </p>
        ) : (
          !googleOn && (
            <Alert variant="warning" title="지금은 로그인할 수 없습니다">
              <p>데모 계정을 불러오지 못했습니다. 잠시 뒤 다시 시도해 주세요.</p>
            </Alert>
          )
        )}
        <CustodialWalletNotice variant="box" />
      </main>
      <NoticeFooter />
    </div>
  );
}
