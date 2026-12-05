import { Alert, AppHeader, Card, CardHeader, FlagBadge, NetworkTag } from "@bustar/ui";
import { chainPreview } from "../../api/mock/chain";
import { StatusBadge } from "../score/view";
import { ConsolePage } from "../shell/ConsoleShell";
import { EventPicker, useCurrentEvent } from "../shell/currentEvent";
import { ChainTxCard } from "./ChainTxCard";

/*
 * STAR Launch(S7) — devnet 발행 · 인가 전송 · 비인가 전송 거부(design.md 12.3, requirements S7).
 * 지금은 T13 대비 준비: 체인 결과 칸의 상태만 목업으로 보인다. 발행 · 전송 단추와 실제 연결은 M3 계약(T13) 뒤.
 */
export function LaunchPage() {
  const { event } = useCurrentEvent();
  return (
    <ConsolePage
      header={
        <AppHeader
          variant="console"
          title="STAR Launch"
          subtitle={
            event ? (
              <span className="inline-flex items-center gap-2">
                {event.code} · {event.name} <StatusBadge status={event.status} />
              </span>
            ) : undefined
          }
          actions={
            <>
              <EventPicker />
              <span className="shrink-0 whitespace-nowrap">
                <NetworkTag />
              </span>
              <FlagBadge kind="virtual" />
            </>
          }
        />
      }
    >
      <div className="flex flex-col gap-5">
        <Alert variant="info" title="체인 결과 표시 미리보기 — 목업">
          <p>
            백엔드 체인 API(M3) 연결 전이라 서버 응답이 아닙니다. 상태별 모양을 보려고
            docs/chain-api.md §2.1 의 실제 devnet 기록(서명 · 오류)을 옮겨 그렸습니다. 발행 · 전송
            단추는 T13 에서 붙습니다.
          </p>
        </Alert>
        <Card padding="lg">
          <CardHeader
            eyebrow="ENGINE 3 · 실행"
            title="전송 결과"
            level={2}
            meta="권리의 정본은 전자등록 계좌부이고, 솔라나는 실행 · 투명성 기록입니다."
          />
          <p className="m-0 mb-4 text-sm text-fg-body">
            거부는 두 겹입니다 — KYC 승인 전 계정은 <strong className="text-fg">Token-2022</strong>{" "}
            가 먼저 막고(계정 잠김), 잠금은 풀렸지만 허가 목록에 없는 지갑은{" "}
            <strong className="text-fg">Transfer Hook</strong> 이 막습니다(허가 목록 거부).
          </p>
          <ul className="m-0 grid list-none grid-cols-2 gap-4 p-0">
            {chainPreview.map((c) => (
              <li key={`${c.result.signature}-${c.result.source}`}>
                <ChainTxCard
                  title={c.title}
                  result={c.result}
                  meta={<FlagBadge kind="mock" label="목업 응답" />}
                />
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </ConsolePage>
  );
}
