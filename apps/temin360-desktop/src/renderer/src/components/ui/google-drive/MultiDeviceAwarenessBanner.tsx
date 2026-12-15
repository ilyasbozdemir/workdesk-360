import React, { useState } from 'react'
import {
  CheckCircle2,
  CloudDownload,
  CloudUpload,
  Info,
  Laptop,
  Network,
  RefreshCw,
  ShieldAlert,
  ChevronDown,
  ChevronUp
} from 'lucide-react'
import type {
  DevicePresenceState,
  MultiDeviceGuidance
} from '../../../../../shared/types/devicePresence'

export interface PendingSoftConflict {
  reason: 'REMOTE_NEWER' | 'CONCURRENT_REVISION' | 'REMOTE_UNCERTAIN'
  localRevision?: number
  remoteRevision?: number
  remoteDevices?: string[]
  suggestNetworkShare?: boolean
  message?: string
}

interface MultiDeviceAwarenessBannerProps {
  guidance: MultiDeviceGuidance | null
  pendingConflict?: PendingSoftConflict | null
  loading?: boolean
  onRefresh?: () => void
  onOpenNetworkSync?: () => void
  onStayLocal?: () => void
  onAdoptCloudLatest?: () => void
  onForceUpload?: () => void
}

function formatRelativeTime(iso: string | null | undefined): string {
  if (!iso) return 'Bilinmiyor'
  const ts = Date.parse(iso)
  if (!Number.isFinite(ts)) return 'Bilinmiyor'
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000))
  if (diffSec < 45) return 'Az önce'
  const diffMin = Math.floor(diffSec / 60)
  if (diffMin < 60) return `${diffMin} dk önce`
  const diffHour = Math.floor(diffMin / 60)
  if (diffHour < 24) return `${diffHour} sa önce`
  return `${Math.floor(diffHour / 24)} gün önce`
}

const STATE_BADGE: Record<
  DevicePresenceState,
  { label: string; dot: string; pill: string }
> = {
  active: {
    label: 'Aktif',
    dot: 'bg-emerald-500',
    pill: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30'
  },
  uncertain: {
    label: 'Belirsiz',
    dot: 'bg-amber-500',
    pill: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30'
  },
  offline: {
    label: 'Çevrimdışı',
    dot: 'bg-slate-400',
    pill: 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700'
  }
}

export const MultiDeviceAwarenessBanner: React.FC<MultiDeviceAwarenessBannerProps> = ({
  guidance,
  pendingConflict,
  loading = false,
  onRefresh,
  onOpenNetworkSync,
  onStayLocal,
  onAdoptCloudLatest,
  onForceUpload
}) => {
  const [showDevices, setShowDevices] = useState(false)

  const hasConflictCard = Boolean(pendingConflict)
  const showScenarioCard = Boolean(guidance && guidance.scenario !== 'NONE')
  const devices = guidance?.devices ?? []

  if (!hasConflictCard && !showScenarioCard && devices.length <= 1) {
    return null
  }

  const handleOpenNetwork = (): void => {
    if (onOpenNetworkSync) {
      onOpenNetworkSync()
    } else {
      window.dispatchEvent(new CustomEvent('open-network-sync-modal'))
    }
  }

  return (
    <div className="space-y-3">
      {/* Yumuşak, diretmeyen çakışma & sürüm rehberi */}
      {pendingConflict && (
        <div className="rounded-xl border border-amber-200/90 bg-amber-50/70 p-4 text-slate-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-slate-100">
          <div className="flex items-start gap-3">
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
            <div className="min-w-0 flex-1 space-y-2">
              <div>
                <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                  {pendingConflict.reason === 'REMOTE_UNCERTAIN'
                    ? 'Bulut sürümü doğrulanamadı — yerel çalışmanız güvende'
                    : pendingConflict.reason === 'CONCURRENT_REVISION'
                      ? 'Başka bir cihazda da bu sürüm güncellenmiş görünüyor'
                      : 'Bulutta daha güncel bir sürüm var; yerel çalışmanız korundu'}
                </h4>
                <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  {pendingConflict.message ||
                    'Herhangi bir veri kaybı olmaması için otomatik üzerine yazma yapılmadı. Nasıl devam etmek istediğinizi aşağıdan güvenle seçebilirsiniz.'}
                </p>
                {pendingConflict.remoteRevision !== undefined &&
                  pendingConflict.localRevision !== undefined && (
                    <p className="mt-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      Yerel sürüm: <strong>v{pendingConflict.localRevision}</strong> · Bulut sürümü:{' '}
                      <strong>v{pendingConflict.remoteRevision}</strong>
                      {pendingConflict.remoteDevices && pendingConflict.remoteDevices.length > 0
                        ? ` · Diğer cihaz: ${pendingConflict.remoteDevices.join(', ')}`
                        : ''}
                    </p>
                  )}
              </div>

              {/* Yumuşak, açıklayıcı eylem seçenekleri */}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                {onStayLocal && (
                  <button
                    type="button"
                    onClick={onStayLocal}
                    className="cursor-pointer rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                  >
                    Şimdilik Yerelde Devam Et
                  </button>
                )}

                {onAdoptCloudLatest && pendingConflict.reason !== 'REMOTE_UNCERTAIN' && (
                  <button
                    type="button"
                    onClick={onAdoptCloudLatest}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-blue-700"
                  >
                    <CloudDownload className="h-3.5 w-3.5" />
                    Buluttaki Sürümü Al (Yerel .bak Koru)
                  </button>
                )}

                {!guidance?.networkSyncStatus.isActive && (
                  <button
                    type="button"
                    onClick={handleOpenNetwork}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 transition-colors hover:bg-indigo-100 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-300"
                  >
                    <Network className="h-3.5 w-3.5" />
                    Ağ Paylaşımına Geç
                  </button>
                )}

                {onForceUpload && (
                  <button
                    type="button"
                    onClick={onForceUpload}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-amber-300 bg-transparent px-3 py-1.5 text-xs font-medium text-amber-800 transition-colors hover:bg-amber-100/70 dark:border-amber-500/40 dark:text-amber-300 dark:hover:bg-amber-500/20"
                  >
                    <CloudUpload className="h-3.5 w-3.5" />
                    Yine de Bu Sürümü Yükle
                  </button>
                )}
              </div>

              {guidance?.networkAlternativeNote && (
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {guidance.networkAlternativeNote}
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Senaryo A / B / D: Çoklu Cihaz & Kurum/Birim Farkındalığı Kartı */}
      {showScenarioCard && guidance && !pendingConflict && (
        <div
          className={`rounded-xl border p-3.5 text-xs ${
            guidance.scenario === 'NETWORK_SYNC_ACTIVE'
              ? 'border-emerald-200 bg-emerald-50/70 text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200'
              : guidance.severity === 'warning'
                ? 'border-amber-200 bg-amber-50/70 text-amber-950 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-100'
                : 'border-blue-200 bg-blue-50/70 text-blue-950 dark:border-blue-500/30 dark:bg-blue-500/10 dark:text-blue-100'
          }`}
        >
          <div className="flex items-start gap-2.5">
            {guidance.scenario === 'NETWORK_SYNC_ACTIVE' ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
            ) : guidance.severity === 'warning' ? (
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
            ) : (
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" />
            )}

            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="font-semibold">{guidance.title}</div>
              <p className="leading-relaxed opacity-90">{guidance.message}</p>
              {guidance.detailNote && (
                <p className="text-[11px] opacity-75">{guidance.detailNote}</p>
              )}

              <div className="flex flex-wrap items-center gap-2 pt-1">
                {guidance.suggestNetworkShare && !guidance.networkSyncStatus.isActive && (
                  <button
                    type="button"
                    onClick={handleOpenNetwork}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-[11px] font-semibold text-white transition-colors hover:bg-indigo-700"
                  >
                    <Network className="h-3.5 w-3.5" />
                    Ağ Paylaşımı Modülünü Aç
                  </button>
                )}

                {guidance.canSafeAdopt && onAdoptCloudLatest && (
                  <button
                    type="button"
                    onClick={onAdoptCloudLatest}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-[11px] font-semibold text-white transition-colors hover:bg-blue-700"
                  >
                    <CloudDownload className="h-3.5 w-3.5" />
                    Güncel Sürümü Güvenle Al
                  </button>
                )}
              </div>

              {guidance.suggestNetworkShare && guidance.networkAlternativeNote && (
                <p className="text-[11px] opacity-70">{guidance.networkAlternativeNote}</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Kurum / Birim Bazlı Cihaz Görünürlüğü Tablosu */}
      {devices.length > 0 && (
        <div className="rounded-xl border border-slate-200/90 bg-white dark:border-slate-700/80 dark:bg-slate-900/60">
          <div className="flex items-center justify-between px-3.5 py-2.5">
            <button
              type="button"
              onClick={() => setShowDevices((v) => !v)}
              className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200"
            >
              <Laptop className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              <span>Kurum / Birim Cihaz Durumu ({devices.length})</span>
              {showDevices ? (
                <ChevronUp className="h-3.5 w-3.5 text-slate-400" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
              )}
            </button>

            {onRefresh && (
              <button
                type="button"
                onClick={onRefresh}
                disabled={loading}
                className="inline-flex cursor-pointer items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                title="Cihaz durumunu yenile"
              >
                <RefreshCw className={`h-3 w-3 ${loading ? 'animate-spin' : ''}`} />
                Yenile
              </button>
            )}
          </div>

          {(showDevices || devices.length > 1) && (
            <div className="overflow-x-auto border-t border-slate-100 dark:border-slate-800">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="bg-slate-50/80 text-[11px] font-semibold text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">
                    <th className="px-3.5 py-2">Cihaz</th>
                    <th className="px-3.5 py-2">Kurum / Birim</th>
                    <th className="px-3.5 py-2">Durum</th>
                    <th className="px-3.5 py-2 text-right">Son Aktiflik</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {devices.map((dev) => {
                    const badge = STATE_BADGE[dev.state]
                    return (
                      <tr key={dev.deviceId} className="text-slate-700 dark:text-slate-200">
                        <td className="px-3.5 py-2 font-medium">
                          <span>{dev.deviceName}</span>
                          {dev.isCurrentDevice && (
                            <span className="ml-1.5 rounded bg-blue-50 px-1.5 py-0.5 text-[10px] font-semibold text-blue-700 dark:bg-blue-500/20 dark:text-blue-300">
                              Bu cihaz
                            </span>
                          )}
                          {dev.isSameProject && !dev.isCurrentDevice && (
                            <span className="ml-1.5 rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700 dark:bg-amber-500/20 dark:text-amber-300">
                              Aynı dosya
                            </span>
                          )}
                        </td>
                        <td className="px-3.5 py-2 text-[11px] text-slate-500 dark:text-slate-400">
                          {dev.kurumDisplay} / {dev.birimDisplay}
                        </td>
                        <td className="px-3.5 py-2">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${badge.pill}`}
                          >
                            <span className={`h-1.5 w-1.5 rounded-full ${badge.dot}`} />
                            {badge.label}
                          </span>
                        </td>
                        <td className="px-3.5 py-2 text-right text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                          {formatRelativeTime(dev.lastActiveAt)}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
