import React from 'react'
import { ShieldCheck, Settings } from 'lucide-react'
import type { NotificationStatus } from '../index.utils'

interface BildirimSettingsBarProps {
  status: NotificationStatus | null
  onUpdateConfig: (partial: Record<string, boolean>) => void
  onOpenSettings: () => void
}

export const BildirimSettingsBar: React.FC<BildirimSettingsBarProps> = ({
  status,
  onUpdateConfig,
  onOpenSettings
}) => {
  if (!status || status.notificationConsentAsked !== false) return null

  return (
    <div className="rounded-2xl border border-blue-200 dark:border-blue-800/80 bg-blue-50/80 dark:bg-blue-950/35 p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="flex items-start gap-3 min-w-0">
        <div className="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0">
          <ShieldCheck className="w-4.5 h-4.5" />
        </div>
        <div className="min-w-0">
          <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100">
            Arka plan dosya takibi ve masaüstü bildirimlerine izin verin
          </h3>
          <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed">
            Uygulama pencere kapatıldığında sistem tepsisinde (tray) çalışmaya devam edip
            eksik evrak, EKAP/DTN ve yaklaşan teslim tarihlerini Windows bildirimi olarak
            iletebilir. Tercihlerinizi istediğiniz zaman Ayarlar ekranından değiştirebilirsiniz.
          </p>
        </div>
      </div>
      <div className="flex items-center gap-2 shrink-0 flex-wrap">
        <button
          type="button"
          onClick={onOpenSettings}
          className="h-8 px-3 rounded-lg border border-blue-200 dark:border-blue-800 bg-white/80 dark:bg-slate-900 text-xs font-semibold text-blue-700 dark:text-blue-300 hover:bg-white dark:hover:bg-slate-800 inline-flex items-center gap-1.5 cursor-pointer transition-colors"
        >
          <Settings className="w-3.5 h-3.5" />
          <span>Ayarlar</span>
        </button>
        <button
          type="button"
          onClick={() =>
            onUpdateConfig({
              notificationConsentAsked: true,
              desktopNotificationsEnabled: false
            })
          }
          className="h-8 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer transition-colors"
        >
          Şimdi Değil
        </button>
        <button
          type="button"
          onClick={() =>
            onUpdateConfig({
              notificationConsentAsked: true,
              enabled: true,
              desktopNotificationsEnabled: true,
              minimizeToTray: true
            })
          }
          className="h-8 px-3.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer transition-colors shadow-sm"
        >
          İzin Ver ve Aç
        </button>
      </div>
    </div>
  )
}
