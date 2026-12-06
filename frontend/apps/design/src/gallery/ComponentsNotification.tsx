import {
  AppHeader,
  Badge,
  type BadgeTone,
  Button,
  NOTIFICATION_TOAST_LIMIT,
  NOTIFICATION_TOAST_MS,
  NotificationBell,
  NotificationItem,
  type NotificationTone,
  notificationTone,
  Table,
  TBody,
  TD,
  TH,
  THead,
  Toast,
  ToastViewport,
  TR,
} from "@bustar/ui";
import { BellRing } from "lucide-react";
import { useRef, useState } from "react";
import { wave27 } from "../data/wave27";
import { HeaderActions } from "../screens/InvestorNotifications";
import { Demo, Label, Row, Section } from "./Demo";

const name = wave27.title;

/** design.md 8.6 표 — 투자자 알림 9종 + 콘솔 신호 셋 + 모르는 type */
const typeRows: { type: string; title: string; body: string; link: string; console?: boolean }[] = [
  {
    type: "kyc.verified",
    title: "KYC 승인",
    body: "이제 청약하고 토큰을 받을 수 있습니다.",
    link: "/wallet",
  },
  {
    type: "kyc.rejected",
    title: "KYC 반려",
    body: "사유: {사유}. 내 지갑에서 다시 신청할 수 있습니다.",
    link: "/wallet",
  },
  {
    type: "kyc.revoked",
    title: "KYC 철회",
    body: "허가 목록에서 빠져 다시 승인될 때까지 토큰을 보내거나 받을 수 없습니다.",
    link: "/wallet",
  },
  {
    type: "subscription.allocated",
    title: "배정 확정 · {종목명}",
    body: "{n}주가 배정되었습니다. 토큰은 발행 뒤 내 지갑으로 들어옵니다.",
    link: "/portfolio",
  },
  {
    type: "allocation.delivered",
    title: "토큰 도착 · {종목명}",
    body: "{n}주가 내 지갑에 들어왔습니다.",
    link: "/wallet",
  },
  {
    type: "distribution.paid",
    title: "분배금 도착 · {종목명}",
    body: "가상 원화 {금액} vKRW(1주당 {주당} vKRW)가 내 지갑에 들어왔습니다.",
    link: "/wallet",
  },
  {
    type: "transfer.received",
    title: "토큰 받음 · {종목명}",
    body: "{n}주를 받았습니다.",
    link: "/wallet",
  },
  {
    type: "holding.burned",
    title: "토큰 소각 · {종목명}",
    body: "정산 · 분배가 끝나 토큰 {n}주가 소각되었습니다.",
    link: "/portfolio",
  },
  {
    type: "wallet.ready",
    title: "지갑 준비 완료",
    body: "Solana devnet 에 내 지갑이 만들어졌습니다.",
    link: "/wallet",
  },
  {
    type: "kyc",
    title: "KYC 신청",
    body: "{가린 이름} · 확인 대기 목록에 들어왔습니다.",
    link: "/operate/kyc",
    console: true,
  },
  {
    type: "approval",
    title: "배정 승인 요청 · {종목코드}",
    body: "Checker 승인을 기다립니다.",
    link: "/operate/subscription",
    console: true,
  },
  {
    type: "subscription",
    title: "새 청약 · {종목코드}",
    body: "{n}주 청약이 들어왔습니다.",
    link: "/operate/subscription",
    console: true,
  },
  { type: "(모르는 type)", title: "받은 글 그대로", body: "받은 글 그대로", link: "—" },
];

const toneBadge: Record<NotificationTone, BadgeTone> = {
  success: "success",
  warning: "warning",
  info: "neutral",
};

const arrivals = [
  {
    type: "allocation.delivered",
    title: `토큰 도착 · ${name}`,
    body: "40주가 내 지갑에 들어왔습니다.",
  },
  {
    type: "kyc.rejected",
    title: "KYC 반려",
    body: "사유: 같은 지갑으로 신청이 두 번 들어왔습니다. 내 지갑에서 다시 신청할 수 있습니다.",
  },
  {
    type: "distribution.paid",
    title: `분배금 도착 · ${name}`,
    body: "가상 원화 456,800 vKRW(1주당 11,420 vKRW)가 내 지갑에 들어왔습니다.",
  },
];

/** 실제 자리(app-top)에 띄워 보기 — 6초 · 최대 2 · 새것이 위 */
function LiveArrival() {
  const [items, setItems] = useState<{ id: number; n: (typeof arrivals)[number] }[]>([]);
  const seq = useRef(0);
  const push = () => {
    seq.current += 1;
    const id = seq.current;
    const n = arrivals[(id - 1) % arrivals.length] ?? arrivals[0];
    if (!n) return;
    setItems((all) => [{ id, n }, ...all].slice(0, NOTIFICATION_TOAST_LIMIT.app));
  };
  const dismiss = (id: number) => setItems((all) => all.filter((t) => t.id !== id));
  return (
    <>
      <Button variant="secondary" size="sm" iconStart={<BellRing />} onClick={push}>
        도착 토스트 띄워 보기
      </Button>
      <ToastViewport placement="app-top">
        {items.map(({ id, n }) => {
          const t = notificationTone(n.type);
          return (
            <Toast
              key={id}
              tone={t.tone}
              icon={t.icon}
              title={n.title}
              onClick={() => dismiss(id)}
              onDismiss={() => dismiss(id)}
              duration={NOTIFICATION_TOAST_MS}
            >
              {n.body}
            </Toast>
          );
        })}
      </ToastViewport>
    </>
  );
}

export function ComponentsNotification() {
  return (
    <Section
      id="c-notify"
      title="알림(실시간)"
      lead="design.md 7.7 · 8.6 · 12.16 — 투자자 앱 알림 종 · 알림 줄 · 도착 토스트, 콘솔 신호 토스트. tone 은 셋(success 바라던 일이 끝남 · warning 다시 할 일 · info 사실). 핑크는 안 읽은 수 · 점에만, danger 는 tone 으로 쓰지 않는다. 연결 상태는 보이지 않는다(실시간은 덤)."
    >
      <Demo
        id="c-notify-bell"
        title="NotificationBell — 알림 종"
        note="44px · 0 이면 배지 없음 · 100 이상 99+ · 이름에 안 읽은 수 · 흔들기 없음"
        code={`import { NotificationBell } from "@bustar/ui";

// 하단 탭이 있는 화면의 머리말 오른쪽, "계정" 왼쪽(12.1)
<AppHeader brand actions={<>
  <NotificationBell unread={unread} href="/notifications" />  // UIProvider 라우터 링크
  <IconButton label="계정" icon={<UserRound />} onClick={openAccount} />
</>} />
<NotificationBell unread={3} onClick={open} />  // 단추 — 이름 "알림, 안 읽은 알림 3개"`}
      >
        <div className="flex flex-col gap-4">
          <Row className="gap-6">
            {[0, 3, 27, 150].map((n) => (
              <div key={n} className="flex flex-col items-center gap-1">
                <NotificationBell unread={n} />
                <span className="text-xs tabular-nums text-fg-muted">unread {n}</span>
              </div>
            ))}
          </Row>
          <div className="max-w-app overflow-hidden rounded-md border border-line">
            <AppHeader brand sticky={false} actions={<HeaderActions unread={2} />} />
          </div>
        </div>
      </Demo>

      <Demo
        id="c-notify-item"
        title="NotificationItem — 알림 한 줄"
        note="안 읽음 = surface 바탕 + 점 + 굵은 제목 + 낭독기 '읽지 않음' · 본문은 자르지 않는다 · 줄 전체가 링크"
        code={`import { NotificationGroup, NotificationItem, notificationTone } from "@bustar/ui";

<NotificationGroup label="오늘">
  {items.map((n) => {
    const t = notificationTone(n.type);
    return (
      <NotificationItem key={n.id} tone={t.tone} icon={t.icon}
        title={n.title} body={n.body} time={formatAgo(n.createdAt)}
        unread={!n.readAt} href={n.link} />
    );
  })}
</NotificationGroup>`}
      >
        <div className="flex flex-col gap-4">
          <div className="max-w-app overflow-hidden rounded-md border border-line">
            <Label>
              <span className="block px-4 pt-3">안 읽음</span>
            </Label>
            <ul className="m-0 list-none divide-y divide-line p-0">
              {(["success", "warning", "info"] as const).map((tone) => {
                const ex = {
                  success: [
                    "allocation.delivered",
                    `토큰 도착 · ${name}`,
                    "40주가 내 지갑에 들어왔습니다.",
                    "방금",
                  ],
                  warning: [
                    "kyc.revoked",
                    "KYC 철회",
                    "허가 목록에서 빠져 다시 승인될 때까지 토큰을 보내거나 받을 수 없습니다.",
                    "3분 전",
                  ],
                  info: [
                    "distribution.paid",
                    `분배금 도착 · ${name}`,
                    "가상 원화 456,800 vKRW(1주당 11,420 vKRW)가 내 지갑에 들어왔습니다.",
                    "1시간 전",
                  ],
                }[tone];
                const t = notificationTone(ex[0] ?? "");
                return (
                  <li key={tone}>
                    <NotificationItem
                      tone={t.tone}
                      icon={t.icon}
                      title={ex[1] ?? ""}
                      body={ex[2] ?? ""}
                      time={ex[3] ?? ""}
                      unread
                      onClick={() => {}}
                    />
                  </li>
                );
              })}
            </ul>
          </div>
          <div className="max-w-app overflow-hidden rounded-md border border-line">
            <Label>
              <span className="block px-4 pt-3">읽음</span>
            </Label>
            <ul className="m-0 list-none divide-y divide-line p-0">
              {(
                [
                  ["kyc.verified", "KYC 승인", "이제 청약하고 토큰을 받을 수 있습니다.", "21:05"],
                  [
                    "kyc.rejected",
                    "KYC 반려",
                    "신청이 반려되었습니다. 내 지갑에서 다시 신청할 수 있습니다.",
                    "19:40",
                  ],
                  ["transfer.received", `토큰 받음 · ${name}`, "10주를 받았습니다.", "12.04 19:32"],
                ] as const
              ).map(([type, title, body, time]) => {
                const t = notificationTone(type);
                return (
                  <li key={type}>
                    <NotificationItem
                      tone={t.tone}
                      icon={t.icon}
                      title={title}
                      body={body}
                      time={time}
                      onClick={() => {}}
                    />
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </Demo>

      <Demo
        id="c-notify-types"
        title="notificationTone — type → tone · 아이콘 · 문구(8.6)"
        note="배정 확정 · 분배금 도착은 info(일부 · 0주 · 원금보다 적을 수 있다) · 모르는 type 은 info + 종"
        wide
        code={`const { tone, icon } = notificationTone("kyc.verified"); // { tone: "success", icon: <ShieldCheck /> }
notificationTone("approval");      // 콘솔 신호 — { tone: "warning", icon: <Clock /> }
notificationTone("something.new"); // { tone: "info", icon: <Bell /> }`}
      >
        <div className="overflow-x-auto">
          <Table caption="알림 type 별 tone · 아이콘 · 문구" density="compact">
            <THead>
              <TR>
                <TH>type</TH>
                <TH>tone</TH>
                <TH>제목</TH>
                <TH>본문</TH>
                <TH>누르면</TH>
              </TR>
            </THead>
            <TBody>
              {typeRows.map((r) => {
                const t = notificationTone(r.type);
                return (
                  <TR key={r.type}>
                    <TD>
                      <span className="font-mono text-xs text-fg">{r.type}</span>
                      {r.console && <span className="block text-2xs text-fg-muted">콘솔 신호</span>}
                    </TD>
                    <TD>
                      <Badge tone={toneBadge[t.tone]} icon={t.icon}>
                        {t.tone}
                      </Badge>
                    </TD>
                    <TD>{r.title}</TD>
                    <TD>{r.body}</TD>
                    <TD>
                      <span className="font-mono text-xs">{r.link}</span>
                    </TD>
                  </TR>
                );
              })}
            </TBody>
          </Table>
        </div>
      </Demo>

      <Demo
        id="c-notify-toast"
        title="도착 토스트 — 실시간"
        note="머리말 바로 아래(app-top) · 6초 · 초점 · 포인터가 안에 있으면 멈춤 · 최대 2 · 새것이 위 · 누르면 link"
        code={`import { NOTIFICATION_TOAST_MS, Toast, ToastViewport, notificationTone } from "@bustar/ui";

// 앱 뿌리에 늘 둔다(aria-live). 결과 토스트(아래)와 따로
<ToastViewport placement="app-top">
  {arrivals.map((n) => {
    const t = notificationTone(n.type);
    return (
      <Toast key={n.id} tone={t.tone} icon={t.icon} title={n.title}
        href={n.link} onClick={() => remove(n.id)}       // 누르면 이동 + 닫기
        onDismiss={() => remove(n.id)} duration={NOTIFICATION_TOAST_MS}>
        {n.body}
      </Toast>
    );
  })}
</ToastViewport>

// 콘솔: <ToastViewport placement="console"> — 셋만(KYC 신청 · 배정 승인 요청 · 새 청약), 최대 3`}
      >
        <div className="flex flex-col gap-4">
          <div className="flex max-w-app flex-col gap-2">
            <Label>투자자 앱 — 누를 수 있는 꼴</Label>
            {arrivals.map((n) => {
              const t = notificationTone(n.type);
              return (
                <Toast
                  key={n.type}
                  tone={t.tone}
                  icon={t.icon}
                  title={n.title}
                  onClick={() => {}}
                  onDismiss={() => {}}
                >
                  {n.body}
                </Toast>
              );
            })}
          </div>
          <div className="flex max-w-toast flex-col gap-2">
            <Label>콘솔 — 오른쪽 아래 · 최대 400px</Label>
            {(
              [
                ["approval", "배정 승인 요청 · WAVE-27", "Checker 승인을 기다립니다."],
                ["kyc", "KYC 신청", "홍** · gi***@gmail.com · 확인 대기 목록에 들어왔습니다."],
              ] as const
            ).map(([type, title, body]) => {
              const t = notificationTone(type);
              return (
                <Toast
                  key={type}
                  tone={t.tone}
                  icon={t.icon}
                  title={title}
                  onClick={() => {}}
                  onDismiss={() => {}}
                >
                  {body}
                </Toast>
              );
            })}
          </div>
          <div className="flex max-w-app flex-col gap-2">
            <Label>결과 토스트(기존) — 한 줄 · 아래 가운데</Label>
            <Toast tone="success" onDismiss={() => {}}>
              서명을 복사했습니다
            </Toast>
          </div>
          <LiveArrival />
        </div>
      </Demo>
    </Section>
  );
}
