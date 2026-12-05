import { ButtonLink } from "@bustar/ui";
import { ExternalLink } from "lucide-react";
import { Section } from "./Demo";

function Frame({
  src,
  title,
  width,
  height,
  scale,
}: {
  src: string;
  title: string;
  width: number;
  height: number;
  scale: number;
}) {
  return (
    <div
      className="overflow-hidden rounded-lg border border-line-strong bg-bg"
      style={{ width: width * scale, height: height * scale }}
    >
      <iframe
        title={title}
        src={src}
        loading="lazy"
        className="origin-top-left border-0"
        style={{ width, height, transform: `scale(${scale})` }}
      />
    </div>
  );
}

export function Screens() {
  return (
    <Section
      id="screens"
      title="화면 조합 예"
      lead="design.md 12.2 · 12.4 · 12.6 · 12.7 의 화면 명세를 라이브러리 컴포넌트로 조립한 예시. 수치는 docs/concept.md 의 가상 값. 투자자 앱에는 STAR Score 가 없다(D-25)."
    >
      <article id="screen-investor" className="scroll-mt-20">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="m-0 text-h3 font-bold text-fg">투자자 앱 · WAVE-27 종목 페이지</h3>
            <p className="m-0 text-xs text-fg-muted">
              모바일 390 × 844 · 360 × 740 · 승인 전(D-24 — 위험 숫자 대신 "증권신고서와 함께 공시")
            </p>
          </div>
          <ButtonLink href="?screen=investor" external size="sm" iconEnd={<ExternalLink />}>
            전체 화면으로 열기
          </ButtonLink>
        </div>
        <div className="flex flex-wrap items-start gap-6">
          <Frame
            src="?screen=investor"
            title="투자자 앱 WAVE-27 — 390 폭"
            width={390}
            height={844}
            scale={1}
          />
          <Frame
            src="?screen=investor"
            title="투자자 앱 WAVE-27 — 360 폭"
            width={360}
            height={740}
            scale={1}
          />
          <Frame
            src="?screen=investor&risk=pending"
            title="투자자 앱 WAVE-27 승인 전 — 390 폭"
            width={390}
            height={844}
            scale={1}
          />
        </div>
      </article>
      <article id="screen-console" className="scroll-mt-20">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="m-0 text-h3 font-bold text-fg">발행 콘솔 · ① STAR Score 72점</h3>
            <p className="m-0 text-xs text-fg-muted">데스크톱 1440 × 900 (여기서는 축소)</p>
          </div>
          <ButtonLink href="?screen=console" external size="sm" iconEnd={<ExternalLink />}>
            전체 화면으로 열기
          </ButtonLink>
        </div>
        <div className="overflow-x-auto">
          <Frame
            src="?screen=console"
            title="발행 콘솔 STAR Score — 1440 폭"
            width={1440}
            height={900}
            scale={0.62}
          />
        </div>
      </article>
      <article id="screen-settle" className="scroll-mt-20">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="m-0 text-h3 font-bold text-fg">
              운영 콘솔 · S8 판매율 공시 + S9 정산 · 분배 · 소각
            </h3>
            <p className="m-0 text-xs text-fg-muted">
              데스크톱 1440 × 900 (여기서는 축소) · design.md 12.6 · 12.7
            </p>
          </div>
          <ButtonLink href="?screen=settle" external size="sm" iconEnd={<ExternalLink />}>
            전체 화면으로 열기
          </ButtonLink>
        </div>
        <div className="overflow-x-auto">
          <Frame
            src="?screen=settle"
            title="운영 콘솔 S8 · S9 — 1440 폭"
            width={1440}
            height={900}
            scale={0.62}
          />
        </div>
      </article>
    </Section>
  );
}
