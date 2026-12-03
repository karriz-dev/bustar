import { type KeyboardEvent, type ReactNode, useRef } from "react";
import { cx } from "../../utils/cx";

export interface TabItem<V extends string = string> {
  value: V;
  label: ReactNode;
  /** 개수 표시(예: 공시 3) */
  count?: number;
  disabled?: boolean;
}

export interface TabsProps<V extends string = string> {
  /** 탭 · 패널 id 의 바탕. <TabPanel tabsId> 와 같게 */
  id: string;
  /** 낭독기용 탭 묶음 이름(예: 장면 고르기) */
  label: string;
  items: TabItem<V>[];
  value: V;
  onValueChange: (value: V) => void;
  /** pill: 투자자 앱 장면 고르기 · underline: 백오피스 화면 안 탭 */
  variant?: "pill" | "underline";
  className?: string;
}

export const tabId = (base: string, value: string) => `${base}-tab-${value}`;
export const panelId = (base: string, value: string) => `${base}-panel-${value}`;

/** 탭(WAI-ARIA). 화살표 ← → · Home · End 로 옮기면 바로 고른다 */
export function Tabs<V extends string = string>({
  id,
  label,
  items,
  value,
  onValueChange,
  variant = "pill",
  className,
}: TabsProps<V>) {
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  const enabled = items.map((it, i) => (it.disabled ? -1 : i)).filter((i) => i >= 0);
  const move = (from: number, dir: 1 | -1 | "first" | "last") => {
    if (enabled.length === 0) return;
    let target: number;
    if (dir === "first") target = enabled[0] ?? 0;
    else if (dir === "last") target = enabled[enabled.length - 1] ?? 0;
    else {
      const pos = enabled.indexOf(from);
      target = enabled[(pos + dir + enabled.length) % enabled.length] ?? 0;
    }
    const item = items[target];
    if (!item) return;
    onValueChange(item.value);
    refs.current[target]?.focus();
  };
  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const map: Record<string, 1 | -1 | "first" | "last"> = {
      ArrowRight: 1,
      ArrowLeft: -1,
      Home: "first",
      End: "last",
    };
    const dir = map[e.key];
    if (dir !== undefined) {
      e.preventDefault();
      move(index, dir);
    }
  };
  return (
    <div
      role="tablist"
      aria-label={label}
      className={cx(
        "flex gap-1.5 overflow-x-auto",
        variant === "underline" && "gap-0 border-b border-line",
        className,
      )}
    >
      {items.map((item, i) => {
        const selected = item.value === value;
        return (
          <button
            key={item.value}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="tab"
            id={tabId(id, item.value)}
            aria-selected={selected}
            aria-controls={panelId(id, item.value)}
            tabIndex={selected ? 0 : -1}
            disabled={item.disabled}
            onClick={() => onValueChange(item.value)}
            onKeyDown={(e) => onKeyDown(e, i)}
            className={cx(
              "inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap text-sm font-bold transition-colors duration-(--bx-dur-fast) disabled:cursor-not-allowed disabled:text-fg-disabled",
              variant === "pill" &&
                (selected
                  ? "min-h-9 rounded-full bg-accent-fill px-3.5 text-on-accent"
                  : "min-h-9 rounded-full bg-surface-2 px-3.5 text-fg-body hover:bg-surface-3 hover:text-fg"),
              variant === "underline" &&
                cx(
                  "-mb-px min-h-(--bx-touch) border-b-2 px-3",
                  selected
                    ? "border-accent text-fg"
                    : "border-transparent text-fg-muted hover:text-fg",
                ),
            )}
          >
            {item.label}
            {item.count !== undefined && (
              <span
                className={cx(
                  "rounded-full px-1.5 text-2xs tabular-nums",
                  selected && variant === "pill"
                    ? "bg-accent-fill-hover"
                    : "bg-surface-3 text-fg-body",
                )}
              >
                {item.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export interface TabPanelProps {
  tabsId: string;
  value: string;
  selected: boolean;
  children: ReactNode;
  className?: string;
}

export function TabPanel({ tabsId, value, selected, children, className }: TabPanelProps) {
  return (
    <div
      role="tabpanel"
      id={panelId(tabsId, value)}
      aria-labelledby={tabId(tabsId, value)}
      hidden={!selected}
      className={className}
    >
      {selected && children}
    </div>
  );
}
