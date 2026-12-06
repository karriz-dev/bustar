import {
  CheckCircle2,
  Coins,
  Database,
  History,
  KeyRound,
  Lock,
  LockOpen,
  type LucideIcon,
  RotateCcw,
  ShieldCheck,
  ShieldOff,
  Wallet,
} from "lucide-react";
import type { ReactNode } from "react";
import { cx } from "../../utils/cx";
import { formatShares, formatVkrw, formatWon, shortenAddress } from "../../utils/format";
import { Alert } from "../Alert/Alert";
import { FlagBadge } from "../Badge/Badge";
import { Button } from "../Button/Button";
import { Skeleton, Spinner } from "../Feedback/Feedback";
import { LinkBase } from "../Link/Link";
import {
  HoldingPnl,
  HoldingValuation,
  type HoldingValuationData,
} from "../Portfolio/HoldingValuation";
import { VirtualCurrencyNotice } from "../Settlement/Settlement";
import { CopyButton, ExplorerLink, NetworkTag, type TxSource } from "../TxSignature/TxSignature";

/* ---------- 수탁형 지갑 고지 ---------- */

/** 한 줄 고지 기본 글(design.md 9 — 수탁형 지갑) */
export const CUSTODIAL_WALLET_TEXT =
  "수탁형 지갑 — 키는 BUSTAR 가 암호화해 보관합니다 · Solana devnet · 실제 자산 아님";

/** 데모 투자자(공개 데모 계정 · 게이트웨이 이름 지갑) 고지 — api.md §5.3.2 `wallet.custody: "demo"` */
export const DEMO_WALLET_TEXT =
  "데모 지갑 — 공개 데모 계정의 지갑이고 키는 BUSTAR 가 보관합니다 · Solana devnet · 실제 자산 아님";

export interface CustodialWalletNoticeProps {
  /** line: 지갑 칸 안 한 줄 · box: 로그인 · 첫 지갑 만들기 화면의 설명 상자 */
  variant?: "line" | "box";
  /** 문장을 바꿀 때(지울 수는 없다) */
  children?: ReactNode;
  className?: string;
}

/**
 * "수탁형 지갑 · 키는 BUSTAR 가 암호화해 보관 · Solana devnet · 실제 자산 아님".
 * 지갑 공개키가 보이는 곳마다 하나(design.md 9). 지우거나 흐리게 하지 않는다.
 */
export function CustodialWalletNotice({
  variant = "line",
  children,
  className,
}: CustodialWalletNoticeProps) {
  if (variant === "line") {
    return (
      <p role="note" className={cx("m-0 flex items-start gap-2 text-sm text-fg", className)}>
        <KeyRound aria-hidden className="mt-0.5 size-4 shrink-0 text-fg-body" />
        <span>{children ?? CUSTODIAL_WALLET_TEXT}</span>
      </p>
    );
  }
  return (
    <div
      role="note"
      className={cx(
        "flex items-start gap-3 rounded-md border border-line-strong bg-surface-2 p-4",
        className,
      )}
    >
      <KeyRound aria-hidden className="mt-0.5 size-5 shrink-0 text-fg" />
      <div className="flex min-w-0 flex-col gap-1.5">
        <p className="m-0 flex flex-wrap items-center gap-2 text-md font-bold text-fg">
          수탁형 지갑 · Solana devnet
          <FlagBadge kind="virtual" label="실제 자산 아님" />
        </p>
        <div className="flex flex-col gap-1 text-sm text-fg [&_p]:m-0">
          {children ?? (
            <>
              <p>
                로그인하면 Solana devnet(시험용 네트워크)에 내 지갑이 하나 만들어집니다. 키는 BUSTAR
                가 암호화해 보관하고, 서명할 때만 서버에서 씁니다.
              </p>
              <p>
                개인키는 화면에 보이거나 내보내지 않습니다. 이 지갑의 토큰은 실제 자산이 아니며 실제
                돈으로 바꿀 수 없습니다.
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/* ---------- 근거 서명 한 줄 ---------- */

export interface SignatureLineProps {
  signature: string;
  explorerUrl?: string | undefined;
  /** 게이트웨이 source — replay 면 "사전 실행" 배지(지울 수 없음) */
  source?: TxSource | (string & {}) | undefined;
  /** 앞 글자(기본 "근거 서명") */
  label?: ReactNode;
  /** 서명 시각(예: 2026.12.06 01:20) */
  time?: string | undefined;
  /** 복사 단추 크기(투자자 앱은 md 44px) */
  copySize?: "sm" | "md";
  className?: string;
}

/** 근거 서명 한 줄 — 줄인 서명 + 복사 + 탐색기 링크 (+ 사전 실행). 보유 · 분배 · 배정 토큰의 증거 */
export function SignatureLine({
  signature,
  explorerUrl,
  source,
  label = "근거 서명",
  time,
  copySize = "sm",
  className,
}: SignatureLineProps) {
  return (
    <div className={cx("flex flex-wrap items-center gap-x-2 gap-y-1", className)}>
      <span className="text-xs text-fg-muted">{label}</span>
      <code title={signature} className="font-mono text-sm text-fg">
        <span aria-hidden>{shortenAddress(signature, 6, 6)}</span>
        <span className="sr-only">{signature}</span>
      </code>
      <CopyButton value={signature} label="서명 복사" size={copySize} />
      {explorerUrl && <ExplorerLink href={explorerUrl}>탐색기에서 보기</ExplorerLink>}
      {source === "replay" && <FlagBadge kind="pre-executed" />}
      {time && <span className="text-2xs tabular-nums text-fg-muted">{time}</span>}
    </div>
  );
}

/* ---------- 읽은 곳 · 시각 ---------- */

/** 보유 수량을 어디서 읽었나 — chain: 체인(RPC)에서 방금 읽음 · ledger: BUSTAR 원장(배정 · 전송 기록) */
export type HoldingBasis = "chain" | "ledger";

function BasisLine({
  basis,
  readAt,
  slot,
}: {
  basis?: HoldingBasis | undefined;
  readAt?: string | undefined;
  slot?: number | undefined;
}) {
  if (!basis && !readAt && slot === undefined) return null;
  const Icon = basis === "ledger" ? Database : History;
  const where =
    basis === "ledger" ? "BUSTAR 원장 기준" : basis === "chain" ? "체인에서 읽은 값" : "읽은 시각";
  return (
    <p className="m-0 flex flex-wrap items-center gap-x-1.5 text-2xs text-fg-muted">
      <Icon aria-hidden className="size-3 shrink-0" />
      <span>{where}</span>
      {readAt && <span className="tabular-nums">· {readAt}</span>}
      {slot !== undefined && <span className="tabular-nums">· slot {slot}</span>}
    </p>
  );
}

/* ---------- 내 지갑 ---------- */

/** 지갑 상태 — 첫 로그인 직후 만들기(creating) · 실패(failed) · 상한 초과(limited) */
export type WalletState = "ready" | "creating" | "failed" | "limited";

/**
 * 백엔드 지갑 상태 → 화면 상태(api.md §5.3.2). `wallet.status.code` 는 ready · pending 둘뿐이라
 * 만드는 중(POST /me/wallet 대기) · 오류 코드를 같이 본다: 429 WALLET_LIMIT_REACHED · SIGNUP_LIMIT_REACHED → limited,
 * 그 밖의 오류 · 대기(pending) → failed(다시 시도), 요청 중 → creating.
 */
export function toWalletState(
  code?: string | null,
  opts: { busy?: boolean | undefined; errorCode?: string | null | undefined } = {},
): WalletState {
  if (opts.busy) return "creating";
  if (opts.errorCode === "WALLET_LIMIT_REACHED" || opts.errorCode === "SIGNUP_LIMIT_REACHED")
    return "limited";
  if (code === "ready" && !opts.errorCode) return "ready";
  return "failed";
}

export interface WalletCardProps {
  /** ready(기본) · creating(지갑을 만들고 있음) · failed(만들지 못함) · limited(상한 초과) */
  state?: WalletState;
  /** base58 공개키(공개 정보). 개인키 · 시드는 어떤 경우에도 받지 않는다 */
  publicKey?: string | undefined;
  /** https://explorer.solana.com/address/<공개키>?cluster=devnet */
  explorerUrl?: string | undefined;
  network?: string;
  title?: ReactNode;
  /** 누구의 지갑(예: Google 이메일 · 데모 투자자 A) */
  owner?: ReactNode;
  /** custodial(Google 투자자 수탁형 지갑, 기본) · demo(공개 데모 계정) — 고지 글만 바뀐다(api `wallet.custody`) */
  custody?: "custodial" | "demo";
  /** 지갑 출처 표시(예: <FlagBadge kind="virtual" label="데모 투자자" />) */
  meta?: ReactNode;
  /** 잔고를 읽은 곳 · 시각 · slot — 아래 보유 목록 전체의 기준 */
  basis?: HoldingBasis | undefined;
  readAt?: string | undefined;
  slot?: number | undefined;
  /** failed · limited 의 사유(백엔드 message 그대로) */
  error?: ReactNode;
  onRetry?: (() => void) | undefined;
  retrying?: boolean;
  /** 지갑 행동(보내기 · 새로 읽기) */
  actions?: ReactNode;
  /** 지갑 아래 덧붙임(보유 목록 · 받은 분배) */
  children?: ReactNode;
  className?: string;
}

const walletTitle: Record<Exclude<WalletState, "ready">, string> = {
  creating: "지갑을 만들고 있습니다",
  failed: "지갑을 만들지 못했습니다",
  limited: "지금은 지갑을 더 만들 수 없습니다",
};

/**
 * 내 지갑 — 공개키(줄임 + 복사 + 탐색기) · "Solana devnet" · 수탁형 지갑 고지 · 읽은 시각.
 * 첫 로그인 직후의 만들기 · 실패 · 상한 초과도 같은 자리에서 보인다(design.md 7.6 · 12.8).
 */
export function WalletCard({
  state = "ready",
  publicKey,
  explorerUrl,
  network = "devnet",
  title = "내 지갑",
  owner,
  custody = "custodial",
  meta,
  basis,
  readAt,
  slot,
  error,
  onRetry,
  retrying = false,
  actions,
  children,
  className,
}: WalletCardProps) {
  const ready = state === "ready" && Boolean(publicKey);
  return (
    <section className={cx("flex flex-col gap-4 rounded-lg bg-surface p-4", className)}>
      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            aria-hidden
            className="inline-flex size-10 shrink-0 items-center justify-center rounded-md bg-surface-2 text-fg"
          >
            <Wallet className="size-5" />
          </span>
          <div className="min-w-0">
            <h2 className="m-0 text-h3 font-bold text-fg">{title}</h2>
            {owner && <p className="m-0 truncate text-xs text-fg-muted">{owner}</p>}
          </div>
        </div>
        <span className="flex shrink-0 flex-wrap items-center gap-2 pt-1">
          {meta}
          <NetworkTag network={network} />
        </span>
      </div>

      {state === "creating" && (
        <div className="flex flex-col gap-2 rounded-md bg-surface-2 p-3.5">
          <Spinner label={walletTitle.creating} className="font-semibold text-fg" />
          <Skeleton className="h-5 w-44" />
          <p className="m-0 text-xs text-fg-body">
            Solana devnet 에 내 지갑을 만들고 키를 암호화해 보관하는 중입니다. 보통 몇 초 걸립니다.
          </p>
        </div>
      )}

      {(state === "failed" || state === "limited") && (
        <Alert
          variant={state === "failed" ? "danger" : "warning"}
          title={walletTitle[state]}
          live
          action={
            onRetry && (
              <Button
                variant="secondary"
                iconStart={<RotateCcw />}
                loading={retrying}
                onClick={onRetry}
              >
                다시 시도
              </Button>
            )
          }
        >
          <p>
            {error ??
              (state === "failed"
                ? "체인 게이트웨이가 응답하지 않았습니다. 잠시 뒤 다시 시도해 주세요."
                : "데모 지갑을 만들 수 있는 수를 넘었습니다. 잠시 뒤 다시 시도하거나 데모 투자자로 둘러볼 수 있습니다.")}
          </p>
        </Alert>
      )}

      {ready && publicKey && (
        <div className="flex flex-col gap-1 rounded-md bg-surface-2 p-3.5">
          <span className="text-xs text-fg-muted">지갑 주소(공개키)</span>
          <div className="flex flex-wrap items-center gap-x-1 gap-y-1">
            <code title={publicKey} className="font-mono text-md font-semibold text-fg">
              <span aria-hidden>{shortenAddress(publicKey)}</span>
              <span className="sr-only">{publicKey}</span>
            </code>
            <CopyButton value={publicKey} label="지갑 주소 복사" size="md" />
            {explorerUrl && (
              <span className="inline-flex min-h-(--bx-touch) items-center">
                <ExplorerLink href={explorerUrl}>탐색기에서 보기</ExplorerLink>
              </span>
            )}
          </div>
        </div>
      )}

      {state !== "limited" && (
        <CustodialWalletNotice>
          {custody === "demo" ? DEMO_WALLET_TEXT : undefined}
        </CustodialWalletNotice>
      )}
      {ready && <BasisLine basis={basis} readAt={readAt} slot={slot} />}
      {ready && actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      {children}
    </section>
  );
}

/* ---------- 보유 한 줄 ---------- */

interface AccessFact {
  key: string;
  term: string;
  value: string;
  Icon: LucideIcon;
  icon: string;
}

function accessFacts({
  frozen,
  whitelisted,
  restricted,
  maxUnits,
}: {
  frozen?: boolean | undefined;
  whitelisted?: boolean | undefined;
  restricted?: boolean | undefined;
  maxUnits?: number | string | null | undefined;
}): AccessFact[] {
  const facts: AccessFact[] = [];
  if (frozen !== undefined)
    facts.push(
      frozen
        ? { key: "f", term: "토큰 계정", value: "잠김(동결)", Icon: Lock, icon: "text-warning" }
        : { key: "f", term: "토큰 계정", value: "풀림", Icon: LockOpen, icon: "text-success" },
    );
  if (whitelisted !== undefined)
    facts.push(
      whitelisted
        ? { key: "w", term: "허가 목록", value: "등록", Icon: ShieldCheck, icon: "text-success" }
        : { key: "w", term: "허가 목록", value: "없음", Icon: ShieldOff, icon: "text-warning" },
    );
  if (restricted)
    facts.push({ key: "r", term: "처분", value: "제한", Icon: Lock, icon: "text-warning" });
  if (maxUnits !== undefined && maxUnits !== null && String(maxUnits) !== "0")
    facts.push({
      key: "m",
      term: "보유 한도",
      value: typeof maxUnits === "number" ? formatShares(maxUnits) : `${maxUnits}주`,
      Icon: CheckCircle2,
      icon: "text-fg-muted",
    });
  return facts;
}

export interface HoldingRowProps {
  /** 종목(행사) 이름 */
  name: ReactNode;
  /** 종목 코드(예: WAVE-27) — 모노 */
  code?: string | undefined;
  /** 종목 페이지(UIProvider 로 주입한 라우터 링크) */
  href?: string | undefined;
  /** 종목 상태 배지 등(오른쪽 위) */
  status?: ReactNode;
  /** 보유 수량(주). 체인 값(정수 문자열)도 그대로 */
  units: number | string;
  /** 원화 환산(백엔드 amount — 1주 가격 × 수량). 화면이 곱하지 않는다 */
  amount?: number | null | undefined;
  /** Token-2022 토큰 계정 잠김(동결) — ① 검사 */
  frozen?: boolean | undefined;
  /** Transfer Hook 허가 목록(KYC 화이트리스트) — ② 검사 */
  whitelisted?: boolean | undefined;
  /** 처분 제한 */
  restricted?: boolean | undefined;
  /** 보유 한도(주, 0 · null = 없음) */
  maxUnits?: number | string | null | undefined;
  /** 수량을 읽은 곳 · 시각 */
  basis?: HoldingBasis | undefined;
  readAt?: string | undefined;
  /** 근거 서명(배정분 전송 등) */
  evidence?:
    | {
        signature: string;
        explorerUrl?: string | undefined;
        source?: TxSource | (string & {}) | undefined;
        label?: ReactNode;
        time?: string | undefined;
      }
    | null
    | undefined;
  /**
   * 내 투자(D-35)의 평가 — 주면 수량 줄 오른쪽에 수익률 · 손익(PnlValue, 손익색),
   * 그 아래 평가 칸(평가금액 · 원금 · 손익분기 · 원금 손실 시작 + 기준 줄). 안 주면 지금과 같다(내 지갑).
   */
  valuation?: HoldingValuationData | null | undefined;
  /** 보유 칸 아래 덧붙임(체인 대기 · 실패 TxSignature 등) */
  children?: ReactNode;
  className?: string;
}

/**
 * 종목 보유 한 줄 — 수량 · 원화 환산 · 체인 계정 상태(① 토큰 계정 잠김 · ② 허가 목록) · 근거 서명.
 * 계정 상태는 체인 거부 두 겹(ChainRejection)과 같은 순서 · 같은 말로 보인다.
 */
export function HoldingRow({
  name,
  code,
  href,
  status,
  units,
  amount,
  frozen,
  whitelisted,
  restricted,
  maxUnits,
  basis,
  readAt,
  evidence,
  valuation,
  children,
  className,
}: HoldingRowProps) {
  const facts = accessFacts({ frozen, whitelisted, restricted, maxUnits });
  const unitText = typeof units === "number" ? formatShares(units) : `${units}주`;
  return (
    <div
      className={cx("flex flex-col gap-2 border-b border-line py-3.5 last:border-b-0", className)}
    >
      <div
        className={cx(
          "flex items-start justify-between gap-x-3 gap-y-1",
          valuation ? "flex-nowrap" : "flex-wrap",
        )}
      >
        <div className="min-w-0 flex-1">
          <p className="m-0 text-md font-bold text-fg">
            {href ? (
              <LinkBase href={href} className="hover:underline">
                {name}
              </LinkBase>
            ) : (
              name
            )}
          </p>
          {valuation ? (
            <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
              {code && <code className="font-mono text-xs text-fg-muted">{code}</code>}
              {status}
            </span>
          ) : (
            code && <code className="font-mono text-xs text-fg-muted">{code}</code>
          )}
        </div>
        {valuation ? (
          <HoldingPnl basis={valuation.basis} pnl={valuation.pnl} rate={valuation.rate} />
        ) : (
          status && <span className="shrink-0">{status}</span>
        )}
      </div>
      <p className="m-0 flex flex-wrap items-baseline gap-x-2">
        <span className="text-h2 font-bold tabular-nums tracking-tight text-fg">{unitText}</span>
        {amount !== undefined && amount !== null && (
          <span className="text-sm font-semibold tabular-nums text-fg-body">
            · {formatWon(amount)}
          </span>
        )}
      </p>
      {valuation && <HoldingValuation data={valuation} />}
      {facts.length > 0 && (
        <dl className="m-0 flex flex-wrap gap-x-4 gap-y-1">
          {facts.map((f) => (
            <div key={f.key} className="flex items-center gap-1.5 text-xs">
              <f.Icon aria-hidden className={cx("size-3.5 shrink-0", f.icon)} />
              <dt className="text-fg-muted">{f.term}</dt>
              <dd className="m-0 font-semibold text-fg">{f.value}</dd>
            </div>
          ))}
        </dl>
      )}
      {evidence && (
        <SignatureLine
          signature={evidence.signature}
          explorerUrl={evidence.explorerUrl}
          source={evidence.source}
          time={evidence.time}
          {...(evidence.label !== undefined ? { label: evidence.label } : {})}
        />
      )}
      <BasisLine basis={basis} readAt={readAt} />
      {children}
    </div>
  );
}

/* ---------- 받은 분배(vKRW) ---------- */

export interface VkrwBalanceProps {
  /**
   * 큰 숫자 — 이 종목의 이번 분배 금액(vKRW, 1주당 × 주수와 맞는 값 · 정수 문자열 가능).
   * 지갑 vKRW 잔고는 소각되지 않아 지난 시연 회차 몫이 쌓이므로 여기에 넣지 않는다 → `walletBalance`.
   */
  amount: number | string;
  /** 지갑의 vKRW 잔고(체인 · api `balances.vkrw.amount`) — 주면 큰 숫자 아래 작게 한 줄. amount 와 같으면 그리지 않는다 */
  walletBalance?: number | string | null | undefined;
  /** 잔고 줄 덧붙임(기본 "지난 시연 회차 포함") */
  balanceNote?: ReactNode;
  title?: ReactNode;
  /** 어디서 받았나(예: WAVE-27 정산 분배 · 1주당 11,420 vKRW) */
  source?: ReactNode;
  evidence?:
    | {
        signature: string;
        explorerUrl?: string | undefined;
        source?: TxSource | (string & {}) | undefined;
        time?: string | undefined;
      }
    | null
    | undefined;
  basis?: HoldingBasis | undefined;
  readAt?: string | undefined;
  /** 받은 것이 없을 때 글 */
  emptyText?: ReactNode;
  className?: string;
}

/**
 * 받은 분배 — 가상 원화(vKRW). VirtualCurrencyNotice 가 늘 같이 있다(지울 수 없음, design.md 9).
 * 금액 단위는 "vKRW"("원" 금지).
 */
export function VkrwBalance({
  amount,
  title = "받은 분배",
  source,
  evidence,
  basis,
  readAt,
  emptyText = "아직 받은 분배가 없습니다. 행사가 끝나고 정산 · 분배가 되면 여기에 들어옵니다.",
  walletBalance,
  balanceNote = "지난 시연 회차 포함",
  className,
}: VkrwBalanceProps) {
  const empty = String(amount).trim() === "0" && !evidence;
  const balance =
    walletBalance !== undefined && walletBalance !== null ? String(walletBalance).trim() : null;
  const showBalance = balance !== null && balance !== "" && balance !== String(amount).trim();
  return (
    <div className={cx("flex flex-col gap-3", className)}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <p className="m-0 flex items-center gap-2 text-sm font-semibold text-fg">
          <Coins aria-hidden className="size-4 shrink-0 text-fg-body" />
          {title}
        </p>
        {!empty && (
          <p className="m-0 text-h2 font-bold tabular-nums tracking-tight text-fg">
            {formatVkrw(amount)}
          </p>
        )}
      </div>
      {empty ? (
        <p className="m-0 text-sm text-fg-body">{emptyText}</p>
      ) : (
        source && <p className="m-0 text-xs text-fg-body">{source}</p>
      )}
      {showBalance && (
        <p className="m-0 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 rounded-md bg-surface-2 px-3 py-2 text-xs">
          <span className="text-fg-body">
            지갑 vKRW 잔고({basis === "ledger" ? "BUSTAR 원장" : "체인"})
            {balanceNote && <span className="text-fg-muted"> — {balanceNote}</span>}
          </span>
          <span className="font-semibold tabular-nums text-fg">{formatVkrw(balance)}</span>
        </p>
      )}
      {evidence && (
        <SignatureLine
          label="분배 서명"
          signature={evidence.signature}
          explorerUrl={evidence.explorerUrl}
          source={evidence.source}
          time={evidence.time}
        />
      )}
      <BasisLine basis={basis} readAt={readAt} />
      <VirtualCurrencyNotice />
    </div>
  );
}
