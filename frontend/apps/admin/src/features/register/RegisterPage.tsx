import {
  Alert,
  AppHeader,
  Button,
  ButtonLink,
  Card,
  CardHeader,
  EmptyState,
  Field,
  FlagBadge,
  Input,
  Select,
  Skeleton,
  Textarea,
} from "@bustar/ui";
import { ArrowRight, Copy, FilePlus2, RotateCcw, Save } from "lucide-react";
import { type FormEvent, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { ApiError, errorMessage } from "../../api/client";
import { useCreateEvent, useUpdateInput } from "../../api/queries/events";
import type { CreateEventRequest, Event, EventScene } from "../../api/types";
import { canDo, roleCan } from "../../lib/permissions";
import { roleLabelOf } from "../../lib/roles";
import { useConsole } from "../../stores/console";
import { useSession } from "../../stores/session";
import { useToasts } from "../../stores/toast";
import { FestivalStructureCard } from "../festival/FestivalStructureCard";
import { StatusBadge } from "../score/view";
import { ConsolePage } from "../shell/ConsoleShell";
import { EventPicker, useCurrentEvent } from "../shell/currentEvent";
import {
  changedCount,
  emptyDraft,
  FESTIVAL_LABELS,
  type FormKey,
  fieldKeyOf,
  fromDraft,
  type InputDraft,
  sceneOptions,
  toDraft,
} from "./fields";
import { type FieldErrors, InputForm, inputFieldId } from "./InputForm";

/** 422 의 칸 오류를 폼 칸 이름으로 모은다 */
function serverFieldErrors(error: unknown): FieldErrors {
  const out: FieldErrors = {};
  if (error instanceof ApiError) {
    for (const f of error.fieldErrors) out[fieldKeyOf(f.field)] = f.message;
    if (error.code === "DUPLICATE") out.code = error.message;
  }
  return out;
}

/** 오류가 난 첫 칸으로 초점을 옮긴다(오류 문장이 그 칸에 이어져 있다) */
function focusFirst(errors: FieldErrors, order: string[]) {
  const first = order.find((k) => errors[k]);
  if (!first) return;
  requestAnimationFrame(() => {
    const el = document.getElementById(first.startsWith("m-") ? first : inputFieldId(first));
    el?.focus();
  });
}

/* ---------- 입력 수정(S1): PUT /events/{id}/input ---------- */

function MetaSummary({ event }: { event: Event }) {
  const rows: [string, string][] = [
    ["종목 코드", event.code],
    ["장면", event.scene],
    ["장소", event.venueName],
    ["행사 기간", [event.startsOn, event.endsOn].filter(Boolean).join(" ~ ") || "—"],
    ["청산 예정", event.liquidationOn ?? "—"],
    ["입력 버전", `v${event.inputVersion}`],
  ];
  return (
    <Card padding="lg" className="col-span-12">
      <CardHeader title={event.name} meta={<FlagBadge kind="virtual" />} level={2} />
      <p className="m-0 mb-4 text-sm text-fg-body">{event.summary}</p>
      <dl className="m-0 grid grid-cols-6 gap-4 text-sm">
        {rows.map(([k, v]) => (
          <div key={k}>
            <dt className="text-xs text-fg-muted">{k}</dt>
            <dd className="m-0 font-semibold text-fg">{v}</dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}

function EditInput({ event }: { event: Event }) {
  const role = useSession((s) => s.user?.role);
  const user = useSession((s) => s.user);
  const update = useUpdateInput(event.id);
  const base = event.input ? toDraft(event.input) : emptyDraft();
  const [draft, setDraft] = useState<InputDraft>(base);
  const [localErrors, setLocalErrors] = useState<FieldErrors>({});
  const [saved, setSaved] = useState(false);
  const allowed = canDo(event, role, "update_input");
  const errors = { ...serverFieldErrors(update.error), ...localErrors };
  const dirty = changedCount(draft, base);

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    setSaved(false);
    const parsed = fromDraft(draft);
    setLocalErrors(parsed.errors);
    if (!parsed.input) {
      focusFirst(parsed.errors, Object.keys(base));
      return;
    }
    // v7 축제 종목: 폼에 없는 input.festival(덱 11장 가정값)을 받은 그대로 함께 보낸다(빠뜨리면 축제 모델이 사라진다)
    const body = event.input?.festival
      ? { ...parsed.input, festival: event.input.festival }
      : parsed.input;
    update.mutate(body, {
      onSuccess: () => setSaved(true),
      onError: (err) => focusFirst(serverFieldErrors(err), Object.keys(base)),
    });
  };

  return (
    <form onSubmit={onSubmit} noValidate className="grid grid-cols-12 gap-5">
      <MetaSummary event={event} />
      {event.festival && <FestivalStructureCard event={event} />}
      {!roleCan(role, "update_input") ? (
        <Alert variant="info" title="보기 전용" className="col-span-12">
          <p>
            {user ? roleLabelOf(user.role, user.roleLabel) : ""} 계정은 입력을 볼 수만 있습니다.
            입력 수정은 발행인(SPC) · 플랫폼 운영자가 합니다.
          </p>
        </Alert>
      ) : (
        !allowed && (
          <Alert variant="info" title="지금은 입력을 고칠 수 없습니다" className="col-span-12">
            <p>
              지금 상태({event.status.label})에서는 입력을 고칠 수 없습니다. 입력 수정은 등록 · 채점
              · 구조 설계 상태에서만 됩니다.
            </p>
          </Alert>
        )
      )}
      {saved && (
        <Alert
          variant="success"
          title="입력을 저장했습니다"
          className="col-span-12"
          live
          action={
            <ButtonLink href="/issue/score" variant="primary" size="sm" iconEnd={<ArrowRight />}>
              ① 채점하러 가기
            </ButtonLink>
          }
        >
          <p>
            상태가 {update.data?.status.label ?? event.status.label}(으)로 바뀌고 입력 v
            {update.data?.inputVersion ?? event.inputVersion} 이 되었습니다. 이전 점수는 지난 값으로
            표시되니 다시 채점하세요.
          </p>
        </Alert>
      )}
      <InputForm
        draft={draft}
        errors={errors}
        labels={event.festival ? FESTIVAL_LABELS : undefined}
        disabled={!allowed}
        onChange={(k, v) => {
          setSaved(false);
          setDraft((d) => ({ ...d, [k]: v }));
        }}
      />
      {allowed && (
        <div className="sticky bottom-0 z-(--bx-z-sticky) col-span-12 flex flex-wrap items-center justify-between gap-3 border-t border-line bg-bg py-3">
          <p className="m-0 text-xs text-fg-body">
            {dirty > 0 ? `저장하지 않은 변경 ${dirty}칸 · ` : ""}저장하면 상태가 등록으로 돌아가고
            입력 버전이 오릅니다 — 다시 채점합니다.
          </p>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="secondary"
              iconStart={<RotateCcw />}
              disabled={dirty === 0 || update.isPending}
              onClick={() => {
                setDraft(base);
                setLocalErrors({});
                update.reset();
              }}
            >
              되돌리기
            </Button>
            <Button
              type="submit"
              iconStart={<Save />}
              loading={update.isPending}
              disabled={dirty === 0}
            >
              입력 저장
            </Button>
          </div>
          {update.isError &&
            !(update.error instanceof ApiError && update.error.fieldErrors.length) && (
              <Alert variant="danger" title="저장하지 못했습니다" live className="w-full">
                <p>{errorMessage(update.error)}</p>
              </Alert>
            )}
        </div>
      )}
    </form>
  );
}

/* ---------- 새 행사 등록(S1): POST /events ---------- */

interface MetaDraft {
  code: string;
  name: string;
  scene: EventScene;
  venueName: string;
  startsOn: string;
  endsOn: string;
  liquidationOn: string;
  summary: string;
}

const metaOrder = [
  "code",
  "name",
  "scene",
  "venueName",
  "startsOn",
  "endsOn",
  "liquidationOn",
  "summary",
] as const;
const metaId = (k: string) => `m-${k}`;

function NewEvent({ template }: { template: Event | undefined }) {
  const navigate = useNavigate();
  const create = useCreateEvent();
  const selectEvent = useConsole((s) => s.selectEvent);
  const show = useToasts((s) => s.show);
  const [meta, setMeta] = useState<MetaDraft>({
    code: "",
    name: "",
    scene: "FESTIVAL",
    venueName: "",
    startsOn: "",
    endsOn: "",
    liquidationOn: "",
    summary: "",
  });
  const [draft, setDraft] = useState<InputDraft>(emptyDraft());
  const [localErrors, setLocalErrors] = useState<FieldErrors>({});
  // 서버 오류도 onError 에서 칸 이름으로 옮겨 localErrors 에 둔다(메타 칸은 "m-" 이 붙는다)
  const errors = localErrors;
  const order = [...metaOrder.map(metaId), ...Object.keys(draft)];

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const parsed = fromDraft(draft);
    const next: FieldErrors = { ...parsed.errors };
    if (!meta.code.trim()) next[metaId("code")] = "종목 코드를 적어 주세요.";
    if (!meta.name.trim()) next[metaId("name")] = "행사 이름을 적어 주세요.";
    setLocalErrors(next);
    if (!parsed.input || Object.keys(next).length > 0) {
      focusFirst(next, order);
      return;
    }
    const body: CreateEventRequest = {
      code: meta.code.trim(),
      name: meta.name.trim(),
      scene: meta.scene,
      venueName: meta.venueName.trim(),
      summary: meta.summary.trim(),
      // 날짜 칸은 생략 가능(§4.5) — 비었으면 보내지 않는다
      ...(meta.startsOn ? { startsOn: meta.startsOn } : {}),
      ...(meta.endsOn ? { endsOn: meta.endsOn } : {}),
      ...(meta.liquidationOn ? { liquidationOn: meta.liquidationOn } : {}),
      input: parsed.input,
    };
    create.mutate(body, {
      onSuccess: (ev) => {
        selectEvent(ev.id);
        show(`${ev.code} 을(를) 등록했습니다 — 채점하세요.`, "success");
        navigate("/issue/score");
      },
      onError: (err) => {
        const se = serverFieldErrors(err);
        const mapped: FieldErrors = {};
        for (const [k, v] of Object.entries(se)) {
          mapped[(metaOrder as readonly string[]).includes(k) ? metaId(k) : k] = v;
        }
        setLocalErrors(mapped);
        focusFirst(mapped, order);
      },
    });
  };

  const setM = (k: keyof MetaDraft, v: string) => setMeta((m) => ({ ...m, [k]: v }));
  const errProp = (k: keyof MetaDraft) => {
    const msg = errors[metaId(k)];
    return msg ? { error: msg } : {};
  };

  return (
    <form onSubmit={onSubmit} noValidate className="grid grid-cols-12 gap-5">
      <Card padding="lg" className="col-span-12">
        <CardHeader
          title="행사 정보"
          meta={<FlagBadge kind="virtual" />}
          level={2}
          action={
            template?.input && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                iconStart={<Copy />}
                onClick={() => template.input && setDraft(toDraft(template.input))}
              >
                {template.code} 입력값 불러오기
              </Button>
            )
          }
        />
        <div className="grid grid-cols-3 gap-4">
          <Field
            label="종목 코드"
            required
            id={metaId("code")}
            hint="영문 대문자 · 숫자 · 하이픈 2~32자(예: BRF-28)"
            {...errProp("code")}
          >
            <Input
              value={meta.code}
              onChange={(e) => setM("code", e.currentTarget.value.toUpperCase())}
            />
          </Field>
          <Field label="행사 이름" required id={metaId("name")} {...errProp("name")}>
            <Input value={meta.name} onChange={(e) => setM("name", e.currentTarget.value)} />
          </Field>
          <Field label="장면" id={metaId("scene")} {...errProp("scene")}>
            <Select
              value={meta.scene}
              onChange={(e) => {
                const v = sceneOptions.find((o) => o.value === e.currentTarget.value);
                if (v) setM("scene", v.value);
              }}
            >
              {sceneOptions.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="장소 이름" id={metaId("venueName")} {...errProp("venueName")}>
            <Input
              value={meta.venueName}
              onChange={(e) => setM("venueName", e.currentTarget.value)}
            />
          </Field>
          <Field label="시작일" id={metaId("startsOn")} hint="생략 가능" {...errProp("startsOn")}>
            <Input
              type="date"
              value={meta.startsOn}
              onChange={(e) => setM("startsOn", e.currentTarget.value)}
            />
          </Field>
          <Field label="종료일" id={metaId("endsOn")} hint="생략 가능" {...errProp("endsOn")}>
            <Input
              type="date"
              value={meta.endsOn}
              onChange={(e) => setM("endsOn", e.currentTarget.value)}
            />
          </Field>
          <Field
            label="청산 예정일"
            id={metaId("liquidationOn")}
            hint="생략 가능"
            {...errProp("liquidationOn")}
          >
            <Input
              type="date"
              value={meta.liquidationOn}
              onChange={(e) => setM("liquidationOn", e.currentTarget.value)}
            />
          </Field>
          <Field label="소개" id={metaId("summary")} className="col-span-2" {...errProp("summary")}>
            <Textarea
              rows={2}
              value={meta.summary}
              onChange={(e) => setM("summary", e.currentTarget.value)}
            />
          </Field>
        </div>
      </Card>
      <InputForm
        draft={draft}
        errors={errors}
        onChange={(k: FormKey, v) => setDraft((d) => ({ ...d, [k]: v }))}
      />
      <div className="sticky bottom-0 z-(--bx-z-sticky) col-span-12 flex flex-wrap items-center justify-between gap-3 border-t border-line bg-bg py-3">
        <p className="m-0 text-xs text-fg-body">
          등록하면 상태가 등록이 되고, ① STAR Score 에서 저장된 입력으로 채점합니다.
        </p>
        <Button type="submit" iconStart={<FilePlus2 />} loading={create.isPending}>
          행사 등록
        </Button>
        {create.isError &&
          !(
            create.error instanceof ApiError &&
            (create.error.fieldErrors.length || create.error.code === "DUPLICATE")
          ) && (
            <Alert variant="danger" title="등록하지 못했습니다" live className="w-full">
              <p>{errorMessage(create.error)}</p>
            </Alert>
          )}
      </div>
    </form>
  );
}

/** 발행 콘솔 · 행사 등록(S1) — 지금 종목의 입력 수정 · 새 행사 등록(docs/api.md §4.5 · §4.7) */
export function RegisterPage() {
  const { pathname } = useLocation();
  const isNew = pathname.endsWith("/new");
  const role = useSession((s) => s.user?.role);
  const { list, detail, event } = useCurrentEvent();
  const empty = list.isSuccess && list.data.items.length === 0;
  const canCreate = roleCan(role, "update_input"); // 등록은 발행사 · 운영자(§4.5) — 입력 수정과 같은 역할

  return (
    <ConsolePage
      header={
        <AppHeader
          variant="console"
          title={isNew ? "새 행사 등록" : "행사 등록"}
          subtitle={
            isNew ? (
              "행사 정보와 채점 입력을 넣으면 백엔드가 채점합니다"
            ) : event ? (
              <span className="inline-flex items-center gap-2">
                {event.code} · {event.name} <StatusBadge status={event.status} />
              </span>
            ) : undefined
          }
          actions={
            <>
              {!isNew && <EventPicker />}
              {isNew ? (
                <ButtonLink href="/issue/register" size="sm" className="shrink-0 whitespace-nowrap">
                  입력 수정으로
                </ButtonLink>
              ) : (
                canCreate && (
                  <ButtonLink
                    href="/issue/register/new"
                    size="sm"
                    iconStart={<FilePlus2 />}
                    className="shrink-0 whitespace-nowrap"
                  >
                    새 행사 등록
                  </ButtonLink>
                )
              )}
            </>
          }
        />
      }
    >
      {isNew ? (
        canCreate ? (
          <NewEvent template={event} />
        ) : (
          <Alert variant="info" title="행사 등록은 발행인(SPC) · 플랫폼 운영자가 합니다">
            <p>이 계정은 종목을 볼 수만 있습니다.</p>
          </Alert>
        )
      ) : list.isError ? (
        <Alert variant="danger" title="종목 목록을 불러오지 못했습니다">
          <p>{errorMessage(list.error)}</p>
        </Alert>
      ) : empty ? (
        <EmptyState
          icon={<FilePlus2 />}
          title="등록한 행사가 없습니다"
          description="새 행사를 등록하면 여기에서 입력을 고칠 수 있습니다."
          {...(canCreate
            ? { action: <ButtonLink href="/issue/register/new">새 행사 등록</ButtonLink> }
            : {})}
        />
      ) : detail.isError ? (
        <Alert variant="danger" title="종목을 불러오지 못했습니다">
          <p>{errorMessage(detail.error)}</p>
        </Alert>
      ) : !event ? (
        <div aria-hidden className="flex flex-col gap-5">
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-64 w-full" />
          <span className="sr-only" role="status">
            종목을 불러오는 중
          </span>
        </div>
      ) : (
        // 입력 버전이 바뀌어도(저장 뒤) 저장 결과 안내를 남기려고 종목 id 로만 새로 그린다
        <EditInput key={event.id} event={event} />
      )}
    </ConsolePage>
  );
}
