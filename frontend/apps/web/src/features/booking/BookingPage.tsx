import {
  Alert,
  AppHeader,
  Button,
  Card,
  EmptyState,
  EventCover,
  Field,
  FlagBadge,
  formatWon,
  IconButton,
  Input,
  SceneBadge,
  Select,
  Skeleton,
} from "@bustar/ui";
import { CheckCircle2, Link2, Minus, Plus, Ticket } from "lucide-react";
import { useState } from "react";
import { useSearchParams } from "react-router";
import { errorMessage } from "../../api/client";
import { useBook } from "../../api/queries/bookings";
import { useEventList } from "../../api/queries/events";
import { isMissingRoute } from "../../api/queries/me";
import { useAttribution } from "../../stores/attribution";
import type { EventView } from "../event/model";
import { HeaderBell } from "../notifications/HeaderBell";

/*
 * 예매(하단 탭, design.md 12.12) — 가상 예매처 · 모의 연동(실제 결제 · 발권 없음). 로그인 없이 된다.
 *   POST /public/bookings { eventCode, quantity(1~4), shareCode? }
 * - 공유 링크(?s=)로 들어온 종목이면 shareCode 를 함께 보낸다 — 공유한 분의 예매 · 방문 집계에만 쓰인다.
 * - 이 화면에 청약 · 수익 · 원금 문구를 섞지 않는다(행사 홍보와 투자 광고를 나눈다, D-11).
 * - 금액은 서버 값(booking.amount)만. 화면은 1장 가격만 적는다.
 */

/** 판매 대상 이름(§0.8 booking.product — 축제 종목은 업그레이드권 이름표). 없으면 비운다 */
function productName(e: EventView): string {
  const p = e.booking?.product;
  if (!p) return "";
  const name = p.code === "upgrade_pass" ? (e.festival?.upgradePass?.name ?? p.label) : p.label;
  return `${name} · `;
}

function EventSummary({ e }: { e: EventView }) {
  return (
    <div className="flex items-center gap-3">
      <div className="w-24 shrink-0 overflow-hidden rounded-md">
        <EventCover scene={e.scene} initials={e.initials} />
      </div>
      <div className="flex min-w-0 flex-col gap-1">
        <SceneBadge scene={e.scene} className="self-start" />
        <p className="m-0 text-md font-bold text-fg">{e.title}</p>
        <p className="m-0 text-xs text-fg-body">
          {e.place}
          {e.scheduleLabel && <span className="tabular-nums"> · {e.scheduleLabel}</span>}
        </p>
      </div>
    </div>
  );
}

export function BookingPage() {
  const [params, setParams] = useSearchParams();
  const list = useEventList();
  const book = useBook();
  const shareByEvent = useAttribution((s) => s.byEvent);
  const items = list.data?.items ?? [];
  const code = (params.get("event") ?? items[0]?.code ?? "").toUpperCase();
  const e = items.find((x) => x.code.toUpperCase() === code) ?? items[0];
  const max = e?.booking?.maxQuantity ?? 4;
  const [qty, setQty] = useState(2);
  const shareCode = e ? shareByEvent[e.code.toUpperCase()] : undefined;
  const result =
    book.data && book.data.booking.eventCode.toUpperCase() === e?.code.toUpperCase()
      ? book.data
      : undefined;
  const missing = book.isError && isMissingRoute(book.error);

  return (
    <>
      <AppHeader
        title="예매"
        actions={
          <>
            <FlagBadge kind="mock" label="가상 예매처 · 모의 연동" />
            <HeaderBell />
          </>
        }
      />
      <main className="flex flex-1 flex-col gap-4 px-4 pt-4 pb-6">
        <Alert variant="info" title="가상 예매처입니다">
          <p>실제 표가 발권되지 않고 결제도 없습니다. 예매 수는 판매율 공시 데모에 쓰입니다.</p>
        </Alert>
        {list.isPending ? (
          <Skeleton className="h-48" />
        ) : list.isError ? (
          <Alert variant="danger" title="행사를 불러오지 못했습니다" live>
            <p>{errorMessage(list.error)}</p>
          </Alert>
        ) : !e ? (
          <EmptyState icon={<Ticket />} title="예매할 행사가 없습니다" />
        ) : (
          <Card>
            <div className="flex flex-col gap-4">
              <Field label="행사">
                <Select
                  value={e.code}
                  onChange={(ev) => {
                    book.reset();
                    setParams({ event: ev.currentTarget.value }, { replace: true });
                  }}
                >
                  {items.map((x) => (
                    <option key={x.code} value={x.code}>
                      {x.title}
                    </option>
                  ))}
                </Select>
              </Field>
              <EventSummary e={e} />
              {!e.booking ? (
                <p className="m-0 text-sm text-fg-body">
                  이 행사의 가상 예매처 정보가 아직 없습니다(서버 준비 중).
                </p>
              ) : (
                <>
                  <Field
                    label="매수"
                    hint={`${productName(e)}1장 ${formatWon(e.booking.ticketPrice, { style: "exact" })} · 최대 ${max}장(가상)`}
                  >
                    <div className="flex items-center gap-2">
                      <IconButton
                        variant="secondary"
                        label="1장 줄이기"
                        icon={<Minus />}
                        disabled={qty <= 1 || book.isPending}
                        onClick={() => setQty((q) => Math.max(1, q - 1))}
                      />
                      <Input
                        inputMode="numeric"
                        value={String(qty)}
                        onChange={(ev) => {
                          const n = Number(ev.currentTarget.value.replace(/\D/g, ""));
                          if (Number.isInteger(n)) setQty(Math.min(max, Math.max(1, n)));
                        }}
                        suffix="장"
                        className="flex-1"
                        disabled={book.isPending}
                      />
                      <IconButton
                        variant="secondary"
                        label="1장 늘리기"
                        icon={<Plus />}
                        disabled={qty >= max || book.isPending}
                        onClick={() => setQty((q) => Math.min(max, q + 1))}
                      />
                    </div>
                  </Field>
                  {shareCode && (
                    <p className="m-0 flex items-start gap-2 text-sm text-fg">
                      <Link2 aria-hidden className="mt-0.5 size-4 shrink-0 text-fg-body" />
                      공유 링크로 들어왔습니다 — 이 예매는 공유한 분의 예매 · 방문 집계에만 쓰이고,
                      청약 보상은 없습니다.
                    </p>
                  )}
                  {!e.booking.open ? (
                    <p className="m-0 text-sm text-fg-body">예매가 닫힌 행사입니다.</p>
                  ) : (
                    <Button
                      block
                      size="lg"
                      loading={book.isPending}
                      onClick={() =>
                        book.mutate({
                          eventCode: e.code,
                          quantity: qty,
                          ...(shareCode ? { shareCode } : {}),
                        })
                      }
                    >
                      {qty}장 예매하기
                    </Button>
                  )}
                  <p className="m-0 text-xs text-fg-muted">{e.booking.notice}</p>
                </>
              )}
              {missing ? (
                <Alert variant="warning" title="서버 준비 중 — 가상 예매 주소가 아직 없습니다">
                  <p>잠시 뒤 다시 시도해 주세요.</p>
                </Alert>
              ) : (
                book.isError && (
                  <Alert variant="danger" title="예매하지 못했습니다" live>
                    <p>{errorMessage(book.error)}</p>
                  </Alert>
                )
              )}
              {result && (
                <Alert variant="success" title="가상 예매를 마쳤습니다" live>
                  <div className="flex flex-col gap-1.5">
                    <p className="flex flex-wrap items-center gap-2">
                      <CheckCircle2 aria-hidden className="size-4 shrink-0" />
                      {result.booking.quantity}장 ·{" "}
                      {formatWon(result.booking.amount, { style: "exact" })}
                      <FlagBadge kind="virtual" label="가상 예매 데이터" />
                    </p>
                    <p>
                      예매 번호 <code className="font-mono text-xs">{result.booking.id}</code>
                    </p>
                    <p className="text-xs">{result.notice}</p>
                  </div>
                </Alert>
              )}
            </div>
          </Card>
        )}
      </main>
    </>
  );
}
