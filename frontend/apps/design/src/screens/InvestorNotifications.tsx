import {
  Alert,
  AppHeader,
  Button,
  DataNotice,
  EmptyState,
  IconButton,
  KycStatus,
  NOTIFICATION_TOAST_MS,
  NotificationBell,
  NotificationGroup,
  NotificationItem,
  notificationTone,
  Skeleton,
  Spinner,
  Toast,
  ToastViewport,
} from "@bustar/ui";
import { Bell, RotateCw, UserRound } from "lucide-react";
import { useState } from "react";
import { investor, wave27 } from "../data/wave27";
import { TabFrame } from "./InvestorWallet";
import { InvestorWave27 } from "./InvestorWave27";

/** 알림 한 건(백엔드 꼴을 흉내 — design.md 8.6 문구) */
export interface DemoNotice {
  id: string;
  type: string;
  title: string;
  body: string;
  link: string;
  time: string;
  unread: boolean;
}

const name = wave27.title;

/** 화면 예시 — 데모 하루에 한 바퀴(지갑 → KYC → 배정 → 토큰 → 분배 → 소각)를 돈 투자자 */
export const demoNotices: { label: string; items: DemoNotice[] }[] = [
  {
    label: "오늘",
    items: [
      {
        id: "n7",
        type: "holding.burned",
        title: `토큰 소각 · ${name}`,
        body: "정산 · 분배가 끝나 토큰 40주가 소각되었습니다.",
        link: "/portfolio",
        time: "방금",
        unread: true,
      },
      {
        id: "n6",
        type: "distribution.paid",
        title: `분배금 도착 · ${name}`,
        body: "가상 원화 456,800 vKRW(1주당 11,420 vKRW)가 내 지갑에 들어왔습니다.",
        link: "/wallet",
        time: "3분 전",
        unread: true,
      },
      {
        id: "n5",
        type: "allocation.delivered",
        title: `토큰 도착 · ${name}`,
        body: "40주가 내 지갑에 들어왔습니다.",
        link: "/wallet",
        time: "2시간 전",
        unread: false,
      },
      {
        id: "n4",
        type: "subscription.allocated",
        title: `배정 확정 · ${name}`,
        body: "40주가 배정되었습니다. 토큰은 발행 뒤 내 지갑으로 들어옵니다.",
        link: "/portfolio",
        time: "2시간 전",
        unread: false,
      },
    ],
  },
  {
    label: "어제",
    items: [
      {
        id: "n3",
        type: "kyc.verified",
        title: "KYC 승인",
        body: "이제 청약하고 토큰을 받을 수 있습니다.",
        link: "/wallet",
        time: "21:05",
        unread: false,
      },
      {
        id: "n2",
        type: "kyc.rejected",
        title: "KYC 반려",
        body: "사유: 같은 지갑으로 신청이 두 번 들어왔습니다. 내 지갑에서 다시 신청할 수 있습니다.",
        link: "/wallet",
        time: "19:40",
        unread: false,
      },
    ],
  },
  {
    label: "12.04(금)",
    items: [
      {
        id: "n1",
        type: "wallet.ready",
        title: "지갑 준비 완료",
        body: "Solana devnet 에 내 지갑이 만들어졌습니다.",
        link: "/wallet",
        time: "19:32",
        unread: false,
      },
    ],
  },
];

/** 갤러리 안 이동: 앱 주소 → 갤러리 화면 */
const galleryHref: Record<string, string> = {
  "/wallet": "?screen=investor-wallet",
  "/portfolio": "?screen=investor-portfolio",
};

export function NoticeRow({ n }: { n: DemoNotice }) {
  const t = notificationTone(n.type);
  return (
    <NotificationItem
      tone={t.tone}
      icon={t.icon}
      title={n.title}
      body={n.body}
      time={n.time}
      unread={n.unread}
      href={galleryHref[n.link] ?? n.link}
    />
  );
}

function SkeletonRow() {
  return (
    <div className="flex min-h-16 items-start gap-3 px-4 py-3">
      <span className="size-9 shrink-0 overflow-hidden rounded-full">
        <Skeleton className="size-full" />
      </span>
      <div className="flex flex-1 flex-col gap-2 pt-1">
        <Skeleton className="h-4 w-40" />
        <Skeleton className="h-3.5 w-56" />
        <Skeleton className="h-3 w-12" />
      </div>
    </div>
  );
}

export type NotificationsDemo = "list" | "empty" | "loading" | "error";

/** 투자자 앱 · 알림 화면 /notifications — design.md 12.16 */
export function InvestorNotifications({ state = "list" }: { state?: NotificationsDemo }) {
  return (
    <div className="mx-auto flex min-h-dvh max-w-app flex-col bg-bg">
      <AppHeader title="알림" onBack={() => window.history.back()} />
      <main className="flex flex-1 flex-col pb-6">
        {state === "list" &&
          demoNotices.map((g) => (
            <NotificationGroup key={g.label} label={g.label}>
              {g.items.map((n) => (
                <NoticeRow key={n.id} n={n} />
              ))}
            </NotificationGroup>
          ))}
        {state === "loading" && (
          <div className="pt-5">
            <span className="sr-only">
              <Spinner label="알림을 불러오는 중" />
            </span>
            <SkeletonRow />
            <SkeletonRow />
            <SkeletonRow />
          </div>
        )}
        {state === "empty" && (
          <EmptyState
            className="mt-8"
            icon={<Bell />}
            title="아직 알림이 없습니다"
            description="KYC 승인 · 배정 · 토큰 도착 · 분배 소식이 오면 여기에 쌓입니다."
          />
        )}
        {state === "error" && (
          <div className="flex flex-col gap-3 px-4 pt-5">
            <Alert variant="danger" title="알림을 불러오지 못했습니다" live>
              <p className="m-0">잠시 뒤 다시 시도해 주세요.</p>
            </Alert>
            <Button variant="secondary" iconStart={<RotateCw />}>
              다시 시도
            </Button>
          </div>
        )}
      </main>
      <DataNotice items={["화면 예시", "가상 데이터", "모의 연동", "Solana devnet"]} />
    </div>
  );
}

/** 머리말 오른쪽(하단 탭이 있는 화면): 알림 종 · 계정 — design.md 12.1 */
export function HeaderActions({ unread }: { unread: number }) {
  return (
    <>
      <NotificationBell unread={unread} href="?screen=investor-notifications" />
      <IconButton label="계정" icon={<UserRound />} />
    </>
  );
}

export type ArrivalDemo = "wallet" | "event";

/**
 * 도착 토스트(실시간) — 머리말 바로 아래(app-top), 6초, 누르면 link.
 * wallet: 내 지갑에서 KYC 승인이 도착 · event: 종목 페이지(하단 고정 줄 — 원금 비보장을 가리지 않는다)
 */
export function InvestorArrival({ on = "wallet" }: { on?: ArrivalDemo }) {
  const [toasts, setToasts] = useState([
    {
      id: "a1",
      type: "kyc.verified",
      title: "KYC 승인",
      body: "이제 청약하고 토큰을 받을 수 있습니다.",
      link: "?screen=investor-wallet",
    },
  ]);
  // 갤러리는 멈춘 그림으로 둔다(스크린샷용) — ?hold=0 이면 실제처럼 6초 뒤 사라진다
  const hold = new URLSearchParams(window.location.search).get("hold") !== "0";
  const dismiss = (id: string) => setToasts((all) => all.filter((t) => t.id !== id));
  const viewport = (
    <ToastViewport placement="app-top">
      {toasts.map((t) => {
        const tone = notificationTone(t.type);
        return (
          <Toast
            key={t.id}
            tone={tone.tone}
            icon={tone.icon}
            title={t.title}
            href={t.link}
            onClick={() => dismiss(t.id)}
            onDismiss={() => dismiss(t.id)}
            duration={hold ? undefined : NOTIFICATION_TOAST_MS}
          >
            {t.body}
          </Toast>
        );
      })}
    </ToastViewport>
  );
  if (on === "event") {
    return (
      <>
        <InvestorWave27 />
        {viewport}
      </>
    );
  }
  return (
    <>
      <TabFrame title="내 지갑" tab="wallet" actions={<HeaderActions unread={1} />}>
        <KycStatus
          status="verified"
          limitWon={investor.limitWon}
          decidedAt={investor.kycDecidedAt}
        />
      </TabFrame>
      {viewport}
    </>
  );
}
