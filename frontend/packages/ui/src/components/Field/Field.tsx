import { AlertCircle, ChevronDown } from "lucide-react";
import {
  createContext,
  forwardRef,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
  useContext,
  useId,
} from "react";
import { cx } from "../../utils/cx";

interface FieldContextValue {
  id: string;
  describedBy: string | undefined;
  invalid: boolean;
  required: boolean;
}

const FieldContext = createContext<FieldContextValue | null>(null);

export interface FieldProps {
  label: ReactNode;
  /** 입력 아래 도움말(단위 · 근거 · 예시) */
  hint?: ReactNode;
  /** 오류 문구 — 있으면 입력이 invalid 가 된다. "무엇이 · 어떻게" 로 쓴다 */
  error?: ReactNode;
  required?: boolean;
  /** 라벨 옆 보조 표시(예: <FlagBadge kind="ai-draft" />) */
  labelAside?: ReactNode;
  id?: string;
  className?: string;
  children: ReactNode;
}

/** 라벨 · 도움말 · 오류를 입력과 이어 준다(aria-describedby · aria-invalid) */
export function Field({
  label,
  hint,
  error,
  required = false,
  labelAside,
  id,
  className,
  children,
}: FieldProps) {
  const auto = useId();
  const fieldId = id ?? `bx-field-${auto}`;
  const hintId = hint ? `${fieldId}-hint` : undefined;
  const errorId = error ? `${fieldId}-error` : undefined;
  const describedBy = [errorId, hintId].filter(Boolean).join(" ") || undefined;
  return (
    <FieldContext.Provider value={{ id: fieldId, describedBy, invalid: Boolean(error), required }}>
      <div className={cx("flex flex-col gap-1.5", className)}>
        <div className="flex items-center justify-between gap-2">
          <label htmlFor={fieldId} className="text-sm font-semibold text-fg">
            {label}
            {required && (
              <span className="ml-1 text-accent-text">
                <span aria-hidden>*</span>
                <span className="sr-only">(필수)</span>
              </span>
            )}
          </label>
          {labelAside}
        </div>
        {children}
        {error && (
          <p id={errorId} className="m-0 flex items-start gap-1.5 text-xs font-medium text-danger">
            <AlertCircle aria-hidden className="mt-0.5 size-3.5 shrink-0" />
            <span>{error}</span>
          </p>
        )}
        {hint && (
          <p id={hintId} className="m-0 text-xs text-fg-muted">
            {hint}
          </p>
        )}
      </div>
    </FieldContext.Provider>
  );
}

function useFieldProps(props: {
  id?: string | undefined;
  "aria-describedby"?: string | undefined;
}) {
  const ctx = useContext(FieldContext);
  return {
    id: props.id ?? ctx?.id,
    "aria-describedby": props["aria-describedby"] ?? ctx?.describedBy,
    invalid: ctx?.invalid ?? false,
    required: ctx?.required ?? false,
  };
}

const control =
  "flex w-full items-center rounded-md border bg-surface-2 text-fg transition-colors duration-(--bx-dur-fast) has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-focus has-[:disabled]:cursor-not-allowed has-[:disabled]:border-line has-[:disabled]:text-fg-disabled";

export interface InputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "size" | "prefix"> {
  /** 앞 글자(예: ₩) */
  prefix?: ReactNode;
  /** 뒤 단위(예: 억 원 · % · 주) */
  suffix?: ReactNode;
  size?: "sm" | "md";
  invalid?: boolean;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { prefix, suffix, size = "md", invalid, className, ...rest },
  ref,
) {
  const f = useFieldProps(rest);
  const isInvalid = invalid ?? f.invalid;
  return (
    <div
      className={cx(
        control,
        "min-w-0",
        isInvalid ? "border-danger" : "border-line-strong",
        size === "md" ? "min-h-(--bx-touch) px-3" : "min-h-9 px-2.5",
        className,
      )}
    >
      {prefix && <span className="mr-2 shrink-0 text-sm text-fg-muted">{prefix}</span>}
      <input
        ref={ref}
        {...rest}
        id={f.id}
        aria-describedby={f["aria-describedby"]}
        aria-invalid={isInvalid || undefined}
        required={rest.required ?? f.required}
        className={cx(
          "min-w-0 flex-1 bg-transparent py-2 tabular-nums text-fg outline-none placeholder:text-fg-muted disabled:cursor-not-allowed",
          size === "md" ? "text-md" : "text-sm",
        )}
      />
      {suffix && <span className="ml-2 shrink-0 text-sm text-fg-muted">{suffix}</span>}
    </div>
  );
});

export interface SelectProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, "size"> {
  size?: "sm" | "md";
  invalid?: boolean;
}

/** 브라우저 기본 선택 상자 — 모바일 웹뷰에서 OS 선택기가 뜬다 */
export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select(
  { size = "md", invalid, className, children, ...rest },
  ref,
) {
  const f = useFieldProps(rest);
  const isInvalid = invalid ?? f.invalid;
  return (
    <div
      className={cx(
        control,
        "relative",
        isInvalid ? "border-danger" : "border-line-strong",
        size === "md" ? "min-h-(--bx-touch)" : "min-h-9",
        className,
      )}
    >
      <select
        ref={ref}
        {...rest}
        id={f.id}
        aria-describedby={f["aria-describedby"]}
        aria-invalid={isInvalid || undefined}
        required={rest.required ?? f.required}
        className={cx(
          "h-full w-full cursor-pointer appearance-none bg-transparent py-2 pr-9 text-fg outline-none disabled:cursor-not-allowed",
          size === "md" ? "pl-3 text-md" : "pl-2.5 text-sm",
        )}
      >
        {children}
      </select>
      <ChevronDown
        aria-hidden
        className="pointer-events-none absolute right-3 size-4 text-fg-muted"
      />
    </div>
  );
});

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  invalid?: boolean;
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(
  { invalid, className, rows = 4, ...rest },
  ref,
) {
  const f = useFieldProps(rest);
  const isInvalid = invalid ?? f.invalid;
  return (
    <div className={cx(control, isInvalid ? "border-danger" : "border-line-strong", className)}>
      <textarea
        ref={ref}
        rows={rows}
        {...rest}
        id={f.id}
        aria-describedby={f["aria-describedby"]}
        aria-invalid={isInvalid || undefined}
        required={rest.required ?? f.required}
        className="w-full resize-y bg-transparent px-3 py-2.5 text-md text-fg outline-none placeholder:text-fg-muted"
      />
    </div>
  );
});
