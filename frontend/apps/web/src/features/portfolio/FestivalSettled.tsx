import {
  AppLink,
  ExplorerLink,
  FestivalReturnCard,
  FlagBadge,
  formatWon,
  NextRoundRight,
} from "@bustar/ui";
import { FileText } from "lucide-react";
import { useMyWallet } from "../../api/queries/me";
import type { PortfolioHolding } from "./types";

/*
 * 덱 v7 10장 원칙 4 "정산이 내년 축제로" — 정산된 축제 종목 카드 아래:
 *   수익률 기준 줄(축제 1회차 정산 기준 · 연환산 아님) · 내가 키운 내년 축제(부산 축제기금 환원) ·
 *   다음 회차 우선 청약권(표시만) · 정산보고서 · 분배 서명(탐색기).
 * 값은 GET /me/portfolio holdings[].festival(§0.11)과 GET /me/wallet distributions[](분배 서명) — 계산하지 않는다.
 */

export function hasFestivalSettlement(h: PortfolioHolding): boolean {
  const f = h.festival;
  return Boolean(f && (f.cityReturn?.basis === "settled" || f.nextRound));
}

/** 서버 note("로열티 1.0억 + 초과이익 기금 1.1억 → 2028 Baseline 재원")의 화살표 뒤 쓰임만 — 앞 식은 카드가 parts 로 그린다 */
function targetOf(note: string | undefined): string | undefined {
  const t = note?.split("→")[1]?.trim();
  return t || undefined;
}

/** §0.11 nextRound → NextRoundRight(표시만 — 실제 청약 기능 아님). 자격은 서버 eligibility 그대로 */
function nextRoundProps(n: NonNullable<NonNullable<PortfolioHolding["festival"]>["nextRound"]>) {
  return {
    code: n.code,
    label: n.label.replace(n.code, "").trim() || "우선 청약권",
    status: n.eligibility === "보유자" ? ("holder" as const) : ("none" as const),
  };
}

export function FestivalSettled({ h }: { h: PortfolioHolding }) {
  const f = h.festival;
  const wallet = useMyWallet();
  const dist = wallet.data?.distributions.find(
    (d) => d.event.code.toUpperCase() === h.eventCode.toUpperCase(),
  );
  if (!f) return null;
  const city = f.cityReturn;
  return (
    <section aria-label={`${h.eventCode} 정산 뒤`} className="flex flex-col gap-2">
      <p className="m-0 text-xs font-semibold text-fg">
        {h.eventCode} · {f.tranche.label} · 수익률은 축제 1회차 정산 기준 · 연환산 아님
      </p>
      {city ? (
        <FestivalReturnCard
          amount={city.total}
          parts={[
            { label: "부산시 브랜드 로열티", amount: city.royalty },
            { label: "초과이익 축제기금", amount: city.fund },
          ]}
          {...(targetOf(city.note) ? { target: targetOf(city.note) } : {})}
          meta={<FlagBadge kind="virtual" />}
          basis={
            city.basis === "settled"
              ? "정산 원장 기준 · 가상 데이터"
              : "지금 판매율 기준 예상 · 확정 아님"
          }
          {...(f.nextRound ? { nextRound: nextRoundProps(f.nextRound) } : {})}
        />
      ) : (
        f.nextRound && (
          <div className="rounded-lg border border-line bg-surface p-4">
            <NextRoundRight {...nextRoundProps(f.nextRound)} />
          </div>
        )
      )}
      <div className="flex flex-col gap-1 rounded-lg border border-line bg-surface px-4 py-2 text-sm">
        <AppLink
          href={`/events/${encodeURIComponent(h.eventCode)}#settlement`}
          className="flex min-h-(--bx-touch) items-center gap-2 font-semibold text-fg"
        >
          <FileText aria-hidden className="size-4" />
          정산보고서 보기
        </AppLink>
        {dist?.explorerUrl ? (
          <div className="flex min-h-(--bx-touch) flex-wrap items-center justify-between gap-2 border-t border-line">
            <span className="text-fg-body">
              분배 서명 · {formatWon(dist.amount, { style: "exact" })} 상당 vKRW
              {dist.source === "replay" ? " · 사전 실행" : ""}
            </span>
            <ExplorerLink href={dist.explorerUrl} />
          </div>
        ) : (
          <p className="m-0 border-t border-line py-2 text-xs text-fg-body">
            분배 서명은 분배가 끝나면 서버가 준 탐색기 링크로 보입니다.
          </p>
        )}
        <p className="m-0 border-t border-line py-2 text-xs text-fg-body">
          관객 선순위는 체인 위 분배(vKRW · devnet), 금융사 후순위 · 부산 축제기금은 계좌부 · 신탁
          지급(모의)입니다.
        </p>
      </div>
    </section>
  );
}
