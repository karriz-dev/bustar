import { Alert, Button, cx, DataNotice, Field, FlagBadge, Input, Logo, Skeleton } from "@bustar/ui";
import {
  BriefcaseBusiness,
  Building2,
  Circle,
  CircleCheck,
  LogIn,
  type LucideIcon,
  UserRound,
  Vault,
  Wrench,
} from "lucide-react";
import { type FormEvent, useState } from "react";
import { Navigate, useNavigate, useSearchParams } from "react-router";
import { ApiError, errorMessage } from "../../api/client";
import { useDemoAccounts, useLogin } from "../../api/queries/auth";
import type { User } from "../../api/types";
import { hasLiveSession, useSession } from "../../stores/session";
import { HealthStatus } from "../health/HealthStatus";
import { NOTICE_ITEMS } from "../shell/ConsoleShell";

/*
 * 백오피스 로그인 — POST /api/v1/auth/login(docs/api.md §3). B2B 콘솔처럼 둘로 나눈다(1024px 이상):
 *   왼쪽 브랜드 칸(로고 · STAR Launch 발행 콘솔 · 네 역할 한 줄) / 오른쪽 로그인(역할 카드 · 비밀번호 · 로그인).
 *   1024px 아래는 한 줄로 쌓는다(브랜드 칸이 위로 짧게).
 * 데모 모드(GET /auth/demo-accounts 가 됨)면 역할 카드에서 계정을 고르고, 아니면 아이디를 적는다.
 * 역할 설명은 api.md §1.7 행동표의 "역할" 칸을 옮긴 것 — 실행 권한은 서버가 확인한다.
 */

/**
 * 데모 계정 비밀번호 — docs/api.md §1.4 에 적힌 **공개 값**(비밀이 아니다, architecture.md §3 도 같음).
 * 데모 모드(GET /auth/demo-accounts 가 됨)일 때만 칸에 미리 넣는다. 운영자가 BUSTAR_DEMO_PASSWORD 로 바꾸면 직접 적는다.
 */
const PUBLIC_DEMO_PASSWORD = "bustar-demo-2026";

/** 역할 카드 순서(발행사 → 증권사 → 신탁 → 운영자 — 데모 흐름 순) · 아이콘 · 맡는 일(api.md §1.7) */
const ROLES: Record<string, { order: number; Icon: LucideIcon; does: string }> = {
  issuer: {
    order: 1,
    Icon: Building2,
    does: "행사 등록 · 구조 설계 · 신고서 초안 · 광고 심사 요청(Maker)",
  },
  broker: {
    order: 2,
    Icon: BriefcaseBusiness,
    does: "광고 · 신고서 승인(Checker) · 청약 열기 · 배정 요청",
  },
  trustee: { order: 3, Icon: Vault, does: "배정 승인(Checker) · 정산 · 청약금 보관(모의)" },
  operator: { order: 4, Icon: Wrench, does: "발행 · 분배 · 소각(체인) · KYC · 데모 리셋" },
};

/** 백오피스 계정만 고른다 — 투자자 계정은 투자자 앱(bustar.carl-lee.dev)에서 쓴다 */
const consoleAccounts = (accounts: User[]) =>
  accounts
    .filter((a) => a.role !== "investor")
    .sort((a, b) => (ROLES[a.role]?.order ?? 9) - (ROLES[b.role]?.order ?? 9));

/** 역할 카드(라디오) — 키보드는 화살표로 고르고, 초점은 카드 테두리로 보인다 */
function RoleCards({
  accounts,
  value,
  onChange,
}: {
  accounts: User[];
  value: string;
  onChange: (username: string) => void;
}) {
  return (
    <fieldset className="m-0 flex min-w-0 flex-col gap-2 border-0 p-0">
      <legend className="mb-2 p-0 text-sm font-semibold text-fg">역할(데모 계정)</legend>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {accounts.map((a) => {
          const meta = ROLES[a.role];
          const Icon = meta?.Icon ?? UserRound;
          const checked = a.username === value;
          return (
            <label
              key={a.id}
              className={cx(
                "relative flex min-h-(--bx-touch) cursor-pointer items-start gap-3 rounded-md border bg-surface-2 p-3 transition-colors duration-(--bx-dur-fast)",
                "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-focus",
                checked ? "border-accent" : "border-line hover:border-line-strong",
              )}
            >
              <input
                type="radio"
                name="account"
                value={a.username}
                checked={checked}
                onChange={() => onChange(a.username)}
                className="sr-only"
              />
              <span
                aria-hidden
                className="inline-flex size-9 shrink-0 items-center justify-center rounded-md bg-surface-3 text-fg"
              >
                <Icon className="size-5" />
              </span>
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="flex flex-wrap items-baseline gap-x-2">
                  <span className="text-sm font-bold text-fg">{a.roleLabel}</span>
                  <span className="font-mono text-2xs text-fg-muted">{a.username}</span>
                </span>
                {meta && <span className="text-xs text-fg-body">{meta.does}</span>}
              </span>
              {checked ? (
                <CircleCheck aria-hidden className="size-5 shrink-0 text-accent" />
              ) : (
                <Circle aria-hidden className="size-5 shrink-0 text-fg-muted" />
              )}
            </label>
          );
        })}
      </div>
      <p className="m-0 text-xs text-fg-muted">
        가상 계정입니다. 요청(Maker)과 승인(Checker)은 다른 계정이 합니다 · 실행 권한은 서버가
        확인합니다.
      </p>
    </fieldset>
  );
}

/** 같은 앱 안의 경로만 돌아갈 곳으로 받는다(바깥 주소로 튀지 않게) */
function safeNext(next: string | null): string {
  if (next?.startsWith("/") && !next.startsWith("//") && !next.startsWith("/login")) return next;
  return "/issue/score";
}

function loginErrorText(error: unknown): string {
  if (error instanceof ApiError && error.code === "RATE_LIMITED" && error.retryAfter) {
    return `${error.message} (${error.retryAfter}초 뒤 다시 시도)`;
  }
  return errorMessage(error);
}

function LoginForm({ accounts, demo }: { accounts: User[]; demo: boolean }) {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const login = useLogin();
  const next = safeNext(params.get("next"));
  // ?as=<아이디> 로 온 계정(결재 흐름의 "계정 바꾸기") → 없으면 데모 흐름(S1 · S2)을 시작하는 발행사
  const wanted = params.get("as");
  const [username, setUsername] = useState(
    (
      accounts.find((a) => a.username === wanted) ??
      accounts.find((a) => a.role === "issuer") ??
      accounts[0]
    )?.username ?? "",
  );
  const [password, setPassword] = useState(demo ? PUBLIC_DEMO_PASSWORD : "");

  const wrongCredentials =
    login.error instanceof ApiError && login.error.code === "INVALID_CREDENTIALS";
  const otherError = login.isError && !wrongCredentials;

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    login.mutate(
      { username: username.trim(), password },
      { onSuccess: () => navigate(next, { replace: true }) },
    );
  };

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
      {accounts.length > 0 ? (
        <RoleCards accounts={accounts} value={username} onChange={setUsername} />
      ) : (
        <Field label="아이디" required>
          <Input
            value={username}
            onChange={(e) => setUsername(e.currentTarget.value)}
            autoComplete="username"
          />
        </Field>
      )}
      <Field
        label="비밀번호"
        required
        {...(wrongCredentials ? { error: errorMessage(login.error) } : {})}
        {...(demo ? { hint: "데모 계정 공통 비밀번호(공개 값)를 넣어 두었습니다." } : {})}
      >
        <Input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.currentTarget.value)}
          autoComplete="current-password"
        />
      </Field>
      {otherError && (
        <Alert variant="danger" title="로그인하지 못했습니다" live>
          <p>{loginErrorText(login.error)}</p>
        </Alert>
      )}
      <Button
        type="submit"
        block
        size="lg"
        iconStart={<LogIn />}
        loading={login.isPending}
        disabled={!username.trim() || !password}
      >
        로그인
      </Button>
    </form>
  );
}

/** 왼쪽 브랜드 칸(1024px 이상) · 위 머리(그 아래) */
function BrandPanel() {
  return (
    <section
      aria-label="BUSTAR STAR Launch 발행 콘솔"
      className="flex flex-col gap-6 border-b border-line bg-surface px-6 py-6 lg:border-r lg:border-b-0 lg:px-12 lg:py-10"
    >
      <Logo size="md" tone="auto" />
      <div className="flex flex-col gap-3 lg:my-auto lg:max-w-md">
        <p className="m-0 text-2xs font-bold uppercase tracking-eyebrow text-accent-text">
          Issuer Console · Back Office
        </p>
        <p className="m-0 text-h2 font-bold tracking-tight text-fg lg:text-h1">
          STAR Launch 발행 콘솔
        </p>
        <p className="m-0 text-sm text-fg-body lg:text-md">
          발행사 · 증권사 · 신탁 · 운영자가 행사 한 건을 등록부터 승인 · 발행 · 정산 · 공시까지 나눠
          맡습니다.
        </p>
      </div>
    </section>
  );
}

/** 백오피스 로그인 — POST /api/v1/auth/login(docs/api.md §3). 데모 모드면 데모 계정을 골라 들어간다 */
export function LoginPage() {
  const live = useSession(hasLiveSession);
  const [params] = useSearchParams();
  const demo = useDemoAccounts();

  if (live) return <Navigate to={safeNext(params.get("next"))} replace />;

  const accounts = demo.data ? consoleAccounts(demo.data.accounts) : [];

  return (
    <div className="flex min-h-dvh flex-col bg-bg">
      <div className="grid flex-1 grid-cols-1 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <BrandPanel />
        <main className="flex flex-col px-6 py-8 lg:px-12">
          <div className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-center gap-6">
            <div className="flex flex-col gap-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="m-0 text-h2 font-bold text-fg">백오피스 로그인</h1>
                {demo.data?.demo && <FlagBadge kind="virtual" label="데모 계정" />}
              </div>
              <p className="m-0 text-sm text-fg-body">역할을 고르면 그 데모 계정으로 들어갑니다.</p>
            </div>
            {params.get("as") ? (
              <Alert variant="info" title="계정을 바꿔 이어 합니다">
                <p>
                  요청한 사람(Maker)과 승인할 사람(Checker)은 다른 계정이어야 합니다. 로그인하면
                  보던 화면으로 돌아갑니다.
                </p>
              </Alert>
            ) : (
              params.get("next") && (
                <Alert variant="info" title="로그인이 필요합니다">
                  <p>세션이 없거나 끝났습니다. 로그인하면 보던 화면으로 돌아갑니다.</p>
                </Alert>
              )
            )}
            {demo.isPending ? (
              <div aria-hidden className="flex flex-col gap-4">
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <Skeleton className="h-24 w-full" />
                  <Skeleton className="h-24 w-full" />
                  <Skeleton className="h-24 w-full" />
                  <Skeleton className="h-24 w-full" />
                </div>
                <Skeleton className="h-11 w-full" />
                <Skeleton className="h-13 w-full" />
                <span className="sr-only" role="status">
                  데모 계정을 불러오는 중
                </span>
              </div>
            ) : (
              <>
                {demo.isError && (
                  <Alert variant="warning" title="데모 계정 목록을 불러오지 못했습니다">
                    <p>{errorMessage(demo.error)} 아이디를 직접 적어 로그인할 수 있습니다.</p>
                  </Alert>
                )}
                <LoginForm
                  // 목록이 바뀌면(데모 켜짐 · 꺼짐) 첫 계정으로 다시 채운다
                  key={accounts.map((a) => a.username).join(",")}
                  accounts={accounts}
                  demo={Boolean(demo.data?.demo)}
                />
              </>
            )}
          </div>
          {/* API 연결 상태 — 작은 바닥 줄 */}
          <div className="mx-auto mt-6 w-full max-w-lg border-t border-line pt-3">
            <HealthStatus />
          </div>
        </main>
      </div>
      <footer>
        <DataNotice items={NOTICE_ITEMS} />
      </footer>
    </div>
  );
}
