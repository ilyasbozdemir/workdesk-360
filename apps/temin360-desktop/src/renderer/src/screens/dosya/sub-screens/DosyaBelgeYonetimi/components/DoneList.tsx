import React, { useState } from 'react'
import { Ban, CheckCircle2, ChevronDown, RefreshCw } from 'lucide-react'
import { UI_TEXTS } from '../belgeEngine'
import type { DoneListProps } from '../types'

const formatDateTR = (iso: string): string => {
  const dt = new Date(iso)
  return Number.isNaN(dt.getTime()) ? iso : dt.toLocaleDateString('tr-TR')
}

export function DoneList({
  done,
  forbidden,
  onOpenDoc,
  onRefreshDoc
}: DoneListProps): React.JSX.Element {
  const [expanded, setExpanded] = useState(false)

  return (
    <aside className="lg:sticky lg:top-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}
        className="w-full flex items-center gap-2 px-4 py-3 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer lg:cursor-default focus-visible:outline-2 focus-visible:outline-indigo-500"
      >
        <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
        <span>{UI_TEXTS.doneHeading}</span>
        <span className="ml-auto tabular-nums text-slate-500 dark:text-slate-400">
          {done.length}
        </span>
        <ChevronDown
          className={`w-4 h-4 lg:hidden motion-safe:transition-transform ${
            expanded ? 'rotate-180' : ''
          }`}
        />
      </button>

      <div
        className={`${
          expanded ? 'block' : 'hidden'
        } lg:block border-t border-slate-100 dark:border-slate-800`}
      >
        <ul className="divide-y divide-slate-100 dark:divide-slate-800">
          {done.length === 0 && (
            <li className="px-4 py-3 text-xs text-slate-500 dark:text-slate-400">
              {UI_TEXTS.doneEmpty}
            </li>
          )}

          {done.map((e) => (
            <li key={e.node.key} className="px-4 py-2.5 flex items-center gap-2">
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-slate-800 dark:text-slate-100 leading-snug">
                  {e.node.title}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                  v{e.snapshot?.version} · {e.snapshot ? formatDateTR(e.snapshot.savedAt) : ''}
                </p>
              </div>

              {e.stale ? (
                <button
                  type="button"
                  onClick={() => onRefreshDoc(e)}
                  className="shrink-0 inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold bg-orange-50 text-orange-700 dark:bg-orange-950/40 dark:text-orange-300 cursor-pointer focus-visible:outline-2 focus-visible:outline-indigo-500"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>{UI_TEXTS.buttons.refreshDoc}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onOpenDoc(e)}
                  className="shrink-0 px-2.5 py-1 rounded-lg text-[11px] font-bold border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer focus-visible:outline-2 focus-visible:outline-indigo-500"
                >
                  {UI_TEXTS.buttons.openDoc}
                </button>
              )}
            </li>
          ))}
        </ul>

        {forbidden.length > 0 && (
          <div className="border-t border-slate-100 dark:border-slate-800 px-4 py-2.5 space-y-1.5 bg-slate-50/60 dark:bg-slate-950/30 rounded-b-2xl">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              {UI_TEXTS.forbiddenHeading}
            </p>
            {forbidden.map((e) => (
              <div
                key={`aside-${e.node.key}`}
                className="flex items-start gap-1.5 text-[11px] text-slate-500 dark:text-slate-400"
              >
                <Ban className="w-3 h-3 mt-0.5 shrink-0 text-slate-400" />
                <span>
                  <strong className="font-semibold">{e.node.title}:</strong>{' '}
                  {e.node.forbiddenReason || UI_TEXTS.buttons.forbidden}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </aside>
  )
}
