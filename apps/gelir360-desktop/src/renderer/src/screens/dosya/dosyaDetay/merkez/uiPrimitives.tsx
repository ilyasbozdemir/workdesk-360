import {
  type ButtonHTMLAttributes,
  type ReactNode,
  useEffect,
  useRef,
} from "react";
import {
  type BtnVariant,
  type IconName,
  PATHS,
  type ReqKey,
  type Requirement,
} from "./types";

export const Icon = (
  { name, className = "size-4" }: { name: IconName; className?: string },
) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={`shrink-0 ${className}`}
    aria-hidden="true"
  >
    <path d={PATHS[name]} />
  </svg>
);

const BTN: Record<BtnVariant, string> = {
  default:
    "bg-white text-slate-700 ring-1 ring-inset ring-slate-300 hover:bg-slate-50 dark:bg-slate-800 dark:text-slate-100 dark:ring-slate-600 dark:hover:bg-slate-700",
  primary:
    "bg-gradient-to-b from-blue-500 to-blue-600 text-white shadow-sm shadow-blue-600/30 hover:from-blue-400 hover:to-blue-500",
  success:
    "bg-gradient-to-b from-emerald-500 to-emerald-600 text-white shadow-sm shadow-emerald-600/30 hover:from-emerald-400 hover:to-emerald-500",
  ghost:
    "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-700",
};

interface BtnProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  v?: BtnVariant;
  icon?: IconName;
}

export const Btn = (
  { v = "default", icon, children, className = "", ...p }: BtnProps,
) => (
  <button
    type="button"
    {...p}
    className={`inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all active:scale-[0.98] cursor-pointer disabled:opacity-40 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
      BTN[v]
    } ${className}`}
  >
    {icon && <Icon name={icon} className="size-3.5" />}
    {children}
  </button>
);

export const Badge = (
  { cls, dot, children }: { cls: string; dot?: string; children: ReactNode },
) => (
  <span
    className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${cls}`}
  >
    {dot && <i className={`size-1.5 rounded-full ${dot}`} />}
    {children}
  </span>
);

export const Card = (
  { title, aside, children, className = "" }: {
    title?: string;
    aside?: ReactNode;
    children: ReactNode;
    className?: string;
  },
) => (
  <section
    className={`overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_1px_3px_rgba(15,23,42,0.05),0_4px_12px_rgba(15,23,42,0.03)] transition-shadow hover:shadow-[0_2px_6px_rgba(15,23,42,0.06),0_8px_20px_rgba(15,23,42,0.04)] dark:border-slate-700/70 dark:bg-slate-800/95 dark:shadow-none ${className}`}
  >
    {title && (
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/70 px-3.5 py-2.5 dark:border-slate-700/70 dark:bg-slate-800/80">
        <h2 className="flex min-w-0 items-center gap-2 text-[13px] font-bold tracking-tight text-slate-900 dark:text-white">
          <i className="h-4 w-1 shrink-0 rounded-full bg-gradient-to-b from-blue-500 to-indigo-600" />
          <span className="truncate">{title}</span>
        </h2>
        {aside && (
          <div className="flex max-w-full flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
            {aside}
          </div>
        )}
      </header>
    )}
    <div className="p-3.5">{children}</div>
  </section>
);

export const Callout = (
  { tone = "warn", icon = "alert", children, action }: {
    tone?: "warn" | "info";
    icon?: IconName;
    children: ReactNode;
    action?: ReactNode;
  },
) => (
  <div
    className={`flex items-start gap-2.5 rounded-lg px-3 py-2 text-xs ${
      tone === "warn"
        ? "bg-amber-50 text-amber-900 ring-1 ring-amber-200 dark:bg-amber-950/50 dark:text-amber-200 dark:ring-amber-900"
        : "bg-blue-50 text-blue-900 ring-1 ring-blue-200 dark:bg-blue-950/50 dark:text-blue-200 dark:ring-blue-900"
    }`}
  >
    <Icon name={icon} className="mt-px size-4" />
    <div className="flex-1">{children}</div>
    {action}
  </div>
);

export const Field = (
  { label, children }: { label: string; children: ReactNode },
) => (
  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
    {label}
    {children}
  </label>
);

export const INPUT =
  "mt-1 block w-full rounded-lg border-0 bg-white px-2.5 py-1.5 text-base text-slate-900 sm:text-sm ring-1 ring-inset ring-slate-300 placeholder:text-slate-400 focus:ring-2 focus:ring-blue-500 dark:bg-slate-900 dark:text-slate-100 dark:ring-slate-600";

export const Table = (
  { head, children }: { head: string[]; children: ReactNode },
) => (
  <div className="-mx-3.5 overflow-x-auto px-3.5">
    <table className="w-full text-left text-xs">
      <thead>
        <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-700 dark:text-slate-400">
          {head.map((h, i) => (
            <th
              key={h + i}
              className={`py-2 pr-3 font-medium ${
                h === "Teklif" || h === "Tutar" ? "text-right" : ""
              }`}
            >
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-100 dark:divide-slate-700/60 [&_td]:py-2.5 [&_td]:pr-3 [&_tr]:hover:bg-slate-50 dark:[&_tr]:hover:bg-slate-700/30">
        {children}
      </tbody>
    </table>
  </div>
);

export function FixDrawer(
  { k, req, onSave, onClose }: {
    k: ReqKey | null;
    req: Record<ReqKey, Requirement>;
    onSave: (k: ReqKey) => void;
    onClose: () => void;
  },
) {
  const r = k ? req[k] : null;
  const ref = useRef<HTMLSelectElement>(null);
  const last = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (k) {
      last.current = document.activeElement as HTMLElement;
      setTimeout(() => ref.current?.focus(), 60);
    } else last.current?.focus?.();
  }, [k]);

  return (
    <>
      <div
        onClick={onClose}
        className={`fixed inset-0 z-20 bg-slate-900/40 transition-opacity ${
          k ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-hidden={!k}
        aria-label="Eksik tamamlama"
        className={`fixed inset-y-0 right-0 z-30 flex w-full flex-col bg-white shadow-2xl ring-1 ring-slate-900/10 transition-transform dark:bg-slate-800 sm:w-[380px] ${
          k ? "translate-x-0" : "translate-x-full"
        }`}
      >
        {r && k && (
          <>
            <header className="flex items-start justify-between gap-3 border-b border-slate-100 p-5 dark:border-slate-700">
              <div>
                <h2 className="text-base font-semibold">{r.t}</h2>
                <p className="mt-0.5 text-xs text-slate-500">{r.why}</p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Kapat"
                className="rounded-md p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700"
              >
                <Icon name="x" />
              </button>
            </header>
            <div className="flex-1 p-5">
              <Field label={r.label}>
                <select ref={ref} className={INPUT}>
                  {r.opts.map((o) => <option key={o}>{o}</option>)}
                </select>
              </Field>
            </div>
            <footer className="flex gap-2 border-t border-slate-100 p-4 dark:border-slate-700">
              <Btn v="primary" onClick={() => onSave(k)} className="flex-1">
                Kaydet ve devam et
              </Btn>
              <Btn onClick={onClose}>Vazgeç</Btn>
            </footer>
          </>
        )}
      </aside>
    </>
  );
}
