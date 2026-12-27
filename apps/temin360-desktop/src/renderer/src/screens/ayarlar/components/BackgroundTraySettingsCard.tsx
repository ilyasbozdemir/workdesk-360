import React, { useCallback, useEffect, useState } from 'react'
import { Bell, BellRing, MonitorDown, Power } from 'lucide-react'
import type { NotificationStatus } from '../../bildirimler/index.utils'

interface ToggleRowProps {
  icon: React.ReactNode
  title: string
  description: string
  checked: boolean
  disabled?: boolean
  onChange: (next: boolean) => void
}

const ToggleRow: React.FC<ToggleRowProps> = ({
  icon,
  title,
  description,
  checked,
  disabled,
  onChange
}) => (
  <button
    type="button"
    disabled={disabled}
    onClick={() => onChange(!checked)}
    className={`w-full text-left p-3.5 rounded-xl border transition-all flex items-start gap-3 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${
      checked
        ? 'border-blue-200 bg-blue-50/60 dark:border-blue-800/70 dark:bg-blue-950/30'
        : 'border-slate-200 bg-slate-50/50 hover:bg-slate-100/70 dark:border-slate-800 dark:bg-slate-950/40 dark:hover:bg-slate-800/60'
    }`}
  >
    <div
      className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
        checked
          ? 'bg-blue-600 text-white'
          : 'bg-slate-200/80 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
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

export const BackgroundTraySettingsCard: React.FC = () => {
  const [status, setStatus] = useState<NotificationStatus | null>(null)
  const [saving, setSaving] = useState(false)
  const [savedNotice, setSavedNotice] = useState(false)

  const loadStatus = useCallback(async () => {
    try {
      const notifApi = (window.api as any)?.notifications
      if (!notifApi?.getStatus) return
      const st = await notifApi.getStatus()
      if (st) setStatus(st)
    } catch {
      // IPC henüz hazır değilse sessiz geç
    }
  }, [])

  useEffect(() => {
    void loadStatus()
  }, [loadStatus])

  const handleUpdate = async (partial: Record<string, boolean>) => {
    const notifApi = (window.api as any)?.notifications
    if (!notifApi?.updateConfig) return
    setSaving(true)
    try {
      const next = await notifApi.updateConfig({
        ...partial,
        notificationConsentAsked: true
      })
      if (next) setStatus(next)
      setSavedNotice(true)
      window.setTimeout(() => setSavedNotice(false), 1800)
    } finally {
      setSaving(false)
    }
  }

  if (!status) return null

  return (
    <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4 shadow-xs">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
        <div className="space-y-1">
          <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200 flex items-center gap-2">
            <BellRing className="w-4 h-4 text-blue-500" />
            <span>Arka Plan Takip &amp; Sistem Tepsisi (Tray) Ayarları</span>
            {savedNotice && (
              <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-800">
                Cihaza kaydedildi ✓
              </span>
            )}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed max-w-2xl">
            Bu tercihler çalışma alanından bağımsız olarak cihazınızda saklanır ve değişiklikler anında uygulanır.
          </p>
        </div>
        <span
          className={`px-3 py-1 rounded-full text-xs font-bold border shrink-0 self-start ${
            status.enabled
              ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60'
              : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700'
          }`}
        >
          {status.enabled ? 'Canlı İzleme Açık' : 'İzleme Kapalı'}
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
        <ToggleRow
          icon={<Bell className="w-4 h-4" />}
          title="Arka Plan Dosya İzleme"
          description="Açık çalışma alanındaki dosyaları her 60 saniyede bir eksik evrak, süre ve EKAP açısından tarar."
          checked={Boolean(status.enabled)}
          disabled={saving}
          onChange={(next) => void handleUpdate({ enabled: next })}
        />
        <ToggleRow
          icon={<BellRing className="w-4 h-4" />}
          title="Masaüstü Bildirimleri"
          description="Kritik ve uyarı niteliğindeki yeni bulguları Windows bildirimi olarak gösterir."
          checked={Boolean(status.desktopNotificationsEnabled)}
          disabled={saving}
          onChange={(next) => void handleUpdate({ desktopNotificationsEnabled: next })}
        />
        <ToggleRow
          icon={<MonitorDown className="w-4 h-4" />}
          title="Kapatınca Sistem Tepsisinde Kal"
          description="Pencere kapatıldığında (X) uygulamayı tamamen kapatmak yerine sistem tepsisinde gizli çalıştırır. Tam çıkış için tepsi menüsündeki Çıkış'ı kullanın."
          checked={Boolean(status.minimizeToTray)}
          disabled={saving}
          onChange={(next) => void handleUpdate({ minimizeToTray: next })}
        />
        <ToggleRow
          icon={<Power className="w-4 h-4" />}
          title="Açılışta Arka Planda Başlat"
          description="Bilgisayar açıldığında pencereyi göstermeden doğrudan sistem tepsisinde başlatır."
          checked={Boolean(status.launchAtLogin)}
          disabled={saving}
          onChange={(next) => void handleUpdate({ launchAtLogin: next, startHidden: true })}
        />
      </div>
    </div>
  )
}
