import { ChevronRight, Loader2, UserRound } from "lucide-react";
import type { ReactNode, Ref } from "react";
import { cx } from "../../utils/cx";
import { Alert } from "../Alert/Alert";
import { Skeleton } from "../Feedback/Feedback";
import { KycBadge, type KycState } from "../Kyc/Kyc";

/* ---------- Google 로 로그인 자리 ---------- */

/**
 * Google Identity Services `google.accounts.id.renderButton(el, options)` 에 넘길 값(design.md 7.6 · 12.8).
 * 단추 그림 · 로고 · 색은 Google 이 그린다 — 다시 그리거나 색을 바꾸지 않는다(Google 브랜드 지침).
 * 다크 바탕에서 잘 보이게 outline(흰 단추), 폭은 자리 폭(최대 400px)을 쓰는 쪽이 `width` 로 더한다.
 */
export const GOOGLE_BUTTON_OPTIONS = {
  type: "standard",
  theme: "outline",
  size: "large",
  text: "signin_with",
  shape: "rectangular",
  logo_alignment: "left",
  locale: "ko",
} as const;

/** Google 로그인 아래 기본 안내 */
export const GOOGLE_SIGNIN_NOTE =
  "Google 이 확인한 이메일로 데모 투자자 계정을 만듭니다. Google 비밀번호는 BUSTAR 에 오지 않습니다.";

export interface GoogleSignInSlotProps {
  /** Google 이 단추를 그릴 요소 — 쓰는 쪽이 renderButton 에 넘긴다 */
  slotRef?: Ref<HTMLDivElement>;
  /** loading: GIS 스크립트를 불러오는 중 · ready: 그려짐 · error: 불러오지 못함 */
  state?: "loading" | "ready" | "error";
  /** error 일 때 글(기본: 데모 투자자로 둘러보기 안내) */
  error?: ReactNode;
  /** 단추 아래 안내(기본 GOOGLE_SIGNIN_NOTE). null 이면 없음 */
  note?: ReactNode;
  /** 갤러리 · 시험용 — 외부 스크립트 없이 자리만 보인다(Google 단추를 흉내 내지 않는다) */
  placeholder?: boolean;
  /** 다른 로그인이 진행 중 — 누를 수 없게(aria-disabled · 불투명도 60%) */
  disabled?: boolean;
  className?: string;
}

/**
 * "Google 로 로그인" 단추 자리. 라이브러리는 단추를 그리지 않는다 — Google Identity Services 가 이 자리에 그린다.
 * Google 설정이 없으면(api `google.enabled: false`) 이 컴포넌트를 두지 않는다(빈 자리 · "준비 중" 금지).
 */
export function GoogleSignInSlot({
  slotRef,
  state = "ready",
  error,
  note = GOOGLE_SIGNIN_NOTE,
  placeholder = false,
  disabled = false,
  className,
}: GoogleSignInSlotProps) {
  return (
    <div
      aria-disabled={disabled || undefined}
      className={cx(
        // Google 단추 iframe 은 밝은 문서 — 다크 문서(color-scheme dark) 안에서 브라우저가 iframe 바탕을
        // 흰 사각으로 칠하지 않게 iframe 에만 light 를 준다(단추는 Google 이 그린 그대로)
        "flex w-full flex-col items-center gap-2 [&_iframe]:[color-scheme:light]",
        disabled && "pointer-events-none opacity-60",
        className,
      )}
    >
      {state === "error" ? (
        <Alert variant="warning" title="Google 로그인을 불러오지 못했습니다" className="w-full">
          <p>{error ?? "잠시 뒤 다시 시도하거나 아래 데모 투자자로 둘러볼 수 있습니다."}</p>
        </Alert>
      ) : (
        <div className="relative flex min-h-(--bx-touch) w-full max-w-100 items-center justify-center">
          {state === "loading" && (
            <>
              <Skeleton className="absolute inset-x-0 top-0.5 h-10" />
              <span role="status" className="sr-only">
                Google 로그인 단추를 불러오는 중
              </span>
            </>
          )}
          {placeholder ? (
            <div className="flex min-h-10 w-full items-center justify-center rounded-sm border border-dashed border-line-strong px-3 text-center text-xs text-fg-body">
              Google 로그인 단추 자리 — Google Identity Services 가 그립니다
            </div>
          ) : (
            <div ref={slotRef} className="flex w-full justify-center" />
          )}
        </div>
      )}
      {note !== null && state !== "error" && (
        <p className="m-0 max-w-100 text-center text-xs text-fg-body">{note}</p>
      )}
    </div>
  );
}

/* ---------- 또는 ---------- */

/** 로그인 방법 사이 가름줄("또는") */
export function AuthDivider({ children = "또는" }: { children?: ReactNode }) {
  return (
    <div className="flex items-center gap-3">
      <span aria-hidden className="h-px flex-1 bg-line" />
      <span className="text-xs font-semibold text-fg-muted">{children}</span>
      <span aria-hidden className="h-px flex-1 bg-line" />
    </div>
  );
}

/* ---------- 데모 투자자 ---------- */

export interface DemoAccount {
  /** 로그인 아이디(investor-a …) */
  id: string;
  /** 예: 데모 투자자 A */
  name: ReactNode;
  /** 이 계정으로 볼 수 있는 것(예: 청약 · 배정 · 분배를 받은 투자자) */
  description?: ReactNode;
  kyc?: KycState | undefined;
}

export interface DemoAccountListProps {
  accounts: DemoAccount[];
  onSelect: (id: string) => void;
  /** 로그인 중인 계정 */
  pendingId?: string | null | undefined;
  disabled?: boolean;
  /** 제목. null 이면 제목 줄 없음(하단 시트 제목이 같은 말을 할 때 — design.md 7.6 · 12.8) */
  title?: ReactNode | null;
  /** 제목 아래 안내. null 이면 없음 */
  note?: ReactNode | null;
  /** 목록 이름(낭독기) — 제목이 없을 때 쓴다 */
  label?: string;
  className?: string;
}

/**
 * "데모 투자자로 둘러보기" — 공개 데모 계정(D-26)을 한 번에 골라 들어간다. 줄마다 44px 이상 단추.
 */
export function DemoAccountList({
  accounts,
  onSelect,
  pendingId,
  disabled = false,
  title = "데모 투자자로 둘러보기",
  note = "가입 없이 준비된 가상 투자자로 들어갑니다(공개 데모 계정).",
  label = "데모 계정",
  className,
}: DemoAccountListProps) {
  const hasTitle = title !== null && title !== undefined && title !== false;
  const hasNote = note !== null && note !== undefined && note !== false;
  return (
    <section className={cx("flex flex-col gap-2", className)}>
      {(hasTitle || hasNote) && (
        <div>
          {hasTitle && <h2 className="m-0 text-md font-bold text-fg">{title}</h2>}
          {hasNote && <p className="m-0 text-xs text-fg-body">{note}</p>}
        </div>
      )}
      <ul
        aria-label={hasTitle ? undefined : label}
        className="m-0 flex list-none flex-col gap-2 p-0"
      >
        {accounts.map((a) => {
          const pending = pendingId === a.id;
          return (
            <li key={a.id}>
              <button
                type="button"
                onClick={() => onSelect(a.id)}
                disabled={disabled || Boolean(pendingId)}
                aria-busy={pending || undefined}
                className="flex min-h-14 w-full items-center gap-3 rounded-md border border-line-strong bg-surface px-3 py-2.5 text-left transition-colors duration-(--bx-dur-fast) hover:bg-surface-3 disabled:cursor-not-allowed disabled:border-line"
              >
                <span
                  aria-hidden
                  className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-surface-2 text-fg-body"
                >
                  <UserRound className="size-5" />
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-fg">{a.name}</span>
                    {a.kyc && <KycBadge status={a.kyc} />}
                  </span>
                  {a.description && <span className="text-xs text-fg-body">{a.description}</span>}
                </span>
                {pending ? (
                  <Loader2 aria-hidden className="size-5 shrink-0 animate-spin text-fg-muted" />
                ) : (
                  <ChevronRight aria-hidden className="size-5 shrink-0 text-fg-muted" />
                )}
                {pending && <span className="sr-only">로그인하는 중</span>}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
