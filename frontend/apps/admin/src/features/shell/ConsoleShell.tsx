import {
  Button,
  ConfirmDialog,
  DataNotice,
  Sidebar,
  type SidebarGroup,
  Toast,
  ToastViewport,
  Wordmark,
} from "@bustar/ui";
import { LogOut, RotateCcw } from "lucide-react";
import { type ReactNode, useState } from "react";
import { Navigate, Outlet, useLocation, useNavigate } from "react-router";
import { errorMessage } from "../../api/client";
import { useLogout } from "../../api/queries/auth";
import { useDemoReset } from "../../api/queries/demo";
import { canResetDemo } from "../../lib/permissions";
import { useConsole } from "../../stores/console";
import { hasLiveSession, useSession } from "../../stores/session";
import { useToasts } from "../../stores/toast";
import { HealthStatus } from "../health/HealthStatus";
import { useCurrentEvent } from "./currentEvent";
import { menu, menuItemFor, menuStatus } from "./menu";

export const NOTICE_ITEMS = ["가상 데이터", "모의 연동", "원금 비보장"];

const RESET_ID = "demo-reset";

/** 로그인 전(또는 만료)이면 로그인으로 보내고, 돌아올 주소를 붙인다 */
export function RequireSession({ children }: { children: ReactNode }) {
  const live = useSession(hasLiveSession);
  const { pathname, search } = useLocation();
  if (!live) {
    return <Navigate to={`/login?next=${encodeURIComponent(pathname + search)}`} replace />;
  }
  return <>{children}</>;
}

function AccountBox() {
  const user = useSession((s) => s.user);
  const logout = useLogout();
  const navigate = useNavigate();
  if (!user) return null;
  return (
    <div className="flex flex-col text-xs">
      <span className="truncate font-semibold text-fg">
        {user.displayName} · {user.roleLabel}
      </span>
      <div className="flex items-center justify-between gap-2">
        <span className="truncate font-mono text-fg-muted">{user.username}</span>
        <Button
          variant="ghost"
          size="sm"
          iconStart={<LogOut />}
          className="-mr-2 shrink-0"
          loading={logout.isPending}
          onClick={() =>
            logout.mutate(undefined, { onSettled: () => navigate("/login", { replace: true }) })
          }
        >
          로그아웃
        </Button>
      </div>
    </div>
  );
}

function ToastHost() {
  const items = useToasts((s) => s.items);
  const dismiss = useToasts((s) => s.dismiss);
  return (
    <ToastViewport>
      {items.map((t) => (
        <Toast key={t.id} tone={t.tone} onDismiss={() => dismiss(t.id)}>
          {t.message}
        </Toast>
      ))}
    </ToastViewport>
  );
}

/** 운영자만: 데모 리셋(docs/api.md §7). 되돌리기 어려운 일이라 확인 창을 거친다 */
function DemoResetDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const reset = useDemoReset();
  const selectEvent = useConsole((s) => s.selectEvent);
  const show = useToasts((s) => s.show);
  const close = () => {
    if (reset.isPending) return;
    reset.reset();
    onClose();
  };
  return (
    <ConfirmDialog
      open={open}
      onClose={close}
      tone="danger"
      title="데모 상태를 처음으로 되돌릴까요?"
      description="모든 종목과 채점 · 전이 기록을 지우고 시드(WAVE-27 등록 · YEONGDO-27 채점)로 되돌립니다. 계정과 로그인은 그대로이고, 체인(devnet) 상태는 되돌리지 않습니다."
      confirmLabel="데모 리셋"
      loading={reset.isPending}
      onConfirm={() =>
        reset.mutate(undefined, {
          onSuccess: (res) => {
            selectEvent(null);
            show(`데모를 리셋했습니다 — ${res.events.join(" · ")}. ${res.note}`, "success");
            onClose();
          },
        })
      }
    >
      {reset.isError && (
        <p role="alert" className="m-0 text-sm font-medium text-danger">
          리셋하지 못했습니다. {errorMessage(reset.error)}
        </p>
      )}
    </ConfirmDialog>
  );
}

/** 백오피스 틀: 사이드바(232px) + 본문. 본문 머리말 · 바닥글은 ConsolePage 가 그린다 */
export function ConsoleShell() {
  const { pathname } = useLocation();
  const current = menuItemFor(pathname);
  const role = useSession((s) => s.user?.role);
  const { event, list } = useCurrentEvent();
  const [resetOpen, setResetOpen] = useState(false);
  // 종목 목록을 받기 전에는 잠금을 정하지 않는다(깜빡임 방지). 목록이 비었으면 "행사를 먼저 등록"
  const known = list.isSuccess && (event !== undefined || list.data.items.length === 0);

  const groups: SidebarGroup[] = menu.map((g) => ({
    label: g.label,
    items: [
      ...g.items.map((m) => ({
        id: m.id,
        label: m.label,
        href: m.path,
        ...(m.step !== undefined ? { step: m.step } : {}),
        ...(known ? menuStatus(m, event) : {}),
      })),
      ...(g.label === "OPS" && canResetDemo(role)
        ? [{ id: RESET_ID, label: "데모 리셋", icon: <RotateCcw /> }]
        : []),
    ],
  }));

  return (
    <div className="flex h-dvh bg-bg">
      <Sidebar
        groups={groups}
        value={current?.id ?? ""}
        label="백오피스 메뉴"
        onNavigate={(id) => {
          if (id === RESET_ID) setResetOpen(true);
        }}
        header={
          <div className="flex flex-col">
            <Wordmark size="sm" />
            <span className="text-2xs text-fg-muted">Issuer Console · Back Office</span>
          </div>
        }
        footer={
          <div className="flex flex-col gap-3">
            <HealthStatus />
            <AccountBox />
          </div>
        }
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <Outlet />
      </div>
      <DemoResetDialog open={resetOpen} onClose={() => setResetOpen(false)} />
      <ToastHost />
    </div>
  );
}

/** 화면 한 장: 머리말(제목 · 종목 · 오른쪽 행동) + 스크롤 본문 + 공통 고지 바닥글 */
export function ConsolePage({ header, children }: { header: ReactNode; children: ReactNode }) {
  return (
    <>
      {header}
      <main className="flex flex-1 flex-col overflow-y-auto">
        <div className="mx-auto w-full max-w-content flex-1 p-6">{children}</div>
        <footer>
          <DataNotice items={NOTICE_ITEMS} />
        </footer>
      </main>
    </>
  );
}
