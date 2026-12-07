import {
  ButtonLink,
  Card,
  CardHeader,
  formatPercent,
  formatWon,
  Skeleton,
  StatTile,
} from "@bustar/ui";
import { usePublicEvent } from "../../api/queries/approval";
import type { Event, MetricsDisclosed } from "../../api/types";
import { splitUnit } from "../../lib/format";
import { LoadError, thresholdText } from "../score/view";

/*
 * 투자자 앱(공개 페이지)에 지금 실린 투자 정보 — GET /public/events/{code} 의 metrics(docs/api.md §5.1, D-24).
 * 승인 전에는 숫자 대신 서버 notice("증권신고서와 함께 공시"), 승인 뒤에는 저장된 구조 설계 확정 값 그대로.
 * 위험 칸(손익분기 · 손실 시작)과 수익률 칸은 같은 크기 · 같은 컴포넌트로 나란히(design.md 9).
 */

const INVESTOR_APP = "https://bustar.carl-lee.dev";

/** 덱 v7 축제 종목(D-38): 후순위 = 금융사 후순위 출자, 수익률 = 관객 선순위 */
function labelsOf(festival: boolean) {
  return festival
    ? {
        sub: "금융사 후순위 출자",
        subNote: "손실을 먼저 흡수 · 보증 아님",
        lossNote: "금융사 후순위 소진 뒤 관객 원금 손실",
        ret: "관객 선순위 수익률",
      }
    : {
        sub: "발행인 후순위 자기투자",
        subNote: "손실을 먼저 흡수",
        lossNote: "후순위 소진 뒤 원금 손실",
        ret: "투자자 수익률",
      };
}

function Tiles({ m, festival }: { m: MetricsDisclosed; festival: boolean }) {
  const l = labelsOf(festival);
  const be = splitUnit(thresholdText(m.breakEven));
  const ls = splitUnit(thresholdText(m.lossStart));
  const sub = splitUnit(formatWon(m.subordinatedAmount));
  const ret = splitUnit(formatPercent(m.baseReturn.pct, { signed: true }));
  return (
    <div className="grid grid-cols-2 gap-3">
      <StatTile
        tone="risk"
        label="손익분기 판매율"
        value={be.value}
        unit={be.unit}
        sub="이보다 낮으면 영업손실"
      />
      <StatTile
        tone="risk"
        label="원금 손실 시작 판매율"
        value={ls.value}
        unit={`${ls.unit} 미만`}
        sub={l.lossNote}
      />
      <StatTile label={l.sub} value={sub.value} unit={sub.unit} sub={l.subNote} />
      <StatTile
        label={`${l.ret}(판매율 ${formatPercent(m.baseSellThrough.pct)} 가정)`}
        value={ret.value}
        unit={ret.unit}
        sub="가정일 뿐 보장하지 않습니다"
      />
    </div>
  );
}

export function DisclosedMetrics({ event }: { event: Event }) {
  const pub = usePublicEvent(event.code);
  const m = pub.data?.metrics;
  const festival = Boolean(event.festival);
  const l = labelsOf(festival);
  return (
    <Card padding="lg">
      <CardHeader
        eyebrow="D-24 · 공시"
        title="투자자 앱에 실린 투자 정보"
        level={2}
        action={
          <ButtonLink
            href={`${INVESTOR_APP}/events/${encodeURIComponent(event.code)}`}
            external
            size="sm"
          >
            투자자 앱에서 보기
          </ButtonLink>
        }
      />
      {/* 공시 근거 한 줄 — 머리 오른쪽(meta)에 두면 단추와 겹쳐 카드 밖으로 밀린다 */}
      <p className="m-0 mb-3 text-xs text-fg-muted">
        {m?.disclosed ? m.notice : "승인 전에는 숫자를 싣지 않습니다"}
      </p>
      {pub.isPending ? (
        <Skeleton className="h-40" />
      ) : pub.isError ? (
        <LoadError what="공개 종목" error={pub.error} retry={() => pub.refetch()} />
      ) : m?.disclosed ? (
        <Tiles m={m} festival={festival} />
      ) : (
        <div className="grid grid-cols-2 gap-3">
          <StatTile tone="risk" label="손익분기 판매율" withheld={m?.notice ?? true} />
          <StatTile tone="risk" label="원금 손실 시작 판매율" withheld={m?.notice ?? true} />
          <StatTile label={l.sub} withheld={m?.notice ?? true} />
          <StatTile label={l.ret} withheld={m?.notice ?? true} />
        </div>
      )}
    </Card>
  );
}
