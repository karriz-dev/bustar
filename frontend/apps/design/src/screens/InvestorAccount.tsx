import {
  AppHeader,
  BottomSheet,
  Button,
  ButtonLink,
  CustodialWalletNotice,
  DataNotice,
  DemoAccountList,
  GoogleSignInSlot,
  IconButton,
  Logo,
  StepList,
  WalletCard,
  type WalletState,
} from "@bustar/ui";
import { ChevronLeft, ShieldAlert, UsersRound } from "lucide-react";
import { useState } from "react";
import { demoInvestors, investor } from "../data/wave27";

const NOTICE = ["화면 예시", "가상 데이터", "모의 연동", "Solana devnet"];

/** 로그인 고지 둘째 줄(design.md 9장 "데모 서비스(로그인)") — 항목 사이에서만 줄을 바꾼다 */
const LOGIN_NOTICE = [
  "가상 데이터",
  "모의 연동",
  "원금 비보장",
  "예시 · 주최 측과 협의된 상품 아님",
];
const TAGLINE = "부산의 축제를 금융으로, 투자자를 관객으로";

export type LoginSheet = "none" | "demo" | "about";

/**
 * 투자자 앱 · 로그인 — design.md 12.8 의 예시(D-49 때 실제 앱처럼 다시 그린 판). 스플래시와 같은 뼈대:
 * 위 빈 칸 · 로고 + 한 줄 · 아래 칸(장면 한 줄 · Google · 데모 단추 · 자세히) · 고지 두 줄.
 * Google 단추는 GIS 가 그리므로 갤러리는 자리만. google=false 면 Google 자리를 빼고 데모 단추가 primary.
 * start 는 스플래시에서 이어진 시작 경로(12.15) — 뒤로 단추 없음. sheet 로 시트 둘을 연 상태를 보인다.
 */
export function InvestorLogin({
  google = true,
  start = false,
  sheet: initialSheet = "none",
}: {
  google?: boolean;
  start?: boolean;
  sheet?: LoginSheet;
}) {
  const [pending, setPending] = useState<string | null>(null);
  const [sheet, setSheet] = useState<LoginSheet>(initialSheet);
  return (
    <div className="relative flex min-h-dvh flex-col overflow-x-hidden bg-bg pt-safe pb-safe">
      {!start && (
        <div className="absolute inset-x-0 top-0 pt-safe">
          <div className="mx-auto w-full max-w-app px-2 pt-1">
            <IconButton label="뒤로" icon={<ChevronLeft />} onClick={() => history.back()} />
          </div>
        </div>
      )}
      <main className="mx-auto flex w-full max-w-app flex-1 flex-col px-4">
        <div aria-hidden className="min-h-10 grow basis-10" />
        <div className="flex flex-col items-center gap-3 text-center">
          <h1 className="sr-only">BUSTAR 투자자 로그인</h1>
          <Logo size="xl" tone="auto" decorative className="max-w-full" />
          <p className="m-0 text-balance text-md text-fg-body">{TAGLINE}</p>
        </div>
        <div className="flex grow basis-0 flex-col gap-6 pt-10 pb-6">
          <p className="m-0 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-2xs font-bold tracking-eyebrow text-fg-muted">
            {[
              { label: "FESTIVAL", dot: "bg-scene-festival" },
              { label: "STAGE", dot: "bg-scene-stage" },
              { label: "POP-UP", dot: "bg-scene-popup" },
            ].map((x) => (
              <span key={x.label} className="inline-flex items-center gap-1.5">
                <span aria-hidden className={`size-1.5 rounded-full ${x.dot}`} />
                {x.label}
              </span>
            ))}
          </p>
          <div className="mt-auto flex flex-col gap-3">
            {google && <GoogleSignInSlot placeholder note={null} />}
            <Button
              variant={google ? "secondary" : "primary"}
              block
              iconStart={<UsersRound />}
              onClick={() => setSheet("demo")}
              aria-haspopup="dialog"
            >
              데모 계정으로 둘러보기
            </Button>
            <p className="m-0 flex flex-wrap items-center justify-center gap-x-1 text-center text-xs text-fg-body">
              {google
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
        <p className="m-0 pb-4 text-center text-xs font-medium text-fg">
          <span className="inline-flex items-center gap-1.5 font-bold">
            <ShieldAlert aria-hidden className="size-4 shrink-0" />
            데모 서비스 · 실제 금융 계정이 아닙니다
          </span>
          <span className="block">
            {LOGIN_NOTICE.map((t, i) => (
              <span key={t}>
                <span className="whitespace-nowrap">{t}</span>
                {i < LOGIN_NOTICE.length - 1 ? "\u00a0· " : ""}
              </span>
            ))}
          </span>
        </p>
      </main>

      <BottomSheet
        open={sheet === "demo"}
        onClose={() => setSheet("none")}
        title="데모 계정으로 둘러보기"
        description="가입 없이 준비된 가상 투자자로 바로 들어갑니다. 실제 금융 계정이 아닙니다."
      >
        {sheet === "demo" && (
          <DemoAccountList
            title={null}
            note={null}
            accounts={demoInvestors}
            onSelect={(id) => setPending(id)}
            pendingId={pending}
          />
        )}
      </BottomSheet>
      <BottomSheet
        open={sheet === "about"}
        onClose={() => setSheet("none")}
        title="데모 서비스입니다 — 실제 금융 계정이 아닙니다"
        footer={
          <Button block onClick={() => setSheet("none")}>
            확인
          </Button>
        }
      >
        {sheet === "about" && (
          <div className="flex flex-col gap-4 text-sm text-fg-body">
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
