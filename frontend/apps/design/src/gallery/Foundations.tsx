import { Card, cx } from "@bustar/ui";
import { useEffect, useState } from "react";
import { pairRatio, readVar } from "./contrast";
import { Section } from "./Demo";

const principles = [
  {
    t: "위험은 수익보다 먼저, 같은 크기로",
    yes: "원금 비보장 · 손실 시작 판매율을 수익 숫자와 같은 컴포넌트 · 같은 크기로 나란히",
    no: "수익률만 크게, 고지는 10px 회색으로 바닥에",
  },
  {
    t: "숫자가 주인공, 장식은 조연",
    yes: "고정폭 숫자, 단위는 한 단계 작게",
    no: "카운트업 · 폭죽 · 큰 초록 %",
  },
  {
    t: "색만으로 말하지 않는다",
    yes: "상태 = 색 + 아이콘 + 글자, 손익 = 부호 + 글자",
    no: "손익에 빨강 · 초록(국내는 빨강 = 상승)",
  },
  {
    t: "핑크는 행동과 지금 위치에만",
    yes: "화면당 채움 단추 하나, 현재 메뉴 · 초점선",
    no: "카드 · 섹션 바탕, 긴 본문, 흰 글자 on #fc2088",
  },
  {
    t: "가짜는 가짜로 보이게",
    yes: "가상 데이터 · 모의 연동 · AI 초안 · 사전 실행 표시, 무늬 자리 표시",
    no: "실제 행사 사진 · 로고 · 아티스트, 실제 연동처럼 보이는 문구",
  },
  {
    t: "AI 가 쓰고 사람이 승인한다",
    yes: "AI 초안 배지, 승인 전 · 후를 글자로",
    no: "AI 결과를 확정 사실과 같은 모양으로",
  },
  {
    t: "체인은 증거로 보인다",
    yes: "서명 · 탐색기 · devnet · 실패 사유",
    no: "실패를 토스트로만 띄우고 지우기",
  },
  {
    t: "단정하게",
    yes: "바탕 단계로 층, 1px 전체 테두리",
    no: "뿌연 그라데이션 · 왼쪽 굵은 테두리 카드 · 이모지 · 유리 효과",
  },
];

export function Principles() {
  return (
    <Section
      id="principles"
      title="원칙 요약"
      lead="design.md 2절. 판단이 갈리면 이 순서대로 앞의 것을 지킨다."
    >
      <ol className="m-0 grid list-none gap-3 p-0 md:grid-cols-2">
        {principles.map((p, i) => (
          <li key={p.t}>
            <Card className="h-full">
              <p className="m-0 text-sm font-bold text-fg">
                <span className="mr-2 tabular-nums text-accent-text">{i + 1}</span>
                {p.t}
              </p>
              <dl className="m-0 mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs">
                <dt className="font-bold text-fg">한다</dt>
                <dd className="m-0 text-fg-body">{p.yes}</dd>
                <dt className="font-bold text-fg">하지 않는다</dt>
                <dd className="m-0 text-fg-body">{p.no}</dd>
              </dl>
            </Card>
          </li>
        ))}
      </ol>
    </Section>
  );
}

const swatches: { group: string; items: { v: string; use: string }[] }[] = [
  {
    group: "중립",
    items: [
      { v: "--bx-bg", use: "화면 바탕" },
      { v: "--bx-surface", use: "카드" },
      { v: "--bx-surface-2", use: "카드 안 칸 · 입력" },
      { v: "--bx-surface-3", use: "트랙 · 눌림" },
      { v: "--bx-line", use: "구분선(장식)" },
      { v: "--bx-line-strong", use: "컨트롤 경계" },
      { v: "--bx-fg", use: "제목 · 숫자 · 고지" },
      { v: "--bx-fg-body", use: "본문" },
      { v: "--bx-fg-muted", use: "보조" },
      { v: "--bx-fg-disabled", use: "비활성만" },
    ],
  },
  {
    group: "포인트",
    items: [
      { v: "--bx-accent", use: "강조 · 초점 · 막대" },
      { v: "--bx-accent-fill", use: "채움 단추" },
      { v: "--bx-accent-fill-hover", use: "채움 눌림" },
      { v: "--bx-accent-text", use: "연한 바탕 위 글자" },
      { v: "--bx-accent-soft", use: "선택 바탕" },
    ],
  },
  {
    group: "의미",
    items: [
      { v: "--bx-success", use: "끝남 · 일치 · 성공" },
      { v: "--bx-warning", use: "확인 필요 · 대기" },
      { v: "--bx-danger", use: "누락 · 실패 · 원금 손실" },
    ],
  },
  {
    group: "손익 — 내 투자 전용(D-35)",
    items: [
      { v: "--bx-gain", use: "이익(+) 글자 · 부호와 함께" },
      { v: "--bx-loss", use: "손실(−) 글자 · 부호와 함께" },
    ],
  },
  {
    group: "3 Scenes · 솔라나",
    items: [
      { v: "--bx-scene-festival", use: "FESTIVAL 점 · 무늬" },
      { v: "--bx-scene-stage", use: "STAGE 점 · 무늬" },
      { v: "--bx-scene-popup", use: "POP-UP 점 · 무늬" },
      { v: "--bx-sol-purple", use: "체인 표식(점)" },
      { v: "--bx-sol-purple-text", use: "탐색기 링크" },
      { v: "--bx-sol-green", use: "체인 표식(점)" },
    ],
  },
];

const pairs: { f: string; b: string; need: number; use: string; under?: string }[] = [
  { f: "--bx-fg", b: "--bx-bg", need: 4.5, use: "제목 · 고지 / 바탕" },
  { f: "--bx-fg-body", b: "--bx-surface", need: 4.5, use: "본문 / 카드" },
  { f: "--bx-fg-muted", b: "--bx-surface-2", need: 4.5, use: "보조 / 카드 안 칸" },
  { f: "--bx-accent", b: "--bx-surface-2", need: 4.5, use: "점수 숫자 / 카드 안 칸" },
  { f: "--bx-on-accent", b: "--bx-accent-fill", need: 4.5, use: "주 단추 글자" },
  { f: "--bx-on-accent", b: "--bx-accent", need: 4.5, use: "(금지 예) 흰 글자 / accent" },
  { f: "--bx-accent-text", b: "--bx-accent-soft", need: 4.5, use: "accent 배지" },
  { f: "--bx-success", b: "--bx-success-soft", need: 4.5, use: "성공 배지" },
  { f: "--bx-warning", b: "--bx-warning-soft", need: 4.5, use: "경고 배지" },
  { f: "--bx-danger", b: "--bx-danger-soft", need: 4.5, use: "위험 배지" },
  { f: "--bx-danger", b: "--bx-surface-2", need: 4.5, use: "실패 사유 / 서명 칸" },
  { f: "--bx-sol-purple-text", b: "--bx-surface-2", need: 4.5, use: "탐색기 링크" },
  { f: "--bx-gain", b: "--bx-surface", need: 4.5, use: "이익 / 내 투자 카드" },
  { f: "--bx-gain", b: "--bx-surface-2", need: 4.5, use: "이익 / 카드 안 칸" },
  { f: "--bx-loss", b: "--bx-surface", need: 4.5, use: "손실 / 내 투자 카드" },
  { f: "--bx-loss", b: "--bx-surface-2", need: 4.5, use: "손실 / 카드 안 칸" },
  { f: "--bx-line-strong", b: "--bx-surface", need: 3, use: "입력 테두리 / 카드" },
  { f: "--bx-accent", b: "--bx-surface-3", need: 3, use: "막대 / 트랙" },
  { f: "--bx-accent-fill", b: "--bx-bg", need: 3, use: "알림 종 배지 / 머리말" },
  { f: "--bx-accent-text", b: "--bx-surface-2", need: 4.5, use: "자금 흐름 '지금' / 칸" },
  { f: "--bx-accent", b: "--bx-surface-2", need: 3, use: "지금 칸 · 역할 카드 고름 테두리" },
  { f: "--bx-warning", b: "--bx-surface-3", need: 3, use: "인출 막대 요청됨 빗금" },
  { f: "--bx-fg-disabled", b: "--bx-bg", need: 0, use: "비활성(기준 밖)" },
];

function useThemeTick() {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const mo = new MutationObserver(() => setTick((t) => t + 1));
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => mo.disconnect();
  }, []);
  return tick;
}

export function Tokens() {
  const tick = useThemeTick();
  const [values, setValues] = useState<Record<string, string>>({});
  const [ratios, setRatios] = useState<(number | null)[]>([]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: tick 은 테마가 바뀔 때 다시 읽으라는 신호
  useEffect(() => {
    const v: Record<string, string> = {};
    for (const g of swatches) for (const s of g.items) v[s.v] = readVar(s.v);
    setValues(v);
    setRatios(pairs.map((p) => pairRatio(p.f, p.b, p.under)));
  }, [tick]);
  return (
    <Section
      id="tokens"
      title="토큰"
      lead="값은 design.md 14절 「토큰 정본」이 원본이다. 아래 값과 대비는 지금 테마의 CSS 변수를 읽어 WCAG 식으로 다시 계산한 것이다."
    >
      <div id="tokens-color" className="flex scroll-mt-20 flex-col gap-6">
        {swatches.map((g) => (
          <div key={g.group}>
            <h3 className="m-0 mb-3 text-h3 font-bold text-fg">{g.group}</h3>
            <ul className="m-0 grid list-none grid-cols-2 gap-3 p-0 sm:grid-cols-3 lg:grid-cols-5">
              {g.items.map((s) => (
                <li key={s.v} className="overflow-hidden rounded-md border border-line bg-surface">
                  <div
                    aria-hidden
                    className="h-14 border-b border-line"
                    style={{ background: `var(${s.v})` }}
                  />
                  <div className="p-2.5">
                    <code className="block font-mono text-2xs text-fg">
                      {s.v.replace("--bx-", "")}
                    </code>
                    <span className="block font-mono text-2xs text-fg-muted">
                      {values[s.v] ?? ""}
                    </span>
                    <span className="mt-1 block text-xs text-fg-body">{s.use}</span>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <div id="tokens-contrast" className="scroll-mt-20">
        <h3 className="m-0 mb-3 text-h3 font-bold text-fg">대비(지금 테마)</h3>
        <div className="overflow-x-auto rounded-lg border border-line">
          <table className="w-full border-collapse text-sm">
            <caption className="sr-only">토큰 조합별 대비</caption>
            <thead className="border-b border-line-strong">
              <tr>
                <th scope="col" className="px-3 py-2 text-left text-2xs text-fg-muted">
                  견본
                </th>
                <th scope="col" className="px-3 py-2 text-left text-2xs text-fg-muted">
                  쓰임
                </th>
                <th scope="col" className="px-3 py-2 text-right text-2xs text-fg-muted">
                  대비
                </th>
                <th scope="col" className="px-3 py-2 text-right text-2xs text-fg-muted">
                  기준
                </th>
              </tr>
            </thead>
            <tbody>
              {pairs.map((p, i) => {
                const r = ratios[i];
                const ok = r != null && (p.need === 0 || r >= p.need);
                return (
                  <tr key={p.use} className="border-b border-line last:border-b-0">
                    <td className="px-3 py-2">
                      <span
                        className="inline-flex min-w-16 items-center justify-center rounded-sm px-2 py-1 text-sm font-bold"
                        style={{ color: `var(${p.f})`, background: `var(${p.b})` }}
                      >
                        가A1
                      </span>
                    </td>
                    <td className="px-3 py-2 text-fg-body">
                      {p.use}
                      <code className="ml-2 font-mono text-2xs text-fg-muted">
                        {p.f.replace("--bx-", "")} / {p.b.replace("--bx-", "")}
                      </code>
                    </td>
                    <td
                      className={cx(
                        "px-3 py-2 text-right font-bold tabular-nums",
                        ok ? "text-fg" : "text-danger",
                      )}
                    >
                      {r == null ? "—" : `${r.toFixed(2)}:1`} {p.need > 0 && (ok ? "통과" : "미달")}
                    </td>
                    <td className="px-3 py-2 text-right text-xs tabular-nums text-fg-muted">
                      {p.need === 0 ? "기준 밖" : `${p.need}:1`}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div id="tokens-type" className="scroll-mt-20">
        <h3 className="m-0 mb-3 text-h3 font-bold text-fg">글자</h3>
        <Card className="flex flex-col gap-3">
          {[
            [
              "text-hero",
              "56 · 1",
              "72",
              "text-hero font-bold tabular-nums tracking-tight text-accent",
            ],
            [
              "text-display",
              "40 · 1.1",
              "81.4%",
              "text-display font-bold tabular-nums tracking-tight text-fg",
            ],
            [
              "text-h1",
              "28 · 1.3",
              "광안리 썸머 웨이브 페스티벌 2027",
              "text-h1 font-bold tracking-tight text-fg",
            ],
            ["text-h2", "22 · 1.35", "손익분기 65.3%", "text-h2 font-bold tabular-nums text-fg"],
            ["text-h3", "18 · 1.45", "증권신고서 초안", "text-h3 font-bold text-fg"],
            [
              "text-md",
              "16 · 1.6",
              "투자계약증권은 원금이 보장되지 않습니다. (앱 본문)",
              "text-md text-fg-body",
            ],
            [
              "text-sm",
              "14 · 1.55",
              "공동사업의 내용 · 수익 배분 순서 (백오피스 본문)",
              "text-sm text-fg-body",
            ],
            ["text-xs", "13 · 1.5", "화면 예시 · 가상 데이터 · 모의 연동", "text-xs text-fg-muted"],
            [
              "text-2xs",
              "12 · 1.4",
              "작성완료 · 표 머리 · 최소 크기",
              "text-2xs font-bold text-fg-muted",
            ],
          ].map(([name, size, sample, cls]) => (
            <div
              key={name}
              className="grid items-baseline gap-1 border-b border-line pb-3 last:border-b-0 sm:grid-cols-[9rem_6rem_1fr]"
            >
              <code className="font-mono text-xs text-fg">{name}</code>
              <span className="text-xs tabular-nums text-fg-muted">{size}</span>
              <span className={cls}>{sample}</span>
            </div>
          ))}
          <p className="m-0 text-xs text-fg-muted">
            Pretendard Variable(자체 서빙, SIL OFL 1.1) · 숫자는 tabular-nums · 서명 · 주소 · diff
            만 <code className="font-mono text-fg">모노 5Kx4…a9fQ</code>
          </p>
        </Card>
      </div>

      <div id="tokens-space" className="scroll-mt-20">
        <h3 className="m-0 mb-3 text-h3 font-bold text-fg">간격 · 반경 · 그림자</h3>
        <div className="grid gap-3 md:grid-cols-3">
          <Card>
            <p className="m-0 mb-2 text-xs font-bold text-fg-muted">간격(4px 한 칸)</p>
            {[1, 2, 3, 4, 6, 8, 12].map((n) => (
              <div key={n} className="flex items-center gap-3 py-0.5">
                <span className="w-10 text-right text-2xs tabular-nums text-fg-muted">
                  {n * 4}px
                </span>
                <span
                  aria-hidden
                  className="h-2 rounded-sm bg-accent"
                  style={{ width: `calc(var(--bx-space-unit) * ${n})` }}
                />
              </div>
            ))}
          </Card>
          <Card>
            <p className="m-0 mb-2 text-xs font-bold text-fg-muted">반경</p>
            <div className="flex flex-wrap gap-3">
              {(
                [
                  ["sm", "rounded-sm"],
                  ["md", "rounded-md"],
                  ["lg", "rounded-lg"],
                  ["xl", "rounded-xl"],
                  ["full", "rounded-full"],
                ] as const
              ).map(([r, cls]) => (
                <div key={r} className="flex flex-col items-center gap-1">
                  <span
                    aria-hidden
                    className={cx("size-12 border border-line-strong bg-surface-2", cls)}
                  />
                  <code className="font-mono text-2xs text-fg-muted">{r}</code>
                </div>
              ))}
            </div>
          </Card>
          <Card>
            <p className="m-0 mb-2 text-xs font-bold text-fg-muted">그림자는 떠 있는 층에만</p>
            <div className="rounded-md border border-line bg-surface-2 p-3 text-xs text-fg-body shadow-overlay">
              shadow-overlay — 확인 창 · 시트 · 토스트
            </div>
            <p className="m-0 mt-3 text-xs text-fg-body">
              카드는 그림자 대신 바탕 단계 bg → surface → surface-2.
            </p>
          </Card>
        </div>
      </div>
    </Section>
  );
}
