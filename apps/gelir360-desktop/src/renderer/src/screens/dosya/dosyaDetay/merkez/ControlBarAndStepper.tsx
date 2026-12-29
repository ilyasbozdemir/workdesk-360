import { useState } from "react";
import {
  type Doc,
  type QuickTool,
  type ReqKey,
  type Requirement,
  type Stage,
  STAGE_C,
} from "./types";
import { Btn, Icon } from "./uiPrimitives";

export function ControlBar({
  req,
  kalemCount,
  firmCount,
  signedCount,
  totalDocs,
  onFix,
  quickTools,
  onQuickTool,
}: {
  req: Record<ReqKey, Requirement>;
  kalemCount: number;
  firmCount: number;
  signedCount: number;
  totalDocs: number;
  onFix: (k: ReqKey) => void;
  quickTools?: QuickTool[];
  onQuickTool?: (tool: QuickTool) => void;
}) {
  const [toolsOpen, setToolsOpen] = useState(false);
  const missingReq = (Object.entries(req) as [ReqKey, Requirement][]).filter(
    ([, r]) => !r.ok && !r.optional,
  );

  return (
    <div className="mb-2.5 rounded-2xl border border-slate-200/80 bg-white px-3.5 py-2 shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:border-slate-700/70 dark:bg-slate-800/95">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 font-bold tracking-tight text-slate-800 dark:text-slate-100">
            <span className="grid size-6 place-items-center rounded-lg bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400">
              <Icon name="layers" className="size-3.5" />
            </span>
            Kontrol Alanı
          </span>
          <span className="h-4 w-px bg-slate-200 dark:bg-slate-700" />
          {missingReq.length > 0
            ? (
              missingReq.map(([key, r]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => onFix(key)}
                  className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 text-[11px] font-semibold text-rose-700 ring-1 ring-rose-200 transition hover:bg-rose-100 cursor-pointer dark:bg-rose-950/50 dark:text-rose-300 dark:ring-rose-900"
                >
                  <Icon name="alert" className="size-3" />
                  Eksik: {r.t}
                </button>
              ))
            )
            : (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:ring-emerald-900">
                <Icon name="check" className="size-3" />
                Ön koşullar tamam
              </span>
            )}
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600 tabular-nums dark:bg-slate-700/70 dark:text-slate-300">
            {kalemCount} kalem · {firmCount} teklif · {signedCount}/{totalDocs}
            {" "}
            imzalı
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {quickTools && quickTools.length > 0 && (
            <Btn
              v={toolsOpen ? "primary" : "default"}
              icon="bolt"
              onClick={() => setToolsOpen((o) => !o)}
              aria-expanded={toolsOpen}
            >
              Araçlar &amp; Modüller
            </Btn>
          )}
        </div>
      </div>

      {toolsOpen && quickTools && quickTools.length > 0 && (
        <div className="mt-2.5 grid grid-cols-1 gap-2 border-t border-slate-100 pt-2.5 sm:grid-cols-2 lg:grid-cols-3 dark:border-slate-700/70">
          {quickTools.map((tool) => (
            <button
              key={tool.id}
              type="button"
              onClick={() => {
                setToolsOpen(false);
                onQuickTool?.(tool);
              }}
              className="group flex min-w-0 items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 py-2 text-left transition-colors hover:border-blue-300 hover:bg-blue-50/60 cursor-pointer dark:border-slate-700 dark:bg-slate-900/50 dark:hover:border-blue-700 dark:hover:bg-blue-950/30"
            >
              <div className="min-w-0">
                <div className="truncate text-xs font-semibold text-slate-800 dark:text-slate-100">
                  {tool.title}
                </div>
                <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                  {tool.subtitle}
                </div>
              </div>
              <Icon
                name="chevron"
                className="size-3.5 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-blue-500"
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function StageStepper(
  { stages, docs, sel, onSelect }: {
    stages: Stage[];
    docs: Doc[];
    sel: number;
    onSelect: (n: number) => void;
  },
) {
  return (
    <nav
      aria-label="Süreç aşamaları"
      className="sticky top-0 z-10 -mx-2 mb-3 flex snap-x gap-2 overflow-x-auto bg-slate-50/95 px-2 py-2 backdrop-blur dark:bg-slate-900/95 md:mx-0 md:px-0"
    >
      {stages.map((s, i) => {
        const no = i + 1;
        const list = docs.filter((d) => d.s === no);
        const done = list.filter((d) => d.st === 3).length;
        const active = sel === no;
        const complete = list.length > 0 && done === list.length;
        const c = STAGE_C[i % STAGE_C.length];
        return (
          <button
            key={no}
            type="button"
            onClick={() => onSelect(no)}
            aria-current={active ? "step" : undefined}
            className={`group min-w-[160px] shrink-0 snap-start sm:min-w-[180px] rounded-xl px-3 py-2.5 text-left transition cursor-pointer md:min-w-0 md:flex-1 ${
              active
                ? `bg-white shadow-lg ${c.glow} ring-2 ${c.ring} dark:bg-slate-800`
                : "bg-white/70 ring-1 ring-slate-900/5 hover:bg-white dark:bg-slate-800/50 dark:ring-white/10 dark:hover:bg-slate-800"
            }`}
          >
            <div className="flex items-center gap-2.5">
              <span
                className={`grid size-6 shrink-0 place-items-center rounded-full text-[11px] font-bold ${
                  complete
                    ? "bg-emerald-500 text-white"
                    : active
                    ? `${c.circle} text-white`
                    : "bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-300"
                }`}
              >
                {complete ? <Icon name="check" className="size-3.5" /> : no}
              </span>
              <div className="min-w-0">
                <div className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                  {s.short}
                </div>
                <div className="text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                  {done}/{list.length} imzalı
                </div>
              </div>
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
              <i
                className={`block h-full rounded-full transition-all ${
                  complete ? "bg-emerald-500" : c.bar
                }`}
                style={{
                  width: `${list.length > 0 ? (done / list.length) * 100 : 0}%`,
                }}
              />
            </div>
          </button>
        );
      })}
    </nav>
  );
}
