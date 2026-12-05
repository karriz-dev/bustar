import {
  Alert,
  BottomSheet,
  Button,
  Checkbox,
  Field,
  formatPercent,
  formatWon,
  Input,
} from "@bustar/ui";
import { useState } from "react";
import type { EventView } from "./model";

/**
 * 청약 시트(design.md 12.1). 수량 · 원금 비보장 확인(미리 체크하지 않음) · 청약하기.
 * 청약 접수 API 가 아직 없어 마지막 단추는 이유와 함께 막아 둔다 — 쓰기를 성공처럼 그리지 않는다.
 * 계약이 생기면 useMutation(POST …/subscriptions) + 관련 조회 무효화로 바꾼다.
 */
export function SubscribeSheet({
  event,
  open,
  onClose,
}: {
  event: EventView;
  open: boolean;
  onClose: () => void;
}) {
  const [qty, setQty] = useState("10");
  const [ack, setAck] = useState(false);
  const n = Number(qty);
  const valid = Number.isInteger(n) && n >= 1;
  const qtyError = qty !== "" && !valid ? "청약 수량은 1주 이상 정수로 적어 주세요." : undefined;
  const submitReady = false; // 청약 접수 API 연결 전 — [bustar-backend] 계약 대기

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="청약 수량"
      description={`${event.code} · 1주 ${formatWon(event.unitPrice)}`}
      footer={
        <div className="flex flex-col gap-2">
          <p id="subscribe-blocked" className="m-0 text-xs text-fg-body">
            청약 접수는 서버 연동 뒤 열립니다. 지금은 접수되지 않습니다.
          </p>
          <Button
            block
            size="lg"
            disabled={!submitReady || !ack || !valid}
            aria-describedby="subscribe-blocked"
          >
            {valid ? `${formatWon(n * event.unitPrice, { style: "exact" })} 청약하기` : "청약하기"}
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        <Field
          label="청약 수량"
          hint="1주 단위 · 배정은 모집이 끝난 뒤 정해집니다"
          {...(qtyError ? { error: qtyError } : {})}
        >
          <Input
            inputMode="numeric"
            pattern="[0-9]*"
            value={qty}
            onChange={(e) => setQty(e.currentTarget.value.trim())}
            suffix="주"
          />
        </Field>
        <Alert variant="regulatory" title="원금이 보장되지 않습니다">
          <p>
            {event.risk.disclosed
              ? `판매율이 ${formatPercent(event.risk.lossStart.sellThrough.pct)} 아래로 떨어지면 원금 손실이 시작됩니다.`
              : "판매율이 낮으면 발행인 후순위가 먼저 손실을 흡수하고, 그 뒤에는 원금 손실이 시작됩니다."}
          </p>
        </Alert>
        <Checkbox
          checked={ack}
          onCheckedChange={setAck}
          label="투자 위험과 원금 비보장을 확인했습니다"
          description="확인해야 청약할 수 있습니다"
        />
      </div>
    </BottomSheet>
  );
}
