import React from 'react'
import { CalendarDays, Download, RefreshCw } from 'lucide-react'
import { downloadICalFile, type CalendarEventItem } from '../index.utils'

interface TakvimHeaderProps {
  loadError: string | null
  loading: boolean
  filteredEvents: CalendarEventItem[]
  onToday: () => void
  onRefresh: () => void
}

export const TakvimHeader: React.FC<TakvimHeaderProps> = ({
  loadError,
  loading,
  filteredEvents,
  onToday,
  onRefresh
}) => (
  <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
    <div className="flex items-center gap-3 min-w-0">
      <div className="w-10 h-10 rounded-xl bg-blue-600/10 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
        <CalendarDays className="w-5 h-5" />
      </div>
      <div className="min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <h1 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white truncate">
            Doğrudan Temin Takvimi
          </h1>
          <span
            className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase border ${
              loadError
                ? 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800'
                : 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800'
            }`}
          >
            {loadError ? 'Bağlantı Hatası' : 'Canlı Akış'}
          </span>
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Doğrudan temin, EKAP/DTN bildirimi, sözleşme ve fatura/hakediş tarihlerini tek ekranda takip edin
        </p>
      </div>
    </div>

    <div className="flex items-center gap-2 flex-wrap">
      <button
        type="button"
        onClick={onToday}
        className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer transition-colors"
      >
        Bugün
      </button>
      <button
        type="button"
        onClick={onRefresh}
        disabled={loading}
        className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-50"
      >
        <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
        <span className="hidden sm:inline">Yenile</span>
      </button>
      <button
        type="button"
        onClick={() => downloadICalFile(filteredEvents)}
        className="h-9 px-3.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-sm cursor-pointer transition-colors"
      >
        <Download className="w-3.5 h-3.5" />
        <span>iCal (.ics) İndir</span>
      </button>
    </div>
  </header>
)
