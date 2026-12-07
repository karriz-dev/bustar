import {
  Badge,
  ButtonLink,
  Card,
  EmptyState,
  HoldingRow,
  Select,
  VirtualCurrencyNotice,
} from "@bustar/ui";
import {
  Activity,
  Archive,
  CheckCircle2,
  ClipboardList,
  Clock,
  Coins,
  type LucideIcon,
  Receipt,
} from "lucide-react";
import { useId, useState } from "react";
import { FestivalSettled, hasFestivalSettlement } from "./FestivalSettled";
import type { Portfolio, PortfolioHolding } from "./types";
import { isSortKey, type SortKey, sortHoldings, sortOptions, statusOf, toValuation } from "./view";

/*
 * 보유 종목(design.md 12.11 블록 4 · 5, D-35) — @bustar/ui HoldingRow valuation 목록.
 * 이름 줄 오른쪽 수익률 · 손익(손익색) → 수량 · 원금 → 평가 칸(평가금액 · 원금 · 손익분기 · 원금 손실 시작 + 기준 줄 · 구간).
 * 여럿이면 정렬(받은 값의 순서만), 목록 바로 아래 서버 basisNote. 정산 · 소각 끝난 종목은 아래 "끝난 종목".
 */

const STATUS_ICON: Record<string, LucideIcon> = {
  subscribed: Clock,
  allocated: CheckCircle2,
  issued: Coins,
  operating: Activity,
  settled: Receipt,
  closed: Archive,
};

function StatusBadge({ status }: { status: PortfolioHolding["status"] }) {
  const s = statusOf(status);
  const Icon = STATUS_ICON[s.code] ?? Activity;
  return (
    <Badge tone="neutral" icon={<Icon />}>
      {s.label}
    </Badge>
  );
}

function Rows({ items }: { items: PortfolioHolding[] }) {
  return (
    <Card className="py-1">
      <ul className="m-0 list-none p-0">
        {items.map((h) => (
          // 줄 사이 선은 li 가 긋는다(HoldingRow 의 아래 선은 li 안 마지막 줄이라 빠진다)
          <li key={h.eventId} className="border-t border-line first:border-t-0">
            <HoldingRow
              name={h.eventName}
              code={h.eventCode}
              href={`/events/${encodeURIComponent(h.eventCode)}`}
              status={<StatusBadge status={h.status} />}
              units={h.units}
              amount={h.principal}
              valuation={toValuation(h)}
            />
          </li>
        ))}
      </ul>
    </Card>
  );
}

export function HoldingList({ data }: { data: Portfolio }) {
  const [sort, setSort] = useState<SortKey>("evaluation");
  const sortId = useId();
  const holdings = sortHoldings(data.holdings, sort);
  const closed = data.closed;
  const basisNote = data.summary.basisNote;

  if (holdings.length === 0 && closed.length === 0)
    return (
      <EmptyState
        icon={<ClipboardList />}
        title="아직 청약한 종목이 없습니다"
        description="모집중인 종목에서 청약하면 여기에 쌓입니다."
        action={<ButtonLink href="/">종목 보러 가기</ButtonLink>}
      />
    );

  return (
    <div className="flex flex-col gap-6">
      <section aria-label="보유 종목" className="flex flex-col gap-2">
        {holdings.length > 1 && (
          <div className="flex items-center justify-end gap-2">
            <label htmlFor={sortId} className="text-sm font-semibold text-fg">
              정렬
            </label>
            <Select
              id={sortId}
              className="w-36"
              value={sort}
              onChange={(e) => {
                if (isSortKey(e.target.value)) setSort(e.target.value);
              }}
            >
              {sortOptions.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </Select>
          </div>
        )}
        {holdings.length === 0 ? (
          <Card>
            <p className="m-0 text-sm text-fg-body">
              지금 보유한 종목이 없습니다. 청약이 배정되면 여기에 들어옵니다.
            </p>
          </Card>
        ) : (
          <Rows items={holdings} />
        )}
        {holdings.filter(hasFestivalSettlement).map((h) => (
          <FestivalSettled key={h.eventId} h={h} />
        ))}
        {/* 서버 문장은 360 폭에서 3~4줄 — 목록 머리에 두면 첫 줄이 첫 화면 끝에 걸려 바로 아래에 둔다.
            "원금 비보장 · 평가는 예상 · 시장 가격 아님"은 요약 카드 고지와 줄마다의 기준 줄이 이미 싣는다 */}
        {basisNote && <p className="m-0 text-xs text-fg-body">{basisNote}</p>}
      </section>

      {closed.length > 0 && (
        <section aria-labelledby="pf-closed-title" className="flex flex-col gap-2">
          <h2 id="pf-closed-title" className="m-0 text-md font-bold text-fg">
            끝난 종목 <span className="tabular-nums text-fg-muted">{closed.length}</span>
          </h2>
          <p className="m-0 text-sm text-fg-body">
            정산 · 소각이 끝난 종목입니다. 손익은 실제로 받은 분배금 기준(실현 손익)입니다.
          </p>
          <Rows items={closed} />
          {closed.filter(hasFestivalSettlement).map((h) => (
            <FestivalSettled key={h.eventId} h={h} />
          ))}
          {/* 받은 분배(vKRW)가 보이는 묶음마다(design.md 4.5) */}
          <VirtualCurrencyNotice />
        </section>
      )}
    </div>
  );
}
