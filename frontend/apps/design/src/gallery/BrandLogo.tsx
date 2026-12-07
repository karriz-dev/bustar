import { BRAND_PUBLIC_FILES, FlagBadge, Logo, Wordmark } from "@bustar/ui";
import { Demo, Label, Row, Section } from "./Demo";

const markSizes = [16, 24, 32, 48, 64, 96];

/** design.md 7.5 Logo · 11장 아이콘 — 정식 로고(사용자 제공 원본을 자르고 줄인 파일) */
export function BrandLogo() {
  return (
    <Section
      id="c-logo"
      title="로고"
      lead="design.md 7.5 Logo · 11장. 사용자가 준 원본(다크 바탕용)을 자르고 줄이기만 했다 — 흰 종이용은 글자색만 잉크로 바꾼 판. 크기는 높이로만, 사방 여백은 높이의 25%, 규제 · 데모 배지는 로고 여백 밖 제자리."
    >
      <Demo
        id="c-logo-tone"
        title="Logo — 다크 바탕 · 흰 종이"
        note="dark-bg(원본) · light-bg(글자만 잉크) · auto(data-theme 를 따름 — Wordmark 가 씀)"
        wide
        code={`<Logo />                                  // full · dark-bg · md 32px
<Logo tone="light-bg" size="lg" />         // 흰 종이 · 인쇄
<Logo tone="auto" />                       // 라이트 묶음 · 인쇄에서 light-bg 로
<Logo variant="mark" height={24} />        // 별만
<Logo label="BUSTAR 홈" />                  // 링크 안
<Wordmark size="md" />                     // = <Logo tone="auto" size="md" />`}
      >
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="flex flex-col gap-6 rounded-md bg-bg p-6">
            <Label>dark-bg — bg #0b0b0d</Label>
            <Row className="items-end gap-6">
              <Logo size="xl" />
              <Logo size="lg" />
              <Logo size="md" />
              <Logo size="sm" />
              <Logo size="xs" />
            </Row>
            <Row>
              <Logo size="md" />
              <span className="ml-2">
                <FlagBadge kind="virtual" />
              </span>
            </Row>
            <p className="m-0 text-xs text-fg-body">
              배지는 로고 여백(높이의 25%) 밖 제자리 — 로고에 붙이거나 작게 만들지 않는다.
            </p>
          </div>
          <div data-theme="light" className="flex flex-col gap-6 rounded-md bg-bg p-6 text-fg">
            <Label>light-bg — 흰 종이 · 신고서 인쇄 표지</Label>
            <Row className="items-end gap-6">
              <Logo tone="light-bg" size="xl" />
              <Logo tone="light-bg" size="lg" />
              <Logo tone="light-bg" size="md" />
              <Logo tone="light-bg" size="sm" />
            </Row>
            <Row>
              <Label>auto(라이트 묶음 안)</Label>
              <Wordmark size="md" />
            </Row>
          </div>
        </div>
      </Demo>

      <Demo
        id="c-logo-mark"
        title="mark — 별만 · 크기"
        note="16px 에서는 별 안 그림(타워 · 다리)이 뭉개지고 윤곽만 읽힌다 — 32px 부터 보인다. full 최소 높이 20px"
      >
        <div className="flex flex-col gap-5">
          <Row className="items-end gap-5">
            {markSizes.map((s) => (
              <div key={s} className="flex flex-col items-center gap-1.5">
                <Logo variant="mark" height={s} />
                <span className="text-2xs font-semibold tabular-nums text-fg-body">{s}</span>
              </div>
            ))}
          </Row>
          <div data-theme="light" className="rounded-md bg-bg p-4">
            <Row className="items-end gap-5">
              {markSizes.map((s) => (
                <Logo key={s} variant="mark" height={s} />
              ))}
            </Row>
          </div>
        </div>
      </Demo>

      <Demo
        id="c-logo-icons"
        title="파비콘 · 홈 화면 아이콘 · 공유 그림"
        note="앱 public 고정 주소 — /favicon.ico · /icons/favicon-32.png · /icons/apple-touch-icon.png · /icons/icon-192.png · /icons/icon-512.png · /og-image.png"
        wide
      >
        <div className="flex flex-col gap-6">
          <Row className="items-end gap-6">
            <figure className="m-0 flex flex-col items-center gap-1.5">
              <div className="flex items-center gap-2 rounded-t-md bg-surface-3 px-3 py-2">
                <img src={BRAND_PUBLIC_FILES.favicon32} alt="" width={16} height={16} />
                <span className="text-xs text-fg">BUSTAR</span>
              </div>
              <figcaption className="text-2xs text-fg-body">탭 16px(다크)</figcaption>
            </figure>
            <figure className="m-0 flex flex-col items-center gap-1.5">
              <div
                data-theme="light"
                className="flex items-center gap-2 rounded-t-md bg-surface-3 px-3 py-2"
              >
                <img src={BRAND_PUBLIC_FILES.favicon32} alt="" width={16} height={16} />
                <span className="text-xs text-fg">BUSTAR</span>
              </div>
              <figcaption className="text-2xs text-fg-body">탭 16px(라이트)</figcaption>
            </figure>
            <figure className="m-0 flex flex-col items-center gap-1.5">
              <img src={BRAND_PUBLIC_FILES.favicon48} alt="" width={48} height={48} />
              <figcaption className="text-2xs text-fg-body">favicon 48</figcaption>
            </figure>
            <figure className="m-0 flex flex-col items-center gap-1.5">
              <img
                src={BRAND_PUBLIC_FILES.appleTouchIcon}
                alt="홈 화면 아이콘 180"
                width={90}
                height={90}
                className="rounded-xl border border-line-strong"
              />
              <figcaption className="text-2xs text-fg-body">apple-touch 180</figcaption>
            </figure>
            <figure className="m-0 flex flex-col items-center gap-1.5">
              <img
                src={BRAND_PUBLIC_FILES.icon512}
                alt="앱 아이콘 512"
                width={96}
                height={96}
                className="rounded-full border border-line-strong"
              />
              <figcaption className="text-2xs text-fg-body">icon 512 · maskable 원</figcaption>
            </figure>
          </Row>
          <figure className="m-0 flex max-w-xl flex-col gap-1.5">
            <img
              src={BRAND_PUBLIC_FILES.ogImage}
              alt="공유 미리보기 그림 — 어두운 바탕 가운데 BUSTAR 로고"
              width={600}
              height={315}
              className="h-auto w-full rounded-md border border-line"
            />
            <figcaption className="text-2xs text-fg-body">og-image.png 1200 × 630</figcaption>
          </figure>
        </div>
      </Demo>
    </Section>
  );
}
