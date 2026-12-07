import {
  Alert,
  AppHeader,
  Button,
  ButtonLink,
  EmptyState,
  EventCard,
  FlagBadge,
  formatPercent,
  formatWon,
  type Scene,
  Skeleton,
  TabPanel,
  Tabs,
} from "@bustar/ui";
import { CalendarX } from "lucide-react";
import { type ReactNode, useState } from "react";
import { errorMessage } from "../../api/client";
import { useEventList } from "../../api/queries/events";
import { AccountButton } from "../account/AccountButton";
import { type EventView, exampleNoticeOf, imageOf } from "../event/model";
import { HeaderBell } from "../notifications/HeaderBell";

type SceneFilter = "all" | Scene;

const sceneTabs: { value: SceneFilter; label: string }[] = [
  { value: "all", label: "전체" },
  { value: "festival", label: "FESTIVAL" },
  { value: "stage", label: "STAGE" },
  { value: "popup", label: "POP-UP" },
];

function facts(e: EventView) {
  const out = [{ label: "모집", value: formatWon(e.raiseAmount) }];
  if (e.settleLabel) out.push({ label: "청산", value: e.settleLabel });
  else if (e.scheduleLabel) out.push({ label: "기간", value: e.scheduleLabel });
  return out;
}

/**
 * 덱 v7 10장 원칙 1 — 축제 종목 카드(EventCard image · code · subtitle · example, design.md 12.2 · D-41).
 * 서버 공시 여부(metrics.disclosed) · 오픈 예정(festival.openingSoon) · 모집 단계(status)로 그리는 꼴만 고른다:
 * - 공시 뒤: 세 칸 모집 · 1주 · 청산 + 모집률(가상) · 모집 중이면 청약하기 · 예매하기(같은 카드)
 * - 오픈 예정(BIFF-27): 세 칸은 덱 10장 예시 표시(예시 배지)와 함께 · 단추 없음
 * - 준비 중(BRF-27 등록 · 채점 — D-41 제출 순간): 투자 숫자 없이 축제 · 장소 · 증권신고서 준비 중(D-24) + 예매하기
 * - 공시 뒤 · 모집 중 아님(청약 예정 · 운영 · 정산 · 종료): 종목 보기 + 예매하기(청약 예정이면 한 줄 안내)
 */
function FestivalCard({ e }: { e: EventView }) {
  const example = exampleNoticeOf(e);
  const image = imageOf(e, "card");
  const disclosed = e.risk.disclosed;
  const soon = e.festival?.openingSoon === true;
  const preparing = !disclosed && !soon;
  const facts = preparing
    ? [
        { label: "축제", value: e.scheduleLabel ?? "—" },
        { label: "장소", value: e.place },
        { label: "증권신고서", value: "준비 중" },
      ]
    : [
        { label: soon && !disclosed ? "모집(예시)" : "모집", value: formatWon(e.raiseAmount) },
        { label: "1주", value: formatWon(e.unitPrice) },
        { label: "청산", value: e.settleLabel ?? "—" },
      ];
  const open = disclosed && e.phase === "open";
  let actions: ReactNode = null;
  if (open) {
    actions = (
      <>
        <ButtonLink variant="primary" href={`/events/${e.code}`}>
          청약하기
        </ButtonLink>
        <ButtonLink variant="secondary" href={`/booking?event=${e.code}`}>
          예매하기
        </ButtonLink>
      </>
    );
  } else if (preparing) {
    actions = (
      <>
        <ButtonLink variant="secondary" href={`/events/${e.code}`}>
          소개 보기
        </ButtonLink>
        {e.booking?.open !== false && (
          <ButtonLink variant="secondary" href={`/booking?event=${e.code}`}>
            예매하기
          </ButtonLink>
        )}
        <p className="col-span-2 m-0 text-xs text-fg-body">
          모집 금액 · 위험 숫자는 증권신고서와 함께 공시합니다.
        </p>
      </>
    );
  } else if (!disclosed) {
    actions = (
      <p className="col-span-2 m-0 text-xs text-fg-body">
        오픈 예정 — 증권신고서 승인 뒤 모집을 엽니다.
      </p>
    );
  } else {
    // 공시 뒤 · 모집 중이 아님(승인 → 청약 예정, 발행 뒤 운영 · 정산 · 종료) — 종목 · 예매로만 잇는다
    const subscriptionSoon = e.festival?.phase?.code === "subscription_soon";
    actions = (
      <>
        <ButtonLink variant="secondary" href={`/events/${e.code}`}>
          종목 보기
        </ButtonLink>
        {e.booking?.open !== false && (
          <ButtonLink variant="secondary" href={`/booking?event=${e.code}`}>
            예매하기
          </ButtonLink>
        )}
        {subscriptionSoon && (
          <p className="col-span-2 m-0 text-xs text-fg-body">
            {e.festival?.phase?.label ?? "청약 예정"} — 청약이 열리면 이 카드에서 청약합니다.
          </p>
        )}
      </>
    );
  }
  return (
    <EventCard
      scene={e.scene}
      place={e.festival?.area || e.place}
      title={e.title}
      initials={e.code}
      code={e.code}
      href={`/events/${e.code}`}
      phase={e.phase}
      {...(e.phaseLabel ? { phaseLabel: e.phaseLabel } : {})}
      {...(e.daysLeft !== undefined ? { daysLeft: e.daysLeft } : {})}
      {...(e.subtitle ? { subtitle: e.subtitle } : {})}
      {...(image ? { image } : {})}
      {...(example ? { example } : {})}
      facts={facts}
      {...(disclosed && e.recruit
        ? {
            progress: {
              // 데모 시계 기준(가상) — 배지의 D-12 · 모집률이 실제 달력 값이 아님을 작게
              label: e.recruit.clockNote
                ? `${e.recruit.label} · ${e.recruit.clockNote}`
                : e.recruit.label,
              value: e.recruit.pct,
              valueLabel: formatPercent(e.recruit.pct),
            },
          }
        : {})}
      {...(actions ? { actions } : {})}
    />
  );
}

function EventListSkeleton() {
  return (
    <div className="flex flex-col gap-3" aria-hidden>
      {[0, 1].map((i) => (
        <div key={i} className="overflow-hidden rounded-lg bg-surface">
          <Skeleton className="h-36 w-full rounded-none" />
          <div className="flex flex-col gap-3 p-4">
            <Skeleton className="h-6 w-3/4" />
            <Skeleton className="h-10 w-1/2" />
          </div>
        </div>
      ))}
    </div>
  );
}

/** 투자자 앱 홈 — "부산 이번 주"(덱 v7 10장 · design.md 12.1 · 2.1 원칙 1) */
export function HomePage() {
  const [scene, setScene] = useState<SceneFilter>("all");
  const list = useEventList();
  const shown = (list.data?.items ?? []).filter((e) => scene === "all" || e.scene === scene);

  return (
    <>
      <AppHeader
        brand
        actions={
          <>
            {list.data?.source === "mock" && <FlagBadge kind="mock" label="목업 응답" />}
            <FlagBadge kind="virtual" />
            <HeaderBell />
            <AccountButton />
          </>
        }
      />
      <main className="flex flex-col gap-4 px-4 pt-5 pb-6">
        <h1 className="m-0 text-h2 font-bold tracking-tight text-fg">부산 이번 주</h1>
        <Tabs
          id="scene"
          label="장면 고르기"
          items={sceneTabs}
          value={scene}
          onValueChange={setScene}
        />
        <TabPanel tabsId="scene" value={scene} selected>
          {list.isPending ? (
            <>
              <EventListSkeleton />
              <span className="sr-only" role="status">
                종목을 불러오는 중
              </span>
            </>
          ) : list.isError ? (
            <Alert
              variant="danger"
              title="종목을 불러오지 못했습니다"
              action={
                <Button variant="secondary" onClick={() => list.refetch()}>
                  다시 시도
                </Button>
              }
            >
              <p>{errorMessage(list.error)}</p>
            </Alert>
          ) : shown.length === 0 ? (
            <EmptyState
              icon={<CalendarX />}
              title="이 장면의 종목이 아직 없습니다"
              description="새 종목이 열리면 여기에 보입니다."
            />
          ) : (
            <ul className="m-0 flex list-none flex-col gap-3 p-0">
              {shown.map((e) => {
                const open = e.phase === "open";
                if (e.festival)
                  return (
                    <li key={e.code}>
                      <FestivalCard e={e} />
                    </li>
                  );
                return (
                  <li key={e.code}>
                    <EventCard
                      scene={e.scene}
                      place={e.place}
                      initials={e.initials}
                      title={e.title}
                      phase={e.phase}
                      {...(e.daysLeft !== undefined ? { daysLeft: e.daysLeft } : {})}
                      facts={facts(e)}
                      // 종목 페이지는 모집 전에도 읽힌다(공유 링크로 들어오는 홍보 페이지)
                      href={`/events/${e.code}`}
                      {...(open
                        ? {
                            actions: (
                              <>
                                <ButtonLink variant="primary" href={`/events/${e.code}`}>
                                  청약하기
                                </ButtonLink>
                                <ButtonLink href={`/booking?event=${e.code}`}>예매하기</ButtonLink>
                              </>
                            ),
                          }
                        : {})}
                    />
                  </li>
                );
              })}
            </ul>
          )}
        </TabPanel>
      </main>
    </>
  );
}
