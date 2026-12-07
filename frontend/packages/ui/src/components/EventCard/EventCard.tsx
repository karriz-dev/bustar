import type { ReactNode } from "react";
import { cx } from "../../utils/cx";
import { DdayBadge, FlagBadge, type RecruitPhase, type Scene, SceneBadge } from "../Badge/Badge";
import { EventCover, type EventCoverImage } from "../EventCover/EventCover";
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
  /** 제목 아래 한 줄(예: "글로벌 스테이지 · 관객 선순위") */
  subtitle?: ReactNode;
  /** 자리 표시 · 그림 왼쪽 아래 배지 글자(예: W27) */
  initials: string;
  /** 그림 왼쪽 아래 종목 코드(예: BRF-27) — 주면 initials 대신 */
  code?: string;
  /** 행사 이미지(4:3 + 출처 문구, design.md 7.9) */
  image?: EventCoverImage;
  /** 실제 행사명이면 true — FlagBadge "예시 · 주최 측과 협의된 상품 아님"(D-36), 글자를 주면 그 글자 */
  example?: boolean | string;
  phase: RecruitPhase;
  /** 단계 이름을 바꿀 때(예: 서버 phase.label "준비 중") */
  phaseLabel?: string;
  daysLeft?: number;
  /** 두 칸 · 세 칸(예: 모집 16억 원 · 1주 1만 원 · 청산 2027.12) */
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
  subtitle,
  initials,
  code,
  image,
  example,
  phase,
  phaseLabel,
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
        initials={code ?? initials}
        {...(image ? { image } : {})}
        topLeft={<SceneBadge scene={scene} {...(place ? { place } : {})} />}
        topRight={
          <DdayBadge
            phase={phase}
            {...(daysLeft !== undefined ? { daysLeft } : {})}
            {...(phaseLabel ? { label: phaseLabel } : {})}
          />
        }
      />
      <div className="flex flex-col gap-3 p-4">
        <div className="flex flex-col gap-1">
          <h3 className="m-0 text-h3 font-bold text-fg">
            {href ? (
              <LinkBase href={href} className="hover:underline">
                {title}
              </LinkBase>
            ) : (
              title
            )}
          </h3>
          {subtitle && <p className="m-0 text-sm text-fg-body">{subtitle}</p>}
          {example && (
            <FlagBadge
              kind="example"
              className="self-start"
              {...(typeof example === "string" ? { label: example } : {})}
            />
          )}
        </div>
        <dl className={cx("m-0 grid gap-3", facts.length >= 3 ? "grid-cols-3" : "grid-cols-2")}>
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
