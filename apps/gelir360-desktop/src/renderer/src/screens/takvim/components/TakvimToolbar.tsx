import React from 'react'
import { LayoutGrid, List, Search } from 'lucide-react'
import {
  CALENDAR_EVENT_META,
  type CalendarEventType,
  type CalendarFilterMode,
  type CalendarViewMode
} from '../index.utils'

interface TakvimToolbarProps {
  searchQuery: string
  onSearchChange: (q: string) => void
  filterMode: CalendarFilterMode
  onFilterChange: (mode: CalendarFilterMode) => void
  viewMode: CalendarViewMode
  onViewModeChange: (mode: CalendarViewMode) => void
  totalCount: number
  overdueCount: number
}

export const TakvimToolbar: React.FC<TakvimToolbarProps> = ({
  searchQuery,
  onSearchChange,
  filterMode,
  onFilterChange,
  viewMode,
  onViewModeChange,
  totalCount,
  overdueCount
}) => (
  <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
    <div className="relative flex-1 max-w-md">
      <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
      <input
        type="text"
        value={searchQuery}
        onChange={(e) => onSearchChange(e.target.value)}
        placeholder="Dosya no, konu veya etkinlik ara..."
        className="w-full h-9 pl-9 pr-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
      />
    </div>

    <div className="flex items-center gap-1.5 flex-wrap">
      <button
        type="button"
        onClick={() => onFilterChange('all')}
        className={`h-7 px-2.5 rounded-full text-[11px] font-bold border transition-colors cursor-pointer ${
          filterMode === 'all'
            ? 'bg-slate-900 text-white border-slate-900 dark:bg-slate-100 dark:text-slate-900'
            : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50'
        }`}
      >
        Tümü ({totalCount})
      </button>
      {(Object.keys(CALENDAR_EVENT_META) as CalendarEventType[]).map((type) => {
        const meta = CALENDAR_EVENT_META[type]
        const active = filterMode === type
        return (
          <button
            key={type}
            type="button"
            onClick={() => onFilterChange(type)}
            className={`h-7 px-2.5 rounded-full text-[11px] font-bold border transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
              active
                ? meta.chipActiveClass
                : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50'
            }`}
          >
            <span className={`w-2 h-2 rounded-full ${active ? 'bg-white' : meta.dotClass}`} />
            {meta.label}
          </button>
        )
      })}
      <button
        type="button"
        onClick={() => onFilterChange('overdue')}
        className={`h-7 px-2.5 rounded-full text-[11px] font-bold border transition-colors cursor-pointer ${
          filterMode === 'overdue'
            ? 'bg-rose-600 text-white border-rose-600'
            : 'bg-white dark:bg-slate-900 text-rose-600 dark:text-rose-400 border-rose-200 dark:border-rose-900/60 hover:bg-rose-50'
        }`}
      >
        Geciken ({overdueCount})
      </button>
    </div>

    <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800 p-1 shrink-0 self-start lg:self-auto">
      <button
        type="button"
        onClick={() => onViewModeChange('month')}
        className={`h-7 px-2.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
          viewMode === 'month'
            ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-2xs'
            : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
        }`}
      >
        <LayoutGrid className="w-3.5 h-3.5" />
        Ay
      </button>
      <button
        type="button"
        onClick={() => onViewModeChange('list')}
        className={`h-7 px-2.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
          viewMode === 'list'
            ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-2xs'
            : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
        }`}
      >
        <List className="w-3.5 h-3.5" />
        Ajanda
      </button>
    </div>
  </section>
)
