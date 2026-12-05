import { Info, Send } from "lucide-react";
import { type FormEvent, type ReactNode, useId } from "react";
import { cx } from "../../utils/cx";
import { formatShares } from "../../utils/format";
import { BottomSheet } from "../BottomSheet/BottomSheet";
import { Button } from "../Button/Button";
import { Field, Input, Select } from "../Field/Field";

/** base58 문자(0 · O · I · l 없음) 32~44자 — Solana 공개키 모양 검사(화면 편의, 서버가 다시 검사한다) */
export function isSolanaAddress(value: string): boolean {
  return /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(value.trim());
}

export interface TransferAsset {
  /** 고르는 값(종목 코드 · mint) */
  value: string;
  /** 보이는 이름(예: WAVE-27 · 광안리 썸머 웨이브) */
  label: string;
  /** 보유 수량(주) */
  units: number;
}

export interface TransferRecipientSuggestion {
  /** 예: 데모 투자자 B */
  label: string;
  /** 공개키 또는 데모 지갑 이름(investor-b — 백엔드가 받는 이름이면 그대로 보낸다) */
  address: string;
  /** 예: 허가 목록 등록 · 허가 목록 밖 */
  note?: string | undefined;
}

export interface TransferFormProps {
  assets: TransferAsset[];
  asset: string;
  onAssetChange: (value: string) => void;
  /** 받는 주소(제어 값) */
  to: string;
  onToChange: (value: string) => void;
  /** 수량 입력 글(제어 값) */
  units: string;
  onUnitsChange: (value: string) => void;
  /** 받는 주소 빠른 고르기(데모 지갑 — 허가 목록 안 · 밖) */
  suggestions?: TransferRecipientSuggestion[] | undefined;
  /** 내 지갑 주소(자기에게 보내기 막기) */
  fromAddress?: string | undefined;
  /** 서버 오류(체인에 가기 전 — 422 등 message) */
  error?: ReactNode;
  disabled?: boolean;
  className?: string;
}

export interface TransferCheck {
  valid: boolean;
  units: number | null;
  toError?: string;
  unitsError?: string;
}

/** 보내기 입력 검사(화면 편의) */
export function checkTransfer({
  to,
  units,
  max,
  fromAddress,
  allowed,
}: {
  to: string;
  units: string;
  max?: number | undefined;
  fromAddress?: string | undefined;
  /** 공개키가 아니어도 받는 이름(데모 지갑 이름 investor-b 등 — api.md §5.3.6 `to`) */
  allowed?: readonly string[] | undefined;
}): TransferCheck {
  const t = to.trim();
  const u = units.replace(/[,\s]/g, "");
  let toError: string | undefined;
  if (t !== "" && !isSolanaAddress(t) && !allowed?.includes(t))
    toError = "Solana 공개키 모양이 아닙니다. 32~44자의 영문 · 숫자 주소를 붙여 넣어 주세요.";
  else if (fromAddress && t === fromAddress) toError = "내 지갑으로는 보낼 수 없습니다.";
  let unitsError: string | undefined;
  const n = /^\d+$/.test(u) ? Number(u) : null;
  if (u !== "" && (n === null || n < 1 || (max !== undefined && n > max)))
    unitsError =
      max !== undefined
        ? `1주 이상 보유 수량(${formatShares(max)}) 이하로 적어 주세요.`
        : "1주 이상 숫자로 적어 주세요.";
  return {
    valid: t !== "" && u !== "" && !toError && !unitsError,
    units: n,
    ...(toError ? { toError } : {}),
    ...(unitsError ? { unitsError } : {}),
  };
}

/**
 * 보내기 양식 몸통 — 종목 · 받는 주소 · 수량. 허가 목록 밖 지갑으로 보내도 막지 않는다:
 * 체인(Transfer Hook)이 거부하고, 그 결과를 TxSignature + ChainRejection 두 겹으로 보인다(design.md 12.10).
 */
export function TransferForm({
  assets,
  asset,
  onAssetChange,
  to,
  onToChange,
  units,
  onUnitsChange,
  suggestions,
  fromAddress,
  error,
  disabled = false,
  className,
}: TransferFormProps) {
  const current = assets.find((a) => a.value === asset);
  const check = checkTransfer({
    to,
    units,
    max: current?.units,
    fromAddress,
    allowed: suggestions?.map((x) => x.address),
  });
  return (
    <div className={cx("flex flex-col gap-4", className)}>
      <p role="note" className="m-0 flex items-start gap-2 text-sm text-fg">
        <Info aria-hidden className="mt-0.5 size-4 shrink-0 text-fg-body" />
        <span>
          받는 지갑이 이 종목의 허가 목록(KYC 화이트리스트)에 없으면 체인(Transfer Hook)이
          거부합니다. 거부된 전송도 devnet 에 기록됩니다.
        </span>
      </p>
      <Field label="보낼 종목" required>
        <Select
          value={asset}
          onChange={(e) => onAssetChange(e.currentTarget.value)}
          disabled={disabled}
        >
          {assets.map((a) => (
            <option key={a.value} value={a.value}>
              {a.label} · 보유 {formatShares(a.units)}
            </option>
          ))}
        </Select>
      </Field>
      <Field
        label="받는 주소"
        required
        hint="Solana devnet 공개키. 개인키 · 시드 문구는 어디에도 넣지 마세요."
        {...(check.toError ? { error: check.toError } : {})}
      >
        <Input
          value={to}
          onChange={(e) => onToChange(e.currentTarget.value)}
          autoComplete="off"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          disabled={disabled}
          className="font-mono"
        />
      </Field>
      {suggestions && suggestions.length > 0 && (
        <div className="-mt-2 flex flex-col gap-1.5">
          <p className="m-0 text-xs text-fg-muted">데모 지갑으로 채우기</p>
          <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
            {suggestions.map((s) => (
              <li key={s.address}>
                <button
                  type="button"
                  disabled={disabled}
                  aria-pressed={to.trim() === s.address}
                  onClick={() => onToChange(s.address)}
                  className={cx(
                    "inline-flex min-h-(--bx-touch) flex-col items-start justify-center rounded-md border px-3 py-1 text-left",
                    to.trim() === s.address
                      ? "border-accent bg-accent-soft"
                      : "border-line-strong hover:bg-surface-3",
                  )}
                >
                  <span className="text-sm font-semibold text-fg">{s.label}</span>
                  {s.note && <span className="text-2xs text-fg-body">{s.note}</span>}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      <Field
        label="수량"
        required
        {...(current ? { hint: `보유 ${formatShares(current.units)}` } : {})}
        {...(check.unitsError ? { error: check.unitsError } : {})}
      >
        <Input
          inputMode="numeric"
          autoComplete="off"
          value={units}
          onChange={(e) => onUnitsChange(e.currentTarget.value)}
          suffix="주"
          disabled={disabled}
        />
      </Field>
      <p className="m-0 text-xs text-fg-body">
        devnet 시험 전송입니다 — 실제 자산이 아닙니다. 권리의 정본은 전자등록 계좌부이고, 솔라나는
        실행 · 투명성 기록입니다.
      </p>
      {error && (
        <p role="alert" className="m-0 text-sm font-medium text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

export interface TransferSheetProps extends Omit<TransferFormProps, "className"> {
  open: boolean;
  onClose: () => void;
  /** 확인된 값으로 보내기(백엔드 → 게이트웨이) */
  onSubmit: (value: { asset: string; to: string; units: number }) => void;
  submitting?: boolean;
  /** 보낸 결과 — <TxSignature status rejection …/>(성공 · 체인 거부 모두). 주면 양식 대신 보인다 */
  result?: ReactNode;
  /** 결과 아래 행동(예: 다시 보내기). 없으면 "닫기" */
  resultActions?: ReactNode;
}

/** 내 지갑 · 보내기 하단 시트 — 양식 → 체인 응답 기다림 → 결과(성공 · 거부 두 겹) */
export function TransferSheet({
  open,
  onClose,
  onSubmit,
  submitting = false,
  result,
  resultActions,
  ...form
}: TransferSheetProps) {
  const formId = useId();
  const current = form.assets.find((a) => a.value === form.asset);
  const check = checkTransfer({
    to: form.to,
    units: form.units,
    max: current?.units,
    fromAddress: form.fromAddress,
    allowed: form.suggestions?.map((x) => x.address),
  });
  const ready = check.valid && !form.disabled;
  const onFormSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (ready && check.units !== null)
      onSubmit({ asset: form.asset, to: form.to.trim(), units: check.units });
  };
  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={result ? "보낸 결과" : "보내기"}
      description={result ? undefined : "Solana devnet · 체인이 허가 목록을 검사합니다"}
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
              iconStart={<Send />}
              loading={submitting}
              disabled={!ready}
            >
              {check.valid && check.units ? `${formatShares(check.units)} 보내기` : "보내기"}
            </Button>
            {submitting && (
              <p role="status" className="m-0 text-xs text-fg-body">
                체인 응답을 기다리는 중입니다. 수십 초 걸릴 수 있습니다.
              </p>
            )}
          </div>
        )
      }
    >
      {result ?? (
        <form id={formId} onSubmit={onFormSubmit} noValidate>
          <TransferForm {...form} disabled={form.disabled || submitting} />
        </form>
      )}
    </BottomSheet>
  );
}
