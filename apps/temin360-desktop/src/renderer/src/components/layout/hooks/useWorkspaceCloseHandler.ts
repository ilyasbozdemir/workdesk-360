import { useEffect, useRef, useState } from 'react'
import { QueryClient } from '@tanstack/react-query'
import { useAppEventListener } from '../../../utils/appEvents'

export type CloseActionType = 'none' | 'backup' | 'email' | 'server' | 'gdrive'

export interface ShutdownStep {
  id: CloseActionType | 'close'
  label: string
  icon: string
  status: 'pending' | 'running' | 'completed' | 'error'
  errorDetails?: string
}

export interface WorkspaceCloseHandlerState {
  isCloseModalOpen: boolean
  setIsCloseModalOpen: (open: boolean) => void
  isQuittingApp: boolean
  isGDriveModalOpen: boolean
  setIsGDriveModalOpen: (open: boolean) => void
  isShuttingDown: boolean
  shutdownStatusText: string
  shutdownSteps: ShutdownStep[]
  handleConfirmClose: (
    types: CloseActionType[] | CloseActionType,
    forceQuit?: boolean
  ) => Promise<void>
}

export function useWorkspaceCloseHandler(
  closeWorkspace: () => Promise<void>,
  queryClient: QueryClient
): WorkspaceCloseHandlerState {
  const [isCloseModalOpen, setIsCloseModalOpen] = useState(false)
  const [isQuittingApp, setIsQuittingApp] = useState(false)
  const [isGDriveModalOpen, setIsGDriveModalOpen] = useState(false)
  const [isShuttingDown, setIsShuttingDown] = useState(false)
  const [shutdownStatusText, setShutdownStatusText] = useState('')
  const [shutdownSteps, setShutdownSteps] = useState<ShutdownStep[]>([])

  const parseSavedClosePreferences = (pref: any): CloseActionType[] => {
    if (!pref || pref === 'ask') return []
    if (Array.isArray(pref)) return pref
    try {
      const parsed = JSON.parse(pref)
      if (Array.isArray(parsed)) return parsed
      if (typeof parsed === 'string') return [parsed as any]
    } catch {
      // Not valid JSON, fallback
    }
    if (typeof pref === 'string') {
      if (pref.includes(',')) {
        return pref.split(',').map((x: string) => x.trim()) as any
      }
      return [pref as any]
    }
    return []
  }

  const withTimeout = <T>(promise: Promise<T>, ms = 4000, fallbackVal?: T): Promise<T> => {
    let timer: NodeJS.Timeout
    const timeoutPromise = new Promise<T>((resolve, reject) => {
      timer = setTimeout(() => {
        if (fallbackVal !== undefined) resolve(fallbackVal)
        else reject(new Error(`İşlem zaman aşımına uğradı (${ms / 1000}sn)`))
      }, ms)
    })
    return Promise.race([promise, timeoutPromise]).finally(() => clearTimeout(timer))
  }

  const handleConfirmClose = async (
    types: CloseActionType[] | CloseActionType,
    forceQuit?: boolean
  ): Promise<void> => {
    const actionList = Array.isArray(types) ? types : [types]
    const filteredActions = actionList.filter((a) => a !== 'none')

    const steps: ShutdownStep[] = filteredActions.map((type) => {
      let label = ''
      if (type === 'gdrive') label = 'Google Drive Bulut Yedeği'
      else if (type === 'server') label = 'Merkezi Sunucu Senkronizasyonu'
      else if (type === 'email') label = 'E-Posta İle Yedek Gönderimi'
      else if (type === 'backup') label = 'Farklı Konuma Yerel Yedek Kopya'
      return {
        id: type,
        label,
        icon: type,
        status: 'pending'
      }
    })

    steps.push({
      id: 'close',
      label: 'Çalışma Alanı & Oturum Kapatılıyor',
      icon: 'close',
      status: 'pending'
    })

    setShutdownSteps(steps)
    setIsShuttingDown(true)
    setIsCloseModalOpen(false)

    for (const type of filteredActions) {
      setShutdownSteps((prev) => prev.map((s) => (s.id === type ? { ...s, status: 'running' } : s)))

      try {
        if (type === 'backup') {
          setShutdownStatusText('Farklı konuma yerel yedek alınıyor...')
          const res = await withTimeout(
            window.electron.ipcRenderer.invoke('workspace:backup'),
            6000
          )
          if (!res.success && res.error !== 'Yedekleme iptal edildi') {
            throw new Error(`Yerel yedekleme hatası: ${res.error}`)
          }
        } else if (type === 'email') {
          setShutdownStatusText('Yedek dosyası e-posta ile gönderiliyor...')
          const res = await withTimeout(
            window.electron.ipcRenderer.invoke('workspace:backup-email'),
            8000
          )
          if (!res.success) {
            throw new Error(`E-posta yedekleme hatası: ${res.error}`)
          }
        } else if (type === 'server') {
          setShutdownStatusText('Sunucuya senkronize ediliyor...')
          const res = await withTimeout(
            window.electron.ipcRenderer.invoke('workspace:backup-server'),
            8000
          )
          if (!res?.success) {
            throw new Error(res?.error || 'Sunucuya yedekleme işlemi başarısız oldu.')
          }
        } else if (type === 'gdrive') {
          setShutdownStatusText('Google Drive bulutuna yükleniyor...')
          const res = await withTimeout(
            window.electron.ipcRenderer.invoke('workspace:backup-gdrive'),
            15000
          )
          if (res?.fileId) {
            localStorage.setItem('lastGdriveUploadedFileId', res.fileId)
          }
          if (res?.backupFileName) {
            localStorage.setItem('lastGdriveUploadedFileName', res.backupFileName)
          }
          if (!res?.success) {
            throw new Error(res?.error || 'Google Drive bulut yedekleme işlemi başarısız oldu.')
          }
        }

        setShutdownSteps((prev) =>
          prev.map((s) => (s.id === type ? { ...s, status: 'completed' } : s))
        )
      } catch (err: any) {
        setShutdownSteps((prev) =>
          prev.map((s) =>
            s.id === type ? { ...s, status: 'error', errorDetails: err?.message || String(err) } : s
          )
        )
        console.warn(`[Shutdown] Uyarı (${type}):`, err?.message || err)
      }
    }

    // Final closing step
    setShutdownSteps((prev) =>
      prev.map((s) => (s.id === 'close' ? { ...s, status: 'running' } : s))
    )
    setShutdownStatusText('Çalışma dosyası kapatılıyor...')

    try {
      await withTimeout(closeWorkspace(), 2000, undefined)
    } catch {}
    queryClient.clear()

    setShutdownSteps((prev) =>
      prev.map((s) => (s.id === 'close' ? { ...s, status: 'completed' } : s))
    )
    setShutdownStatusText('İşlemler tamamlandı, çıkış yapılıyor...')

    await new Promise((resolve) => setTimeout(resolve, 200))

    const shouldQuit = forceQuit !== undefined ? forceQuit : isQuittingApp
    if (shouldQuit) {
      await window.electron.ipcRenderer.invoke('app:force-quit')
    } else {
      setIsShuttingDown(false)
    }
  }

  // Otomatik Arka Plan Google Drive Senkronizasyonu
  const autoSyncTimerRef = useRef<NodeJS.Timeout | null>(null)
  useAppEventListener(['dossier:created', 'dossier:updated'], () => {
    if (autoSyncTimerRef.current) clearTimeout(autoSyncTimerRef.current)
    autoSyncTimerRef.current = setTimeout(async () => {
      try {
        const s = await window.electron?.ipcRenderer?.invoke('db:get-settings')
        const isDriveConfigured =
          !!s?.gdriveAccessToken ||
          !!s?.gdriveRefreshToken ||
          (!!s?.gdriveClientId && !!s?.gdriveClientSecret)

        if (isDriveConfigured) {
          console.log(
            '[Auto-Sync] Veri değişikliği algılandı, Google Drive bulutuna arka planda eşitleniyor...'
          )
          const syncRes = await window.electron?.ipcRenderer?.invoke('workspace:backup-gdrive')
          if (syncRes?.fileId) {
            localStorage.setItem('lastGdriveUploadedFileId', syncRes.fileId)
          }
          if (syncRes?.backupFileName) {
            localStorage.setItem('lastGdriveUploadedFileName', syncRes.backupFileName)
          }
          if (syncRes?.conflict) {
            // Çakışma/belirsizlikte arka plan yüklemesi durdurulur; yerel ve
            // bulut verisi korunur, kullanıcı bir sonraki elle denemede bilgilendirilir.
            console.warn('[Auto-Sync] Google Drive yüklemesi çakışma nedeniyle durduruldu:', syncRes.error)
          } else {
            window.dispatchEvent(new CustomEvent('workspace-saved'))
          }
        }
      } catch (e) {
        console.warn('[Auto-Sync] Arka plan senkronizasyonu ertelendi:', e)
      }
    }, 5000)
  })

  useEffect(() => {
    const handleQuitRequest = async () => {
      setIsQuittingApp(true)
      window.electron?.ipcRenderer.send('app:cancel-quit-timeout')
      try {
        const s = await withTimeout(
          window.electron?.ipcRenderer?.invoke('db:get-settings'),
          1000,
          null
        )
        const changesRes = await withTimeout(
          window.electron?.ipcRenderer?.invoke('workspace:check-changes'),
          1000,
          null
        )

        let actionsToRun: CloseActionType[] = []

        // 1. Kullanıcının kaydedilmiş bir yedekleme tercihi var mı?
        if (s?.closeActionRemember === 'true' && s?.closeActionPreference) {
          if (s.closeActionPreference !== 'ask') {
            const parsed = parseSavedClosePreferences(s.closeActionPreference)
            actionsToRun = parsed.filter((x) => x !== 'none')
          }
        } else {
          // 2. Otomatik Google Drive yedekleme ayarlanmış ve değişiklik var mı?
          const isDriveConfigured =
            !!s?.gdriveAccessToken ||
            !!s?.gdriveRefreshToken ||
            (!!s?.gdriveClientId && !!s?.gdriveClientSecret)
          if (isDriveConfigured && changesRes?.hasGdriveChanges) {
            actionsToRun = ['gdrive']
          }
        }

        // Eğer çalışacak bir yedekleme varsa:
        if (actionsToRun.length > 0) {
          await handleConfirmClose(actionsToRun, true)
          return
        }

        // Eğer yedekleme kapalı veya seçilmemişse: hiç bekletmeden ANINDA kapat!
        await handleConfirmClose([], true)
        return
      } catch (err) {
        console.error('Error handling quit request, forcing exit:', err)
        await window.electron?.ipcRenderer?.invoke('app:force-quit')
      }
    }

    const handleCloseRequest = async () => {
      setIsQuittingApp(false)
      window.electron?.ipcRenderer.send('app:cancel-quit-timeout')
      try {
        const s = await window.electron?.ipcRenderer?.invoke('db:get-settings')
        if (
          s?.closeActionRemember === 'true' &&
          s?.closeActionPreference &&
          s.closeActionPreference !== 'ask'
        ) {
          const actions = parseSavedClosePreferences(s.closeActionPreference)
          if (actions.length > 0 && !actions.includes('none')) {
            await handleConfirmClose(actions, false)
            return
          } else if (actions.includes('none')) {
            await handleConfirmClose([], false)
            return
          }
        }
      } catch (err) {
        console.error('Error handling remembered close preference:', err)
      }
      setIsCloseModalOpen(true)
    }

    const handleOpenGDrive = () => {
      setIsGDriveModalOpen(true)
    }

    const removeQuitListener = window.electron?.ipcRenderer.on(
      'app:quit-request',
      handleQuitRequest
    )
    window.addEventListener('workspace-close-request', handleCloseRequest)
    window.addEventListener('open-gdrive-modal', handleOpenGDrive)

    return () => {
      if (removeQuitListener) removeQuitListener()
      window.removeEventListener('workspace-close-request', handleCloseRequest)
      window.removeEventListener('open-gdrive-modal', handleOpenGDrive)
      if (autoSyncTimerRef.current) clearTimeout(autoSyncTimerRef.current)
    }
  }, [closeWorkspace, isQuittingApp, queryClient])

  return {
    isCloseModalOpen,
    setIsCloseModalOpen,
    isQuittingApp,
    isGDriveModalOpen,
    setIsGDriveModalOpen,
    isShuttingDown,
    shutdownStatusText,
    shutdownSteps,
    handleConfirmClose
  }
}
