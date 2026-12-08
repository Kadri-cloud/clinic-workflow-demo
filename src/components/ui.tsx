"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type ButtonHTMLAttributes, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { ShieldAlert, X, type LucideIcon } from "lucide-react";
import { money } from "@/config";
import { STAGES, labFlag, stages, test, token, type Alert, type Cover, type InvoiceLine, type StageState } from "@/lib/clinic";
import type { Clause, Visit } from "@/lib/types";

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

export const field = "field";

const noop = () => () => {};
/** False during the server render and hydration, true after — the store lives in the browser. */
export const useHydrated = () => useSyncExternalStore(noop, () => true, () => false);

export function useNow(ms = 30_000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}

export const waitTone = (min: number) => (min > 30 ? "text-danger" : min > 15 ? "text-warning" : "text-muted");

const BUTTON = {
  primary: "bg-primary text-white hover:bg-primary-strong disabled:bg-line disabled:text-faint",
  secondary: "border border-line bg-card text-ink hover:border-faint hover:bg-paper disabled:text-faint",
  ghost: "text-muted hover:bg-paper hover:text-ink disabled:text-faint",
  danger: "border border-danger/25 bg-danger-wash text-danger hover:border-danger/50",
};
const SIZE = {
  sm: "h-8 gap-1.5 px-2.5 text-[13px] [&_svg]:size-3.5",
  md: "h-9 gap-2 px-3.5 [&_svg]:size-4",
  lg: "h-12 gap-2 px-5 text-[15px] [&_svg]:size-[18px]",
};

export function Button({
  variant = "secondary",
  size = "md",
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof BUTTON; size?: keyof typeof SIZE }) {
  return (
    <button
      className={cx(
        "inline-flex shrink-0 items-center justify-center whitespace-nowrap rounded-lg font-medium transition-colors disabled:cursor-not-allowed",
        BUTTON[variant],
        SIZE[size],
        className,
      )}
      {...props}
    />
  );
}

export function Card({
  title,
  icon: Icon,
  action,
  children,
  className,
}: {
  title?: ReactNode;
  icon?: LucideIcon;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cx("overflow-hidden rounded-xl border border-line bg-card shadow-[0_1px_2px_rgb(15_28_25/0.05)]", className)}>
      {title && (
        <header className="flex min-h-12 items-center justify-between gap-3 border-b border-line px-4 py-2">
          <h2 className="flex items-center gap-2 text-[13px] font-semibold">
            {Icon && <Icon className="size-4 text-muted" aria-hidden />}
            {title}
          </h2>
          {action}
        </header>
      )}
      {children}
    </section>
  );
}

export function PageHead({ title, sub, action }: { title: string; sub: string; action?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-[22px] font-semibold tracking-tight">{title}</h1>
        <p className="mt-0.5 text-[13px] text-muted">{sub}</p>
      </div>
      {action}
    </div>
  );
}

const PILL = {
  neutral: "border border-line bg-paper text-muted",
  primary: "bg-wash text-primary",
  danger: "bg-danger-wash text-danger",
  warning: "bg-warning-wash text-warning",
  info: "bg-info-wash text-info",
};
export function Pill({ tone = "neutral", children }: { tone?: keyof typeof PILL; children: ReactNode }) {
  return (
    <span className={cx("inline-flex items-center gap-1 whitespace-nowrap rounded-md px-1.5 py-0.5 text-xs font-medium [&_svg]:size-3", PILL[tone])}>
      {children}
    </span>
  );
}

const TOKEN_TONE = { ink: "bg-ink text-white", primary: "bg-primary text-white", muted: "bg-line text-muted" };
const TOKEN_SIZE = {
  sm: "h-6 px-2 text-[11px]",
  md: "h-7 px-2.5 text-xs",
  lg: "h-10 px-3.5 text-base [--notch:6px]",
  xl: "h-24 px-9 text-6xl [--notch:12px]",
};
/** The patient's queue token, printed on a notched ticket. */
export function Token({ n, tone = "ink", size = "md" }: { n: number; tone?: keyof typeof TOKEN_TONE; size?: keyof typeof TOKEN_SIZE }) {
  return (
    <span className={cx("ticket inline-flex shrink-0 items-center rounded-md font-mono font-semibold tabular-nums", TOKEN_TONE[tone], TOKEN_SIZE[size])}>
      {token(n)}
    </span>
  );
}

const STATE_TEXT: Record<StageState, string> = { done: "done", current: "in progress", pending: "not yet", skip: "not needed" };
const DOT: Record<StageState, string> = {
  done: "size-2.5 bg-primary",
  current: "beat size-2.5 border-2 border-primary bg-card",
  pending: "size-2 border-[1.5px] border-faint bg-card",
  skip: "size-1.5 bg-line",
};

/** The visit's journey: check-in, doctor, lab, pharmacy, paid. */
export function Track({ visit, labels = false, className }: { visit: Visit; labels?: boolean; className?: string }) {
  const s = stages(visit);
  const summary = STAGES.map((name, i) => `${name} ${STATE_TEXT[s[i]]}`).join(", ");
  return (
    <ol className={cx("flex items-center", labels && "pb-5", className)} aria-label={summary}>
      {STAGES.map((name, i) => (
        <li key={name} className="flex items-center" title={`${name}: ${STATE_TEXT[s[i]]}`}>
          {i > 0 && (
            <span
              className={cx(
                "h-0 border-t",
                labels ? "w-9 sm:w-12" : "w-2.5",
                s[i] === "skip" ? "border-dashed border-line" : s[i] === "pending" ? "border-faint/50" : "border-primary/60",
              )}
            />
          )}
          <span className="relative grid size-3 place-items-center">
            <span className={cx("rounded-full", DOT[s[i]])} />
            {labels && (
              <span
                className={cx(
                  "absolute top-4 left-1/2 -translate-x-1/2 whitespace-nowrap text-[11px]",
                  s[i] === "current" ? "font-semibold text-primary" : s[i] === "done" ? "text-muted" : "text-faint",
                  s[i] === "skip" && "line-through",
                )}
              >
                {name}
              </span>
            )}
          </span>
        </li>
      ))}
    </ol>
  );
}

export function Initials({ name }: { name: string }) {
  const letters = name
    .replace(/^Dr\.\s*/, "")
    .split(" ")
    .slice(0, 2)
    .map((w) => w[0])
    .join("");
  return (
    <span className="grid size-8 shrink-0 place-items-center rounded-full bg-wash text-[11px] font-semibold text-primary" aria-hidden>
      {letters}
    </span>
  );
}

export function Empty({ icon: Icon, title, children }: { icon: LucideIcon; title: string; children?: ReactNode }) {
  return (
    <div className="grid justify-items-center gap-2 px-6 py-12 text-center">
      <span className="mb-1 grid size-10 place-items-center rounded-full bg-wash text-primary">
        <Icon className="size-5" aria-hidden />
      </span>
      <p className="font-medium">{title}</p>
      {children && <div className="max-w-xs text-[13px] text-muted">{children}</div>}
    </div>
  );
}

export function SafetyAlert({ alert }: { alert: Alert }) {
  const soft = alert.level === "moderate";
  const kind = alert.level === "allergy" ? "Allergy" : alert.level === "major" ? "Major interaction" : "Interaction";
  return (
    <div
      role="alert"
      className={cx(
        "flex gap-2.5 rounded-lg border px-3 py-2.5",
        soft ? "border-warning/25 bg-warning-wash text-warning" : "border-danger/25 bg-danger-wash text-danger",
      )}
    >
      <ShieldAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
      <div className="text-[13px]">
        <p className="font-semibold">
          {kind} · {alert.title}
        </p>
        <p className="opacity-90">{alert.detail}</p>
      </div>
    </div>
  );
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: { value: T; label: ReactNode }[];
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex flex-wrap gap-0.5 rounded-lg border border-line bg-paper p-0.5">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={cx(
            "h-8 rounded-md px-3 text-[13px] font-medium transition-colors",
            value === o.value ? "bg-card text-ink shadow-[0_1px_2px_rgb(15_28_25/0.1)]" : "text-muted hover:text-ink",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Label({ text, children, className }: { text: string; children: ReactNode; className?: string }) {
  return (
    <label className={cx("grid content-start gap-1.5", className)}>
      <span className="text-xs font-medium text-muted">{text}</span>
      {children}
    </label>
  );
}

export function Modal({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (open && !d?.open) d?.showModal();
    if (!open && d?.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      className="m-auto w-[min(640px,calc(100vw-2rem))] rounded-2xl border border-line bg-card text-ink shadow-2xl backdrop:bg-ink/40"
    >
      <div className="flex items-center justify-between border-b border-line px-5 py-3">
        <h2 className="text-base font-semibold">{title}</h2>
        <Button variant="ghost" size="sm" onClick={onClose} aria-label="Close">
          <X />
        </Button>
      </div>
      <div className="p-5">{children}</div>
    </dialog>
  );
}

/** Content for window.print(); everything else on the page is hidden while printing. */
export function PrintSheet({ children }: { children: ReactNode }) {
  return createPortal(<div className="print-sheet">{children}</div>, document.body);
}

export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 28 28" className={cx("size-7 shrink-0", className)} aria-hidden>
      <rect width="28" height="28" rx="8" fill="var(--color-primary)" />
      <path d="M4 15h5l2-5 3.5 10 2.5-7 1.5 2H24" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** One lab result with its normal range and a high/low flag. */
export function Result({ testId, value }: { testId: string; value: number | null }) {
  const t = test(testId);
  const flag = value === null ? null : labFlag(testId, value);
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="min-w-0">
        <p className="truncate text-[13px] font-medium">{t.name}</p>
        <p className="text-[11px] text-faint">
          {t.low}–{t.high} {t.unit}
        </p>
      </div>
      {value === null ? (
        <span className="flex items-center gap-1.5 text-xs text-muted">
          <span className="beat size-1.5 rounded-full bg-primary" />
          With the lab
        </span>
      ) : (
        <span className="flex items-center gap-2">
          <span className={cx("font-mono text-[13px]", flag && "font-semibold text-danger")}>
            {value} <span className="text-[11px] font-normal text-muted">{t.unit}</span>
          </span>
          {flag && <Pill tone="danger">{flag === "high" ? "High" : "Low"}</Pill>}
        </span>
      )}
    </div>
  );
}

const COVER: Partial<Record<Cover["status"], { tone: keyof typeof PILL; label: string; text: string }>> = {
  approval: { tone: "warning", label: "Needs approval", text: "text-warning" },
  approved: { tone: "primary", label: "Approved", text: "text-primary" },
  declined: { tone: "danger", label: "Declined", text: "text-danger" },
  excluded: { tone: "danger", label: "Not covered", text: "text-danger" },
};

/** Only exceptions get a pill; covered and cash lines stay quiet. */
export function CoverPill({ cover }: { cover?: Cover }) {
  const c = cover && COVER[cover.status];
  return c ? <Pill tone={c.tone}>{c.label}</Pill> : null;
}

export function ClauseNote({ clause }: { clause?: Clause }) {
  if (!clause) return null;
  return (
    <details className="mt-0.5 text-[11px] text-muted">
      <summary className="cursor-pointer select-none hover:text-ink">
        Clause {clause.ref} · {clause.title}
      </summary>
      <p className="mt-1 max-w-prose leading-relaxed">{clause.text}</p>
    </details>
  );
}

/** A visit's lines as the insurer answers them. Shared by the doctor's check and the bill. */
export function CoverTable({
  lines,
  showCharge = false,
  action,
}: {
  lines: InvoiceLine[];
  showCharge?: boolean;
  action?: (line: InvoiceLine) => ReactNode;
}) {
  return (
    <table className="w-full text-[13px]">
      <thead>
        <tr className="text-left text-[11px] text-muted">
          <th className="pb-1.5 font-medium">Item</th>
          {showCharge && <th className="pb-1.5 pl-3 text-right font-medium">Charge</th>}
          <th className="pb-1.5 pl-3 text-right font-medium">Patient pays</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-line">
        {lines.map((l) => {
          const c = COVER[l.cover.status];
          return (
            <tr key={l.key} className="align-top">
              <td className="py-2">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  {l.label}
                  <CoverPill cover={l.cover} />
                </div>
                {l.cover.status !== "cash" && <p className={cx("mt-0.5 text-xs", c?.text ?? "text-muted")}>{l.cover.note}</p>}
                {c && <ClauseNote clause={l.cover.clause} />}
                {action?.(l)}
              </td>
              {showCharge && <td className="py-2 pl-3 text-right font-mono text-muted tabular-nums">{money(l.amount)}</td>}
              <td className="py-2 pl-3 text-right font-mono tabular-nums">{money(l.cover.patientPays)}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
