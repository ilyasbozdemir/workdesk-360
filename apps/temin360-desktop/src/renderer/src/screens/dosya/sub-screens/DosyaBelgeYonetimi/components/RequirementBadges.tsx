import React from 'react'
import { Check, Circle } from 'lucide-react'
import { DATA_CHECKS, UI_TEXTS } from '../belgeEngine'
import type { RequirementBadgesProps } from '../types'

export function RequirementBadges({
  docEval,
  activeDocKeys,
  onSelectDataBadge,
  onSelectDocBadge
}: RequirementBadgesProps): React.JSX.Element {
  return (
    <div className="flex flex-wrap gap-1.5" role="list" aria-label="Belge önşartları">
      {docEval.node.needs.map((nd, idx) => {
        if (nd.kind === 'doc' && !activeDocKeys.has(nd.key)) {
          return null
        }
        const missing = [...docEval.hardMissing, ...docEval.softMissing].find((m) => m.need === nd)
        const label = missing
          ? missing.label
          : nd.kind === 'data'
            ? DATA_CHECKS[nd.id].label
            : nd.label

        const satisfied = !missing
        const isSoftMissing = Boolean(missing && nd.sev === 'soft')
        const isHardMissing = Boolean(missing && nd.sev === 'hard')

        const chipClass = satisfied
          ? 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800'
          : isHardMissing
            ? 'bg-red-50 text-red-800 border-red-200 hover:bg-red-100/80 dark:bg-red-950/40 dark:text-red-300 dark:border-red-800'
            : 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100/80 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800'

        return (
          <button
            key={`${docEval.node.key}-req-${idx}`}
            type="button"
            role="listitem"
            onClick={() => {
              if (nd.kind === 'data') {
                onSelectDataBadge(nd.id)
              } else {
                onSelectDocBadge(nd.key)
              }
            }}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-semibold transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-indigo-500 ${chipClass}`}
          >
            {satisfied ? (
              <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            ) : (
              <Circle
                className={`w-3 h-3 shrink-0 ${isHardMissing ? 'text-red-500' : 'text-amber-500'}`}
              />
            )}
            <span>{label}</span>
            <span className="sr-only">
              {satisfied
                ? UI_TEXTS.badges.done
                : isHardMissing
                  ? UI_TEXTS.badges.hardMissing
                  : UI_TEXTS.badges.softMissing}
            </span>
            {isSoftMissing && (
              <span className="text-[10px] font-medium opacity-80">
                · {UI_TEXTS.badges.softMissing}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}
