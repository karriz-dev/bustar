import {
  BaselineUpside,
  Card,
  CardHeader,
  EventCover,
  FlagBadge,
  formatWon,
  NetworkTag,
  type Scene,
  TrancheBar,
  TrancheCard,
} from "@bustar/ui";
import type { Event } from "../../api/types";
import { layerSpec, trancheKeyOf } from "./adapters";

/*
 * 종목 상세(덱 v7 07 · 08 · 09장) — 이 종목이 사는 층(Upside 만 증권) · 트랜치 · 업그레이드권 · 일정.
 * 값은 §0.4 Event.festival 그대로(계산 없음). 행사 이미지는 투자자 앱과 같은 파일(/media/events/…, vite 공용 경로).
 */

const AI_IMAGE_CREDIT = "예시 이미지 · AI 생성";

function sceneOf(code: string): Scene {
  return code === "STAGE" ? "stage" : code === "POP_UP" ? "popup" : "festival";
}

export function FestivalStructureCard({ event }: { event: Event }) {
  const f = event.festival;
  if (!f) return null;
  const media = f.media;
  // 히어로(없으면 카드)와 짝인 대체 jpg — 있으면 EventCover 가 <picture>(webp 먼저)
  const src = media?.hero ?? media?.card;
  const fallback = media?.hero ? media.heroFallback : media?.cardFallback;
  const image = src
    ? {
        src,
        alt: media?.alt?.trim() || `${event.name} 행사 이미지`,
        credit: media?.aiGenerated ? AI_IMAGE_CREDIT : media?.credit?.trim() || "참고 이미지",
        ...(fallback ? { fallbackSrc: fallback } : {}),
      }
    : null;
  const tranches = f.tranches ?? [];
  return (
    <Card padding="lg" className="col-span-12">
      <CardHeader
        eyebrow="덱 v7 · Baseline / Upside"
        title="종목 구조 — 예산은 뼈대를, 투자는 스케일을"
        level={2}
        meta={
          <span className="inline-flex flex-wrap items-center gap-2">
            {f.subtitle}
            {f.example?.isExample && <FlagBadge kind="example" label={f.example.notice} />}
          </span>
        }
      />
      <div className="grid grid-cols-12 gap-5">
        <div className="col-span-4 flex flex-col gap-3 overflow-hidden rounded-lg bg-surface-2">
          <EventCover
            scene={sceneOf(event.scene)}
            initials={event.code}
            size="hero"
            {...(image ? { image } : {})}
          />
          <dl className="m-0 grid grid-cols-2 gap-3 px-4 pb-4 text-sm">
            {f.upgradePass && (
              <>
                <div className="col-span-2">
                  <dt className="text-xs text-fg-muted">판매 대상</dt>
                  <dd className="m-0 font-semibold text-fg">
                    {f.upgradePass.name} {formatWon(f.upgradePass.price)}
                    {f.upgradePass.vatIncluded ? "(부가세 포함)" : ""}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-fg-muted">판매 가능</dt>
                  <dd className="m-0 font-semibold tabular-nums text-fg">
                    {f.upgradePass.days}일 × {f.upgradePass.dailyCapacity.toLocaleString("ko-KR")}명
                    = {f.upgradePass.maxTickets.toLocaleString("ko-KR")}장
                  </dd>
                </div>
              </>
            )}
            {f.capex !== undefined && (
              <div>
                <dt className="text-xs text-fg-muted">Upside 사업비</dt>
                <dd className="m-0 font-semibold tabular-nums text-fg">{formatWon(f.capex)}</dd>
              </div>
            )}
            {f.upgradePass?.baseTicketNote && (
              <p className="col-span-2 m-0 text-xs text-fg-body">{f.upgradePass.baseTicketNote}</p>
            )}
          </dl>
        </div>
        <div className="col-span-8 flex flex-col gap-4">
          {f.upside && f.baseline && (
            <BaselineUpside
              upside={layerSpec(f.upside)}
              baseline={layerSpec(f.baseline)}
              variant="full"
              {...(f.upside.note ? { cycle: f.upside.note } : {})}
              {...(f.baseline.note ? { note: f.baseline.note } : {})}
            />
          )}
        </div>
        {tranches.length > 0 && (
          <div className="col-span-12 grid grid-cols-12 gap-4">
            <div className="col-span-4 rounded-lg border border-line p-4">
              {f.capex !== undefined && (
                <TrancheBar
                  total={f.capex}
                  totalLabel="Upside 사업비"
                  tranches={tranches.map((t) => ({
                    key: trancheKeyOf(t.key),
                    label: t.label,
                    amount: t.amount,
                  }))}
                />
              )}
            </div>
            {tranches.map((t) => (
              <div key={t.key} className="col-span-4">
                <TrancheCard
                  tranche={trancheKeyOf(t.key)}
                  name={t.label}
                  amount={t.amount}
                  target={t.targetReturn.pct}
                  detail={
                    t.unitPrice && t.units
                      ? `${formatWon(t.unitPrice)} × ${t.units.toLocaleString("ko-KR")}주 · ${t.holder}`
                      : t.holder
                  }
                  record={
                    <span className="inline-flex flex-wrap items-center gap-2">
                      {t.onChain ? (
                        <NetworkTag />
                      ) : (
                        <FlagBadge kind="mock" label="계좌부 · 신탁 모의 연동" />
                      )}
                      <span>{t.record}</span>
                    </span>
                  }
                  className="h-full"
                />
              </div>
            ))}
          </div>
        )}
        {(f.schedule?.length ?? 0) > 0 && (
          <div className="col-span-7">
            <h3 className="m-0 mb-2 text-sm font-bold text-fg">일정 · 수시공시</h3>
            <ol className="m-0 flex list-none flex-col gap-1 p-0 text-sm">
              {f.schedule?.map((s) => (
                <li key={s.key} className="flex gap-3 border-t border-line py-1.5 first:border-t-0">
                  <span className="w-14 shrink-0 font-semibold tabular-nums text-fg">{s.dday}</span>
                  <span className="flex-1 text-fg">{s.label}</span>
                  <span className="tabular-nums text-fg-muted">{s.date.replaceAll("-", ".")}</span>
                </li>
              ))}
            </ol>
          </div>
        )}
        <div className="col-span-5 flex flex-col gap-2 text-sm">
          {f.perks && (
            <p className="m-0 text-fg-body">
              <strong className="text-fg">투자자 혜택(증권 밖)</strong>: {f.perks.items.join(" · ")}{" "}
              — {f.perks.note}
            </p>
          )}
          {f.publicSupport && (
            <p className="m-0 text-fg-body">
              <strong className="text-fg">{f.publicSupport.label}</strong>:{" "}
              {f.publicSupport.items.join(" · ")} — {f.publicSupport.note}
            </p>
          )}
          {f.nextRound && (
            <p className="m-0 text-fg-body">
              <strong className="text-fg">다음 회차</strong>: {f.nextRound.label}(
              {f.nextRound.eligibility} · 표시만)
            </p>
          )}
        </div>
      </div>
    </Card>
  );
}
