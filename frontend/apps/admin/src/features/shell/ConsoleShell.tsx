import {
  Button,
  ConfirmDialog,
  DataNotice,
  NOTIFICATION_TOAST_MS,
  notificationTone,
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
import type { DemoPreset, Role } from "../../api/types";
import { canResetDemo } from "../../lib/permissions";
import { roleLabelOf } from "../../lib/roles";
import { hasLiveSession, useSession } from "../../stores/session";
import { useToasts } from "../../stores/toast";
import { HealthStatus } from "../health/HealthStatus";
import { OpsStream } from "../realtime/OpsStream";
import { useCurrentEvent } from "./currentEvent";
import { menu, menuItemFor, menuStatus } from "./menu";

/** S0(requirements) · D-36 · D-46 — 행사명은 예시 · 주최 측과 협의된 상품 아님 */
export const NOTICE_ITEMS = [
  "가상 데이터",
  "모의 연동",
  "원금 비보장",
  "예시 · 주최 측과 협의된 상품 아님",
];

/** 로그인 전(또는 만료)이면 로그인으로 보내고, 돌아올 주소를 붙인다 */
export function RequireSession({ children }: { children: ReactNode }) {
  const live = useSession(hasLiveSession);
  const { pathname, search } = useLocation();
  if (!live) {
    return <Navigate to={`/login?next=${encodeURIComponent(pathname + search)}`} replace />;
  }
  return <>{children}</>;
}

/**
 * 계정 줄 — 서버 표시 이름(D-49 §0.15.1). 계정 이름에 역할 이름이 이미 들어 있으면(예: "발행인(SPC) · 삼락글로벌스테이지(가상)")
 * 그대로, 아니면 "계정 이름 · 역할 이름"
 */
function accountLine(user: { displayName: string; role: Role; roleLabel: string }): string {
  const role = roleLabelOf(user.role, user.roleLabel);
  const name = user.displayName;
  return !name || name.includes(role) ? name || role : `${name} · ${role}`;
}

function AccountBox() {
  const user = useSession((s) => s.user);
  const logout = useLogout();
  const navigate = useNavigate();
  if (!user) return null;
  return (
    <div className="flex flex-col text-xs">
      <span className="truncate font-semibold text-fg">{accountLine(user)}</span>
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
    <ToastViewport placement="console">
      {items.map((t) => (
        <Toast
          key={t.id}
          tone={t.tone}
          onDismiss={() => dismiss(t.id)}
          {...(t.title ? { title: t.title } : {})}
          {...(t.iconOf ? { icon: notificationTone(t.iconOf).icon } : {})}
          {...(t.href ? { href: t.href, onClick: () => dismiss(t.id) } : {})}
          // 실시간 신호는 토스트가 6초를 센다(포인터 · 초점이 안에 있으면 멈춤). 결과 토스트는 가게(stores/toast)가 3초
          {...(t.key ? { duration: NOTIFICATION_TOAST_MS } : {})}
        >
          {t.message}
        </Toast>
      ))}
    </ToastViewport>
  );
}

/** 리셋 꼴(docs/api.md §7) — 화면에 보일 설명과 리셋 뒤 갈 화면 */
const presets: { id: DemoPreset; label: string; description: string; to: string }[] = [
  {
    id: "default",
    label: "처음부터(S1 행사 등록)",
    description:
      "BRF-27 등록(채점 기록 없음) · BIFF-27 등록(오픈 예정). 심사위원 · 처음 보는 사람은 이것으로 시작합니다.",
    to: "/issue/register",
  },
  {
    id: "scored",
    label: "채점 상태(녹화용)",
    description:
      "BRF-27 을 기본 프리셋으로 채점한 상태로 둡니다(발행 게이트: 기본 발행 적합 / 보수 발행하지 않음 → 구조 설계부터).",
    to: "/issue/score",
  },
  {
    id: "approved",
    label: "승인 상태(S7 STAR Launch 부터)",
    description:
      "BRF-27 을 채점 → 구조 설계(기본) → 승인 상태로 둡니다. 청약 열기 또는 청약 없이 바로 발행(이전 흐름) — 발행은 새 mint 입니다.",
    to: "/issue/launch",
  },
  {
    id: "subscription",
    label: "청약 중(새 투자자 청약 · 배정부터)",
    description:
      "BRF-27 승인 + 청약 열림 + 시드 청약(데모 투자자 A 65주 → 배정 50주). 새 투자자 청약 → 배정 요청 · 승인 → 발행 → 배정분 전송을 바로 합니다.",
    to: "/operate/subscription",
  },
];

/** 운영자만: 데모 리셋(docs/api.md §7). 되돌리기 어려운 일이라 확인 창을 거친다. 끝나면 고른 단계의 화면으로 */
function DemoResetDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const reset = useDemoReset();
  const show = useToasts((s) => s.show);
  const navigate = useNavigate();
  const [preset, setPreset] = useState<DemoPreset>("default");
  const chosen = presets.find((p) => p.id === preset) ?? presets[0];
  const close = () => {
    if (reset.isPending) return;
    reset.reset();
    setPreset("default");
    onClose();
  };
  return (
    <ConfirmDialog
      open={open}
      onClose={close}
      tone="danger"
      title="데모 상태를 되돌릴까요?"
      description="모든 종목과 채점 · 신고서 · 홍보 문구 심사 · 매출 원장 · 정산 기록을 지우고 시드로 되돌립니다. 청약 · 배정 · 공유 링크 · 가상 예매도 종목과 함께 지워집니다. 로그인은 그대로, 데모 계정은 시드 값(A · B KYC 완료, X 비인가), Google 투자자의 계정 · 지갑 · KYC 는 남습니다. 체인(devnet)은 되돌리지 않습니다 — 다음 발행은 새 mint 를 만듭니다."
      confirmLabel="데모 리셋"
      loading={reset.isPending}
      onConfirm={() =>
        reset.mutate(preset, {
          onSuccess: (res) => {
            show(`데모를 리셋했습니다 — ${res.events.join(" · ")}. ${res.note}`, "success");
            onClose();
            setPreset("default");
            if (chosen) navigate(chosen.to);
          },
        })
      }
    >
      <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
        <legend className="mb-1 text-sm font-semibold text-fg">어디서부터</legend>
        {presets.map((p) => (
          <label
            key={p.id}
            className="flex min-h-11 cursor-pointer items-start gap-2 rounded-md border border-line p-2.5 has-[:checked]:border-accent"
          >
            <input
              type="radio"
              name="demo-preset"
              value={p.id}
              checked={preset === p.id}
              onChange={() => setPreset(p.id)}
              className="mt-1 accent-(--color-accent)"
            />
            <span className="flex flex-col">
              <span className="text-sm font-semibold text-fg">{p.label}</span>
              <span className="text-xs text-fg-muted">{p.description}</span>
            </span>
          </label>
        ))}
      </fieldset>
      {reset.isError && (
        <p role="alert" className="m-0 mt-2 text-sm font-medium text-danger">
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
    ],
  }));

  return (
    <div className="flex h-dvh bg-bg">
      <Sidebar
        groups={groups}
        value={current?.id ?? ""}
        label="백오피스 메뉴"
        header={
          // 위아래 12px — 사이드바 머리는 세로 여백이 없어 로고가 맨 위에 붙는다(로고 여백 25% = 6px 이상)
          <div className="flex flex-col gap-3 py-3">
            {/* 정식 로고 sm 24px(Wordmark → Logo auto) — 여백 25%(6px) 밖에 부제 */}
            <div className="flex flex-col gap-1.5">
              <Wordmark size="sm" />
              <span className="text-2xs text-fg-muted">Issuer Console · Back Office</span>
            </div>
            {canResetDemo(role) && (
              <Button
                variant="secondary"
                size="sm"
                block
                iconStart={<RotateCcw />}
                onClick={() => setResetOpen(true)}
              >
                데모 리셋
              </Button>
            )}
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
      <OpsStream />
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
