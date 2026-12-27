import React from 'react'
import { Bell, CalendarDays, CheckCheck, RefreshCw, SlidersHorizontal } from 'lucide-react'
import type { NotificationStatus } from '../index.utils'

interface BildirimHeaderProps {
  status: NotificationStatus | null
  scanning: boolean
  activeCount: number
  showSettings: boolean
  onToggleSettings: () => void
  onOpenTakvim: () => void
  onScanNow: () => void
  onMarkAllRead: () => void
}

export const BildirimHeader: React.FC<BildirimHeaderProps> = ({
  status,
  scanning,
  activeCount,
  showSettings,
  onToggleSettings,
  onOpenTakvim,
  onScanNow,
  onMarkAllRead
}) => (
  <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
    <div className="flex items-center gap-3 min-w-0">
      <div className="w-10 h-10 rounded-xl bg-blue-600/10 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
        <Bell className="w-5 h-5" />
      </div>
      <div className="min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <h1 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white truncate">
            Bildirim Merkezi
          </h1>
          <span className="text-[10px] px-2 py-0.5 rounded-full font-bold uppercase border bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800">
            {status?.running && status?.workspaceOpen ? 'Canlı İzleme' : 'Geçmiş & Kayıt'}
          </span>
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Aktif uyarılar, EKAP/DTN sorumlulukları, kapattığınız bildirimler ve takvim kayıtları tek ekranda
        </p>
      </div>
    </div>

    <div className="flex items-center gap-2 flex-wrap">
      <button
        type="button"
        onClick={onToggleSettings}
        className={`h-9 px-3 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
          showSettings
            ? 'border-blue-300 bg-blue-50 text-blue-700 dark:border-blue-800 dark:bg-blue-950/40 dark:text-blue-300'
            : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
        }`}
      >
        <SlidersHorizontal className="w-3.5 h-3.5" />
        <span>Arka Plan &amp; Tray</span>
      </button>
      <button
        type="button"
        onClick={onOpenTakvim}
        className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 cursor-pointer transition-colors"
      >
        <CalendarDays className="w-3.5 h-3.5 text-blue-500" />
        <span>Doğrudan Temin Takvimi</span>
      </button>
      <button
        type="button"
        onClick={onScanNow}
        disabled={scanning}
        className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-50"
      >
        <RefreshCw className={`w-3.5 h-3.5 ${scanning ? 'animate-spin' : ''}`} />
        <span>Şimdi Tara</span>
      </button>
      {activeCount > 0 && (
        <button
          type="button"
          onClick={onMarkAllRead}
          className="h-9 px-3.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-sm cursor-pointer transition-colors"
        >
          <CheckCheck className="w-3.5 h-3.5" />
          <span>Tümünü Kapat / Oku</span>
        </button>
      )}
    </div>
  </header>
)
