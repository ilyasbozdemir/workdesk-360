import React, { useState } from 'react'
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Circle,
  ClipboardCheck
} from 'lucide-react'
import type { OnayBelgesiChecklistVM, OnayChecklistItemVM } from '../onayBelgesiChecklist.vm'

export interface OnayBelgesiChecklistCardProps {
  /** Saf ViewModel — bileşen kendi veri çekmez, yalnızca bunu çizer. */
  vm: OnayBelgesiChecklistVM
  onAction: (item: OnayChecklistItemVM) => void
  defaultOpen?: boolean
}

function StatusIcon({ status }: { status: OnayChecklistItemVM['status'] }): React.JSX.Element {
  if (status === 'ok') return <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
  if (status === 'missing') return <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0" />
  return <Circle className="w-4 h-4 text-amber-500 shrink-0" />
}

export function OnayBelgesiChecklistCard({
  vm,
  onAction,
  defaultOpen = true
}: OnayBelgesiChecklistCardProps): React.JSX.Element {
  const [isOpen, setIsOpen] = useState(defaultOpen)

  const progressColor = vm.isReady
    ? 'bg-emerald-500'
    : vm.mandatoryMissingCount > 0
      ? 'bg-rose-500'
      : 'bg-amber-500'

  return (
    <div className="rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left cursor-pointer"
        aria-expanded={isOpen}
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/50 dark:text-indigo-300">
            <ClipboardCheck className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">
              Onay Belgesi Hazırlık Kontrolü
            </h3>
            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 truncate">
              {vm.isReady
                ? 'Tüm zorunlu ön koşullar tamam. Onay belgesi düzenlenebilir.'
                : `${vm.mandatoryMissingCount} zorunlu eksik var. İlgili bölüme gidip tamamlayın.`}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2.5">
          <span
            className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${
              vm.isReady
                ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                : 'bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300'
            }`}
          >
            %{vm.readinessPercent} hazır
          </span>
          <ChevronDown
            className={`h-4 w-4 text-slate-400 transition-transform ${isOpen ? 'rotate-180' : ''}`}
          />
        </div>
      </button>

      <div className="px-4 pb-3">
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
          <div
            className={`h-full rounded-full transition-all ${progressColor}`}
            style={{ width: `${vm.readinessPercent}%` }}
          />
        </div>
      </div>

      {isOpen && (
        <ul className="space-y-1.5 border-t border-slate-100 px-3 pb-3 pt-2 dark:border-slate-800">
          {vm.items.map((item) => (
            <li
              key={item.id}
              className="flex items-start justify-between gap-3 rounded-xl px-2.5 py-2 hover:bg-slate-50 dark:hover:bg-slate-800/50"
            >
              <div className="flex min-w-0 items-start gap-2.5">
                <StatusIcon status={item.status} />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                      {item.title}
                    </span>
                    {item.isMandatory ? (
                      <span className="rounded bg-rose-50 px-1.5 py-0.5 text-[9px] font-bold uppercase text-rose-600 dark:bg-rose-950/50 dark:text-rose-300">
                        Zorunlu
                      </span>
                    ) : (
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[9px] font-bold uppercase text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                        Opsiyonel
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-[11px] leading-snug text-slate-500 dark:text-slate-400">
                    {item.description}
                  </p>
                </div>
              </div>

              {item.action && item.status !== 'ok' && (
                <button
                  type="button"
                  onClick={() => onAction(item)}
                  className="flex shrink-0 items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2 py-1 text-[10px] font-bold text-blue-700 transition-colors hover:bg-blue-100 dark:border-blue-800/60 dark:bg-blue-950/40 dark:text-blue-300 dark:hover:bg-blue-900/40 cursor-pointer"
                >
                  {item.action.label}
                  <ArrowRight className="h-3 w-3" />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
