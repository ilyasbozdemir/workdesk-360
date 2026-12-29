import React, { Suspense, lazy, useEffect, useRef, useState } from 'react'
import { ArrowUpRight, Cloud, Globe, Shield, Wifi, WifiOff } from 'lucide-react'
const GoogleDriveModal = lazy(() =>
  import('../../ui/GoogleDriveModal').then((m) => ({
    default: m.GoogleDriveModal
  }))
)
import { useSyncStore } from '../../../store/syncStore'
import { useOnlineStatus } from '../../../hooks/useOnlineStatus'
import {
  ServerSyncForm,
  PocketBaseSyncForm,
  MinIOSyncForm,
  GDriveSyncForm
} from './SyncProviderForms'
import { useClickOutside } from '../../../hooks/useClickOutside'

type SyncProviderId = 'server' | 'pocketbase' | 'minio' | 'gdrive'

interface SyncPopoverProps {
  placement?: 'header' | 'footer'
  localIp?: string | null
  onOpenNetworkSync?: () => void
}

export function SyncPopover({
  placement = 'footer',
  localIp,
  onOpenNetworkSync
}: SyncPopoverProps): React.JSX.Element {
  const [showSyncPopover, setShowSyncPopover] = useState(false)
  const [showGDriveModal, setShowGDriveModal] = useState(false)
  const isOnline = useOnlineStatus()
  const syncRef = useRef<HTMLDivElement>(null)

  const { isOnlineMode, activeProvider, setActiveProvider, loadSettings } = useSyncStore()

  useEffect(() => {
    loadSettings()
  }, [loadSettings])

  useClickOutside(syncRef, () => setShowSyncPopover(false), showSyncPopover)

  const isConnected = isOnline && isOnlineMode
  const isFooter = placement === 'footer'
  const statusLabel = !isOnline
    ? 'İnternet yok'
    : !isOnlineMode
      ? 'Yerel mod'
      : 'Çevrimiçi'

  return (
    <div className="relative" ref={syncRef}>
      {isFooter ? (
        <button
          type="button"
          onClick={() => setShowSyncPopover((prev) => !prev)}
          aria-expanded={showSyncPopover}
          aria-haspopup="dialog"
          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md border text-[11px] font-medium transition-colors cursor-pointer ${
            isConnected
              ? 'bg-emerald-50/70 text-emerald-700 border-emerald-200/80 hover:bg-emerald-100/80 dark:bg-emerald-950/30 dark:text-emerald-300 dark:border-emerald-900/60 dark:hover:bg-emerald-950/50'
              : 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100/80 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800 dark:hover:bg-amber-950/60'
          }`}
          title={`Ağ İşlemleri — ${statusLabel}${localIp ? ` • LAN: ${localIp}` : ''}`}
        >
          <span
            className={`w-1.5 h-1.5 rounded-full shrink-0 ${
              isConnected ? 'bg-emerald-500' : 'bg-amber-500'
            }`}
            aria-hidden
          />
          {isConnected ? (
            <Globe className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" />
          ) : (
            <WifiOff className="w-3 h-3 text-amber-600 dark:text-amber-400 shrink-0" />
          )}
          <span>Ağ İşlemleri</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setShowSyncPopover((prev) => !prev)}
          aria-expanded={showSyncPopover}
          aria-haspopup="dialog"
          className={`h-7 px-2 rounded-lg text-[10px] font-semibold border transition-all flex items-center gap-1.5 cursor-pointer ${
            !isOnlineMode
              ? 'bg-amber-500/10 text-amber-650 border-amber-500/20 dark:text-amber-400 hover:bg-amber-500/20'
              : isOnline
                ? 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20 dark:text-emerald-400 hover:bg-emerald-500/20'
                : 'bg-rose-500/10 text-rose-650 border-rose-500/20 dark:text-rose-400 hover:bg-rose-500/20'
          }`}
          title="Bulut Senkronizasyon"
        >
          <Cloud className="w-3.5 h-3.5" />
          <span
            className={`w-1.5 h-1.5 rounded-full ${
              !isOnlineMode
                ? 'bg-amber-500 animate-pulse'
                : isOnline
                  ? 'bg-emerald-500 animate-pulse'
                  : 'bg-rose-500 animate-pulse'
            }`}
          />
        </button>
      )}

      {showSyncPopover && (
        <div
          className={`absolute right-0 w-[360px] sm:w-[400px] max-w-[calc(100vw-32px)] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl p-4 space-y-3 z-[100] text-left animate-in fade-in overflow-y-auto custom-scrollbar ${
            isFooter ? 'bottom-full mb-2 slide-in-from-bottom-2' : 'top-full mt-2 slide-in-from-top-2'
          }`}
          style={{ maxHeight: 'min(540px, calc(100vh - 80px))' }}
        >
          <div className="border-b border-slate-100 dark:border-slate-800 pb-2 flex items-center justify-between">
            <div>
              <h4 className="text-xs font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                <Shield className="w-4 h-4 text-blue-500" />
                Ağ &amp; Bulut İşlemleri
              </h4>
              <p className="text-[10px] text-slate-500 mt-0.5 font-medium">
                Bulut senkronizasyonu ve yerel ağ paylaşımını yönetin.
              </p>
            </div>

            <div
              className={`px-2 py-0.5 rounded-full text-[9px] font-bold flex items-center gap-1 border ${
                isConnected
                  ? 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20'
                  : 'bg-amber-500/10 text-amber-600 border-amber-500/20'
              }`}
            >
              {isConnected ? (
                <Wifi className="w-3 h-3" />
              ) : (
                <WifiOff className="w-3 h-3" />
              )}
              {isConnected ? 'Çevrimiçi' : 'Çevrimdışı'}
            </div>
          </div>

          <div className="flex bg-slate-100 dark:bg-slate-955 p-1 rounded-xl gap-1 border border-slate-200/60 dark:border-slate-800/80">
            {[
              { id: 'server' as SyncProviderId, label: '🌐 API Sunucu' },
              { id: 'pocketbase' as SyncProviderId, label: '⚡ PocketBase' },
              { id: 'minio' as SyncProviderId, label: '🪣 MinIO / S3' },
              { id: 'gdrive' as SyncProviderId, label: '☁️ Drive' }
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveProvider(tab.id)}
                className={`flex-1 py-1.5 px-1 rounded-lg text-[10px] font-bold transition-all flex items-center justify-center gap-1 cursor-pointer ${
                  activeProvider === tab.id
                    ? 'bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-xs'
                    : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {activeProvider === 'server' && <ServerSyncForm />}
          {activeProvider === 'pocketbase' && <PocketBaseSyncForm />}
          {activeProvider === 'minio' && <MinIOSyncForm />}
          {activeProvider === 'gdrive' && (
            <GDriveSyncForm onOpenModal={() => setShowGDriveModal(true)} />
          )}

          {isFooter && onOpenNetworkSync && (
            <div className="border-t border-slate-100 dark:border-slate-800 pt-3">
              <button
                type="button"
                onClick={() => {
                  setShowSyncPopover(false)
                  onOpenNetworkSync()
                }}
                className="w-full flex items-center justify-between gap-2 p-2.5 rounded-xl border border-emerald-200/80 dark:border-emerald-900/60 bg-emerald-50/60 dark:bg-emerald-950/30 hover:bg-emerald-100/70 dark:hover:bg-emerald-950/50 transition-colors cursor-pointer group"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                    <Wifi className="w-4 h-4" />
                  </div>
                  <div className="text-left min-w-0">
                    <div className="text-[11px] font-bold text-slate-800 dark:text-slate-100 leading-tight">
                      Yerel Ağ Paylaşımı (LAN)
                    </div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400 font-mono truncate mt-0.5">
                      {localIp ? `IP: ${localIp}` : 'Aynı ağdaki cihazlarla eşitleyin'}
                    </div>
                  </div>
                </div>
                <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-400 shrink-0 group-hover:translate-x-0.5 transition-transform">
                  Aç
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </span>
              </button>
            </div>
          )}
        </div>
      )}

      {showGDriveModal && (
        <Suspense fallback={null}>
          <GoogleDriveModal isOpen={showGDriveModal} onClose={() => setShowGDriveModal(false)} />
        </Suspense>
      )}
    </div>
  )
}
