import {
  Alert,
  ApprovalItem,
  Button,
  ButtonLink,
  Card,
  CardHeader,
  Checkbox,
  ConfirmDialog,
  FlagBadge,
  formatCount,
  formatPercent,
  formatWon,
  MakerChecker,
  Skeleton,
  StatTile,
  TrustLedger,
  WaterfallBar,
} from "@bustar/ui";
import { ArrowRight, CheckCircle2, Scale, Send } from "lucide-react";
import { type ReactNode, useState } from "react";
import { errorMessage, isApiError } from "../../api/client";
import { useSales, useSettle, useSettlement } from "../../api/queries/sales";
import { useRequestSettlement } from "../../api/queries/trust";
import type { SettlementWaterfall } from "../../api/types";
import { formatDateTime, splitUnit } from "../../lib/format";
import { canDo, statusRank } from "../../lib/permissions";
import { ROLE_NAME } from "../../lib/roles";
import { useSession } from "../../stores/session";
import { waterfallSegments } from "../festival/adapters";
import { SwitchAccountButton } from "../shell/SwitchAccount";
import { ledgerEntryOf, PAYOUT_KINDS } from "./model";
import { type TrustBodyProps, TrustScreen } from "./TrustScreen";

/*
 * 정산 요청 · 확정 — /trust/settlement(design.md 12.19 · api.md §0.15.4).
 *   ① 정산 요청  POST /settlement/request  발행인(SPC) = Maker(판매 마감 · 인출 M1~M4 완료를 서버가 확인)
 *   ② 정산 확정  POST /settle              신탁사 A (가상) = Checker(요청 없으면 409, 플랫폼 운영자는 403 — 단추를 그리지 않는다)
 *   ③ 분배 · 소각 POST /distribute · /close  플랫폼 운영자(정산 · 분배 화면 — 체인)
 * 금액 · 판매율 · 배분은 모두 서버 값이다(화면은 더하거나 빼지 않는다).
 */

function WaterfallCard({ w, note }: { w: SettlementWaterfall; note: ReactNode }) {
  // 누가 얼마를 — 모두 서버 워터폴 값(수익률 · 1주당 지급액 · 부산시 환원)
  const who = [
    `${w.senior.label} ${formatPercent(w.senior.return.pct, { signed: true })} · 1주당 ${formatWon(w.senior.perUnitPayout, { style: "exact" })}`,
    `${w.junior.label} ${formatPercent(w.junior.return.pct, { signed: true })}`,
    `${w.city.label} ${formatWon(w.city.total, { digits: 2 })}`,
  ];
  return (
    <div className="flex flex-col gap-2">
      <WaterfallBar
        title="회수재원 배분 순서(워터폴)"
        segments={waterfallSegments(w.steps)}
        revenue={w.recoveryPool}
        cost={w.capex}
        shortfall={w.unrecovered}
        extras={[{ label: "부산시 브랜드 로열티(워터폴 앞 공제 · 별도)", amount: w.royalty }]}
        meta={<FlagBadge kind="virtual" label="가상 매출 원장" />}
      />
      <ul className="m-0 flex list-none flex-wrap gap-x-4 gap-y-1 p-0 text-sm font-semibold text-fg">
        {who.map((t) => (
          <li key={t} className="tabular-nums">
            {t}
          </li>
        ))}
      </ul>
      <p className="m-0 text-xs text-fg-body">{note}</p>
      <p className="m-0 text-xs text-fg-body">
        수익률은 축제 1회차 정산 기준 · 연환산 아님. 원금은 보장되지 않습니다.
      </p>
    </div>
  );
}

export function SettlementBody({ event, trust }: TrustBodyProps) {
  const role = useSession((s) => s.user?.role);
  const sales = useSales(event.id);
  const settled = statusRank(event.status.code) >= statusRank("settled");
  const settlement = useSettlement(event.id, settled);
  const request = useRequestSettlement(event.id);
  const settle = useSettle(event.id);
  const [closedChecked, setClosedChecked] = useState(false);
  const [confirm, setConfirm] = useState(false);

  const sr = trust.settlementRequest;
  const confirmed = Boolean(sr?.confirmed) || settled;
  const s = sales.data?.sales;
  const fest = s?.festival ?? null;
  const product = s?.product?.label ?? "업그레이드권";
  // 배분 순서: 확정 뒤 = 저장된 정산, 요청 뒤 · 확정 전 = 서버 미리보기(GET /trust settlementPreview — 저장 안 함, §0.15.4).
  // 이 화면에서 방금 요청했으면 요청 응답의 preview 도 같은 꼴이다(조회가 다시 읽히기 전 한순간)
  const saved = settlement.data?.settlement.waterfall ?? null;
  const waterfall =
    saved ?? trust.settlementPreview?.waterfall ?? request.data?.preview.waterfall ?? null;
  const fromPreview = !saved && Boolean(waterfall);

  const makerName = sr?.requestedBy?.roleLabel ?? ROLE_NAME.issuer;
  const checkerName =
    sr?.confirmedBy?.roleLabel ??
    settlement.data?.settlement.confirmedBy?.roleLabel ??
    trust.account.trustee;
  const canRequest = canDo(event, role, "settlement_request");
  const canSettle = canDo(event, role, "settle");

  let actions: ReactNode;
  let note: ReactNode;
  if (!sr && !confirmed) {
    if (canRequest) {
      actions = (
        <div className="flex w-full flex-col gap-3">
          <Checkbox
            label="판매 마감을 확인했습니다"
            description="가상 판매 배치가 모두 원장에 들어간 뒤 요청합니다. 판매 마감 · 인출 M1~M4 완료 · 매출금 집계는 서버가 다시 확인합니다."
            checked={closedChecked}
            onCheckedChange={setClosedChecked}
            disabled={request.isPending}
          />
          <div>
            <Button
              iconStart={<Send />}
              loading={request.isPending}
              disabled={!closedChecked || s?.complete === false}
              onClick={() => request.mutate()}
            >
              정산 요청
            </Button>
          </div>
        </div>
      );
    } else {
      note = (
        <span className="flex flex-wrap items-center gap-2">
          <span>정산 요청(Maker)은 {ROLE_NAME.issuer}이 판매 마감 뒤에 합니다.</span>
          {event.allowedActions.includes("settlement_request") && (
            <SwitchAccountButton username="issuer" label="발행인(SPC)으로 바꿔 요청" />
          )}
        </span>
      );
    }
  } else if (sr && !confirmed) {
    if (canSettle) {
      actions = (
        <Button
          variant="primary"
          iconStart={<Scale />}
          loading={settle.isPending}
          onClick={() => setConfirm(true)}
        >
          정산 확정
        </Button>
      );
    } else {
      note = (
        <span className="flex flex-wrap items-center gap-2">
          <span>
            {role === "issuer"
              ? `요청했습니다 — 요청한 사람(Maker)은 확정할 수 없습니다. ${trust.account.trustee}(Checker)가 확정합니다.`
              : `정산 확정(Checker)은 ${trust.account.trustee}가 합니다.`}
          </span>
          {event.allowedActions.includes("settle") && (
            <SwitchAccountButton username="trustee" label="신탁사로 바꿔 확정" />
          )}
        </span>
      );
    }
  } else {
    note = "정산이 확정됐습니다.";
  }

  const writeError = request.error ?? settle.error;
  const payouts = trust.entries.filter((e) => PAYOUT_KINDS.has(e.kind.code)).map(ledgerEntryOf);

  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-12 gap-5">
        <Card className="col-span-8" padding="lg">
          <CardHeader
            eyebrow="SETTLEMENT · D+45"
            title="정산 근거 — 판매 마감"
            level={2}
            meta={<FlagBadge kind="mock" label="가상 매출 원장 · 모의 연동" />}
          />
          {sales.isPending ? (
            <Skeleton className="h-24" />
          ) : sales.isError ? (
            <Alert variant="danger" title="판매 원장을 불러오지 못했습니다">
              <p className="m-0">{errorMessage(sales.error)}</p>
            </Alert>
          ) : s ? (
            <div className="grid grid-cols-4 gap-3">
              <StatTile
                label={`${product} 판매율`}
                {...splitUnit(formatPercent(s.sellThrough.pct))}
                sub={`${formatCount(s.ticketsSold, "장")} / ${formatCount(s.ticketCapacity, "장")} · 배치 ${s.batchesDone}/${s.batchesTotal}`}
              />
              {fest ? (
                <>
                  <StatTile
                    label="회수재원"
                    {...splitUnit(formatWon(fest.recoveryPool, { digits: 2 }))}
                    sub={formatWon(fest.recoveryPool, { style: "exact" })}
                  />
                  <StatTile
                    label="사업비"
                    {...splitUnit(formatWon(fest.capex, { digits: 2 }))}
                    sub={`인출 ${formatWon(trust.summary.drawn, { style: "exact" })}`}
                  />
                </>
              ) : (
                <StatTile
                  label="매출 합계"
                  {...splitUnit(formatWon(s.revenue.total, { digits: 2 }))}
                  sub={formatWon(s.revenue.total, { style: "exact" })}
                />
              )}
              <StatTile
                label="신탁 매출금 집계"
                {...splitUnit(formatWon(trust.summary.collections, { digits: 2 }))}
                sub="회수재원 + 로열티 · 신탁(모의)"
              />
            </div>
          ) : null}
          {s && !s.complete && (
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <span className="text-sm text-fg-body">
                가상 판매 배치가 {s.batchesDone}/{s.batchesTotal} 입니다 — 모두 끝나야 정산을
                요청합니다.
              </span>
              <ButtonLink href="/operate/sales" size="sm" iconEnd={<ArrowRight />}>
                매출 연동으로
              </ButtonLink>
            </div>
          )}
          <div className="mt-6">
            {waterfall ? (
              <WaterfallCard
                w={waterfall}
                note={
                  fromPreview
                    ? "정산 요청 뒤 서버가 계산한 미리보기입니다(저장 안 함) — 신탁이 확정하면 같은 계산으로 기록됩니다."
                    : `확정된 정산 · ${checkerName} 확정${settlement.data ? ` · ${formatDateTime(settlement.data.settlement.createdAt)}` : ""}`
                }
              />
            ) : (
              <p className="m-0 text-sm text-fg-body">
                회수재원 배분 순서(관객 원금 → 금융사 원금 → 운영사 성과보수 → 관객 목표수익 →
                금융사 목표수익 → 초과이익)는 정산을 확정하면 서버가 계산해 기록합니다.
              </p>
            )}
          </div>
        </Card>

        <div className="col-span-4 flex flex-col gap-4">
          <Card padding="md">
            <CardHeader eyebrow="MAKER / CHECKER" title="결재" level={2} />
            <div className="flex flex-col gap-3">
              <ApprovalItem
                title={`정산 확정${fest ? ` · 회수재원 ${formatWon(fest.recoveryPool, { style: "exact" })}` : ""}`}
                maker={makerName}
                checker={checkerName}
                status={confirmed ? "approved" : "waiting"}
                detail={
                  s
                    ? `판매 마감 확인 · ${product} 판매율 ${formatPercent(s.sellThrough.pct)}`
                    : undefined
                }
                {...(sr?.confirmedAt
                  ? { time: formatDateTime(sr.confirmedAt) }
                  : sr
                    ? { time: formatDateTime(sr.requestedAt) }
                    : {})}
                {...(actions ? { actions } : {})}
                {...(note ? { actionNote: note } : {})}
              />
              <MakerChecker
                status={confirmed ? "approved" : sr ? "requested" : "draft"}
                maker={{ who: makerName, at: sr ? formatDateTime(sr.requestedAt) : null }}
                checker={{
                  who: checkerName,
                  at: sr?.confirmedAt ? formatDateTime(sr.confirmedAt) : null,
                }}
                labels={{ maker: "정산 요청 · Maker", checker: "정산 확정 · Checker" }}
                className="border-t border-line pt-3"
              />
              {sr && sr.evidence.length > 0 && (
                <div className="flex flex-col gap-1 border-t border-line pt-3">
                  <p className="m-0 text-2xs font-semibold text-fg-muted">
                    서버가 확인한 근거(요청 때)
                  </p>
                  <ul className="m-0 flex list-none flex-col gap-1 p-0">
                    {sr.evidence.map((ev) => (
                      <li key={ev.key} className="flex items-start gap-1.5 text-sm text-fg">
                        <CheckCircle2
                          aria-hidden
                          className={`mt-0.5 size-4 shrink-0 ${ev.ok ? "text-success" : "text-fg-muted"}`}
                        />
                        <span>
                          {ev.label}
                          <span className="sr-only">{ev.ok ? ": 확인됨" : ": 확인 안 됨"}</span>
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {writeError ? (
                <Alert
                  variant="danger"
                  title={
                    request.isError ? "정산을 요청하지 못했습니다" : "정산을 확정하지 못했습니다"
                  }
                  live
                  {...(isApiError(writeError, "DRAWDOWNS_INCOMPLETE")
                    ? {
                        action: (
                          <ButtonLink href="/trust/drawdown" size="sm">
                            사업비 인출로
                          </ButtonLink>
                        ),
                      }
                    : {})}
                >
                  <p className="m-0">{errorMessage(writeError)}</p>
                </Alert>
              ) : null}
            </div>
          </Card>
          <p className="m-0 text-xs text-fg-body">
            확정 뒤 관객 분배 · 소각은 {ROLE_NAME.operator}가 체인에서 실행하고, 금융사 · 운영사 ·
            부산 축제기금 몫은 신탁 지급(모의)으로 나갑니다.
          </p>
        </div>
      </div>

      {confirmed && (
        <Card padding="lg">
          <TrustLedger
            title="정산 지급 — 신탁 원장"
            headingLevel={2}
            trustee={trust.account.trustee}
            entries={payouts}
            emptyTitle="아직 지급 줄이 없습니다"
            emptyText="정산을 확정하면 로열티 · 금융사 · 운영사 · 부산 축제기금 지급 줄이 생깁니다."
            footer={
              trust.stage.code === "closed"
                ? "관객 선순위 분배까지 끝났습니다(체인 줄 — 서명 · 탐색기)."
                : "관객 선순위 분배는 플랫폼 운영자가 체인(devnet)에서 실행하면 원장에 체인 줄로 생깁니다."
            }
          />
          {event.status.code === "settled" && (
            <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-line pt-4">
              <span className="text-sm text-fg">
                다음: 관객 분배(vKRW) · 소각 — {ROLE_NAME.operator}
              </span>
              <ButtonLink href="/operate/settlement" size="sm" iconEnd={<ArrowRight />}>
                정산 · 분배로
              </ButtonLink>
              {role !== "operator" && (
                <SwitchAccountButton username="operator" label="플랫폼 운영자로 바꿔 이어 하기" />
              )}
            </div>
          )}
        </Card>
      )}

      <ConfirmDialog
        open={confirm}
        onClose={() => setConfirm(false)}
        tone="danger"
        title="정산을 확정할까요?"
        description="확정하면 회수재원이 배분 순서대로 정해지고, 플랫폼 운영자가 분배 · 소각을 실행할 수 있습니다. 되돌릴 수 없습니다."
        confirmLabel="정산 확정"
        onConfirm={() => {
          setConfirm(false);
          settle.mutate();
        }}
      />
    </div>
  );
}

/** TRUST · 신탁 — 정산 요청(발행인(SPC)) · 확정(신탁) */
export function TrustSettlementPage() {
  return (
    <TrustScreen
      title="정산 요청 · 확정"
      opensAt="operating"
      lockedText="매출 연동(가상 판매) 뒤에 열립니다"
      lockedAction={
        <ButtonLink href="/operate/sales" iconEnd={<ArrowRight />}>
          매출 연동으로
        </ButtonLink>
      }
    >
      {(props) => <SettlementBody {...props} />}
    </TrustScreen>
  );
}
