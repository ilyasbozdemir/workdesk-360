import React, { useEffect } from 'react'
import { createPortal } from 'react-dom'
import {
  ArrowRight,
  CloudDownload,
  CloudUpload,
  Laptop,
  Network,
  ShieldAlert,
  X
} from 'lucide-react'
import type { MultiDeviceGuidance } from '../../../../../shared/types/devicePresence'
import type { PendingSoftConflict } from './MultiDeviceAwarenessBanner'

interface CloudConflictDialogProps {
  conflict: PendingSoftConflict | null
  guidance?: MultiDeviceGuidance | null
  isUploading?: boolean
  onStayLocal: () => void
  onAdoptCloudLatest?: () => void
  onForceUpload?: () => void
  onOpenNetworkSync?: () => void
}

function getConflictCopy(conflict: PendingSoftConflict): { title: string; description: string } {
  if (conflict.reason === 'REMOTE_UNCERTAIN') {
    return {
      title: 'Bulut sürümü doğrulanamadı',
      description:
        conflict.message ||
        'Buluttaki en güncel yedek doğrulanamadığı için yükleme durduruldu. Bağlantınızı kontrol edip tekrar deneyebilirsiniz.'
    }
  }
  if (conflict.reason === 'CONCURRENT_REVISION') {
    return {
      title: 'Eşzamanlı değişiklik tespit edildi',
      description:
        'Aynı sürüm üzerinden başka bir cihazda da değişiklik yapıldığı için her iki sürüm de korundu ve otomatik yükleme durduruldu.'
    }
  }
  return {
    title: 'Bulutta daha güncel bir sürüm var',
    description:
      'Eski bir verinin daha yeni bulut yedeğini ezmesini önlemek için yükleme durduruldu.'
  }
}

export function CloudConflictDialog({
  conflict,
  guidance,
  isUploading = false,
  onStayLocal,
  onAdoptCloudLatest,
  onForceUpload,
  onOpenNetworkSync
}: CloudConflictDialogProps): React.JSX.Element | null {
  useEffect(() => {
    if (!conflict) return
    const handleKeyDown = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopPropagation()
        onStayLocal()
      }
    }
    window.addEventListener('keydown', handleKeyDown, true)
    return () => window.removeEventListener('keydown', handleKeyDown, true)
  }, [conflict, onStayLocal])

  if (!conflict || typeof document === 'undefined') return null

  const copy = getConflictCopy(conflict)
  const hasRevisions =
    conflict.localRevision !== undefined && conflict.remoteRevision !== undefined
  const showNetworkOption = Boolean(
    conflict.suggestNetworkShare || (guidance && !guidance.networkSyncStatus.isActive)
  )

  const handleOpenNetwork = (): void => {
    onStayLocal()
    if (onOpenNetworkSync) {
      onOpenNetworkSync()
    } else {
      window.dispatchEvent(new CustomEvent('open-network-sync-modal'))
    }
  }

  return createPortal(
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="cloud-conflict-dialog-title"
      className="fixed inset-0 z-[120] flex items-center justify-center p-4 pointer-events-auto"
      style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
    >
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-slate-900/50 dark:bg-slate-950/70 backdrop-blur-[2px] animate-in fade-in duration-150"
        onClick={onStayLocal}
      />

      {/* Dialog */}
      <div className="relative z-10 w-full max-w-lg rounded-2xl border border-amber-200/90 bg-white shadow-2xl overflow-hidden dark:border-amber-500/30 dark:bg-slate-900 animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="flex items-start gap-3 px-5 py-4 border-b border-amber-100 bg-amber-50/70 dark:border-amber-500/20 dark:bg-amber-500/10">
          <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300">
            <ShieldAlert className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <h3
              id="cloud-conflict-dialog-title"
              className="text-sm font-bold text-slate-900 dark:text-white leading-snug"
            >
              {copy.title}
            </h3>
            <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
              Yerel çalışmanız korundu; otomatik üzerine yazma yapılmadı.
            </p>
          </div>
          <button
            type="button"
            onClick={onStayLocal}
            aria-label="Kapat"
            className="rounded-lg p-1 text-slate-400 transition-colors hover:bg-amber-100/70 hover:text-slate-600 dark:hover:bg-amber-500/20 dark:hover:text-slate-200 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="px-5 py-4 space-y-4">
          {hasRevisions && (
            <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2.5">
              <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 dark:border-slate-700 dark:bg-slate-800/70">
                <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  <Laptop className="h-3.5 w-3.5" />
                  <span>Bu Cihaz (Yerel)</span>
                </div>
                <div className="mt-1 text-base font-bold tabular-nums text-slate-800 dark:text-slate-100">
                  v{conflict.localRevision}
                </div>
              </div>

              <ArrowRight className="h-4 w-4 text-slate-400 shrink-0" />

              <div className="rounded-xl border border-amber-200 bg-amber-50/80 px-3.5 py-2.5 dark:border-amber-500/30 dark:bg-amber-500/10">
                <div className="flex items-center gap-1.5 text-[11px] font-medium text-amber-700 dark:text-amber-300">
                  <CloudDownload className="h-3.5 w-3.5" />
                  <span>Bulut (Güncel)</span>
                </div>
                <div className="mt-1 text-base font-bold tabular-nums text-amber-800 dark:text-amber-200">
                  v{conflict.remoteRevision}
                </div>
              </div>
            </div>
          )}

          <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            {copy.description}
          </p>

          {conflict.remoteDevices && conflict.remoteDevices.length > 0 && (
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              İlgili cihaz:{' '}
              <span className="font-semibold text-slate-700 dark:text-slate-200">
                {conflict.remoteDevices.join(', ')}
              </span>
            </p>
          )}

          {/* Primary & Safe Actions */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-1">
            {onAdoptCloudLatest && conflict.reason !== 'REMOTE_UNCERTAIN' && (
              <button
                type="button"
                onClick={onAdoptCloudLatest}
                disabled={isUploading}
                className="flex-1 inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-50"
              >
                <CloudDownload className="h-4 w-4 shrink-0" />
                <span>Buluttaki Sürümü Al</span>
              </button>
            )}

            <button
              type="button"
              onClick={onStayLocal}
              disabled={isUploading}
              className="flex-1 inline-flex cursor-pointer items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              Şimdilik Yerelde Devam Et
            </button>
          </div>

          {onAdoptCloudLatest && conflict.reason !== 'REMOTE_UNCERTAIN' && (
            <p className="text-[11px] text-slate-500 dark:text-slate-400 text-center">
              Buluttaki sürümü almadan önce mevcut yerel dosyanız otomatik olarak{' '}
              <span className="font-mono font-semibold">.bak</span> yedeğiyle korunur.
            </p>
          )}

          {/* Network Share Hint */}
          {showNetworkOption && (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-indigo-200/80 bg-indigo-50/70 px-3.5 py-2.5 dark:border-indigo-500/30 dark:bg-indigo-500/10">
              <div className="min-w-0 text-[11px] leading-snug text-indigo-800 dark:text-indigo-200">
                Aynı ağda birden fazla cihazla çalışıyorsanız çakışma yaşamamak için{' '}
                <strong>Ağ Paylaşımı</strong> modülünü kullanabilirsiniz.
              </div>
              <button
                type="button"
                onClick={handleOpenNetwork}
                className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg bg-indigo-600 px-2.5 py-1.5 text-[11px] font-semibold text-white transition-colors hover:bg-indigo-700"
              >
                <Network className="h-3.5 w-3.5" />
                <span>Geçiş Yap</span>
              </button>
            </div>
          )}
        </div>

        {/* Separated Override Action Footer */}
        {onForceUpload && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/80 px-5 py-3 dark:border-slate-800 dark:bg-slate-900/80">
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              Yerel verinin en güncel olduğuna eminseniz:
            </span>
            <button
              type="button"
              onClick={onForceUpload}
              disabled={isUploading}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold text-amber-800 transition-colors hover:bg-amber-50 disabled:opacity-50 dark:border-amber-500/40 dark:bg-slate-800 dark:text-amber-300 dark:hover:bg-amber-500/15"
            >
              <CloudUpload className="h-3.5 w-3.5" />
              <span>Yine de Bu Sürümü Yükle</span>
            </button>
          </div>
        )}
      </div>
    </div>,
    document.body
  )
}
