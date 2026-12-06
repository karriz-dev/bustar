import {
  AlertTriangle,
  Archive,
  ArrowDownLeft,
  ArrowDownToLine,
  Bell,
  CheckCircle2,
  Clock,
  Coins,
  Inbox,
  Info,
  ListChecks,
  type LucideIcon,
  ShieldCheck,
  ShieldOff,
  ShieldX,
  UserRoundPlus,
  Wallet,
} from "lucide-react";
import { Children, type ReactNode, useId } from "react";
import { cx } from "../../utils/cx";
import { LinkBase } from "../Link/Link";

/**
 * 알림(실시간) — design.md 7.7 · 8.6 · 12.16.
 * tone 은 셋: success(바라던 일이 끝남) · warning(다시 할 일이 생김) · info(사실을 알림).
 * danger 와 핑크는 tone 으로 쓰지 않는다(위험색은 원금 손실 · 실패 상태에만).
 */
export type NotificationTone = "success" | "warning" | "info";

/** 도착 토스트가 머무는 시간(ms) — `<Toast duration={NOTIFICATION_TOAST_MS}>` */
export const NOTIFICATION_TOAST_MS = 6000;

/** 동시에 보이는 도착 토스트 수. 넘치면 가장 오래된 것부터 뺀다(빠진 것은 알림 화면에 있다) */
export const NOTIFICATION_TOAST_LIMIT = { app: 2, console: 3 } as const;

/* ---------- type → tone · 아이콘 (8.6 표) ---------- */

const toneByType = new Map<string, { tone: NotificationTone; Icon: LucideIcon }>([
  // 투자자 알림(/me/stream, 저장)
  ["kyc.verified", { tone: "success", Icon: ShieldCheck }],
  ["kyc.rejected", { tone: "warning", Icon: ShieldX }],
  ["kyc.revoked", { tone: "warning", Icon: ShieldOff }],
  // 배정은 일부 · 0주일 수 있어 info("당첨"처럼 보이지 않게)
  ["subscription.allocated", { tone: "info", Icon: ListChecks }],
  ["allocation.delivered", { tone: "success", Icon: ArrowDownToLine }],
  // 분배금은 원금보다 적을 수 있어 info(초록이 "수익"으로 읽히지 않게, 원칙 ③)
  ["distribution.paid", { tone: "info", Icon: Coins }],
  ["transfer.received", { tone: "info", Icon: ArrowDownLeft }],
  ["holding.burned", { tone: "info", Icon: Archive }],
  ["wallet.ready", { tone: "success", Icon: Wallet }],
  // 콘솔 실시간 신호 topic(/admin/stream, 저장 없음) — 토스트 셋
  ["kyc", { tone: "info", Icon: UserRoundPlus }],
  ["approval", { tone: "warning", Icon: Clock }],
  ["subscription", { tone: "info", Icon: Inbox }],
]);

/**
 * 알림 type(또는 콘솔 topic) → tone · 아이콘. 모르는 type 은 info + 종.
 * NotificationItem · Toast 에 그대로 넘긴다: `const t = notificationTone(n.type)` → `tone={t.tone} icon={t.icon}`
 */
export function notificationTone(type: string): { tone: NotificationTone; icon: ReactNode } {
  const hit = toneByType.get(type);
  if (!hit) return { tone: "info", icon: <Bell /> };
  return { tone: hit.tone, icon: <hit.Icon /> };
}

/* ---------- 알림 종 ---------- */

export interface NotificationBellProps {
  /** 안 읽은 수. 0 이면 배지 없음, 100 이상 "99+" */
  unread: number;
  onClick?: () => void;
  /** 있으면 링크(UIProvider 로 주입한 라우터 링크 — ButtonLink · BottomNav 와 같은 방식), 없으면 단추 */
  href?: string;
  className?: string;
}

function unreadCount(n: number): number {
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}

/** 낭독기 이름 — 배지는 aria-hidden 이라 수는 여기에 */
function bellLabel(n: number): string {
  if (n === 0) return "알림";
  if (n > 99) return "알림, 안 읽은 알림 99개 넘음";
  return `알림, 안 읽은 알림 ${n}개`;
}

/**
 * 투자자 앱 머리말의 알림 종(44px). 안 읽은 수 배지는 `accent-fill` — 흔들기 · 카운트업 없음.
 * 도착은 토스트(aria-live)가 알리고, 종은 수가 바뀌어도 읽어 주지 않는다.
 */
export function NotificationBell({ unread, onClick, href, className }: NotificationBellProps) {
  const n = unreadCount(unread);
  const cls = cx(
    "relative inline-flex size-(--bx-touch) shrink-0 items-center justify-center rounded-md text-fg-body transition-colors duration-(--bx-dur-fast) hover:bg-surface-3 hover:text-fg",
    className,
  );
  const inner = (
    <>
      <Bell aria-hidden className="size-5" />
      {n > 0 && (
        <span
          aria-hidden
          data-badge=""
          className="absolute top-1.5 left-6 h-4 min-w-4 rounded-full bg-accent-fill px-1 text-center text-2xs leading-4 font-bold tabular-nums text-on-accent ring-2 ring-bg"
        >
          {n > 99 ? "99+" : n}
        </span>
      )}
    </>
  );
  if (href !== undefined) {
    return (
      <LinkBase
        href={href}
        onClick={onClick}
        aria-label={bellLabel(n)}
        data-unread={n}
        className={cls}
      >
        {inner}
      </LinkBase>
    );
  }
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={bellLabel(n)}
      data-unread={n}
      className={cls}
    >
      {inner}
    </button>
  );
}

/* ---------- 알림 한 줄 ---------- */

const toneCircle: Record<NotificationTone, string> = {
  success: "bg-success-soft text-success",
  warning: "bg-warning-soft text-warning",
  info: "bg-surface-3 text-fg-body",
};

const toneFallbackIcon: Record<NotificationTone, LucideIcon> = {
  success: CheckCircle2,
  warning: AlertTriangle,
  info: Info,
};

export interface NotificationItemProps {
  tone: NotificationTone;
  title: string;
  /** 자르지 않는다(반려 사유가 잘리면 안 된다) */
  body: string;
  /** 앱이 만든 글 — "방금" · "3분 전" · "19:40" · "12.06 19:40"(design.md 12.16) */
  time: string;
  unread?: boolean;
  /** 없으면 tone 기본 아이콘. 보통 notificationTone(type).icon */
  icon?: ReactNode;
  /** 있으면 줄 전체가 링크(알림 link — UIProvider 라우터 링크). 이동은 링크로(design.md 7.1) */
  href?: string;
  /** href 와 함께면 이동과 함께 불린다. href 없이 주면 줄이 단추 */
  onClick?: () => void;
  className?: string;
}

/**
 * 알림 화면의 한 줄. 안 읽음 = 줄 바탕 `surface` + 오른쪽 점 + 굵은 제목 + 낭독기 "읽지 않음".
 * href · onClick 이 없으면 누를 수 없는 줄. NotificationGroup 안에 두면 <li> 로 감싸진다.
 */
export function NotificationItem({
  tone,
  title,
  body,
  time,
  unread = false,
  icon,
  href,
  onClick,
  className,
}: NotificationItemProps) {
  const t: NotificationTone = tone in toneCircle ? tone : "info";
  const Fallback = toneFallbackIcon[t];
  const interactive = href !== undefined || onClick !== undefined;
  const cls = cx(
    "flex min-h-16 w-full items-start gap-3 px-4 py-3 text-left",
    unread ? "bg-surface" : "bg-transparent",
    interactive &&
      "-outline-offset-2 transition-colors duration-(--bx-dur-fast) hover:bg-surface-2",
    className,
  );
  const content = (
    <>
      <span
        aria-hidden
        className={cx(
          "inline-flex size-9 shrink-0 items-center justify-center rounded-full [&>svg]:size-5",
          toneCircle[t],
        )}
      >
        {icon ?? <Fallback />}
      </span>{" "}
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className={cx("text-md text-fg", unread ? "font-bold" : "font-semibold")}>
          {unread && <span className="sr-only">읽지 않음 · </span>}
          {title}
        </span>{" "}
        <span className="text-sm text-fg-body">{body}</span>{" "}
        <span className="text-xs tabular-nums text-fg-muted">{time}</span>
      </span>
      <span
        aria-hidden
        data-dot=""
        className={cx("mt-2.5 size-2 shrink-0 rounded-full", unread ? "bg-accent" : "invisible")}
      />
    </>
  );
  const data = { "data-tone": t, "data-unread": unread ? "true" : "false" };
  if (href !== undefined) {
    return (
      <LinkBase href={href} onClick={onClick} className={cls} {...data}>
        {content}
      </LinkBase>
    );
  }
  if (onClick) {
    return (
      <button type="button" onClick={onClick} className={cls} {...data}>
        {content}
      </button>
    );
  }
  return (
    <div className={cls} {...data}>
      {content}
    </div>
  );
}

/* ---------- 날짜 묶음 ---------- */

export interface NotificationGroupProps {
  /** "오늘" · "어제" · "12.04(목)" — 앱이 만든 글 */
  label: string;
  /** NotificationItem 들 — 하나씩 <li> 로 감싼다 */
  children?: ReactNode;
  className?: string;
}

/** 알림 화면의 날짜 묶음: 머리(<h2>, 13px `fg-muted`) + 목록(줄 사이 1px `line`) */
export function NotificationGroup({ label, children, className }: NotificationGroupProps) {
  const id = useId();
  return (
    <section aria-labelledby={id} className={className}>
      <h2 id={id} className="m-0 px-4 pt-5 pb-2 text-xs font-semibold text-fg-muted">
        {label}
      </h2>
      <ul className="m-0 list-none divide-y divide-line p-0">
        {Children.map(children, (child) =>
          child === null || child === undefined || child === false ? null : <li>{child}</li>,
        )}
      </ul>
    </section>
  );
}
