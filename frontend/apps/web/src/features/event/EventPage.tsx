import {
  Alert,
  AppHeader,
  Badge,
  Button,
  ButtonLink,
  Card,
  CardHeader,
  DdayBadge,
  EmptyState,
  EventCover,
  FlagBadge,
  formatPercent,
  formatShares,
  formatWon,
  IconButton,
  ProgressBar,
  type RecruitPhase,
  RiskSummary,
  SceneBadge,
  Skeleton,
  StatTile,
} from "@bustar/ui";
import { Gift, Megaphone, SearchX, Share2, ShieldAlert } from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router";
import { ApiError, errorMessage } from "../../api/client";
import { useEventDetail } from "../../api/queries/events";
import { useMySubscriptions } from "../../api/queries/me";
import { splitUnit } from "../../lib/format";
import { isShareCode, useAttribution } from "../../stores/attribution";
import { hasLiveSession, loginHref, useSession } from "../../stores/session";
import { NoticeFooter } from "../shell/NoticeFooter";
import { FestivalBody } from "./FestivalBody";
import { HoldingBlock, ShareBlock, SubscribeFlow, useShareEvent } from "./InvestorBlocks";
import type { EventView } from "./model";
import { SettlementReport } from "./SettlementReport";

function useBack() {
  const navigate = useNavigate();
  return () => {
    // 이 앱 안에서 왔으면 뒤로, 공유 링크로 바로 들어왔으면 홈으로 — 기기 뒤로와 같은 곳
    const idx = (window.history.state as { idx?: number } | null)?.idx ?? 0;
    if (idx > 0) navigate(-1);
    else navigate("/", { replace: true });
  };
}

/** 공유 링크(?s=)로 들어왔으면 그 코드를 적어 둔다 — 예매할 때 함께 보낸다(예매 · 방문 집계만, 보상 · 추천인 표시 없음) */
function useRememberShareCode(code: string) {
  const [params] = useSearchParams();
  const remember = useAttribution((s) => s.remember);
  const s = params.get("s");
  useEffect(() => {
    if (code && isShareCode(s)) remember(code, s);
  }, [code, s, remember]);
}

/**
 * 위험 먼저(design.md 12.2 ③, 360 × 740 첫 화면 안) — @bustar/ui RiskSummary.
 * D-24: 승인 전에는 숫자 없이 state="pending"(칸마다 "증권신고서와 함께 공시"). 공시 여부와 값은 서버 metrics 그대로.
 */
function RiskFirst({ e }: { e: EventView }) {
  const r = e.risk;
  return (
    <section aria-labelledby="risk-title" className="flex flex-col gap-2 px-4">
      {/* 제목은 낭독기용 — 12.2 ③ 은 RiskSummary 만 둔다. 360 × 740 에서 고지 상자가 하단 고정 줄 위에 다 들어오게 */}
      <h2 id="risk-title" className="sr-only">
        판매율에 따라 손익이 달라집니다
      </h2>
      {r.disclosed ? (
        <>
          <RiskSummary
            state="disclosed"
            breakEven={r.breakEven.sellThrough.pct}
            lossStart={r.lossStart.sellThrough.pct}
            subordinated={r.subordinated}
          />
          {r.notice && <p className="m-0 text-xs text-fg-muted">{r.notice}</p>}
        </>
      ) : (
        <RiskSummary state="pending" />
      )}
    </section>
  );
}

function EventBody({ e, onShare }: { e: EventView; onShare: () => void }) {
  const r = e.risk;
  // 기준선 · 범례는 공시된 값만(D-24). 0~100% 안에 없는 기준선은 그리지 않는다
  const markers = r.disclosed
    ? [
        ...(r.lossStart.exists
          ? [
              {
                value: r.lossStart.sellThrough.pct,
                label: "원금 손실 시작",
                tone: "danger" as const,
                valueLabel: `${formatPercent(r.lossStart.sellThrough.pct)} 미만`,
              },
            ]
          : []),
        ...(r.breakEven.exists
          ? [
              {
                value: r.breakEven.sellThrough.pct,
                label: "손익분기",
                tone: "warning" as const,
              },
            ]
          : []),
      ]
    : [];
  return (
    <>
      {/* 2. 히어로 */}
      <section aria-labelledby="hero-title">
        <EventCover
          scene={e.scene}
          initials={e.initials}
          size="hero"
          topLeft={<SceneBadge scene={e.scene} place={e.place} />}
          topRight={
            <DdayBadge
              phase={e.phase}
              {...(e.phaseLabel ? { label: e.phaseLabel } : {})}
              {...(e.daysLeft !== undefined ? { daysLeft: e.daysLeft } : {})}
            />
          }
        />
        <div className="flex flex-col gap-2 px-4 pt-4">
          <h1 id="hero-title" className="m-0 text-h1 font-bold tracking-tight text-fg">
            {e.title}
          </h1>
          <div className="flex flex-wrap items-center gap-2 text-sm text-fg-body">
            <span>{e.summary}</span>
            <FlagBadge kind="virtual" />
          </div>
          {e.scheduleLabel && (
            <p className="m-0 text-sm text-fg-body">
              행사 일정{" "}
              <span className="font-semibold tabular-nums text-fg">{e.scheduleLabel}</span>
            </p>
          )}
        </div>
      </section>

      {/* 3. 위험 먼저 */}
      <RiskFirst e={e} />

      {/* 4. 핵심 숫자 */}
      <section aria-label="모집 개요" className="grid grid-cols-2 gap-2 px-4">
        <StatTile label="모집 금액" value={formatWon(e.raiseAmount, { unit: false })} unit="원" />
        <StatTile label="1주 금액" value={formatWon(e.unitPrice, { unit: false })} unit="원" />
        <StatTile label="모집 수량" {...splitUnit(formatShares(e.shares, "short"))} />
        <StatTile label="청산 예정" value={e.settleLabel ?? "—"} />
      </section>

      {/* 5. 판매율 공시 */}
      <section className="px-4">
        <Card>
          <CardHeader
            title="실시간 판매율"
            level={2}
            meta={
              e.sales?.notice ? (
                <FlagBadge kind="virtual" label={e.sales.notice} />
              ) : (
                <FlagBadge kind="mock" label="예매처 · 모의 연동" />
              )
            }
          />
          {e.sales ? (
            <>
              <ProgressBar
                label="티켓 판매율"
                value={e.sales.ticketSalesRate}
                valueLabel={formatPercent(e.sales.ticketSalesRate)}
                markers={markers}
              />
              {!r.disclosed && (
                <p className="m-0 mt-2 text-xs text-fg-body">
                  손익분기 · 원금 손실 시작 기준선은 증권신고서와 함께 공시합니다.
                </p>
              )}
              <div className="mt-4 flex items-center justify-between border-t border-line pt-3 text-sm">
                <span className="text-fg-body">협찬 확정</span>
                <span className="font-bold tabular-nums text-fg">
                  {formatWon(e.sales.sponsor.confirmed, { unit: false })} /{" "}
                  {formatWon(e.sales.sponsor.target)}
                </span>
              </div>
            </>
          ) : (
            <p className="m-0 text-sm text-fg-body">
              아직 판매율 공시가 없습니다. 모집이 열리면 예매처(모의 연동) 판매율이 여기에
              올라옵니다.
            </p>
          )}
        </Card>
      </section>

      {/* 6. 공시 */}
      <section className="px-4">
        <Card>
          <CardHeader title="공시" level={2} />
          {e.settlement && <SettlementReport s={e.settlement} />}
          {!e.notices || e.notices.length === 0 ? (
            !e.settlement && (
              <p className="m-0 text-sm text-fg-body">
                {e.sales
                  ? "판매율은 위 실시간 판매율에 공시합니다. 수시공시 · 정산 보고가 올라오면 여기에 쌓입니다."
                  : "아직 공시가 없습니다. 판매율 · 수시공시가 올라오면 여기에 쌓입니다."}
              </p>
            )
          ) : (
            <ul className="m-0 list-none p-0">
              {e.notices.map((d) => (
                <li
                  key={`${d.date}-${d.title}`}
                  className="flex min-h-(--bx-touch) items-center gap-3 py-2"
                >
                  <Badge tone="neutral" icon={<Megaphone />}>
                    수시공시
                  </Badge>
                  <span className="flex-1 text-sm text-fg">{d.title}</span>
                  <span className="text-xs tabular-nums text-fg-muted">{d.date}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </section>

      {/* 7. 혜택(증권과 별도) */}
      <section className="px-4">
        <Card>
          <CardHeader title="투자자 혜택 (증권과 별도)" level={2} />
          {e.perks ? (
            <p className="m-0 flex items-center gap-2 text-md font-bold text-fg">
              <Gift aria-hidden className="size-5 text-fg-muted" />
              {e.perks}
            </p>
          ) : (
            <p className="m-0 text-sm text-fg-body">혜택 내용은 증권신고서와 함께 공시됩니다.</p>
          )}
          <p className="m-0 mt-1 text-sm text-fg-body">
            증권 권리가 아닌 별도 소비자 혜택입니다. 내용과 한도는 신고서에 적습니다.
          </p>
        </Card>
      </section>

      {/* 8. 공연 알리기 — 내 공유 링크(로그인 뒤) */}
      <section className="px-4">
        <ShareBlock e={e} onShare={onShare} />
      </section>

      {/* 9. 내 보유 — 로그인 · 보유가 있을 때만(서버 /me/wallet) */}
      <HoldingBlock e={e} />
      {/* 목업 응답(공개 주소가 없을 때)에서만 — 실제 응답에는 없다 */}
      {e.holding && (
        <section className="px-4">
          <Card>
            <CardHeader title="내 보유" level={2} />
            <p className="m-0 text-h2 font-bold tabular-nums text-fg">
              {formatShares(e.holding.shares)}{" "}
              <span className="text-sm font-semibold text-fg-body">
                · {formatWon(e.holding.value)}
              </span>
            </p>
            <p className="m-0 mt-2 text-sm text-fg-body">
              지갑 주소와 탐색기 링크는 체인 연동 뒤 서버가 준 값으로 보입니다.
            </p>
            <p className="m-0 mt-2 text-xs text-fg-muted">
              권리의 정본은 전자등록 계좌부이고, 솔라나는 실행 · 투명성 기록입니다.
            </p>
          </Card>
        </section>
      )}

      {/* 서버 규제 표시(docs/api.md §1.6) — 그대로 싣는다 */}
      <section aria-labelledby="disclosure-title" className="px-4">
        <h2 id="disclosure-title" className="m-0 mb-1 text-sm font-bold text-fg">
          고지
        </h2>
        <ul className="m-0 flex list-disc flex-col gap-0.5 pl-5 text-sm text-fg-body">
          {e.disclosureLines.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </section>
    </>
  );
}

function EventSkeleton() {
  return (
    <div aria-hidden className="flex flex-col gap-6">
      <div>
        <Skeleton className="h-52 w-full rounded-none" />
        <div className="flex flex-col gap-2 px-4 pt-4">
          <Skeleton className="h-9 w-4/5" />
          <Skeleton className="h-5 w-1/2" />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2 px-4">
        <Skeleton className="h-24" />
        <Skeleton className="h-24" />
      </div>
    </div>
  );
}

/** 하단 고정 행동 줄 — 단추 바로 위에 원금 비보장 한 줄(design.md §11) */
/** 모집이 끝난 단계(발행 뒤 운영 · 정산 · 종료) — 서버 단계 이름(festival.phase) 또는 상태 대응 */
const ENDED: RecruitPhase[] = ["closed", "operating", "settled", "ended"];

function ActionBar({
  e,
  failed,
  onSubscribe,
}: {
  e: EventView | undefined;
  /** 종목 정보를 못 받음 — 불러오는 중(잠깐)에는 이유 줄을 띄우지 않는다 */
  failed: boolean;
  onSubscribe: () => void;
}) {
  const subs = useMySubscriptions();
  const mine = e
    ? subs.data?.items.find((x) => x.event.code.toUpperCase() === e.code.toUpperCase())
    : undefined;
  const disclosed = e?.risk.disclosed === true;
  // 위험 숫자가 공시되기 전(D-24)에는 청약을 열지 않는다 — 판단은 서버(metrics), 화면은 받은 값으로 막기만
  const open = e?.phase === "open" && disclosed;
  const blockedReason = failed
    ? "종목 정보를 불러오지 못해 지금은 청약할 수 없습니다"
    : e && ENDED.includes(e.phase)
      ? "모집이 끝났습니다"
      : e && !disclosed
        ? "증권신고서 승인 뒤 청약할 수 있습니다"
        : e && e.phase !== "open"
          ? "모집이 아직 열리지 않았습니다"
          : undefined;
  return (
    <div className="fixed inset-x-0 bottom-0 z-(--bx-z-nav) mx-auto max-w-app border-t border-line bg-bg px-4 pt-3 pb-safe-3">
      <p className="m-0 mb-2 flex items-center gap-1.5 text-xs font-semibold text-fg">
        <ShieldAlert aria-hidden className="size-4 shrink-0" />
        {e?.risk.disclosed
          ? `원금 비보장 · ${formatPercent(e.risk.lossStart.sellThrough.pct)} 미만이면 원금 손실`
          : e
            ? "원금 비보장 · 손실 시작 판매율은 증권신고서와 함께 공시"
            : "원금 비보장 상품입니다"}
      </p>
      {blockedReason && (
        <p id="subscribe-reason" className="m-0 mb-2 text-xs text-fg-body">
          {blockedReason}
        </p>
      )}
      <div className="grid grid-cols-2 gap-2">
        <ButtonLink
          href={e ? `/booking?event=${e.code}` : "/booking"}
          variant="secondary"
          size="lg"
        >
          예매하기
        </ButtonLink>
        {mine ? (
          // 이미 청약한 종목 — 종목당 한 건(서버 409 DUPLICATE). 결과는 내 투자에서
          <ButtonLink href="/portfolio?tab=subscriptions" size="lg">
            내 청약 보기
          </ButtonLink>
        ) : (
          <Button
            size="lg"
            onClick={onSubscribe}
            disabled={!open}
            {...(blockedReason ? { "aria-describedby": "subscribe-reason" } : {})}
          >
            {e?.festival && e.risk.disclosed
              ? `청약하기 · ${formatWon(e.unitPrice)}부터`
              : "청약하기"}
          </Button>
        )}
      </div>
    </div>
  );
}

/** 종목 페이지 = 행사 랜딩(덱 04② · design.md 12.2). 로그인 없이 읽힌다(공유 링크) */
export function EventPage() {
  const { code = "" } = useParams();
  const detail = useEventDetail(code);
  const back = useBack();
  const e = detail.data?.event;
  const share = useShareEvent(e);
  const [sheet, setSheet] = useState(false);
  const live = useSession(hasLiveSession);
  const navigate = useNavigate();
  useRememberShareCode(e?.code ?? "");
  // 로그인 전 청약하기 → 로그인(돌아오면 이 종목)
  const onSubscribe = () =>
    live ? setSheet(true) : navigate(loginHref(`/events/${e?.code ?? code}`));
  const notFound = detail.error instanceof ApiError && detail.error.kind === "not-found";

  return (
    <div className="mx-auto min-h-dvh max-w-app bg-bg">
      <AppHeader
        title={e?.code ?? code}
        onBack={back}
        actions={
          <>
            {detail.data?.source === "mock" && <FlagBadge kind="mock" label="목업 응답" />}
            {e && <IconButton label="공유" icon={<Share2 />} onClick={share} />}
          </>
        }
      />
      <main className="flex flex-col gap-6 pb-36">
        {detail.isPending ? (
          <>
            <EventSkeleton />
            <span className="sr-only" role="status">
              종목 정보를 불러오는 중
            </span>
            {/* 고지 상자는 정적 글이라 먼저 보인다 */}
            <div className="px-4">
              <Alert variant="regulatory" title="원금이 보장되지 않습니다">
                <p>투자계약증권은 원금 보장 상품이 아닙니다.</p>
              </Alert>
            </div>
          </>
        ) : notFound ? (
          <EmptyState
            icon={<SearchX />}
            title="종목을 찾지 못했습니다"
            description="주소가 바뀌었거나 아직 열리지 않은 종목입니다."
            action={<ButtonLink href="/">홈으로</ButtonLink>}
          />
        ) : detail.isError ? (
          <div className="px-4 pt-4">
            <Alert
              variant="danger"
              title="종목 정보를 불러오지 못했습니다"
              live
              action={
                <Button variant="secondary" onClick={() => detail.refetch()}>
                  다시 시도
                </Button>
              }
            >
              <p>{errorMessage(detail.error)}</p>
            </Alert>
          </div>
        ) : (
          e &&
          (e.festival ? (
            <FestivalBody e={e} onShare={share} />
          ) : (
            <EventBody e={e} onShare={share} />
          ))
        )}
        <NoticeFooter />
      </main>

      {!notFound && <ActionBar e={e} failed={detail.isError} onSubscribe={onSubscribe} />}
      {e && live && <SubscribeFlow e={e} open={sheet} onClose={() => setSheet(false)} />}
    </div>
  );
}
