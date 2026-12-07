import {
  Badge,
  BaselineUpside,
  Card,
  CardHeader,
  DdayBadge,
  EventCover,
  FlagBadge,
  formatPercent,
  formatShares,
  formatWon,
  RiskSummary,
  SceneBadge,
  SellThroughRiskBar,
  StatTile,
  TrancheBar,
} from "@bustar/ui";
import { CalendarClock, Gift, Megaphone } from "lucide-react";
import type { FestivalZone } from "../../api/types";
import { formatDateTime } from "../../lib/datetime";
import { splitUnit } from "../../lib/format";
import { layerSpec, trancheKeyOf } from "../festival/adapters";
import { HoldingBlock, ShareBlock } from "./InvestorBlocks";
import { type EventView, exampleNoticeOf, imageOf } from "./model";
import { SettlementReport } from "./SettlementReport";

/*
 * 종목 페이지 = 행사 랜딩 — 덱 v7 10장 · design.md 12.2(BRF-27 축제 종목, §0.4 festival 이 있을 때).
 * 순서: 히어로(이미지 + 출처) → **위험 먼저**(원금 비보장 · 관객 손실 시작 · 손익분기 · 금융사 후순위 — 수익률보다 먼저,
 * 같은 크기) → 핵심 숫자 → 이 종목이 사는 층(Baseline / Upside) → 업그레이드권 판매율(기준선 둘) → 수시공시 일정 →
 * 혜택(증권 밖) → 공연 알리기 → 내 보유 → 고지.
 * 숫자는 모두 서버 값(공시 metrics · festival · sales) — 화면은 다시 계산하지 않는다. 수익률 · 워터폴 금액은 두지 않는다
 * (시뮬레이션 수익률이 청약 권유로 읽힌다 — design.md 12.2).
 */

/** 히어로 — 16:9 이미지 + 출처 문구(EventCover), 제목 · 부제 · 가상 · 예시 표시 */
function Hero({ e }: { e: EventView }) {
  const example = exampleNoticeOf(e);
  const image = imageOf(e, "hero");
  return (
    <section aria-labelledby="hero-title">
      <EventCover
        scene={e.scene}
        initials={e.code}
        size="hero"
        {...(image ? { image } : {})}
        topLeft={<SceneBadge scene={e.scene} place={e.festival?.area || e.place} />}
        topRight={
          <DdayBadge
            phase={e.phase}
            {...(e.phaseLabel ? { label: e.phaseLabel } : {})}
            {...(e.daysLeft !== undefined ? { daysLeft: e.daysLeft } : {})}
          />
        }
      />
      <div className="flex flex-col gap-2 px-4 pt-3">
        <h1 id="hero-title" className="m-0 text-h1 font-bold tracking-tight text-fg">
          {e.title}
        </h1>
        {e.subtitle && <p className="m-0 text-md font-semibold text-fg-body">{e.subtitle}</p>}
        {e.festival?.intro && <p className="m-0 text-sm text-fg">{e.festival.intro}</p>}
        <div className="flex flex-wrap items-center gap-2">
          <FlagBadge kind="virtual" />
          {example && <FlagBadge kind="example" label={example} />}
        </div>
        {e.scheduleLabel && (
          <p className="m-0 text-sm text-fg-body">
            {e.place} · 행사 일정{" "}
            <span className="font-semibold tabular-nums text-fg">{e.scheduleLabel}</span>
          </p>
        )}
        {e.recruit && (
          // 청약 기간 · 남은 날 · 모집률은 서버 고정 표시값(데모 시계) — 실제 달력이 아님을 작게 함께
          <p className="m-0 text-sm text-fg-body">
            {e.recruit.period && (
              <>
                청약 <span className="font-semibold tabular-nums text-fg">{e.recruit.period}</span>
                {e.recruit.dday ? ` · ${e.recruit.dday}` : ""} ·{" "}
              </>
            )}
            {e.recruit.label}{" "}
            <span className="font-semibold tabular-nums text-fg">
              {formatPercent(e.recruit.pct)}
            </span>
            {e.recruit.clockNote && (
              <span className="block text-xs text-fg-muted">{e.recruit.clockNote}</span>
            )}
          </p>
        )}
      </div>
    </section>
  );
}

/** 위험 먼저(원칙 2) — 공시 여부 · 값은 서버 metrics. 금융사 후순위는 festival 트랜치 금액(없으면 metrics) */
function RiskFirst({ e }: { e: EventView }) {
  const r = e.risk;
  const junior = e.festival?.tranches?.find((t) => t.key === "junior");
  return (
    <section aria-labelledby="risk-title" className="flex flex-col gap-2 px-4">
      <h2 id="risk-title" className="sr-only">
        판매율에 따라 손익이 달라집니다
      </h2>
      {r.disclosed ? (
        <>
          <RiskSummary
            structure="tranche"
            state="disclosed"
            breakEven={r.breakEven.sellThrough.pct}
            lossStart={r.lossStart.sellThrough.pct}
            subordinated={junior?.amount ?? r.subordinated}
          />
          {r.notice && <p className="m-0 text-xs text-fg-muted">{r.notice}</p>}
        </>
      ) : (
        <RiskSummary structure="tranche" state="pending" />
      )}
    </section>
  );
}

function KeyNumbers({ e }: { e: EventView }) {
  // D-41 · D-24: 승인 전에는 모집 숫자를 싣지 않는다(준비 중 소개)
  if (!e.risk.disclosed)
    return (
      <section aria-label="모집 개요" className="px-4">
        <p className="m-0 rounded-md bg-surface-2 p-3.5 text-sm text-fg-body">
          {e.festival?.openingSoon ? "오픈 예정" : "준비 중"} — 모집 금액 · 1주 금액 · 모집 수량은
          증권신고서가 승인되면 함께 공시합니다.
        </p>
      </section>
    );
  return (
    <section aria-label="모집 개요" className="grid grid-cols-2 gap-2 px-4">
      <StatTile label="모집 금액" {...splitUnit(formatWon(e.raiseAmount))} />
      <StatTile label="1주 금액" {...splitUnit(formatWon(e.unitPrice))} />
      <StatTile label="모집 수량" {...splitUnit(formatShares(e.shares, "short"))} />
      <StatTile label="청산 예정" value={e.settleLabel ?? "—"} />
    </section>
  );
}

/** 확장 존(가상) — Upside 매출원(F&B 입점수수료 · MD 마진)이 나오는 자리. §0.4 zone 그대로 */
function ZoneCard({ zone }: { zone: FestivalZone }) {
  return (
    <Card>
      <CardHeader title={zone.label} level={3} meta={<FlagBadge kind="virtual" />} />
      <ul className="m-0 flex list-none flex-col gap-3 p-0 text-sm">
        {zone.parts.map((p) => (
          <li key={p.key} className="flex flex-col gap-0.5">
            <span className="font-semibold text-fg">
              {p.label}
              {p.rule && <span className="font-normal text-fg-body"> · {p.rule}</span>}
            </span>
            <span className="text-fg-body">{p.items.join(" · ")}</span>
          </li>
        ))}
      </ul>
      {zone.note && <p className="m-0 mt-3 text-xs text-fg-body">{zone.note}</p>}
    </Card>
  );
}

/** 지난 축제(design.md 12.2 7-1) — 실제 사진은 여기에만(히어로 · 홈 카드 아님) + 위험 요인(실제 사례 · 일반 위험) */
function PastAndRisks({ e }: { e: EventView }) {
  const past = e.festival?.media?.past;
  const cases = e.festival?.riskCases ?? [];
  if (!past && cases.length === 0) return null;
  const facts = cases.filter((c) => c.kind === "fact");
  const general = cases.filter((c) => c.kind !== "fact");
  return (
    <section className="px-4">
      <Card padding="none" className="overflow-hidden">
        {past && (
          <EventCover
            scene={e.scene}
            initials={e.code}
            size="card"
            image={{
              src: past.src,
              alt: past.alt,
              credit: past.credit,
              ...(past.fallback ? { fallbackSrc: past.fallback } : {}),
            }}
          />
        )}
        <div className="flex flex-col gap-3 p-4">
          <div className="flex flex-col gap-0.5">
            <h2 className="m-0 text-h3 font-bold text-fg">{past?.label ?? "투자 위험 요인"}</h2>
            {past && <p className="m-0 text-sm text-fg-body">{past.caption}</p>}
          </div>
          {facts.length > 0 && (
            <div className="flex flex-col gap-2">
              <p className="m-0 text-xs font-bold text-fg-muted">실제 있었던 일</p>
              <ul className="m-0 flex list-none flex-col gap-2 p-0 text-sm">
                {facts.map((c) => (
                  <li key={c.key} className="flex flex-col gap-0.5">
                    <span className="font-semibold text-fg">{c.title}</span>
                    <span className="text-fg-body">{c.text}</span>
                    {c.source && <span className="text-xs text-fg-muted">출처: {c.source}</span>}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {general.length > 0 && (
            <div className="flex flex-col gap-2 border-t border-line pt-3">
              <p className="m-0 text-xs font-bold text-fg-muted">일반 위험(실제 사례 아님)</p>
              <ul className="m-0 flex list-disc flex-col gap-1 pl-5 text-sm text-fg-body">
                {general.map((c) => (
                  <li key={c.key}>
                    <span className="font-semibold text-fg">{c.title}</span> — {c.text}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </Card>
    </section>
  );
}

/** 이 종목이 사는 층 — Baseline(예산) / Upside(증권) 두 층 + 조달 구조 + 배분 순서 */
function Layers({ e }: { e: EventView }) {
  const f = e.festival;
  if (!f?.upside || !f.baseline) return null;
  const tranches = f.tranches ?? [];
  // 승인 전(D-24): 서버가 투자 숫자를 지워 보낸다(investmentInfo · null 칸 · "증권신고서와 함께 공시" 글). 구조(층 · 순서)는 그대로
  const disclosed = f.investmentInfo?.disclosed ?? e.risk.disclosed;
  const capex = f.capex;
  const slices = tranches.flatMap((t) =>
    t.amount === null
      ? []
      : [
          {
            key: trancheKeyOf(t.key),
            label: t.label,
            amount: t.amount,
            note: t.targetReturn
              ? `${t.holder} · 목표 원금의 ${t.targetReturn.pct}%까지(상한)`
              : t.holder,
          },
        ],
  );
  const upside = layerSpec(f.upside);
  return (
    <section aria-labelledby="layers-title" className="flex flex-col gap-3 px-4">
      <div className="flex flex-col gap-1">
        <h2 id="layers-title" className="m-0 text-h3 font-bold text-fg">
          이 증권이 사는 층 — Upside
        </h2>
        <p className="m-0 text-sm text-fg-body">
          예산은 뼈대(Baseline)를 지키고, 투자는 스케일(Upside)을 끌어올립니다. 축제 전체가 아니라
          위로 올라가는 층만 증권입니다.
        </p>
      </div>
      <BaselineUpside
        variant="compact"
        upside={upside}
        baseline={layerSpec(f.baseline)}
        {...(f.baseline.note ? { note: f.baseline.note } : {})}
      />
      {f.zone && <ZoneCard zone={f.zone} />}
      {disclosed &&
        typeof capex === "number" &&
        slices.length > 0 &&
        slices.length === tranches.length && (
          <Card>
            <TrancheBar total={capex} totalLabel="Upside 사업비" tranches={slices} />
          </Card>
        )}
      {f.waterfall && f.waterfall.length > 0 && (
        <Card>
          <CardHeader title="회수재원 배분 순서" level={3} />
          <ol className="m-0 flex list-none flex-col gap-1.5 p-0 text-sm">
            {f.waterfall.map((w) => (
              <li key={w.key} className="flex items-baseline gap-2">
                <span className="w-5 shrink-0 text-xs font-bold tabular-nums text-fg-muted">
                  {w.no}
                </span>
                <span className="text-fg">
                  {w.label}
                  {w.detail && <span className="text-fg-body"> · {w.detail}</span>}
                </span>
              </li>
            ))}
          </ol>
          {f.deductions && f.deductions.length > 0 && (
            <p className="m-0 mt-3 text-xs text-fg-body">
              워터폴 앞 공제: {f.deductions.join(" · ")}
            </p>
          )}
          <p className="m-0 mt-1 text-xs text-fg-body">
            목표수익은 상한이며 확정 · 보장 수익이 아닙니다.
          </p>
        </Card>
      )}
      {f.publicSupport && (
        <p className="m-0 text-sm text-fg-body">
          <strong className="text-fg">{f.publicSupport.label}</strong>:{" "}
          {f.publicSupport.items.join(" · ")} — {f.publicSupport.note}
        </p>
      )}
    </section>
  );
}

/** 업그레이드권 판매율(원칙 3) — 손실 시작 · 손익분기 기준선을 같은 막대 위에. 기준선은 공시된 값만 */
function Sales({ e }: { e: EventView }) {
  const r = e.risk;
  const pass = e.festival?.upgradePass;
  const asOf = e.sales?.asOf ? formatDateTime(e.sales.asOf) : null;
  return (
    <section className="px-4">
      <Card>
        <CardHeader
          title="판매율 공시"
          level={2}
          meta={
            e.sales?.notice ? (
              <FlagBadge kind="virtual" label={e.sales.notice} />
            ) : (
              <FlagBadge kind="mock" label="예매처 · 모의 연동" />
            )
          }
        />
        <SellThroughRiskBar
          size="sm"
          label={`${e.sales?.productLabel ?? "업그레이드권"} 판매율`}
          current={e.sales ? e.sales.ticketSalesRate : null}
          {...(r.disclosed && r.lossStart.exists ? { lossStart: r.lossStart.sellThrough.pct } : {})}
          {...(r.disclosed && r.breakEven.exists ? { breakEven: r.breakEven.sellThrough.pct } : {})}
          withheld={!r.disclosed}
          footnote={
            e.sales
              ? `일 1회 공시${asOf ? ` · 마지막 갱신 ${asOf}` : ""}`
              : "판매 시작(D-30) 뒤 예매처 판매율을 일 1회 공시합니다."
          }
        />
        {pass && (
          <p className="m-0 mt-3 border-t border-line pt-3 text-xs text-fg-body">
            {pass.name} {formatWon(pass.price)}
            {pass.vatIncluded ? "(부가세 포함)" : ""} · {pass.includes}. {pass.baseTicketNote}
          </p>
        )}
      </Card>
    </section>
  );
}

/** 수시공시 일정(§0.4 schedule kind=disclosure) + 정산 보고(정산 뒤) */
function Disclosures({ e }: { e: EventView }) {
  const items = (e.festival?.schedule ?? []).filter((s) => s.kind === "disclosure");
  const timeline = e.festival?.schedule ?? [];
  return (
    <section className="px-4">
      <Card>
        <CardHeader title="수시공시" level={2} />
        {e.settlement && (
          <div id="settlement" className="mb-4">
            <SettlementReport s={e.settlement} />
          </div>
        )}
        {items.length > 0 ? (
          <ul className="m-0 list-none p-0">
            {items.map((d) => (
              <li
                key={d.key}
                className="flex min-h-(--bx-touch) items-center gap-3 border-t border-line py-2 first:border-t-0"
              >
                <Badge tone="neutral" icon={<Megaphone />}>
                  {d.dday}
                </Badge>
                <span className="flex-1 text-sm text-fg">{d.label}</span>
                <span className="text-xs tabular-nums text-fg-muted">
                  {d.date.replaceAll("-", ".")}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="m-0 text-sm text-fg-body">수시공시 일정은 증권신고서와 함께 공시됩니다.</p>
        )}
        {timeline.length > 0 && (
          <details className="mt-3 border-t border-line pt-3">
            <summary className="flex min-h-(--bx-touch) cursor-pointer items-center gap-2 text-sm font-semibold text-fg">
              <CalendarClock aria-hidden className="size-4" />
              전체 일정 보기
            </summary>
            <ol className="m-0 mt-1 flex list-none flex-col gap-1 p-0 text-sm">
              {timeline.map((t) => (
                <li key={t.key} className="flex gap-3">
                  <span className="w-14 shrink-0 font-semibold tabular-nums text-fg">{t.dday}</span>
                  <span className="flex-1 text-fg-body">{t.label}</span>
                  <span className="text-xs tabular-nums text-fg-muted">
                    {t.date.replaceAll("-", ".")}
                  </span>
                </li>
              ))}
            </ol>
          </details>
        )}
      </Card>
    </section>
  );
}

function Perks({ e }: { e: EventView }) {
  const p = e.festival?.perks;
  return (
    <section className="px-4">
      <Card>
        <CardHeader
          title="투자자 혜택 · 증권과 별도"
          level={2}
          meta={<Badge tone="neutral">증권 밖</Badge>}
        />
        {p && p.items.length > 0 ? (
          <p className="m-0 flex items-center gap-2 text-md font-bold text-fg">
            <Gift aria-hidden className="size-5 text-fg-muted" />
            {p.items.join(" · ")}
          </p>
        ) : (
          <p className="m-0 text-sm text-fg-body">혜택 내용은 증권신고서와 함께 공시됩니다.</p>
        )}
        <p className="m-0 mt-1 text-sm text-fg-body">
          {p?.note ?? "증권 권리가 아닌 별도 소비자 혜택입니다."} 내용과 한도는 신고서에 적습니다.
        </p>
      </Card>
    </section>
  );
}

export function FestivalBody({ e, onShare }: { e: EventView; onShare: () => void }) {
  return (
    <>
      <Hero e={e} />
      <RiskFirst e={e} />
      <KeyNumbers e={e} />
      <Layers e={e} />
      <Sales e={e} />
      <Disclosures e={e} />
      <PastAndRisks e={e} />
      <Perks e={e} />
      <section className="px-4">
        <ShareBlock e={e} onShare={onShare} />
      </section>
      <HoldingBlock e={e} />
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
