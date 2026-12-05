import {
  AppHeader,
  Button,
  ButtonLink,
  type StepItem,
  StepList,
  toWalletState,
  WalletCard,
} from "@bustar/ui";
import { useEffect, useRef } from "react";
import { Navigate, useNavigate, useSearchParams } from "react-router";
import { ApiError, errorMessage } from "../../api/client";
import { isMissingRoute, useCreateWallet, useMyWallet } from "../../api/queries/me";
import { safeNext } from "../../lib/next";
import { hasLiveSession, loginHref, useSession } from "../../stores/session";
import { NoticeFooter } from "../shell/NoticeFooter";
import { ServerPending } from "./ServerPending";

/*
 * 첫 지갑 만들기(/onboarding/wallet, design.md 12.8) — Google 첫 로그인 직후. 데모 투자자는 지갑이 있어 건너뛴다.
 * 지갑은 백엔드가 로그인 때 만든다(POST /auth/google). 대기(pending)면 한 번 다시 시도(POST /me/wallet)하고,
 * 상한(429 WALLET_LIMIT_REACHED) · 장애(503)는 사유 + 다시 시도. 화면은 받은 상태만 그린다.
 * 실패해도 로그인은 살아 있다 — 홈 · 종목 보기는 되고, 청약 · 보내기만 지갑이 생긴 뒤에.
 */
export function OnboardingWalletPage() {
  const [params] = useSearchParams();
  const next = safeNext(params.get("next"));
  const navigate = useNavigate();
  const live = useSession(hasLiveSession);
  const email = useSession((s) => s.user?.email || s.user?.displayName || "");
  const me = useMyWallet();
  const create = useCreateWallet();
  const tried = useRef(false);
  const w = me.data?.wallet;

  // 대기 지갑은 한 번 저절로 다시 시도한다(그 뒤로는 사람이 "다시 시도")
  useEffect(() => {
    if (w?.status.code === "pending" && !tried.current) {
      tried.current = true;
      create.mutate();
    }
  }, [w?.status.code, create]);

  if (!live) return <Navigate to={loginHref("/onboarding/wallet")} replace />;

  const errorCode = create.error instanceof ApiError ? create.error.code : undefined;
  const state = toWalletState(w?.status.code, {
    busy: me.isPending || create.isPending,
    errorCode: create.isError ? (errorCode ?? "FAILED") : null,
  });
  const ready = state === "ready" && Boolean(w?.publicKey);
  const kycDone = me.data?.kyc.status.code === "verified";
  const steps: StepItem[] = [
    { id: "google", label: "Google 계정 확인", state: "done", ...(email ? { meta: email } : {}) },
    {
      id: "key",
      label: "지갑 키 만들기 · 암호화 보관",
      description:
        ready || state === "creating"
          ? "서명 키는 BUSTAR 가 암호화해 보관하고 화면 · 응답에 나오지 않습니다."
          : "만들지 못했습니다 — 아래 사유를 확인해 주세요.",
      state: ready ? "done" : state === "creating" ? "current" : "failed",
      ...(state === "creating" ? { busy: true } : {}),
    },
    {
      id: "address",
      label: "지갑 주소 받기",
      description: "Solana devnet(시험용 네트워크)의 공개키 — 탐색기에서 볼 수 있습니다.",
      state: ready ? "done" : "todo",
    },
  ];

  return (
    <div className="mx-auto flex min-h-dvh max-w-app flex-col bg-bg">
      <AppHeader title="내 지갑 만들기" />
      <main className="flex flex-1 flex-col gap-5 px-4 pt-4 pb-8">
        {me.isError && isMissingRoute(me.error) ? (
          <ServerPending what="내 지갑" />
        ) : (
          <>
            <div className="flex flex-col gap-1">
              <h1 className="m-0 text-h2 font-bold text-fg">
                {ready
                  ? "내 지갑이 생겼습니다"
                  : state === "creating"
                    ? "내 지갑을 만들고 있습니다"
                    : "지갑을 아직 만들지 못했습니다"}
              </h1>
              <p className="m-0 text-sm text-fg-body">
                로그인한 계정마다 Solana devnet 에 지갑이 하나 만들어집니다. 실제 자산이 아닙니다.
              </p>
            </div>
            <StepList label="지갑 만들기 단계" steps={steps} />
            <WalletCard
              state={state}
              custody={w?.custody ?? "custodial"}
              {...(w?.publicKey ? { publicKey: w.publicKey } : {})}
              {...(w?.explorerUrl ? { explorerUrl: w.explorerUrl } : {})}
              {...(email ? { owner: email } : {})}
              {...(create.isError ? { error: errorMessage(create.error) } : {})}
              {...(me.isError ? { error: errorMessage(me.error) } : {})}
              onRetry={() => (me.isError ? void me.refetch() : create.mutate())}
              retrying={create.isPending}
            />
            {ready && (
              <div className="flex flex-col gap-2">
                {kycDone ? (
                  <Button block size="lg" onClick={() => navigate(next, { replace: true })}>
                    {next === "/" ? "홈으로" : "보던 화면으로"}
                  </Button>
                ) : (
                  <ButtonLink href="/wallet#kyc" size="lg" block>
                    KYC 신청하러 가기
                  </ButtonLink>
                )}
                <ButtonLink href="/wallet" variant="secondary" block>
                  내 지갑 보기
                </ButtonLink>
              </div>
            )}
            {!ready && state !== "creating" && (
              <ButtonLink href="/" variant="secondary" block>
                홈에서 둘러보기
              </ButtonLink>
            )}
          </>
        )}
      </main>
      <NoticeFooter />
    </div>
  );
}
