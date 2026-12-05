import { Link2, Share2, ShieldAlert } from "lucide-react";
import type { ReactNode } from "react";
import { cx } from "../../utils/cx";
import { formatCount } from "../../utils/format";
import { Alert } from "../Alert/Alert";
import { FlagBadge } from "../Badge/Badge";
import { Button } from "../Button/Button";
import { CopyButton } from "../TxSignature/TxSignature";

/** 공유 보상 고지 기본 글(design.md 9 — 공유 보상은 예매에만) */
export const SHARE_REWARD_TEXT =
  "공유 링크는 예매 · 방문에만 쓰이고, 청약을 권유한 대가는 없습니다.";

export interface ShareLinkCardProps {
  title?: ReactNode;
  /** 내 공유 링크(POST /me/share-links 의 url). 없으면 "공유 링크 만들기" */
  url?: string | undefined;
  /** 링크 만들기(로그인한 투자자) */
  onCreate?: (() => void) | undefined;
  creating?: boolean;
  /** 공유하기(Web Share → 안 되면 복사 — 쓰는 쪽) */
  onShare?: (() => void) | undefined;
  /** 이 링크로 들어온 가상 예매 건수 · 표 수 · 방문 수(백엔드 shareLink.stats — bookings · tickets) */
  bookings?: number | null | undefined;
  tickets?: number | null | undefined;
  visits?: number | null | undefined;
  /** 백엔드 reward.note — 주면 기본 글 대신. 지울 수는 없다 */
  rewardNote?: ReactNode;
  /** 링크를 만들지 못했을 때(백엔드 message) */
  error?: ReactNode;
  /** 로그인 전 등 링크를 만들 수 없을 때 행동 자리(예: 로그인하고 링크 만들기) */
  action?: ReactNode;
  /** 제목 요소 수준 */
  level?: 2 | 3;
  className?: string;
}

/**
 * 공연 알리기 — 내 공유 링크(복사 · 공유) · 링크 경유 예매 수 · "청약 권유 대가 없음" 고지.
 * 고지는 단추 바로 아래 14px 진한 글자로 둔다(접거나 흐리게 하지 않는다).
 */
export function ShareLinkCard({
  title = "공연 알리기",
  url,
  onCreate,
  creating = false,
  onShare,
  bookings,
  tickets,
  visits,
  rewardNote,
  error,
  action,
  level = 2,
  className,
}: ShareLinkCardProps) {
  const Heading = `h${level}` as "h2" | "h3";
  const isNum = (v: number | null | undefined): v is number => v !== undefined && v !== null;
  const stats = [
    isNum(bookings) ? `예매 ${formatCount(bookings, "건")}` : null,
    isNum(tickets) ? formatCount(tickets, "장") : null,
    isNum(visits) ? `방문 ${formatCount(visits, "회")}` : null,
  ].filter((x): x is string => x !== null);
  const hasStats = stats.length > 0;
  return (
    <section className={cx("flex flex-col gap-3 rounded-lg bg-surface p-4", className)}>
      <Heading className="m-0 text-h3 font-bold text-fg">{title}</Heading>
      {url ? (
        <>
          <div className="flex items-center gap-1 rounded-md bg-surface-2 py-1 pr-1 pl-3.5">
            <Link2 aria-hidden className="size-4 shrink-0 text-fg-muted" />
            <code title={url} className="min-w-0 flex-1 truncate font-mono text-sm text-fg">
              {url.replace(/^https?:\/\//, "")}
            </code>
            <CopyButton value={url} label="공유 링크 복사" size="md" />
          </div>
          {onShare && (
            <Button variant="secondary" block iconStart={<Share2 />} onClick={onShare}>
              친구에게 공연 알리기
            </Button>
          )}
        </>
      ) : (
        (action ??
        (onCreate && (
          <Button
            variant="secondary"
            block
            iconStart={<Link2 />}
            loading={creating}
            onClick={onCreate}
          >
            내 공유 링크 만들기
          </Button>
        )))
      )}
      {error && (
        <Alert variant="danger" title="공유 링크를 만들지 못했습니다" live>
          <p>{error}</p>
        </Alert>
      )}
      <p role="note" className="m-0 flex items-start gap-2 text-sm text-fg">
        <ShieldAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
        <span>{rewardNote ?? SHARE_REWARD_TEXT}</span>
      </p>
      {url && hasStats && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3 text-sm">
          <span className="text-fg-body">
            이 링크로{" "}
            <strong className="font-bold tabular-nums text-fg">{stats.join(" · ")}</strong>
          </span>
          <FlagBadge kind="virtual" label="가상 예매 데이터" />
        </div>
      )}
    </section>
  );
}
