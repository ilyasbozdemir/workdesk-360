import React from 'react'
import { UI_TEXTS } from '../belgeEngine'
import type { ParallelTabsProps } from '../types'

export function ParallelTabs({
  docs,
  selectedKey,
  onSelectDoc
}: ParallelTabsProps): React.JSX.Element | null {
  if (docs.length === 0) return null

  return (
    <section className="space-y-2">
      <h3 className="text-xs font-bold text-slate-600 dark:text-slate-300">
        {UI_TEXTS.parallelHeading}
      </h3>
      <div role="tablist" aria-label={UI_TEXTS.parallelHeading} className="flex flex-wrap gap-1.5">
        {docs.map((doc) => {
          const selected = doc.node.key === selectedKey
          const isReady = doc.status === 'available' || doc.status === 'warning'

          return (
            <button
              key={doc.node.key}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => onSelectDoc(doc.node.key)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-indigo-500 ${
                selected
                  ? 'bg-indigo-50 border-indigo-400 text-indigo-800 dark:bg-indigo-950/50 dark:border-indigo-600 dark:text-indigo-200'
                  : 'bg-white hover:bg-slate-50 border-slate-200 text-slate-700 dark:bg-slate-900 dark:hover:bg-slate-800 dark:border-slate-800 dark:text-slate-300'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                  isReady ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-600'
                }`}
                aria-hidden
              />
              <span className="truncate max-w-[240px]">{doc.node.title}</span>
              {doc.uyg === 'opsiyonel' && (
                <span className="text-[10px] opacity-65">(İhtiyari)</span>
              )}
            </button>
          )
        })}
      </div>
    </section>
  )
}
