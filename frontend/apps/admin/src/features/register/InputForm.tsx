import { Card, CardHeader, Checkbox, Field, formatWon, Input, Select } from "@bustar/ui";
import { type FieldDef, type FormKey, fieldGroups, type InputDraft } from "./fields";

export type FieldErrors = Partial<Record<string, string>>;

export const inputFieldId = (key: string) => `f-${key}`;

/** 금액 칸 아래 읽기 도움(적은 값을 "7.5억 원"으로 — 계산이 아니라 표기) */
function wonHint(text: string): string | undefined {
  const n = Number(text.replace(/[,\s]/g, ""));
  if (!text.trim() || !Number.isFinite(n) || n < 10_000) return undefined;
  return `= ${formatWon(n)}`;
}

function ValueField({
  def,
  value,
  error,
  disabled,
  onChange,
}: {
  def: FieldDef;
  value: string;
  error: string | undefined;
  disabled: boolean;
  onChange: (v: string) => void;
}) {
  const hint = [def.kind === "won" ? wonHint(value) : undefined, def.hint]
    .filter(Boolean)
    .join(" · ");
  if (def.kind === "enum") {
    return (
      <Field label={def.label} id={inputFieldId(def.key)} {...(error ? { error } : {})}>
        <Select value={value} disabled={disabled} onChange={(e) => onChange(e.currentTarget.value)}>
          {def.options?.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </Select>
      </Field>
    );
  }
  return (
    <Field
      label={def.label}
      id={inputFieldId(def.key)}
      {...(hint ? { hint } : {})}
      {...(error ? { error } : {})}
    >
      <Input
        inputMode={def.kind === "bp" ? "decimal" : "numeric"}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.currentTarget.value)}
        {...(def.unit ? { suffix: def.unit } : {})}
      />
    </Field>
  );
}

/** 채점 입력 다섯 묶음(§4.1). 숫자 · 고르기 칸은 3단, 켜기 칸은 2단 */
export function InputForm({
  draft,
  errors,
  disabled = false,
  labels,
  onChange,
}: {
  draft: InputDraft;
  errors: FieldErrors;
  disabled?: boolean;
  /** 칸 이름 바꿔 달기(축제 종목 — FESTIVAL_LABELS). 값 · 키는 그대로 */
  labels?: Partial<Record<FormKey, string>> | undefined;
  onChange: (key: FormKey, value: string | boolean) => void;
}) {
  const relabel = (f: FieldDef): FieldDef =>
    labels?.[f.key] ? { ...f, label: labels[f.key] ?? f.label } : f;
  return (
    <>
      {fieldGroups.map((g) => {
        const values = g.fields.filter((f) => f.kind !== "bool").map(relabel);
        const flags = g.fields.filter((f) => f.kind === "bool").map(relabel);
        return (
          <Card key={g.title} padding="lg" className="col-span-12">
            <CardHeader title={g.title} level={2} />
            {values.length > 0 && (
              <div className="grid grid-cols-3 gap-4">
                {values.map((f) => (
                  <ValueField
                    key={f.key}
                    def={f}
                    value={String(draft[f.key])}
                    error={errors[f.key]}
                    disabled={disabled}
                    onChange={(v) => onChange(f.key, v)}
                  />
                ))}
              </div>
            )}
            {flags.length > 0 && (
              <div
                className={
                  values.length > 0 ? "mt-4 grid grid-cols-2 gap-x-6" : "grid grid-cols-2 gap-x-6"
                }
              >
                {flags.map((f) => (
                  <Checkbox
                    key={f.key}
                    id={inputFieldId(f.key)}
                    checked={Boolean(draft[f.key])}
                    disabled={disabled}
                    onCheckedChange={(v) => onChange(f.key, v)}
                    label={f.label}
                    // 켜기 칸의 서버 오류는 설명 줄로(칸과 aria-describedby 로 이어진다)
                    {...(errors[f.key] ? { description: `오류: ${errors[f.key]}` } : {})}
                  />
                ))}
              </div>
            )}
          </Card>
        );
      })}
    </>
  );
}
