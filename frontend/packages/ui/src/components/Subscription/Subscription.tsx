import {
  CheckCircle2,
  Clock,
  Landmark,
  type LucideIcon,
  Minus,
  Plus,
  RotateCcw,
} from "lucide-react";
import { type FormEvent, type ReactNode, useId } from "react";
import { cx } from "../../utils/cx";
import { formatPercent, formatShares, formatWon } from "../../utils/format";
import { Alert } from "../Alert/Alert";
import { Badge, type BadgeTone, FlagBadge } from "../Badge/Badge";
import { BottomSheet } from "../BottomSheet/BottomSheet";
import { Button } from "../Button/Button";
import { Checkbox } from "../Checkbox/Checkbox";
import { Field, Input } from "../Field/Field";
import { IconButton } from "../IconButton/IconButton";
import { LinkBase } from "../Link/Link";
import { type StepItem, StepList } from "../StepList/StepList";
import {
  TxSignature,
  type TxSignatureProps,
  type TxSource,
  type TxStatus,
} from "../TxSignature/TxSignature";

/* ---------- 수량 검사 ---------- */

export interface SubscriptionUnitsCheck {
  /** 1 이상 정수이고 범위 안 */
  valid: boolean;
  /** 읽은 수(정수가 아니면 null) */
  units: number | null;
  /** 고치는 법(무엇이 · 어떻게) */
  error?: string;
  /** 실제 위 한도(모집 수량 · 투자한도 중 작은 쪽) */
  max?: number;
}

/**
 * 청약 수량 입력 검사 — 화면 편의(서버가 다시 검사한다, api.md §5.3 422).
 * 위 한도 = min(max, floor(limitWon ÷ unitPrice)).
 */
export function checkSubscriptionUnits(
  text: string,
  {
    min = 1,
    max,
    unitPrice,
    limitWon,
  }: { min?: number; max?: number | undefined; unitPrice: number; limitWon?: number | null },
): SubscriptionUnitsCheck {
  const trimmed = text.replace(/[,\s]/g, "");
  const byLimit = limitWon && limitWon > 0 ? Math.floor(limitWon / unitPrice) : undefined;
  const cap =
    max !== undefined && byLimit !== undefined ? Math.min(max, byLimit) : (max ?? byLimit);
  const range =
    cap !== undefined
      ? `${formatShares(min)} 이상 ${formatShares(cap)} 이하로 적어 주세요.`
      : `${formatShares(min)} 이상으로 적어 주세요.`;
  if (trimmed === "")
    return { valid: false, units: null, ...(cap !== undefined ? { max: cap } : {}) };
  if (!/^\d+$/.test(trimmed))
    return {
      valid: false,
      units: null,
      error: `청약 수량은 1주 단위 숫자로 ${range}`,
      ...(cap !== undefined ? { max: cap } : {}),
    };
  const units = Number(trimmed);
  if (units < min || (cap !== undefined && units > cap)) {
    const why =
      byLimit !== undefined && cap === byLimit && units > cap
        ? `투자한도(${formatWon(limitWon ?? 0)})를 넘습니다. `
        : "";
    return {
      valid: false,
      units,
      error: `${why}${range}`,
      ...(cap !== undefined ? { max: cap } : {}),
    };
  }
  return { valid: true, units, ...(cap !== undefined ? { max: cap } : {}) };
}

/* ---------- 청약 양식 ---------- */

export interface SubscriptionFormProps {
  eventName: ReactNode;
  eventCode?: string | undefined;
  /** 1주 가격(원) — 승인된 모집 조건(api.md offering.unitPrice) */
  unitPrice: number;
  /** 수량 입력 글(제어 값) */
  units: string;
  onUnitsChange: (value: string) => void;
  min?: number;
  /** 모집 수량 등 위 한도(주) */
  max?: number | undefined;
  /** 투자한도(원, 데모 KYC 값) */
  limitWon?: number | null | undefined;
  /** 원금 비보장 확인(미리 체크하지 않는다) */
  acknowledged: boolean;
  onAcknowledgedChange: (checked: boolean) => void;
  /**
   * 원금 손실이 시작되는 조건 한 문장(승인된 값 — 예: "판매율이 37.5% 아래로 떨어지면 원금 손실이 시작됩니다.").
   * 없으면 일반 문장
   */
  lossStartText?: ReactNode;
  /** 청약금 보관처 이름(기본 "신탁사 A (가상)" — 옆 모의 연동 배지는 늘) */
  custodyLabel?: ReactNode;
  /** 서버 오류(409 DUPLICATE · 403 KYC_REQUIRED 등 message 그대로) */
  error?: ReactNode;
  disabled?: boolean;
  className?: string;
}

/**
 * 청약 양식 몸통 — 수량(− / + 와 입력) · 청약금 미리보기 · 신탁 보관(모의) · 배정 안내 · 원금 비보장 확인.
 * 청약금 미리보기 = 수량 × 1주 가격(입력 미리보기). 접수 뒤 금액은 백엔드 값(Subscription.amount)을 쓴다.
 */
export function SubscriptionForm({
  eventName,
  eventCode,
  unitPrice,
  units,
  onUnitsChange,
  min = 1,
  max,
  limitWon,
  acknowledged,
  onAcknowledgedChange,
  lossStartText,
  custodyLabel = "신탁사 A (가상)",
  error,
  disabled = false,
  className,
}: SubscriptionFormProps) {
  const check = checkSubscriptionUnits(units, { min, max, unitPrice, limitWon });
  const n = check.units ?? 0;
  const step = (d: number) => {
    const next = Math.max(min, (check.units ?? 0) + d);
    onUnitsChange(String(check.max !== undefined ? Math.min(next, check.max) : next));
  };
  return (
    <div className={cx("flex flex-col gap-4", className)}>
      <p className="m-0 flex flex-wrap items-baseline gap-x-2 text-sm text-fg-body">
        <span className="font-semibold text-fg">{eventName}</span>
        {eventCode && <code className="font-mono text-xs text-fg-muted">{eventCode}</code>}
      </p>
      <Field
        label="청약 수량"
        required
        hint={`1주 ${formatWon(unitPrice)} · 1주 단위${check.max !== undefined ? ` · 최대 ${formatShares(check.max)}` : ""}`}
        {...(check.error ? { error: check.error } : {})}
      >
        <div className="flex items-center gap-2">
          <IconButton
            variant="secondary"
            label="1주 줄이기"
            icon={<Minus />}
            onClick={() => step(-1)}
            disabled={disabled || (check.units ?? 0) <= min}
          />
          <Input
            inputMode="numeric"
            autoComplete="off"
            value={units}
            onChange={(e) => onUnitsChange(e.currentTarget.value)}
            suffix="주"
            disabled={disabled}
            className="flex-1"
          />
          <IconButton
            variant="secondary"
            label="1주 늘리기"
            icon={<Plus />}
            onClick={() => step(1)}
            disabled={disabled || (check.max !== undefined && (check.units ?? 0) >= check.max)}
          />
        </div>
      </Field>

      <dl className="m-0 flex flex-col gap-2 rounded-md bg-surface-2 p-3.5 text-sm">
        <div className="flex items-baseline justify-between gap-3">
          <dt className="text-fg-body">청약금</dt>
          <dd className="m-0 text-h3 font-bold tabular-nums text-fg">
            {formatWon(check.valid ? n * unitPrice : 0, { style: "exact" })}
          </dd>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <dt className="flex items-center gap-1.5 text-fg-body">
            <Landmark aria-hidden className="size-4 shrink-0 text-fg-muted" />
            보관
          </dt>
          <dd className="m-0 flex flex-wrap items-center gap-1.5 text-fg">
            {custodyLabel}
            <FlagBadge kind="mock" />
          </dd>
        </div>
      </dl>

      <ul className="m-0 flex list-disc flex-col gap-1 pl-5 text-sm text-fg-body">
        <li>청약이 모집 수량보다 많으면 안분 배정됩니다(1주 단위 버림).</li>
        <li>배정되지 않은 청약금은 환급됩니다(모의 연동 — 실제 돈이 오가지 않습니다).</li>
        <li>공유 링크로 들어왔어도 청약에는 보상이 없습니다.</li>
      </ul>

      <Alert variant="regulatory" title="원금이 보장되지 않습니다">
        <p>
          {lossStartText ??
            "투자계약증권은 원금 보장 상품이 아닙니다. 티켓 판매율이 낮으면 원금 손실이 생길 수 있습니다."}
        </p>
      </Alert>
      <Checkbox
        checked={acknowledged}
        onCheckedChange={onAcknowledgedChange}
        label="투자 위험과 원금 비보장을 확인했습니다"
        description="확인해야 청약할 수 있습니다."
        disabled={disabled}
      />
      {error && (
        <Alert variant="danger" title="청약하지 못했습니다" live>
          <p>{error}</p>
        </Alert>
      )}
    </div>
  );
}

/* ---------- 청약 시트 ---------- */

export interface SubscriptionSheetProps extends Omit<SubscriptionFormProps, "className"> {
  open: boolean;
  onClose: () => void;
  /** 확인된 수량으로 청약(POST /me/subscriptions) */
  onSubmit: (units: number) => void;
  submitting?: boolean;
  /** 접수 뒤 결과(예: <SubscriptionCard status="applied" …/>) — 주면 양식 대신 보인다 */
  result?: ReactNode;
  /** 결과 아래 행동(예: 내 투자에서 보기). 없으면 "닫기" */
  resultActions?: ReactNode;
}

/** 청약 하단 시트 — 양식 + 아래 고정 "○○원 청약하기"(확인 체크 전 비활성) → 접수 결과 */
export function SubscriptionSheet({
  open,
  onClose,
  onSubmit,
  submitting = false,
  result,
  resultActions,
  ...form
}: SubscriptionSheetProps) {
  const formId = useId();
  const check = checkSubscriptionUnits(form.units, {
    min: form.min ?? 1,
    max: form.max,
    unitPrice: form.unitPrice,
    limitWon: form.limitWon,
  });
  const ready = check.valid && form.acknowledged && !form.disabled;
  const onFormSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (ready && check.units !== null) onSubmit(check.units);
  };
  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={result ? "청약을 접수했습니다" : "청약하기"}
      description={
        result ? undefined : `1주 ${formatWon(form.unitPrice)} · 청약금은 신탁 보관(모의)`
      }
      footer={
        result ? (
          (resultActions ?? (
            <Button block size="lg" variant="secondary" onClick={onClose}>
              닫기
            </Button>
          ))
        ) : (
          <div className="flex flex-col gap-1.5">
            <Button
              type="submit"
              form={formId}
              block
              size="lg"
              loading={submitting}
              disabled={!ready}
              {...(!ready ? { "aria-describedby": `${formId}-why` } : {})}
            >
              {check.valid && check.units
                ? `${formatWon(check.units * form.unitPrice, { style: "exact" })} 청약하기`
                : "청약하기"}
            </Button>
            {!ready && (
              <p id={`${formId}-why`} className="m-0 text-xs text-fg-body">
                {!check.valid
                  ? "청약 수량을 적어 주세요."
                  : "투자 위험과 원금 비보장을 확인해야 청약할 수 있습니다."}
              </p>
            )}
          </div>
        )
      }
    >
      {result ?? (
        <form id={formId} onSubmit={onFormSubmit} noValidate>
          <SubscriptionForm {...form} disabled={form.disabled || submitting} />
        </form>
      )}
    </BottomSheet>
  );
}

/* ---------- 청약 · 배정 결과 ---------- */

/** 청약 상태(api.md §5.3 Subscription.status.code) */
export type SubscriptionState = "applied" | "allocated" | "refunded";

export const subscriptionStatus: Record<
  SubscriptionState,
  { label: string; tone: BadgeTone; Icon: LucideIcon }
> = {
  applied: { label: "청약 접수", tone: "neutral", Icon: Clock },
  allocated: { label: "배정 완료", tone: "success", Icon: CheckCircle2 },
  refunded: { label: "전액 환급", tone: "neutral", Icon: RotateCcw },
};

/** 백엔드 status.code → 화면 상태(모르는 값은 applied) */
export function toSubscriptionStatus(code?: string | null): SubscriptionState {
  return code === "allocated" || code === "refunded" ? code : "applied";
}

/** 배정 방식 이름(api.md allocation.method) */
export function allocationMethodLabel(method?: string | null): string {
  if (method === "pro_rata") return "안분 배정(1주 단위 버림)";
  if (method === "full") return "전량 배정";
  return method ?? "";
}

export interface SubscriptionCardProps {
  eventName: ReactNode;
  eventCode?: string | undefined;
  href?: string | undefined;
  status: SubscriptionState;
  /** 백엔드 status.label 을 그대로 쓸 때 */
  statusLabel?: string | undefined;
  /** 청약 수량 · 청약금(원) */
  units: number;
  amount: number;
  /** 신탁 보관(모의) */
  custody?: { label: ReactNode; deposited: number } | null | undefined;
  /** 배정 결과(확정 전 null) */
  allocation?:
    | {
        units: number;
        amount: number;
        refund: number;
        ratioPct?: number | undefined;
        method?: string | undefined;
        confirmedAt?: string | undefined;
      }
    | null
    | undefined;
  /** 배정분 토큰 받기(devnet 전송, 전송 전 null). status 를 안 주면 서명이 있으면 성공 */
  token?:
    | {
        signature?: string | undefined;
        explorerUrl?: string | undefined;
        source?: TxSource | undefined;
        status?: TxStatus | undefined;
        rejection?: TxSignatureProps["rejection"];
        time?: string | undefined;
      }
    | null
    | undefined;
  /** 청약 시각 */
  appliedAt?: string | undefined;
  /** 환급 시각(모의) */
  refundedAt?: string | undefined;
  /** 제목 요소 수준 */
  level?: 2 | 3;
  className?: string;
}

function Row({
  term,
  children,
  strong = false,
}: {
  term: ReactNode;
  children: ReactNode;
  strong?: boolean;
}) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
      <dt className="text-fg-body">{term}</dt>
      <dd className={cx("m-0 tabular-nums text-fg", strong ? "font-bold" : "font-semibold")}>
        {children}
      </dd>
    </div>
  );
}

/**
 * 청약 한 건 — 청약 → 배정(안분) → 토큰 받기(devnet) · 환급(모의). 값은 모두 백엔드 것(화면이 빼거나 나누지 않는다).
 */
export function SubscriptionCard({
  eventName,
  eventCode,
  href,
  status,
  statusLabel,
  units,
  amount,
  custody,
  allocation,
  token,
  appliedAt,
  refundedAt,
  level = 3,
  className,
}: SubscriptionCardProps) {
  const s = subscriptionStatus[status];
  const Heading = `h${level}` as "h2" | "h3";
  const tokenStatus: TxStatus | undefined = token
    ? (token.status ?? (token.signature ? "success" : "pending"))
    : undefined;
  const allocated = Boolean(allocation);
  const steps: StepItem[] = [
    {
      id: "apply",
      label: "청약 접수",
      state: "done",
      description: `${formatShares(units)} · ${formatWon(amount, { style: "exact" })}`,
      ...(appliedAt ? { meta: appliedAt } : {}),
    },
    {
      id: "allocate",
      label: "배정 확정",
      description: allocation
        ? `${formatShares(allocation.units)} 배정${allocation.ratioPct !== undefined ? ` · 배정 비율 ${formatPercent(allocation.ratioPct)}` : ""}`
        : status === "refunded"
          ? "배정되지 않았습니다."
          : "모집이 끝나면 증권사가 요청하고 신탁사가 승인해 확정합니다.",
      state: allocated ? "done" : status === "refunded" ? "failed" : "current",
      ...(allocation?.confirmedAt ? { meta: allocation.confirmedAt } : {}),
    },
    {
      id: "token",
      label: "토큰 받기(Solana devnet)",
      description:
        tokenStatus === "failed"
          ? "전송이 체인에서 거부되었습니다. 아래 사유를 확인해 주세요."
          : tokenStatus === "success"
            ? "배정분이 내 지갑에 들어왔습니다."
            : "배정이 확정되면 내 지갑으로 보냅니다.",
      state:
        tokenStatus === "success"
          ? "done"
          : tokenStatus === "failed"
            ? "failed"
            : allocated
              ? "current"
              : "todo",
      ...(tokenStatus === "pending" && allocated ? { busy: true } : {}),
      ...(token?.time ? { meta: token.time } : {}),
    },
  ];
  const refund = allocation?.refund ?? (status === "refunded" ? amount : 0);
  if (refund > 0 || status === "refunded")
    steps.push({
      id: "refund",
      label: "남은 청약금 환급(모의)",
      description: formatWon(refund, { style: "exact" }),
      state: refundedAt || status === "refunded" ? "done" : allocated ? "current" : "todo",
      ...(refundedAt ? { meta: refundedAt } : {}),
    });

  return (
    <article className={cx("flex flex-col gap-4 rounded-lg bg-surface p-4", className)}>
      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
        <div className="min-w-0">
          <Heading className="m-0 text-md font-bold text-fg">
            {href ? (
              <LinkBase href={href} className="hover:underline">
                {eventName}
              </LinkBase>
            ) : (
              eventName
            )}
          </Heading>
          {eventCode && <code className="font-mono text-xs text-fg-muted">{eventCode}</code>}
        </div>
        <Badge tone={s.tone} size="md" icon={<s.Icon />}>
          {statusLabel ?? s.label}
        </Badge>
      </div>

      <dl className="m-0 flex flex-col gap-2 rounded-md bg-surface-2 p-3.5 text-sm">
        <Row term="청약">
          {formatShares(units)} · {formatWon(amount, { style: "exact" })}
        </Row>
        {custody && (
          <Row
            term={
              <span className="flex flex-col">
                <span className="inline-flex items-center gap-1.5">
                  신탁 보관
                  <FlagBadge kind="mock" />
                </span>
                <span className="text-xs text-fg-muted">{custody.label}</span>
              </span>
            }
          >
            {formatWon(custody.deposited, { style: "exact" })}
          </Row>
        )}
        {allocation && (
          <>
            <div className="my-0.5 border-t border-line" />
            <Row term="배정" strong>
              {formatShares(allocation.units)} · {formatWon(allocation.amount, { style: "exact" })}
            </Row>
            <Row term="환급(모의)">{formatWon(allocation.refund, { style: "exact" })}</Row>
            {(allocation.method || allocation.ratioPct !== undefined) && (
              <Row term="배정 방식">
                {allocationMethodLabel(allocation.method)}
                {allocation.ratioPct !== undefined && ` · ${formatPercent(allocation.ratioPct)}`}
              </Row>
            )}
          </>
        )}
      </dl>

      {status === "applied" && !allocation && (
        <p className="m-0 text-sm text-fg-body">
          모집이 끝나면 배정 결과가 나옵니다. 청약이 모집 수량보다 많으면 안분 배정되고, 남은
          청약금은 환급됩니다.
        </p>
      )}

      <StepList label="청약 진행 단계" steps={steps} />

      {token && tokenStatus && (token.signature || tokenStatus !== "pending") && (
        <TxSignature
          label="배정분 토큰 받기"
          status={tokenStatus}
          {...(token.signature ? { signature: token.signature } : {})}
          {...(token.explorerUrl ? { explorerUrl: token.explorerUrl } : {})}
          {...(token.source ? { source: token.source } : {})}
          {...(token.rejection ? { rejection: token.rejection } : {})}
          {...(token.time ? { time: token.time } : {})}
        />
      )}
    </article>
  );
}
