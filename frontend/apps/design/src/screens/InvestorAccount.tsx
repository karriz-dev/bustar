import {
  Alert,
  AppHeader,
  AuthDivider,
  Button,
  ButtonLink,
  CustodialWalletNotice,
  DataNotice,
  DemoAccountList,
  GoogleSignInSlot,
  StepList,
  WalletCard,
  type WalletState,
  Wordmark,
} from "@bustar/ui";
import { useState } from "react";
import { demoInvestors, investor } from "../data/wave27";

const NOTICE = ["화면 예시", "가상 데이터", "모의 연동", "Solana devnet"];

/**
 * 투자자 앱 · 로그인 — design.md 12.8 의 예시. Google 단추는 GIS 가 그리므로 갤러리는 자리만 보인다.
 * google=false 는 Google 설정이 없을 때(google.enabled: false) — Google 자리를 통째로 뺀다.
 * start 는 스플래시에서 이어진 앱 시작 경로(12.15) — 뒤로 단추 없음. 로그인을 건너뛰는 길은 없다(D-32).
 */
export function InvestorLogin({
  google = true,
  start = false,
}: {
  google?: boolean;
  start?: boolean;
}) {
  const [pending, setPending] = useState<string | null>(null);
  return (
    <div className="mx-auto flex min-h-dvh max-w-app flex-col bg-bg">
      <AppHeader title="로그인" onBack={start ? undefined : () => history.back()} sticky={false} />
      <main className="flex flex-1 flex-col gap-6 px-4 pt-6 pb-8">
        <div className="flex flex-col gap-2">
          <Wordmark />
          <h1 className="m-0 text-h1 font-bold tracking-tight text-fg">BUSTAR 투자자 로그인</h1>
          <p className="m-0 text-md text-fg-body">
            부산의 공연 · 행사 종목을 보고 데모로 청약 흐름을 해 볼 수 있습니다.
          </p>
        </div>
        <Alert variant="regulatory" title="데모 서비스입니다 — 실제 금융 계정이 아닙니다">
          <p>
            종목 · 수치는 가상 데이터이고, 지갑은 Solana devnet(시험용 네트워크)에 만들어집니다.
            투자계약증권은 원금이 보장되지 않습니다.
          </p>
        </Alert>
        {google && (
          <>
            <GoogleSignInSlot placeholder />
            <AuthDivider />
          </>
        )}
        <DemoAccountList
          accounts={demoInvestors}
          onSelect={(id) => setPending(id)}
          pendingId={pending}
        />
        <CustodialWalletNotice variant="box" />
      </main>
      <DataNotice items={NOTICE} />
    </div>
  );
}

const onboardTitle: Record<WalletState, string> = {
  creating: "내 지갑을 만들고 있습니다",
  ready: "내 지갑이 생겼습니다",
  failed: "내 지갑 만들기",
  limited: "내 지갑 만들기",
};

/** 투자자 앱 · 첫 로그인 직후 지갑 만들기 — design.md 12.8(creating · ready · failed · limited) */
export function InvestorOnboard({ state = "creating" }: { state?: WalletState }) {
  const keyStep =
    state === "creating"
      ? ({ state: "current", busy: true } as const)
      : state === "ready"
        ? ({ state: "done" } as const)
        : ({ state: "failed" } as const);
  return (
    <div className="mx-auto flex min-h-dvh max-w-app flex-col bg-bg">
      <AppHeader brand sticky={false} />
      <main className="flex flex-1 flex-col gap-5 px-4 pt-6 pb-8">
        <h1 className="m-0 text-h1 font-bold tracking-tight text-fg">{onboardTitle[state]}</h1>
        <StepList
          label="지갑 만들기 단계"
          steps={[
            {
              id: "google",
              label: "Google 계정 확인",
              description: investor.email,
              state: "done",
            },
            {
              id: "key",
              label: "지갑 키 만들기 · 암호화 보관",
              description:
                state === "failed"
                  ? "체인 게이트웨이가 응답하지 않았습니다."
                  : state === "limited"
                    ? "데모 지갑을 만들 수 있는 수를 넘었습니다."
                    : "키는 BUSTAR 가 암호화해 보관합니다. 개인키는 화면에 나오지 않습니다.",
              ...keyStep,
            },
            {
              id: "address",
              label: "지갑 주소 받기",
              state: state === "ready" ? "done" : "todo",
            },
          ]}
        />
        <WalletCard
          state={state}
          publicKey={investor.wallet}
          explorerUrl={investor.explorer}
          owner={investor.email}
          onRetry={() => {}}
        />
        {state === "ready" && (
          <div className="flex flex-col gap-2">
            <Button block size="lg">
              KYC 신청하러 가기
            </Button>
            <ButtonLink href="?screen=investor-wallet" block>
              내 지갑 보기
            </ButtonLink>
          </div>
        )}
        {state === "limited" && (
          <ButtonLink href="?screen=investor-login" block>
            데모 투자자로 둘러보기
          </ButtonLink>
        )}
      </main>
      <DataNotice items={NOTICE} />
    </div>
  );
}
