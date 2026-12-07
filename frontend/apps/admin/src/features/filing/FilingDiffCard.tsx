import {
  Button,
  Card,
  CardHeader,
  DiffBlock,
  DiffLine,
  DiffMark,
  DiffSection,
  formatPercent,
  Skeleton,
} from "@bustar/ui";
import type { ReactNode } from "react";
import { useState } from "react";
import { useFilingDiff } from "../../api/queries/agent";
import type { Event, FilingDiffChange, FilingDiffSection, Rate } from "../../api/types";
import { LoadError, thresholdText } from "../score/view";

/*
 * 정정 diff(S3, T09) — docs/api.md §6.6. 두 판의 기재 사항 줄(changes)과 목차별 문단(sections[].lines)을 서버가 비교한다.
 * 덱 04①: v1 발행인(SPC) 원안 → v2 STAR 초안 = "판매율 가정 95% → 85%(근거: 전년 동급 행사 판매율) + 37.5% 미만 원금 손실 문구 추가".
 * 숫자는 서버 값(85% · 37.5% · 65.3% = 저장된 구조 설계 채점 기록, 95% = 발행인(SPC) 원안). 화면은 비교 · 계산하지 않는다.
 */

const sourceFrom: Record<string, string> = {
  scoreRun: "구조 설계 확정 채점 기록",
  facts: "신고서 기재 사항",
  issuer: "발행인(SPC) 원안 값",
};

/** 줄 글 안의 값(서버 Rate)을 찾아 굵게 — 못 찾으면 글 그대로 */
function marked(text: string, value: Rate | null): ReactNode {
  if (!value) return text;
  const needle = formatPercent(value.pct);
  const at = text.indexOf(needle);
  if (at < 0) return text;
  return (
    <>
      {text.slice(0, at)}
      <DiffMark>{needle}</DiffMark>
      {text.slice(at + needle.length)}
    </>
  );
}

function ChangeLines({ c }: { c: FilingDiffChange }) {
  const note = c.source
    ? `근거: ${c.source.label} · ${sourceFrom[c.source.from] ?? c.source.from}`
    : undefined;
  return (
    <>
      {c.before !== null && (c.op === "changed" || c.op === "removed") && (
        <DiffLine kind="remove">{marked(c.before, c.beforeValue)}</DiffLine>
      )}
      {c.after !== null && (c.op === "changed" || c.op === "added") && (
        <DiffLine kind="add" {...(note ? { note } : {})}>
          {marked(c.after, c.afterValue)}
        </DiffLine>
      )}
    </>
  );
}

/** 문단 비교 — 바뀐 문단은 그대로, 같은 문단은 "같은 문단 N개" 한 줄로 접는다 */
function SectionLines({ s }: { s: FilingDiffSection }) {
  const out: ReactNode[] = [];
  let same = 0;
  const flush = (k: string) => {
    if (same > 0) {
      out.push(
        <DiffLine key={`same-${k}`} kind="same">
          <span className="font-sans text-fg-muted">… 같은 문단 {same}개</span>
        </DiffLine>,
      );
      same = 0;
    }
  };
  s.lines.forEach((l, i) => {
    if (l.op === "same") {
      same += 1;
      return;
    }
    flush(String(i));
    out.push(
      // biome-ignore lint/suspicious/noArrayIndexKey: 서버가 준 문단 순서 그대로 — 같은 글이 두 번 나올 수 있다
      <DiffLine key={`${l.op}-${i}`} kind={l.op}>
        {l.text}
      </DiffLine>,
    );
  });
  flush("end");
  return <>{out}</>;
}

function statusMeta(s: FilingDiffSection): ReactNode {
  const b = s.statusBefore?.label;
  const a = s.statusAfter?.label;
  if (!b && !a) return null;
  if (b === a) return <span>{a}</span>;
  return (
    <span>
      {b ?? "없음"} → {a ?? "없음"}
    </span>
  );
}

export function FilingDiffCard({ event, latest }: { event: Event; latest: number }) {
  // 기본은 첫 판 → 마지막 판(시드 종목은 v1 발행인(SPC) 원안 → 정정 전부: 95→85 · 37.5% 문구 · 이해상충). 판 사이 비교는 단추로
  const pairs: [number, number][] = [[1, latest]];
  if (latest >= 3) for (let v = 2; v <= latest; v++) pairs.push([v - 1, v]);
  const [pick, setPick] = useState<[number, number] | null>(null);
  const [from, to] = pick ?? [1, latest];
  const diff = useFilingDiff(event, from, to);
  const d = diff.data;
  const changedSections = d?.sections.filter((s) => s.changed) ?? [];
  const sectionTitle = (key: string) => d?.sections.find((s) => s.key === key);

  return (
    <Card padding="lg">
      <CardHeader
        eyebrow="ENGINE 2 · 정정"
        title="정정 diff"
        level={2}
        meta="서버가 두 판을 비교합니다 · 규칙 문장 · AI 아님"
      />
      <fieldset className="m-0 mb-3 flex flex-wrap items-center gap-1.5 border-0 p-0">
        <legend className="float-left mr-1 text-xs text-fg-muted">비교할 판</legend>
        {pairs.map(([f, t]) => {
          const on = f === from && t === to;
          return (
            <Button
              key={`${f}-${t}`}
              size="sm"
              variant={on ? "secondary" : "ghost"}
              aria-pressed={on}
              onClick={() => setPick([f, t])}
            >
              v{f} → v{t}
            </Button>
          );
        })}
      </fieldset>
      {diff.isPending ? (
        <Skeleton className="h-40" />
      ) : diff.isError || !d ? (
        <LoadError what="정정 diff" error={diff.error} retry={() => diff.refetch()} />
      ) : (
        <div className="flex flex-col gap-3">
          <DiffBlock
            from={d.from.version}
            to={d.to.version}
            fromLabel={d.from.kindLabel}
            toLabel={d.to.kindLabel}
            counts={{
              changed: d.summary.changed,
              added: d.summary.added,
              removed: d.summary.removed,
            }}
            meta={`필수 점검 실패 ${d.from.summary.failedChecks ?? "—"} → ${d.to.summary.failedChecks ?? "—"}`}
            emptyText="두 판의 기재 사항이 같습니다."
          >
            {d.changes.length > 0 && (
              <>
                <DiffSection title="기재 사항(정정 대상)" />
                {d.changes.map((c) => (
                  <div key={`${c.key}-${c.op}`}>
                    <div className="px-3 pt-1 font-sans text-2xs font-semibold text-fg-muted">
                      {sectionTitle(c.section)?.no !== undefined &&
                        `${sectionTitle(c.section)?.no}. `}
                      {c.label}
                    </div>
                    <ChangeLines c={c} />
                  </div>
                ))}
              </>
            )}
          </DiffBlock>
          <p className="m-0 text-xs text-fg-muted">
            근거 값(구조 설계 확정 채점 기록): 기본 판매율{" "}
            {formatPercent(d.basis.baseSellThrough.pct)} · 전년 동급 행사 판매율{" "}
            {formatPercent(d.basis.prevYearSellThrough.pct)} · 손익분기{" "}
            {thresholdText(d.basis.breakEven)} · 원금 손실 시작{" "}
            {thresholdText(d.basis.lossStart, " 미만")}
          </p>
          {changedSections.length > 0 && (
            <details className="rounded-md border border-line">
              <summary className="flex min-h-11 cursor-pointer flex-wrap items-center gap-x-2 px-3 text-sm font-semibold text-fg">
                목차별 문단 비교 — 바뀐 항목 {d.summary.sectionsChanged}개
                <span className="text-xs font-normal text-fg-muted">
                  문단은 판마다 STAR Agent 가 다시 써서 대부분 바뀐 것으로 나옵니다 — 정정 내용은 위
                  기재 사항 줄입니다
                </span>
              </summary>
              <DiffBlock
                className="rounded-none border-0 border-t"
                title={`v${d.from.version} → v${d.to.version} 문단`}
              >
                {changedSections.map((s) => (
                  <div key={s.key}>
                    <DiffSection no={s.no} title={s.title} meta={statusMeta(s)} />
                    <SectionLines s={s} />
                  </div>
                ))}
              </DiffBlock>
            </details>
          )}
        </div>
      )}
    </Card>
  );
}
