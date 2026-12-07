import {
  AdReviewItem,
  Alert,
  Button,
  Card,
  CardHeader,
  Field,
  FlagBadge,
  Input,
  Skeleton,
  Textarea,
  toAdClass,
} from "@bustar/ui";
import { Plus, ScanSearch } from "lucide-react";
import { type FormEvent, useState } from "react";
import { ApiError, errorMessage } from "../../api/client";
import { useCreatePromo, usePromos, useReviewPromos } from "../../api/queries/promos";
import type { Event, Promo } from "../../api/types";
import { canCallAgent, statusRank } from "../../lib/permissions";
import { useSession } from "../../stores/session";
import { AgentSourceBadges, agentMeta, isSeed } from "../agent/AgentSource";
import { LoadError } from "../score/view";

/*
 * ④ 홍보 문구 3분류(S4, T10) — docs/api.md §5.5. 행사 홍보 / 투자 광고(처리: 준법 심사) / 반려.
 * 분류 · 까닭 · 위험 고지 · 고쳐 쓸 예는 모두 서버 값(규칙 바닥 + STAR Agent). 화면은 다시 판정하지 않는다.
 * 사람이 ⑤ 승인으로 확정하기 전까지는 "AI 초안"(design.md 9). 투자 광고는 문구 바로 아래 위험 고지 상자.
 */

const categoryName: Record<string, string> = {
  event_promo: "행사 홍보",
  investment_ad: "투자 광고",
  rejected: "반려",
};

/**
 * 문구 한 줄 — @bustar/ui AdReviewItem. 분류 · 처리 · 까닭 · 찾은 표현 · 위험 고지 · 고쳐 쓴 예는 서버 값 그대로.
 * classifying: 이 문구를 지금 분류하는 중(분류 요청이 도는 동안 대상 문구만)
 */
function PromoRow({
  promo,
  approved,
  classifying,
}: {
  promo: Promo;
  approved: boolean;
  classifying: boolean;
}) {
  const r = promo.review;
  const kind = classifying ? "pending" : toAdClass(r?.category.code);
  if (!r || classifying) {
    return (
      <AdReviewItem code={promo.code} text={promo.text} kind={kind} quote format={promo.format} />
    );
  }
  const rules = categoryName[r.ruleCategory] ?? r.ruleCategory;
  // 데모 리셋 시드(fallbackReason seed)는 AI 를 부르지 않은 시작 상태 — "대체 응답" 경고로 보이지 않게
  const llm = r.llmCategory
    ? (categoryName[r.llmCategory] ?? r.llmCategory)
    : isSeed(r.agent)
      ? "없음(데모 시작 상태 · 규칙 분류)"
      : "대체 응답(규칙만)";
  return (
    <AdReviewItem
      code={promo.code}
      text={promo.text}
      kind={kind}
      quote
      format={promo.format}
      matched={r.matched}
      reason={
        <>
          {r.reason}
          <span className="mt-0.5 block">
            규칙 판단 {rules} · AI 판단 {llm}
            {r.matched.length > 0 && <> · 찾은 표현 {r.matched.join(" · ")}</>}
          </span>
        </>
      }
      riskNotice={r.requiredNotice || undefined}
      suggestion={r.suggestion || undefined}
      meta={
        approved ? (
          <span className="inline-flex items-center gap-1.5">
            {isSeed(r.agent) && <AgentSourceBadges agent={r.agent} />}
            <span className="text-2xs text-fg-muted">⑤ 승인으로 확정</span>
          </span>
        ) : (
          <AgentSourceBadges agent={r.agent} />
        )
      }
    />
  );
}

/**
 * 시연용 즉석 문구 — 백엔드가 미리 한 번 불러 캐시를 만들어 둔 글(api.md §5.5). 글자 하나까지 같아야 캐시로 나온다.
 * 채우기만 하고 보내지는 않는다(사람이 "더하고 분류하기"를 누른다).
 */
const SAMPLE_PROMO = {
  // BRF-27(덱 v7) 행사 홍보 문구 — [bustar-backend] 캐시를 미리 만들어 두지 않았으면 처음 한 번은 LLM 을 부른다
  text: "삼락 강변 이틀, 글로벌 스테이지에서 만나요 — 지금 예매하세요",
  format: "SNS 문구",
} as const;

function NewPromoForm({ eventId }: { eventId: string }) {
  const create = useCreatePromo(eventId);
  const [text, setText] = useState("");
  const [format, setFormat] = useState("");
  const fieldError = (name: string) =>
    create.error instanceof ApiError
      ? create.error.fieldErrors.find((f) => f.field === name)?.message
      : undefined;
  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const body = format.trim()
      ? { text: text.trim(), format: format.trim() }
      : { text: text.trim() };
    create.mutate(body, {
      onSuccess: () => {
        setText("");
        setFormat("");
      },
    });
  };
  const textError = fieldError("text");
  const formatError = fieldError("format");
  return (
    <form
      onSubmit={onSubmit}
      className="flex flex-col gap-3 rounded-md bg-surface-2 p-3"
      noValidate
    >
      <p className="m-0 text-sm font-semibold text-fg">즉석 문구 분류</p>
      <Field
        label="홍보 문구"
        required
        hint="1~200자. 더하면 바로 분류합니다(STAR Agent — 수 초 걸릴 수 있습니다)."
        {...(textError ? { error: textError } : {})}
      >
        <Textarea
          rows={2}
          maxLength={200}
          value={text}
          onChange={(e) => setText(e.currentTarget.value)}
        />
      </Field>
      <Field
        label="형식"
        hint="예: SNS 문구 · 배너 · 숏폼(비우면 즉석 문구)"
        {...(formatError ? { error: formatError } : {})}
      >
        <Input
          size="sm"
          maxLength={40}
          value={format}
          onChange={(e) => setFormat(e.currentTarget.value)}
        />
      </Field>
      {create.isError && !textError && !formatError && (
        <Alert variant="danger" title="문구를 분류하지 못했습니다" live>
          <p className="m-0">{errorMessage(create.error)}</p>
        </Alert>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="submit"
          variant="secondary"
          size="sm"
          iconStart={<Plus />}
          loading={create.isPending}
          disabled={!text.trim()}
        >
          더하고 분류하기
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={create.isPending}
          onClick={() => {
            setText(SAMPLE_PROMO.text);
            setFormat(SAMPLE_PROMO.format);
          }}
        >
          예시 문구 채우기
        </Button>
      </div>
    </form>
  );
}

export function AdClassifyCard({ event }: { event: Event }) {
  const role = useSession((s) => s.user?.role);
  const promos = usePromos(event.id);
  const review = useReviewPromos(event.id);
  const approved = statusRank(event.status.code) >= statusRank("approved");
  const open = event.status.code === "filing_draft" || event.status.code === "ad_review";
  const canWrite = canCallAgent(role) && open;
  const data = promos.data;
  const pending = data?.summary.pending ?? 0;
  const firstAgent = data?.items.find((p) => p.review)?.review?.agent;

  return (
    <Card padding="lg">
      <CardHeader
        eyebrow="ENGINE 2 · 광고"
        title="홍보 문구 분류"
        level={2}
        meta={
          approved
            ? "⑤ 승인으로 확정된 분류"
            : "규칙이 바닥을 정하고 STAR Agent 가 더 엄하게만 올립니다 · 사람이 ⑤ 에서 확정"
        }
        action={
          canWrite && data && data.items.length > 0 ? (
            <Button
              variant={pending > 0 ? "primary" : "ghost"}
              size="sm"
              iconStart={<ScanSearch />}
              loading={review.isPending}
              onClick={() =>
                review.mutate(pending > 0 ? {} : { codes: data.items.map((p) => p.code) })
              }
            >
              {pending > 0 ? `분류하기(미심사 ${pending}건)` : "다시 분류"}
            </Button>
          ) : undefined
        }
      />
      {promos.isPending ? (
        <Skeleton className="h-48" />
      ) : promos.isError || !data ? (
        <LoadError what="홍보 문구" error={promos.error} retry={() => promos.refetch()} />
      ) : (
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-2 text-xs text-fg-body">
            <span>
              전체 {data.summary.total} · 행사 홍보 {data.summary.eventPromo} · 투자 광고{" "}
              {data.summary.investmentAd} · 반려 {data.summary.rejected}
              {pending > 0 && <> · 미심사 {pending}</>}
            </span>
            {!approved && firstAgent && (
              <span className="text-fg-muted">· {agentMeta(firstAgent)}</span>
            )}
            {!approved && <FlagBadge kind="ai-draft" />}
          </div>
          {review.isPending && (
            <Alert variant="info" title="STAR Agent 가 문구를 분류하는 중입니다">
              <p role="status" className="m-0">
                규칙으로 바닥을 정하고 AI 판단을 더합니다(수 초 ~ 20초).
              </p>
            </Alert>
          )}
          {review.isError && (
            <Alert variant="danger" title="분류하지 못했습니다" live>
              <p className="m-0">{errorMessage(review.error)}</p>
            </Alert>
          )}
          {data.items.length === 0 ? (
            <p className="m-0 text-sm text-fg-muted">
              이 종목에는 홍보 문구가 없습니다. 아래에서 문구를 더하면 바로 분류합니다.
            </p>
          ) : (
            <ul aria-label="홍보 문구 분류 결과" className="m-0 list-none p-0">
              {data.items.map((p) => (
                <li key={p.code}>
                  <PromoRow
                    promo={p}
                    approved={approved}
                    classifying={
                      review.isPending &&
                      (review.variables?.codes
                        ? review.variables.codes.includes(p.code)
                        : !p.review)
                    }
                  />
                </li>
              ))}
            </ul>
          )}
          {pending > 0 && !canWrite && (
            <p className="m-0 text-xs text-fg-muted">
              분류는 발행인(SPC) · 플랫폼 운영자가 실행합니다.
            </p>
          )}
          {canWrite && <NewPromoForm eventId={event.id} />}
          <p className="m-0 text-xs text-fg-muted">
            반려 문구는 게시하지 않고, 투자 광고는 준법 심사와 위험 고지를 붙여 게시합니다(모의).
            승인 전에는 모든 문구가 분류되어 있어야 합니다.
          </p>
        </div>
      )}
    </Card>
  );
}
