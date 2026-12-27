import React from 'react'
import { AlertTriangle } from 'lucide-react'

interface TakvimStatsProps {
  total: number
  thisMonth: number
  upcoming: number
  overdue: number
  monthLabel: string
}

export const TakvimStats: React.FC<TakvimStatsProps> = ({
  total,
  thisMonth,
  upcoming,
  overdue,
  monthLabel
}) => (
  <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 shadow-2xs">
      <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
        Toplam Etkinlik
      </div>
      <div className="text-2xl font-black text-slate-900 dark:text-white mt-0.5">{total}</div>
    </div>
    <div className="rounded-2xl border border-blue-200/80 dark:border-blue-900/60 bg-blue-50/50 dark:bg-blue-950/20 p-3.5 shadow-2xs">
      <div className="text-[11px] font-semibold text-blue-700 dark:text-blue-300">
        Bu Ay ({monthLabel.split(' ')[0]})
      </div>
      <div className="text-2xl font-black text-blue-700 dark:text-blue-300 mt-0.5">
        {thisMonth}
      </div>
    </div>
    <div className="rounded-2xl border border-amber-200/80 dark:border-amber-900/60 bg-amber-50/50 dark:bg-amber-950/20 p-3.5 shadow-2xs">
      <div className="text-[11px] font-semibold text-amber-700 dark:text-amber-300">
        Yaklaşan (7 Gün)
      </div>
      <div className="text-2xl font-black text-amber-700 dark:text-amber-300 mt-0.5">
        {upcoming}
      </div>
    </div>
    <div className="rounded-2xl border border-rose-200/80 dark:border-rose-900/60 bg-rose-50/50 dark:bg-rose-950/20 p-3.5 shadow-2xs">
      <div className="text-[11px] font-semibold text-rose-700 dark:text-rose-300 flex items-center gap-1">
        <AlertTriangle className="w-3.5 h-3.5" />
        Geciken İşlem
      </div>
      <div className="text-2xl font-black text-rose-700 dark:text-rose-300 mt-0.5">{overdue}</div>
    </div>
  </section>
)
