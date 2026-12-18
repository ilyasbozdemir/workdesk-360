import React, { useState } from 'react'
import { Ban, ChevronDown, Lock } from 'lucide-react'
import { titleOf, UI_TEXTS } from '../belgeEngine'
import type { UpcomingStripProps } from '../types'

export function UpcomingStrip({
  upcoming,
  forbidden
}: UpcomingStripProps): React.JSX.Element | null {
  const [expanded, setExpanded] = useState(false)

  if (upcoming.length === 0 && forbidden.length === 0) return null

  const summaryNames = upcoming
    .slice(0, 4)
    .map((e) => e.node.title)
    .join(' · ')

  return (
    <section className="space-y-2">
      {upcoming.length > 0 && (
        <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/60">
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            aria-expanded={expanded}
            className="w-full px-3 py-2 flex items-center gap-2 text-left text-xs text-slate-500 dark:text-slate-400 cursor-pointer hover:text-slate-700 dark:hover:text-slate-200 transition-colors focus-visible:outline-2 focus-visible:outline-indigo-500"
          >
            <Lock className="w-3.5 h-3.5 shrink-0 opacity-75" />
            <span className="truncate flex-1">
              <strong className="font-semibold text-slate-600 dark:text-slate-300">
                {UI_TEXTS.upcomingPrefix}:
              </strong>{' '}
              {summaryNames}
              {upcoming.length > 4 ? ` (+${upcoming.length - 4})` : ''}
            </span>
            <ChevronDown
              className={`w-3.5 h-3.5 shrink-0 motion-safe:transition-transform ${
                expanded ? 'rotate-180' : ''
              }`}
            />
          </button>

          {expanded && (
            <ul className="border-t border-slate-200/70 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
              {upcoming.map((e) => {
                const blockers = [
                  ...e.rootBlockers.map(titleOf),
                  ...e.hardMissing.filter((m) => m.need.kind === 'data').map((m) => m.label)
                ]
                return (
                  <li key={e.node.key} className="px-3 py-2 flex items-start gap-2 text-xs">
                    <Lock className="w-3.5 h-3.5 mt-0.5 text-slate-400 shrink-0" />
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-700 dark:text-slate-200">
                        {e.node.title}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {UI_TEXTS.upcomingBlockerPrefix}: {blockers.join(', ')}
                      </p>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      )}

      {forbidden.length > 0 && (
        <div className="rounded-xl border border-slate-200/70 dark:border-slate-800/80 bg-slate-100/60 dark:bg-slate-900/40 px-3 py-2 space-y-1">
          {forbidden.map((e) => (
            <div
              key={e.node.key}
              className="flex items-start gap-2 text-xs text-slate-500 dark:text-slate-400"
              aria-disabled="true"
            >
              <Ban className="w-3.5 h-3.5 mt-0.5 shrink-0 text-slate-400" />
              <div className="min-w-0">
                <span className="font-semibold text-slate-600 dark:text-slate-300">
                  {e.node.title} ({UI_TEXTS.buttons.forbidden})
                </span>
                {e.node.forbiddenReason && (
                  <span className="block text-[11px] opacity-90">{e.node.forbiddenReason}</span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
