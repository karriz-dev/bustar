import { cx } from "@bustar/ui";
import type { ReactNode } from "react";

export function Section({
  id,
  title,
  lead,
  children,
}: {
  id: string;
  title: string;
  lead?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className="scroll-mt-20 border-t border-line pt-10 pb-4"
    >
      <h2 id={`${id}-title`} className="m-0 text-h2 font-bold tracking-tight text-fg">
        {title}
      </h2>
      {lead && <p className="m-0 mt-2 max-w-3xl text-sm text-fg-body">{lead}</p>}
      <div className="mt-6 flex flex-col gap-8">{children}</div>
    </section>
  );
}

export function Demo({
  id,
  title,
  note,
  code,
  children,
  wide = false,
  surface = "bg",
}: {
  id?: string;
  title: string;
  note?: ReactNode;
  code?: string;
  children: ReactNode;
  wide?: boolean;
  surface?: "bg" | "surface";
}) {
  return (
    <article id={id} className="scroll-mt-20">
      <div className="mb-2 flex flex-wrap items-baseline gap-x-3">
        <h3 className="m-0 text-h3 font-bold text-fg">{title}</h3>
        {note && <p className="m-0 text-xs text-fg-muted">{note}</p>}
      </div>
      <div
        className={cx(
          "grid grid-cols-1 gap-3",
          !wide && "xl:grid-cols-[minmax(0,1fr)_minmax(0,26rem)]",
        )}
      >
        <div
          className={cx(
            "rounded-lg border border-line p-5",
            surface === "surface" ? "bg-surface" : "bg-bg",
          )}
        >
          {children}
        </div>
        {code && (
          <pre className="m-0 overflow-x-auto rounded-lg border border-line bg-surface p-4 font-mono text-xs text-fg-body">
            <code>{code.trim()}</code>
          </pre>
        )}
      </div>
    </article>
  );
}

export function Row({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx("flex flex-wrap items-center gap-3", className)}>{children}</div>;
}

export function Label({ children }: { children: ReactNode }) {
  return <p className="m-0 mb-2 text-2xs font-bold text-fg-muted">{children}</p>;
}
