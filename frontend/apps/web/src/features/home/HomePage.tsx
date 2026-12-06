import {
  Alert,
  AppHeader,
  Button,
  ButtonLink,
  EmptyState,
  EventCard,
  FlagBadge,
  formatWon,
  type Scene,
  Skeleton,
  TabPanel,
  Tabs,
} from "@bustar/ui";
import { CalendarX } from "lucide-react";
import { useState } from "react";
import { errorMessage } from "../../api/client";
import { useEventList } from "../../api/queries/events";
import { AccountButton } from "../account/AccountButton";
import type { EventView } from "../event/model";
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

/** 투자자 앱 홈 — "부산 이번 주"(덱 04② · design.md 12.1) */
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
