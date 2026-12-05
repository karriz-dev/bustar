import type { ReactNode } from "react";
import { cx } from "../../utils/cx";
import { DdayBadge, type RecruitPhase, type Scene, SceneBadge } from "../Badge/Badge";
import { EventCover } from "../EventCover/EventCover";
import { LinkBase } from "../Link/Link";
import { ProgressBar } from "../ProgressBar/ProgressBar";

export interface EventCardFact {
  label: string;
  value: ReactNode;
}

export interface EventCardProps {
  scene: Scene;
  place?: string;
  title: ReactNode;
  initials: string;
  phase: RecruitPhase;
  daysLeft?: number;
  /** 두 칸(예: 모집 4억 원 · 청산 2027.09) */
  facts: EventCardFact[];
  /** 모집률(목록에서는 neutral 막대) */
  progress?: { label: string; value: number; valueLabel?: string };
  /** 단추 줄(청약하기 · 예매하기) */
  actions?: ReactNode;
  /** 제목을 종목 페이지 링크로(UIProvider 로 주입한 라우터 링크) */
  href?: string;
  className?: string;
}

/** 투자자 앱 홈의 종목 카드 = 행사 카드 */
export function EventCard({
  scene,
  place,
  title,
  initials,
  phase,
  daysLeft,
  facts,
  progress,
  actions,
  href,
  className,
}: EventCardProps) {
  return (
    <article className={cx("overflow-hidden rounded-lg bg-surface", className)}>
      <EventCover
        scene={scene}
        initials={initials}
        topLeft={<SceneBadge scene={scene} {...(place ? { place } : {})} />}
        topRight={<DdayBadge phase={phase} {...(daysLeft !== undefined ? { daysLeft } : {})} />}
      />
      <div className="flex flex-col gap-3 p-4">
        <h3 className="m-0 text-h3 font-bold text-fg">
          {href ? (
            <LinkBase href={href} className="hover:underline">
              {title}
            </LinkBase>
          ) : (
            title
          )}
        </h3>
        <dl className="m-0 grid grid-cols-2 gap-3">
          {facts.map((f) => (
            <div key={f.label}>
              <dt className="text-xs text-fg-muted">{f.label}</dt>
              <dd className="m-0 text-md font-bold tabular-nums text-fg">{f.value}</dd>
            </div>
          ))}
        </dl>
        {progress && (
          <ProgressBar
            label={progress.label}
            value={progress.value}
            {...(progress.valueLabel ? { valueLabel: progress.valueLabel } : {})}
            size="sm"
            tone="neutral"
          />
        )}
        {actions && <div className="grid grid-cols-2 gap-2">{actions}</div>}
      </div>
    </article>
  );
}
