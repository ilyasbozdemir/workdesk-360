import { useState, useCallback, useEffect, useRef } from 'react'

export interface UseWorkspaceSaveReturn {
  saveFeedback: string | null
  handleSaveAndSync: () => Promise<void>
}

export function useWorkspaceSave(): UseWorkspaceSaveReturn {
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null)
  const saveTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const handleSaveAndSync = useCallback(async (): Promise<void> => {
    try {
      setSaveFeedback('💾 Dosya kaydediliyor...')
      const saveRes = await window.electron?.ipcRenderer.invoke('workspace:save')
      if (!saveRes?.success) throw new Error(saveRes?.error || 'Dosya kaydedilemedi.')

      const s = await window.electron?.ipcRenderer.invoke('db:get-settings')
      const isGDriveConfigured =
        !!s?.gdriveAccessToken ||
        !!s?.gdriveRefreshToken ||
        (!!s?.gdriveClientId && !!s?.gdriveClientSecret)

      if (isGDriveConfigured) {
        const gdriveState = await window.electron?.ipcRenderer.invoke('workspace:get-gdrive-state')
        if (gdriveState?.disconnectedAt || gdriveState?.hasUnpushedChanges === false) {
          setSaveFeedback('✓ Çalışma dosyası başarıyla kaydedildi (Drive güncel)')
          return
        }
        setSaveFeedback('☁️ Google Drive bulutuna yedekleniyor...')
        const gdriveRes = await window.electron?.ipcRenderer.invoke('workspace:backup-gdrive')
        if (gdriveRes?.success) {
          if (gdriveRes.fileId) {
            localStorage.setItem('lastGdriveUploadedFileId', gdriveRes.fileId)
          }
          if (gdriveRes.backupFileName) {
            localStorage.setItem('lastGdriveUploadedFileName', gdriveRes.backupFileName)
          }
          window.dispatchEvent(new CustomEvent('workspace-saved'))
          setSaveFeedback(
            gdriveRes?.adopted
              ? '✓ Kaydedildi (buluttan güncel sürüm alındı)'
              : gdriveRes?.skipped
                ? '✓ Kaydedildi (Drive yedeği güncel)'
                : "✓ Kaydedildi ve Drive'a yedeklendi"
          )
        } else if (gdriveRes?.conflict) {
          setSaveFeedback(
            `⚠️ Kaydedildi, bulut yedeği durduruldu: ${gdriveRes.error || 'Daha yeni bir bulut yedeği var.'}`
          )
        } else {
          setSaveFeedback(`⚠️ Kaydedildi, bulut uyarısı: ${gdriveRes?.error || 'Yetki hatası'}`)
        }
      } else {
        setSaveFeedback('✓ Çalışma dosyası başarıyla kaydedildi')
      }
    } catch (e: unknown) {
      const errorMsg = e instanceof Error ? e.message : String(e)
      setSaveFeedback(`❌ Kaydetme hatası: ${errorMsg}`)
    } finally {
      if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current)
      saveTimeoutRef.current = setTimeout(() => setSaveFeedback(null), 3500)
    }
  }, [])

  useEffect(() => {
    return () => {
      if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current)
    }
  }, [])

  return {
    saveFeedback,
    handleSaveAndSync
  }
}
