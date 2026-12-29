import React from 'react'
import { Search } from 'lucide-react'
import type { BildirimTabFilter } from '../index.utils'

interface BildirimToolbarProps {
  searchQuery: string
  onSearchChange: (q: string) => void
  filter: BildirimTabFilter
  onFilterChange: (f: BildirimTabFilter) => void
  stats: { total: number; active: number; closed: number; ekap: number }
  calendarCount: number
}

export const BildirimToolbar: React.FC<BildirimToolbarProps> = ({
  searchQuery,
  onSearchChange,
  filter,
  onFilterChange,
  stats,
  calendarCount
}) => (
  <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
    <div className="relative flex-1 max-w-md">
      <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
      <input
        type="text"
        value={searchQuery}
        onChange={(e) => onSearchChange(e.target.value)}
        placeholder="Bildirim başlığı, mesaj veya dosya no ara..."
        className="w-full h-9 pl-9 pr-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
      />
    </div>

    <div className="flex items-center gap-1.5 flex-wrap">
      {(
        [
          { id: 'all', label: `Tümü (${stats.total})` },
          { id: 'active', label: `Açık (${stats.active})` },
          { id: 'closed', label: `Kapattıklarım (${stats.closed})` },
          { id: 'ekap', label: `EKAP / DTN (${stats.ekap})` },
          { id: 'error', label: 'Kritik' },
          { id: 'warning', label: 'Uyarı' },
          { id: 'calendar', label: `Takvim (${calendarCount})` }
        ] as Array<{ id: BildirimTabFilter; label: string }>
      ).map((f) => (
        <button
          key={f.id}
          type="button"
          onClick={() => onFilterChange(f.id)}
          className={`h-7 px-2.5 rounded-full text-[11px] font-bold border transition-colors cursor-pointer ${
            filter === f.id
              ? 'bg-slate-900 text-white border-slate-900 dark:bg-slate-100 dark:text-slate-900'
              : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50'
          }`}
        >
          {f.label}
        </button>
      ))}
    </div>
  </section>
)
