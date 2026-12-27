import React, { useEffect, useRef, useState } from 'react'
import {
  AlertTriangle,
  Cloud,
  CloudDownload,
  CloudOff,
  CloudUpload,
  Info,
  Loader2,
  RefreshCw,
  ShieldCheck
} from 'lucide-react'
import { Modal } from '../ui/Modal'
import { CloudConflictDialog } from '../ui/google-drive/CloudConflictDialog'
import type { PendingSoftConflict } from '../ui/google-drive/MultiDeviceAwarenessBanner'
import {
  formatFileSize,
  evaluateNewerVersion,
  type GDriveFile
} from '../ui/google-drive/gdriveUtils'
import { useWorkspaceStore } from '../../store/workspaceStore'
import { useClickOutside } from '../../hooks/useClickOutside'
import { useOnlineStatus } from '../../hooks/useOnlineStatus'
import { dialogs } from '@renderer/components/ui/alertDialogContext'

export function GoogleDriveFooterWidget(): React.JSX.Element | null {
  const { fileName, activeMeta } = useWorkspaceStore()
  const [isConfigured, setIsConfigured] = useState(false)
  const [authError, setAuthError] = useState(false)
  const [isChecking, setIsChecking] = useState(false)
  const [isUpdating, setIsUpdating] = useState(false)
  const [lastSyncTime, setLastSyncTime] = useState<string | null>(null)
  const [hasNewerVersion, setHasNewerVersion] = useState(false)
  const [newerFile, setNewerFile] = useState<GDriveFile | null>(null)
  const [isConflict, setIsConflict] = useState(false)
  const [showUpdateModal, setShowUpdateModal] = useState(false)
  const [showConflictDialog, setShowConflictDialog] = useState(false)
  const [pendingConflict, setPendingConflict] = useState<PendingSoftConflict | null>(null)
  const [isForceUploading, setIsForceUploading] = useState(false)
  const [showPopover, setShowPopover] = useState(false)
  const [syncActivity, setSyncActivity] = useState<{
    status: 'idle' | 'uploading' | 'synced' | 'error'
    message?: string
  }>({ status: 'idle' })
  const popoverRef = useRef<HTMLDivElement>(null)
  const isCheckingRef = useRef(false)
  const isOnline = useOnlineStatus()

  const checkGoogleDriveUpdates = async (silent = false): Promise<void> => {
    if (!window.electron?.ipcRenderer) return
    if (!isOnline) {
      setIsChecking(false)
      return
    }
    if (isCheckingRef.current) return
    isCheckingRef.current = true
    if (!silent) setIsChecking(true)

    try {
      const settings = await window.electron.ipcRenderer.invoke('db:get-settings')
      const gdriveState = await window.electron.ipcRenderer
        .invoke('workspace:get-gdrive-state')
        .catch(() => null)
      const hasDrive =
        !!settings?.gdriveAccessToken ||
        !!settings?.gdriveRefreshToken ||
        (!!settings?.gdriveClientId && !!settings?.gdriveClientSecret)
      if (gdriveState?.disconnectedAt && !hasDrive) {
        setIsConfigured(false)
        setHasNewerVersion(false)
        setNewerFile(null)
        setIsConflict(false)
        setLastSyncTime(null)
        setIsChecking(false)
        return
      }
      setIsConfigured(hasDrive)

      if (!hasDrive) {
        setHasNewerVersion(false)
        setNewerFile(null)
        setIsConflict(false)
        setIsChecking(false)
        return
      }

      setLastSyncTime(gdriveState?.state?.last_sync_at || settings?.lastGdriveSync || null)
      const lastFileId = gdriveState?.state?.last_backup_file_id || settings?.lastBackupFileId
      const lastFileName = gdriveState?.state?.last_backup_file_name || settings?.lastBackupFileName
      const knownBackupIds: string[] = Array.from(
        new Set([
          ...(Array.isArray(settings?.knownBackupFileIds) ? settings.knownBackupFileIds : []),
          ...(Array.isArray(gdriveState?.knownBackupFileIds) ? gdriveState.knownBackupFileIds : [])
        ])
      )
      const stateDismissedIds: string[] = Array.isArray(gdriveState?.dismissedFileIds)
        ? gdriveState.dismissedFileIds
        : []

      // Cihaz kimlik bilgisi (bu makinenin hostname ve etiketi)
      let devInfo: { hostname?: string; deviceLabel?: string; username?: string } | null = null
      try {
        devInfo = await window.electron.ipcRenderer.invoke('workspace:get-device-info')
      } catch {
        // Fallback
      }

      const res = await window.electron.ipcRenderer.invoke('workspace:list-gdrive-files')
      if (!res?.success) {
        const err = String(res?.error || '')
        if (
          err.includes('jeton') ||
          err.includes('401') ||
          err.includes('expired') ||
          err.includes('invalid_grant')
        ) {
          setAuthError(true)
        }
        setIsChecking(false)
        return
      }

      setAuthError(false)

      // Yerel kirli/değişiklik durumunu al
      let isLocalDirty = false
      try {
        const dirtyRes = await window.electron.ipcRenderer.invoke('workspace:is-dirty')
        isLocalDirty = !!dirtyRes?.isDirty
      } catch (e) {
        console.warn('Could not read dirty status:', e)
      }

      const allFiles: GDriveFile[] = res.files || []
      const listDismissedIds: string[] = Array.isArray(res.dismissedFileIds)
        ? res.dismissedFileIds
        : []
      const dismissedFileIds = Array.from(new Set([...stateDismissedIds, ...listDismissedIds]))

      const evalResult = evaluateNewerVersion({
        cloudFiles: allFiles,
        currentFileName: fileName || '',
        activeMeta,
        lastBackupFileId: lastFileId,
        lastBackupFileName: lastFileName,
        knownBackupFileIds: knownBackupIds,
        dismissedFileIds,
        isDirty: isLocalDirty,
        currentDeviceName: devInfo?.hostname,
        currentDeviceLabel: devInfo?.deviceLabel
      })

      setHasNewerVersion(evalResult.hasNewerVersion)
      setNewerFile(evalResult.newerFile)
      setIsConflict(evalResult.isConflict)
    } catch (err) {
      console.warn('[GoogleDriveWidget] Kontrol hatası:', err)
    } finally {
      isCheckingRef.current = false
      setIsChecking(false)
    }
  }

  useEffect(() => {
    let active = true
    const timer = setTimeout(() => {
      if (active) void checkGoogleDriveUpdates(false)
    }, 50)

    // Her 60 saniyede bir sessiz kontrol et
    const interval = setInterval(() => {
      if (active) void checkGoogleDriveUpdates(true)
    }, 60000)

    const handleSaved = (): void => {
      setTimeout(() => {
        if (active) void checkGoogleDriveUpdates(true)
      }, 2000)
    }

    const removeStatusListener = window.electron?.ipcRenderer?.on?.(
      'workspace:gdrive-status',
      (
        _,
        payload: {
          status: 'uploading' | 'synced' | 'skipped' | 'error' | 'conflict'
          message?: string
          error?: string
          reason?: PendingSoftConflict['reason']
          localRevision?: number
          remoteRevision?: number
          remoteDevices?: string[]
          suggestNetworkShare?: boolean
        }
      ) => {
        if (!active) return
        if (payload?.status === 'uploading') {
          setSyncActivity({ status: 'uploading', message: payload.message || "Drive'a yedekleniyor..." })
        } else if (payload?.status === 'synced') {
          setPendingConflict(null)
          setShowConflictDialog(false)
          setSyncActivity({ status: 'synced', message: "Drive'a yedeklendi" })
          setLastSyncTime(new Date().toISOString())
          setTimeout(() => {
            if (active) setSyncActivity({ status: 'idle' })
          }, 3500)
          void checkGoogleDriveUpdates(true)
        } else if (payload?.status === 'conflict') {
          setPendingConflict({
            reason: payload.reason || 'REMOTE_NEWER',
            localRevision: payload.localRevision,
            remoteRevision: payload.remoteRevision,
            remoteDevices: Array.isArray(payload.remoteDevices) ? payload.remoteDevices : [],
            suggestNetworkShare: Boolean(payload.suggestNetworkShare),
            message: payload.message || payload.error
          })
          setSyncActivity({
            status: 'error',
            message: payload.message || 'Bulutta farklı sürüm algılandı — detaylar için tıklayın'
          })
          void checkGoogleDriveUpdates(true)
        } else if (payload?.status === 'error') {
          setPendingConflict(null)
          setSyncActivity({ status: 'error', message: payload.error || 'Yedekleme hatası' })
        } else if (payload?.status === 'skipped') {
          setSyncActivity({ status: 'idle' })
        }
      }
    )

    const handleDisconnected = (): void => {
      if (!active) return
      setIsConfigured(false)
      setAuthError(false)
      setHasNewerVersion(false)
      setNewerFile(null)
      setIsConflict(false)
      setLastSyncTime(null)
      setShowUpdateModal(false)
      setShowConflictDialog(false)
      setPendingConflict(null)
      setShowPopover(false)
      setSyncActivity({ status: 'idle' })
    }

    const handleConnected = (): void => {
      if (!active) return
      setAuthError(false)
      void checkGoogleDriveUpdates(false)
    }

    window.addEventListener('workspace-saved', handleSaved)
    window.addEventListener('gdrive-disconnected', handleDisconnected)
    window.addEventListener('gdrive-connected', handleConnected)

    return () => {
      active = false
      clearTimeout(timer)
      clearInterval(interval)
      window.removeEventListener('workspace-saved', handleSaved)
      window.removeEventListener('gdrive-disconnected', handleDisconnected)
      window.removeEventListener('gdrive-connected', handleConnected)
      if (typeof removeStatusListener === 'function') {
        removeStatusListener()
      }
    }
  }, [fileName, activeMeta?.updated_at, activeMeta?.last_user_mutation_at])

  useClickOutside(popoverRef, () => setShowPopover(false), showPopover)

  const handleApplyCloudUpdate = async (): Promise<void> => {
    if (!newerFile || !window.electron?.ipcRenderer) return
    setIsUpdating(true)
    try {
      const res = await window.electron.ipcRenderer.invoke('workspace:download-gdrive-file', {
        fileId: newerFile.id,
        fileName: newerFile.name,
        overwriteActive: true
      })

      if (res?.success) {
        setShowUpdateModal(false)
        await dialogs.alert({
          message: `🎉 Google Drive'dan başarıyla güncellendi!\n\n"${newerFile.name}" sürümü aktif edildi. Güvenlik için eski dosyanız (.bak) olarak korundu.`,
          variant: 'success'
        })
        window.location.reload()
      } else {
        await dialogs.alert({
          message: `Güncelleme yapılamadı:\n${res?.error || 'Bilinmeyen hata'}`,
          variant: 'danger'
        })
      }
    } catch (err: unknown) {
      await dialogs.alert({
        message: `İndirme hatası: ${err instanceof Error ? err.message : 'Bilinmeyen hata'}`,
        variant: 'danger'
      })
    } finally {
      setIsUpdating(false)
    }
  }

  const handleDismissNewerVersion = async (): Promise<void> => {
    if (!newerFile || !window.electron?.ipcRenderer) return
    try {
      await window.electron.ipcRenderer.invoke('workspace:dismiss-gdrive-file', {
        fileId: newerFile.id,
        fileName: newerFile.name,
        reason: 'dismissed'
      })
    } catch {
      // Non-fatal
    }
    setHasNewerVersion(false)
    setNewerFile(null)
    setIsConflict(false)
    setShowUpdateModal(false)
  }

  const handleForceUploadFromFooter = async (): Promise<void> => {
    if (!window.electron?.ipcRenderer || isForceUploading) return
    setIsForceUploading(true)
    setShowPopover(false)
    try {
      const res = await window.electron.ipcRenderer.invoke('workspace:backup-gdrive', {
        force: true,
        allowConflictOverwrite: true
      })
      if (res?.success) {
        setPendingConflict(null)
        setShowConflictDialog(false)
        setSyncActivity({ status: 'synced', message: "Drive'a yedeklendi" })
        setLastSyncTime(new Date().toISOString())
        setTimeout(() => setSyncActivity({ status: 'idle' }), 3500)
        void checkGoogleDriveUpdates(true)
      } else {
        setSyncActivity({
          status: 'error',
          message: res?.error || 'Yedekleme başarısız.'
        })
      }
    } catch (err: unknown) {
      setSyncActivity({
        status: 'error',
        message: err instanceof Error ? err.message : 'Yedekleme hatası oluştu.'
      })
    } finally {
      setIsForceUploading(false)
    }
  }

  const handleOpenConflictDialog = (): void => {
    setShowPopover(false)
    setShowConflictDialog(true)
  }

  const handleAdoptFromConflictDialog = (): void => {
    setShowConflictDialog(false)
    if (newerFile) {
      setShowUpdateModal(true)
    } else {
      openGDriveSettings()
    }
  }

  const openGDriveSettings = (): void => {
    window.dispatchEvent(new CustomEvent('open-gdrive-modal'))
    setShowPopover(false)
  }

  const formatDateTime = (isoString?: string | null): string => {
    if (!isoString) return '-'
    const d = new Date(isoString)
    if (isNaN(d.getTime())) return '-'
    return d.toLocaleString('tr-TR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    })
  }

  return (
    <>
      <div className="flex items-center gap-2 relative" ref={popoverRef}>
        {/* Canlı Eşitleme / Yükleme / Hata Bildirimi */}
        {syncActivity.status === 'uploading' ? (
          <div className="flex items-center gap-1.5 text-[11px] text-blue-600 dark:text-blue-400 font-medium px-2 py-0.5 rounded-full bg-blue-50/70 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 animate-pulse">
            <Loader2 className="w-3 h-3 animate-spin text-blue-500" />
            <span>Drive&apos;a Yedekleniyor...</span>
          </div>
        ) : syncActivity.status === 'synced' ? (
          <div className="flex items-center gap-1.5 text-[11px] text-emerald-600 dark:text-emerald-400 font-medium px-2 py-0.5 rounded-full bg-emerald-50/70 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            <Cloud className="w-3 h-3 text-emerald-500" />
            <span>Drive&apos;a Yedeklendi</span>
          </div>
        ) : syncActivity.status === 'error' ? (
          <button
            type="button"
            onClick={() => setShowPopover((prev) => !prev)}
            className={`flex items-center gap-1 text-[11px] font-semibold cursor-pointer px-1.5 py-0.5 rounded transition-colors ${
              pendingConflict
                ? 'text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/30'
                : 'text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30'
            }`}
            title={syncActivity.message}
          >
            <AlertTriangle
              className={`w-3 h-3 ${pendingConflict ? 'text-amber-500' : 'text-rose-500'}`}
            />
            <span>{pendingConflict ? 'Drive Çakışması' : 'Drive Hatası'}</span>
          </button>
        ) : hasNewerVersion && newerFile ? (
          <div className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-linear-to-r from-amber-500/20 via-emerald-500/20 to-blue-500/20 border border-emerald-500/50 text-emerald-800 dark:text-emerald-300 font-bold text-[11px] shadow-xs animate-pulse">
            <CloudDownload className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span className="truncate max-w-[220px]">
              Drive&apos;da daha güncel sürüm var! (
              {formatDateTime(newerFile.modifiedTime || newerFile.createdTime)})
            </span>
            <button
              type="button"
              onClick={() => setShowUpdateModal(true)}
              className="ml-0.5 px-2 py-0.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-md text-[10px] font-bold shadow-xs cursor-pointer hover:scale-105 transition-transform"
              title="Google Drive'daki en son sürümü indirip aktif dosyayı güncelle"
            >
              Buluttan Güncelle
            </button>
          </div>
        ) : !isOnline ? (
          /* Çevrimdışı durumu */
          <span
            className="flex items-center gap-1 text-[11px] text-slate-400 dark:text-slate-500 font-medium px-1.5 py-0.5"
            title="İnternet bağlantısı olmadığından Google Drive kontrolü beklemede."
          >
            <CloudOff className="w-3 h-3" />
            <span>Drive Çevrimdışı</span>
          </span>
        ) : authError ? (
          /* Durum 2: Google Drive Bağlı ancak Yetki Süresi Dolmuş */
          <button
            type="button"
            onClick={openGDriveSettings}
            className="flex items-center gap-1 text-[11px] text-amber-600 dark:text-amber-400 font-semibold hover:underline cursor-pointer px-1.5 py-0.5 rounded hover:bg-amber-50 dark:hover:bg-amber-950/30"
            title="Google Drive yetki süresi dolmuş. Yeniden bağlanmak için tıklayın."
          >
            <AlertTriangle className="w-3 h-3 text-amber-500" />
            <span>Drive Yetkisi Gerekli</span>
          </button>
        ) : isConfigured ? (
          /* Durum 3: Google Drive Bağlı ve Güncel */
          <button
            type="button"
            onClick={() => setShowPopover(!showPopover)}
            className="flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 font-medium cursor-pointer px-1.5 py-0.5 rounded hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors"
            title="Google Drive Senkronizasyon Durumu"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            <Cloud className="w-3 h-3 text-blue-500" />
            <span>Drive Güncel</span>
            {isChecking && <Loader2 className="w-2.5 h-2.5 animate-spin text-slate-400" />}
          </button>
        ) : (
          /* Durum 4: Google Drive Henüz Yapılandırılmamış */
          <button
            type="button"
            onClick={openGDriveSettings}
            className="flex items-center gap-1 text-[11px] text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 transition-colors cursor-pointer px-1.5 py-0.5 rounded hover:bg-slate-200/50 dark:hover:bg-slate-800"
            title="Google Drive Bulut Korumasını Etkinleştir"
          >
            <Cloud className="w-3 h-3" />
            <span>Drive Bağla</span>
          </button>
        )}

        {/* Küçük Durum / Hata / Çakışma Popover'ı */}
        {showPopover && (
          <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-80 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl p-3.5 space-y-2.5 z-50 text-left animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
              <span className="text-xs font-bold text-slate-800 dark:text-white flex items-center gap-1.5">
                {syncActivity.status === 'error' ? (
                  <AlertTriangle
                    className={`w-4 h-4 ${pendingConflict ? 'text-amber-500' : 'text-rose-500'}`}
                  />
                ) : (
                  <ShieldCheck className="w-4 h-4 text-emerald-500" />
                )}
                {syncActivity.status === 'error'
                  ? pendingConflict
                    ? 'Drive Çakışma Detayı'
                    : 'Drive Hata Detayı'
                  : 'Google Drive Durumu'}
              </span>
              <button
                type="button"
                disabled={isChecking}
                onClick={() => checkGoogleDriveUpdates(false)}
                className="text-[10px] font-semibold text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1 cursor-pointer"
              >
                <RefreshCw className={`w-3 h-3 ${isChecking ? 'animate-spin' : ''}`} />
                <span>Kontrol Et</span>
              </button>
            </div>

            {syncActivity.status === 'error' && syncActivity.message && (
              <div
                className={`rounded-xl border p-2.5 text-[11px] leading-relaxed space-y-1.5 ${
                  pendingConflict
                    ? 'bg-amber-50/80 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800/60 text-amber-900 dark:text-amber-200'
                    : 'bg-rose-50/80 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800/60 text-rose-900 dark:text-rose-200'
                }`}
              >
                <p>{syncActivity.message}</p>
                {pendingConflict?.localRevision !== undefined &&
                  pendingConflict?.remoteRevision !== undefined && (
                    <div className="flex items-center justify-between pt-1 border-t border-amber-200/60 dark:border-amber-800/40 text-[10px] font-semibold tabular-nums">
                      <span>Bu cihaz: v{pendingConflict.localRevision}</span>
                      <span>Bulut: v{pendingConflict.remoteRevision}</span>
                    </div>
                  )}
              </div>
            )}

            <div className="text-[11px] space-y-1.5 text-slate-600 dark:text-slate-350">
              <div className="flex justify-between">
                <span>Son Bulut Senkronizasyonu:</span>
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  {formatDateTime(lastSyncTime)}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Bulut Koruması:</span>
                <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                  Aktif (Son 7 Sürüm)
                </span>
              </div>
            </div>

            {syncActivity.status === 'error' && (
              <div className="pt-1 flex flex-col gap-1.5">
                {pendingConflict && (
                  <button
                    type="button"
                    onClick={handleOpenConflictDialog}
                    className="w-full py-1.5 px-2.5 text-[11px] font-semibold text-center rounded-xl bg-amber-600 hover:bg-amber-700 text-white transition-colors cursor-pointer"
                  >
                    Çözüm Seçeneklerini Aç
                  </button>
                )}
                <button
                  type="button"
                  disabled={isForceUploading}
                  onClick={() => void handleForceUploadFromFooter()}
                  className="w-full py-1.5 px-2.5 text-[11px] font-semibold inline-flex items-center justify-center gap-1.5 rounded-xl border border-amber-300 dark:border-amber-500/40 bg-amber-50/70 dark:bg-amber-950/30 hover:bg-amber-100 dark:hover:bg-amber-900/40 text-amber-800 dark:text-amber-200 transition-colors cursor-pointer disabled:opacity-50"
                >
                  {isForceUploading ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <CloudUpload className="w-3.5 h-3.5" />
                  )}
                  <span>Yine de Yükle</span>
                </button>
              </div>
            )}

            <div className="pt-1 flex gap-2">
              <button
                type="button"
                onClick={openGDriveSettings}
                className="flex-1 py-1.5 text-[11px] font-semibold text-center rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
              >
                Yedekleri Yönet
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Buluttan Güncelleme Onay Modalı */}
      <Modal
        isOpen={showUpdateModal}
        onClose={isUpdating ? () => {} : () => setShowUpdateModal(false)}
        title="Google Drive'dan Güncelle"
        description="Bulutta açık olan çalışma dosyanızdan daha yeni bir sürüm bulundu."
      >
        <div className="flex flex-col gap-4 p-1">
          {/* Uyarı ve Bilgilendirme Kutusu */}
          <div className="p-3.5 rounded-2xl bg-amber-50/90 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 text-amber-900 dark:text-amber-200 text-xs space-y-2">
            <div className="flex items-center gap-2 font-bold text-amber-700 dark:text-amber-400">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>Daha Güncel Bir Sürüm Tespit Edildi</span>
            </div>
            <p className="text-[11px] leading-relaxed opacity-95">
              Google Drive üzerindeki <strong>TEMIN_360_YEDEKLER</strong> klasöründe yerel
              dosyanızdan daha yeni tarihte kaydedilmiş bir kopya bulunmaktadır.
            </p>
          </div>

          {/* Çakışma Uyarısı (Yerel dosya kirli/değişiklik içeriyorsa) */}
          {isConflict && (
            <div className="p-3.5 rounded-2xl bg-rose-50/90 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/50 text-rose-900 dark:text-rose-200 text-xs space-y-1.5">
              <div className="flex items-center gap-2 font-bold text-rose-700 dark:text-rose-400">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>Çakışma Uyarısı: Yerel Dosyanızda Kaydedilmemiş Değişiklikler Var</span>
              </div>
              <p className="text-[11px] leading-relaxed opacity-90">
                Yerel çalışma dosyanızda henüz buluta yüklenmemiş değişiklikler bulunuyor. Buluttaki
                daha yeni sürümü yüklerseniz, mevcut yerel çalışmanız ezilmez; güvenle{' '}
                <strong>{fileName}.bak</strong> dosyası olarak arşivlenir.
              </p>
            </div>
          )}

          {/* Dosya Karşılaştırma Detayları */}
          <div className="bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5 space-y-2.5 text-xs">
            <div className="flex items-center justify-between py-1 border-b border-slate-200/60 dark:border-slate-800">
              <span className="text-slate-500 font-medium">Buluttaki Dosya:</span>
              <span className="font-mono font-bold text-slate-800 dark:text-slate-200 text-[11px]">
                {newerFile?.name}
              </span>
            </div>
            <div className="flex items-center justify-between py-1 border-b border-slate-200/60 dark:border-slate-800">
              <span className="text-slate-500 font-medium">Bulut Kayıt Tarihi:</span>
              <span className="font-bold text-emerald-600 dark:text-emerald-400 text-[11px]">
                {formatDateTime(newerFile?.modifiedTime || newerFile?.createdTime)}
              </span>
            </div>
            {newerFile?.size && (
              <div className="flex items-center justify-between py-1 border-b border-slate-200/60 dark:border-slate-800">
                <span className="text-slate-500 font-medium">Dosya Boyutu:</span>
                <span className="font-mono text-slate-700 dark:text-slate-300 text-[11px]">
                  {formatFileSize(newerFile.size)}
                </span>
              </div>
            )}
            <div className="flex items-center justify-between py-1">
              <span className="text-slate-500 font-medium">Yerel Dosya:</span>
              <span className="font-mono text-slate-600 dark:text-slate-400 text-[11px]">
                {fileName} ({formatDateTime(activeMeta?.updated_at || lastSyncTime)})
              </span>
            </div>
          </div>

          {/* Güvenlik Notu */}
          <div className="p-3 rounded-xl bg-blue-50/70 dark:bg-blue-950/20 border border-blue-200/70 dark:border-blue-900/30 text-blue-800 dark:text-blue-300 text-[11px] flex items-start gap-2">
            <Info className="w-3.5 h-3.5 mt-0.5 shrink-0 text-blue-600 dark:text-blue-400" />
            <span>
              <strong>Güvenlik Garantisi:</strong> Güncelleme işlemi sırasında mevcut yerel dosyanız
              kaybolmaz; otomatik olarak <code>.bak</code> uzantısıyla emniyet kopyası alınır ve
              buluttaki sürüm aktif edilir.
            </span>
          </div>

          {/* Footer Butonları */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              disabled={isUpdating}
              onClick={() => void handleDismissNewerVersion()}
              className="px-3 py-2 text-xs font-semibold rounded-xl text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer disabled:opacity-50"
              title="Bu bulut dosyası için bir daha güncel sürüm uyarısı gösterme"
            >
              Yoksay (Bir Daha Gösterme)
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={isUpdating}
                onClick={() => setShowUpdateModal(false)}
                className="px-4 py-2 text-xs font-semibold rounded-xl text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-50"
              >
                Vazgeç
              </button>
              <button
                type="button"
                disabled={isUpdating}
                onClick={handleApplyCloudUpdate}
                className={`px-5 py-2.5 text-xs font-bold text-white ${
                  isConflict
                    ? 'bg-amber-600 hover:bg-amber-700'
                    : 'bg-emerald-600 hover:bg-emerald-700'
                } rounded-xl shadow-md cursor-pointer flex items-center gap-2 transition-all disabled:opacity-50`}
              >
                {isUpdating ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>İndiriliyor ve Güncelleniyor...</span>
                  </>
                ) : (
                  <>
                    <CloudDownload className="w-4 h-4" />
                    <span>
                      {isConflict
                        ? 'Bulut Sürümünü Yükle (Yereli Koru)'
                        : 'Buluttan İndir & Güncelle'}
                    </span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </Modal>

      {/* Bulut Çakışma Çözüm Diyaloğu (Footer Popover üzerinden doğrudan erişim) */}
      <CloudConflictDialog
        conflict={showConflictDialog ? pendingConflict : null}
        isUploading={isForceUploading}
        onStayLocal={() => setShowConflictDialog(false)}
        onAdoptCloudLatest={handleAdoptFromConflictDialog}
        onForceUpload={() => void handleForceUploadFromFooter()}
      />
    </>
  )
}
