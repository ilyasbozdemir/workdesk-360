import React from 'react'
import { Search, CheckCircle2, AlertTriangle, Clock } from 'lucide-react'
import { cn } from '../../../utils/cn'
import type { PfaFilterDurum, PfaStatsData } from '../index.utils'

interface PfaToolbarProps {
  searchQuery: string
  onSearchChange: (q: string) => void
  filterDurum: PfaFilterDurum
  onFilterChange: (f: PfaFilterDurum) => void
  totalCount: number
  stats: PfaStatsData
}

export function PfaToolbar({
  searchQuery,
  onSearchChange,
  filterDurum,
  onFilterChange,
  totalCount,
  stats
}: PfaToolbarProps): React.JSX.Element {
  return (
    <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
      <div className="relative flex-1 max-w-md">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          placeholder="Temin No, Konu, Birim veya Kazanan Firma ara..."
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          className="w-full pl-10 pr-4 py-2.5 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
      </div>

      <div className="flex flex-wrap items-center gap-1.5 text-xs">
        <button
          type="button"
          onClick={() => onFilterChange('all')}
          className={cn(
            'px-3 py-1.5 rounded-xl font-bold transition-colors cursor-pointer',
            filterDurum === 'all'
              ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
              : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
          )}
        >
          Tümü ({totalCount})
        </button>
        <button
          type="button"
          onClick={() => onFilterChange('yeterli')}
          className={cn(
            'px-3 py-1.5 rounded-xl font-bold transition-colors cursor-pointer flex items-center gap-1',
            filterDurum === 'yeterli'
              ? 'bg-emerald-600 text-white'
              : 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100'
          )}
        >
          <CheckCircle2 className="w-3.5 h-3.5" />
          <span>≥3 Teklif Havuzu ({stats.yeterliTeklif})</span>
        </button>
        <button
          type="button"
          onClick={() => onFilterChange('eksik')}
          className={cn(
            'px-3 py-1.5 rounded-xl font-bold transition-colors cursor-pointer flex items-center gap-1',
            filterDurum === 'eksik'
              ? 'bg-amber-600 text-white'
              : 'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 hover:bg-amber-100'
          )}
        >
          <AlertTriangle className="w-3.5 h-3.5" />
          <span>1-2 Teklif ({stats.eksikTeklif})</span>
        </button>
        <button
          type="button"
          onClick={() => onFilterChange('bekliyor')}
          className={cn(
            'px-3 py-1.5 rounded-xl font-bold transition-colors cursor-pointer flex items-center gap-1',
            filterDurum === 'bekliyor'
              ? 'bg-slate-700 text-white'
              : 'bg-slate-100 dark:bg-slate-800 text-slate-500 hover:bg-slate-200'
          )}
        >
          <Clock className="w-3.5 h-3.5" />
          <span>Teklif Kaydı Yok ({stats.teklifBekleyen})</span>
        </button>
      </div>
    </div>
  )
}
