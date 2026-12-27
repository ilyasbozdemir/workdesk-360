import React from 'react'
import { Bell, BellRing, MonitorDown, Power, ShieldCheck, X } from 'lucide-react'
import type { NotificationStatus } from '../index.utils'

interface BildirimSettingsBarProps {
  status: NotificationStatus | null
  showSettings: boolean
  onUpdateConfig: (partial: Record<string, boolean>) => void
  onCloseSettings: () => void
}

interface ToggleRowProps {
  icon: React.ReactNode
  title: string
  description: string
  checked: boolean
  onChange: (next: boolean) => void
}

const ToggleRow: React.FC<ToggleRowProps> = ({ icon, title, description, checked, onChange }) => (
  <button
    type="button"
    onClick={() => onChange(!checked)}
    className={`w-full text-left p-3 rounded-xl border transition-all flex items-start gap-3 cursor-pointer ${
      checked
        ? 'border-blue-200 bg-blue-50/60 dark:border-blue-800/70 dark:bg-blue-950/30'
        : 'border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:hover:bg-slate-800/60'
    }`}
  >
    <div
      className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
        checked
          ? 'bg-blue-600 text-white'
          : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
      }`}
    >
      {icon}
    </div>
    <div className="flex-1 min-w-0">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-bold text-slate-900 dark:text-slate-100">{title}</span>
        <span
          className={`w-8 h-4.5 rounded-full relative transition-colors shrink-0 inline-flex items-center px-0.5 ${
            checked ? 'bg-blue-600' : 'bg-slate-300 dark:bg-slate-700'
          }`}
        >
          <span
            className={`w-3.5 h-3.5 rounded-full bg-white shadow transition-transform ${
              checked ? 'translate-x-3.5' : 'translate-x-0'
            }`}
          />
        </span>
      </div>
      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
        {description}
      </p>
    </div>
  </button>
)

export const BildirimSettingsBar: React.FC<BildirimSettingsBarProps> = ({
  status,
  showSettings,
  onUpdateConfig,
  onCloseSettings
}) => {
  if (!status) return null

  const needsConsent = status.notificationConsentAsked === false

  return (
    <div className="space-y-3">
      {needsConsent && (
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
                iletebilir.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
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
      )}

      {showSettings && (
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100">
                Arka Plan Takip &amp; Sistem Tepsisi (Tray) Ayarları
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Bu tercihler çalışma alanından bağımsız olarak cihazınızda saklanır.
              </p>
            </div>
            <button
              type="button"
              onClick={onCloseSettings}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer transition-colors"
              title="Ayarları gizle"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            <ToggleRow
              icon={<Bell className="w-4 h-4" />}
              title="Arka Plan Dosya İzleme"
              description="Açık çalışma alanındaki dosyaları her 60 saniyede bir eksik evrak, süre ve EKAP açısından tarar."
              checked={Boolean(status.enabled)}
              onChange={(next) => onUpdateConfig({ enabled: next })}
            />
            <ToggleRow
              icon={<BellRing className="w-4 h-4" />}
              title="Masaüstü Bildirimleri"
              description="Kritik ve uyarı niteliğindeki yeni bulguları Windows bildirimi olarak gösterir."
              checked={Boolean(status.desktopNotificationsEnabled)}
              onChange={(next) =>
                onUpdateConfig({
                  desktopNotificationsEnabled: next,
                  notificationConsentAsked: true
                })
              }
            />
            <ToggleRow
              icon={<MonitorDown className="w-4 h-4" />}
              title="Kapatınca Sistem Tepsisinde Kal"
              description="Pencere kapatıldığında (X) uygulamayı tamamen kapatmak yerine sistem tepsisinde gizli çalıştırır. Tam çıkış için tepsi menüsündeki Çıkış'ı kullanın."
              checked={Boolean(status.minimizeToTray)}
              onChange={(next) => onUpdateConfig({ minimizeToTray: next })}
            />
            <ToggleRow
              icon={<Power className="w-4 h-4" />}
              title="Açılışta Arka Planda Başlat"
              description="Bilgisayar açıldığında pencereyi göstermeden doğrudan sistem tepsisinde başlatır."
              checked={Boolean(status.launchAtLogin)}
              onChange={(next) => onUpdateConfig({ launchAtLogin: next, startHidden: true })}
            />
          </div>
        </section>
      )}
    </div>
  )
}
