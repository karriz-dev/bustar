import {
  Alert,
  Button,
  DataNotice,
  Field,
  FlagBadge,
  Input,
  Logo,
  RadioCardGroup,
  Skeleton,
} from "@bustar/ui";
import {
  BriefcaseBusiness,
  Building2,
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
import { ROLE_DOES, roleLabelOf } from "../../lib/roles";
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

/** 역할 카드 순서(발행인(SPC) → 증권사 → 신탁사 → 플랫폼 운영자 — 데모 흐름 순) · 아이콘. 이름 · 한 줄은 lib/roles(D-49) */
const ROLES: Record<string, { order: number; Icon: LucideIcon; does: string }> = {
  issuer: { order: 1, Icon: Building2, does: ROLE_DOES.issuer },
  broker: { order: 2, Icon: BriefcaseBusiness, does: ROLE_DOES.broker },
  trustee: { order: 3, Icon: Vault, does: ROLE_DOES.trustee },
  operator: { order: 4, Icon: Wrench, does: ROLE_DOES.operator },
};

/** 백오피스 계정만 고른다 — 투자자 계정은 투자자 앱(bustar.carl-lee.dev)에서 쓴다 */
const consoleAccounts = (accounts: User[]) =>
  accounts
    .filter((a) => a.role !== "investor")
    .sort((a, b) => (ROLES[a.role]?.order ?? 9) - (ROLES[b.role]?.order ?? 9));

/** 역할 카드(@bustar/ui RadioCardGroup — 네이티브 라디오라 화살표로 고르고, 초점은 카드 테두리 밖 선) */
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
    <RadioCardGroup
      legend="역할(데모 계정)"
      name="account"
      columns={2}
      value={value}
      onChange={onChange}
      options={accounts.map((a) => {
        const meta = ROLES[a.role];
        const Icon = meta?.Icon ?? UserRound;
        return {
          value: a.username,
          label: roleLabelOf(a.role, a.roleLabel),
          sub: a.username,
          ...(meta ? { description: meta.does } : {}),
          icon: <Icon />,
        };
      })}
      note="가상 계정입니다. 요청(Maker)과 승인(Checker)은 다른 계정이 합니다 · 실행 권한은 서버가 확인합니다."
    />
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
  // ?as=<아이디> 로 온 계정(결재 흐름의 "계정 바꾸기") → 없으면 데모 흐름(S1 · S2)을 시작하는 발행인(SPC)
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
          발행인(SPC) · 증권사 · 신탁사 · 플랫폼 운영자(BUSTAR)가 행사 한 건을 등록부터 승인 · 발행
          · 정산 · 공시까지 나눠 맡습니다. 돈은 신탁에 보관되고(모의), 기획사는 위탁 운영사입니다.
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
