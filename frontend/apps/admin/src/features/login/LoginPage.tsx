import {
  Alert,
  Button,
  Card,
  DataNotice,
  Field,
  FlagBadge,
  Input,
  Select,
  Skeleton,
  Wordmark,
} from "@bustar/ui";
import { LogIn } from "lucide-react";
import { type FormEvent, useState } from "react";
import { Navigate, useNavigate, useSearchParams } from "react-router";
import { ApiError, errorMessage } from "../../api/client";
import { useDemoAccounts, useLogin } from "../../api/queries/auth";
import type { User } from "../../api/types";
import { hasLiveSession, useSession } from "../../stores/session";
import { HealthStatus } from "../health/HealthStatus";
import { NOTICE_ITEMS } from "../shell/ConsoleShell";

/**
 * 데모 계정 비밀번호 — docs/api.md §1.4 에 적힌 **공개 값**(비밀이 아니다, architecture.md §3 도 같음).
 * 데모 모드(GET /auth/demo-accounts 가 됨)일 때만 칸에 미리 넣는다. 운영자가 BUSTAR_DEMO_PASSWORD 로 바꾸면 직접 적는다.
 */
const PUBLIC_DEMO_PASSWORD = "bustar-demo-2026";

/** 백오피스 계정만 고른다 — 투자자 계정은 투자자 앱(bustar.carl-lee.dev)에서 쓴다 */
const consoleAccounts = (accounts: User[]) => accounts.filter((a) => a.role !== "investor");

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
        <Field label="데모 계정" hint="가상 계정입니다. 실행 권한은 서버가 확인합니다.">
          <Select value={username} onChange={(e) => setUsername(e.currentTarget.value)}>
            {accounts.map((a) => (
              <option key={a.id} value={a.username}>
                {a.roleLabel} · {a.displayName} ({a.username})
              </option>
            ))}
          </Select>
        </Field>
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
        iconStart={<LogIn />}
        loading={login.isPending}
        disabled={!username.trim() || !password}
      >
        로그인
      </Button>
    </form>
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
      <main className="flex flex-1 items-center justify-center p-6">
        <Card padding="lg" className="flex w-full max-w-md flex-col gap-5">
          {/* 정식 로고 md 32px — 여백 25%(8px) 밖에 부제 */}
          <div className="flex flex-col gap-2">
            <Wordmark />
            <span className="text-xs text-fg-muted">Issuer Console · Back Office</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="m-0 text-h3 font-bold text-fg">백오피스 로그인</h1>
            {demo.data?.demo && <FlagBadge kind="virtual" label="데모 계정" />}
          </div>
          {params.get("as") ? (
            <Alert variant="info" title="계정을 바꿔 이어 합니다">
              <p>
                요청한 사람(Maker)과 승인할 사람(Checker)은 다른 계정이어야 합니다. 로그인하면 보던
                화면으로 돌아갑니다.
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
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-11 w-full" />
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
          <div className="border-t border-line pt-4">
            <HealthStatus />
          </div>
        </Card>
      </main>
      <footer>
        <DataNotice items={NOTICE_ITEMS} />
      </footer>
    </div>
  );
}
