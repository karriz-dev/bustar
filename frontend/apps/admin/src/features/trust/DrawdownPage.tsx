import {
  Alert,
  Button,
  ButtonLink,
  Card,
  CardHeader,
  Checkbox,
  ConfirmDialog,
  type DrawdownStep,
  DrawdownSteps,
  FlagBadge,
  formatWon,
  StatTile,
} from "@bustar/ui";
import { ArrowRight, BadgeCheck, Send } from "lucide-react";
import { type ReactNode, useState } from "react";
import { errorMessage, isApiError } from "../../api/client";
import { useApproveDrawdown, useRequestDrawdown } from "../../api/queries/trust";
import type { Drawdown } from "../../api/types";
import { splitUnit } from "../../lib/format";
import { canDo } from "../../lib/permissions";
import { ROLE_NAME } from "../../lib/roles";
import { useSession } from "../../stores/session";
import { SwitchAccountButton } from "../shell/SwitchAccount";
import { capexOf, drawdownStepOf } from "./model";
import { type TrustBodyProps, TrustScreen } from "./TrustScreen";

/*
 * 사업비 인출(마일스톤 M1~M4) — /trust/drawdown(design.md 12.19 · api.md §0.15.3). 하방 방어 장치 ② 마일스톤 인출.
 * 발행인(SPC)이 근거를 모두 체크해 요청(Maker) → 신탁사 A (가상)가 승인(Checker, 금융사 A 확인 — 모의 표시만).
 * 금액 · 누적 · 잔액은 서버 값. 단추 자리는 allowedActions + 역할로만 정하고, 순서 · 잔액 · 같은 사람은 서버가 막는다(409 글 그대로).
 */

/** 발행인(SPC)의 근거 체크 + 인출 요청. 근거는 미리 체크하지 않는다(design.md 12.19) */
function RequestForm({
  d,
  pending,
  error,
  onRequest,
}: {
  d: Drawdown;
  pending: boolean;
  error: unknown;
  onRequest: (evidence: string[]) => void;
}) {
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const missing = d.evidence.filter((ev) => !checked[ev.key]).length;
  const fieldError =
    isApiError(error) && error.fieldErrors.find((f) => f.field === "evidence")?.message;
  return (
    <div className="flex w-full flex-col gap-3 rounded-md border border-line bg-surface-2 p-3">
      <fieldset className="m-0 flex min-w-0 flex-col gap-1 border-0 p-0">
        <legend className="mb-1 p-0 text-sm font-semibold text-fg">
          근거 확인 — 발행인(SPC) · 모두 체크해야 요청할 수 있습니다
        </legend>
        {d.evidence.map((ev) => (
          <Checkbox
            key={ev.key}
            label={ev.label}
            checked={Boolean(checked[ev.key])}
            onCheckedChange={(v) => setChecked((c) => ({ ...c, [ev.key]: v }))}
            disabled={pending}
          />
        ))}
      </fieldset>
      <div className="flex flex-wrap items-center gap-3">
        <Button
          iconStart={<Send />}
          loading={pending}
          disabled={missing > 0}
          onClick={() => onRequest(d.evidence.filter((ev) => checked[ev.key]).map((ev) => ev.key))}
        >
          인출 요청
        </Button>
        <span className="text-xs text-fg-body">
          {missing > 0
            ? `근거 ${missing}개를 더 체크하면 단추가 켜집니다.`
            : `요청하면 ${ROLE_NAME.trustee}의 승인을 기다립니다.`}
        </span>
      </div>
      {error ? (
        <Alert variant="danger" title="인출을 요청하지 못했습니다" live>
          <p className="m-0">{fieldError || errorMessage(error)}</p>
        </Alert>
      ) : null}
    </div>
  );
}

export function DrawdownBody({ event, trust }: TrustBodyProps) {
  const role = useSession((s) => s.user?.role);
  const request = useRequestDrawdown(event.id);
  const approve = useApproveDrawdown(event.id);
  const [confirm, setConfirm] = useState<Drawdown | null>(null);
  const canRequest = canDo(event, role, "drawdown_request");
  const canApprove = canDo(event, role, "drawdown_approve");
  // 이 마일스톤에서 난 오류만 그 칸에(다른 칸으로 옮겨 붙지 않게)
  const requestError = (m: string) =>
    request.isError && request.variables?.milestone === m ? request.error : null;
  const approveError = (m: string) =>
    approve.isError && approve.variables === m ? approve.error : null;

  const steps: DrawdownStep[] = trust.drawdowns.map((d) => {
    const base = drawdownStepOf(d);
    const code = d.status.code;
    let actions: ReactNode;
    let note: ReactNode;
    if (code === "ready" && canRequest) {
      // 요청 칸은 체크 상자로 근거를 고르므로 표시용 체크 목록은 뺀다
      return {
        ...base,
        evidence: [],
        actions: (
          <RequestForm
            d={d}
            pending={request.isPending && request.variables?.milestone === d.milestone}
            error={requestError(d.milestone)}
            onRequest={(evidence) => request.mutate({ milestone: d.milestone, evidence })}
          />
        ),
      };
    }
    if (code === "requested" && canApprove) {
      const err = approveError(d.milestone);
      actions = (
        <div className="flex w-full flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Button
              iconStart={<BadgeCheck />}
              loading={approve.isPending && approve.variables === d.milestone}
              onClick={() => setConfirm(d)}
            >
              인출 승인
            </Button>
            <span className="text-xs text-fg-body">
              승인하면 신탁 원장에 인출 줄이 생기고 잔액이 줄어듭니다(모의).
            </span>
          </div>
          {err ? (
            <Alert variant="danger" title="인출을 승인하지 못했습니다" live>
              <p className="m-0">{errorMessage(err)}</p>
            </Alert>
          ) : null}
        </div>
      );
    } else if (code === "ready") {
      note = (
        <span className="flex flex-wrap items-center gap-2">
          <span>인출 요청(Maker)은 {ROLE_NAME.issuer}이 근거를 체크해 합니다.</span>
          {event.allowedActions.includes("drawdown_request") && (
            <SwitchAccountButton username="issuer" label="발행인(SPC)으로 바꿔 요청" />
          )}
        </span>
      );
    } else if (code === "requested") {
      note = (
        <span className="flex flex-wrap items-center gap-2">
          <span>
            {role === "issuer"
              ? `요청했습니다 — 요청한 계정은 승인할 수 없습니다. ${ROLE_NAME.trustee} 계정으로 승인합니다.`
              : `${ROLE_NAME.trustee}의 승인(Checker)을 기다립니다.`}
          </span>
          {event.allowedActions.includes("drawdown_approve") && (
            <SwitchAccountButton username="trustee" label="신탁사로 바꿔 승인" />
          )}
        </span>
      );
    } else if (code === "locked") {
      // 잠긴 까닭은 서버 글 그대로(§0.15.3 — "대기(발행 전)" · "대기(M{n−1} 승인 대기)" · "인출 기간 끝(정산 뒤)")
      note = d.status.label;
    }
    return {
      ...base,
      ...(actions ? { actions } : {}),
      ...(note ? { actionNote: note } : {}),
    };
  });

  const capex = capexOf(trust);
  const next = trust.drawdowns.find((d) => d.status.code !== "approved");
  const allDone = !next;

  return (
    <div className="grid grid-cols-12 gap-5">
      <div className="col-span-8">
        <Card padding="lg">
          <DrawdownSteps
            steps={steps}
            total={capex}
            drawn={trust.summary.drawn}
            makerName={ROLE_NAME.issuer}
            checkerName={trust.account.trustee}
          />
        </Card>
      </div>
      <div className="col-span-4 flex flex-col gap-4">
        <StatTile
          label="신탁 잔액(모의)"
          {...splitUnit(formatWon(trust.balance, { digits: 2 }))}
          sub={`${formatWon(trust.balance, { style: "exact" })} · ${trust.stage.label}`}
        />
        <Card padding="md">
          <CardHeader
            eyebrow="DOWNSIDE"
            title="하방 방어 장치"
            level={2}
            meta={<FlagBadge kind="mock" label="신탁 · 모의 연동" />}
          />
          <ol className="m-0 flex list-decimal flex-col gap-1.5 pl-5 text-sm text-fg-body">
            <li>
              신탁 보관 — 청약금 · 출자금 · 매출금을 {trust.account.trustee}가 분리 보관(모의)
            </li>
            <li>마일스톤 인출 — 발행인(SPC) 요청 → 신탁 승인 뒤에만 M1~M4 로 나뉘어 나감</li>
            <li>관객 선순위 — 금융사 후순위 출자금이 손실을 먼저 흡수</li>
          </ol>
          <p className="m-0 mt-3 text-sm font-semibold text-fg">
            손실 가능성을 줄이는 구조일 뿐 원금은 보장되지 않습니다.
          </p>
        </Card>
        {allDone ? (
          <Card padding="md">
            <CardHeader title="인출 M1~M4 완료" level={2} />
            <p className="m-0 text-sm text-fg-body">
              사업비 인출이 모두 승인됐습니다. 판매(매출 연동)가 끝나면 발행인(SPC)이 정산을
              요청하고 신탁사가 확정합니다.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <ButtonLink href="/operate/sales" size="sm" iconEnd={<ArrowRight />}>
                매출 연동으로
              </ButtonLink>
              <ButtonLink href="/trust/settlement" size="sm" variant="secondary">
                정산 확정으로
              </ButtonLink>
            </div>
          </Card>
        ) : (
          <p className="m-0 text-xs text-fg-body">
            인출금은 {next?.payee ?? "위탁 운영사 기획사 A (가상)"}로 나갑니다(모의). 기획사 A 는
            위탁 운영사이고 발행인(SPC)이 아닙니다.
          </p>
        )}
      </div>
      <ConfirmDialog
        open={confirm !== null}
        onClose={() => setConfirm(null)}
        title={
          confirm
            ? `M${confirm.no} 사업비 ${formatWon(confirm.amount, { digits: 2 })} 인출을 승인할까요?`
            : "인출을 승인할까요?"
        }
        confirmLabel="인출 승인"
        onConfirm={() => {
          if (confirm) approve.mutate(confirm.milestone);
          setConfirm(null);
        }}
      >
        {confirm && (
          <p className="m-0 text-sm text-fg-body">
            승인하면 신탁에서 {confirm.payee}로 {formatWon(confirm.amount, { style: "exact" })}이
            나갑니다(모의). {confirm.coSign.label}이 함께 기록됩니다.
          </p>
        )}
      </ConfirmDialog>
    </div>
  );
}

/** TRUST · 신탁 — 사업비 인출(마일스톤 M1~M4) */
export function DrawdownPage() {
  return (
    <TrustScreen title="사업비 인출(마일스톤 M1~M4)">
      {(props) => <DrawdownBody {...props} />}
    </TrustScreen>
  );
}
