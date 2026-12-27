import React, { useState, useEffect } from 'react'
import { useWorkspaceStore } from '../../store/workspaceStore'
import { useQueryClient } from '@tanstack/react-query'
import { useTheme } from '../../components/providers/ThemeProvider'
import { dialogs } from '@renderer/components/ui/alertDialogContext'

export function useLauncherLogic() {
  const { openWorkspace, createWorkspace } = useWorkspaceStore()
  const queryClient = useQueryClient()
  const { theme, setTheme } = useTheme()

  // Modal states for creating a new institution
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [showNetworkModal, setShowNetworkModal] = useState(false)
  const [pendingFilePath, setPendingFilePath] = useState<string | null>(null)

  // Migration states
  const [showMigrationModal, setShowMigrationModal] = useState(false)
  const [migrationData, setMigrationData] = useState<{
    filePath: string
    pendingUpdates: any[]
  } | null>(null)

  const [institutionName, setInstitutionName] = useState('')
  const [username, setUsername] = useState('admin')
  const [password, setPassword] = useState('')
  const [creating, setCreating] = useState(false)
  const [showPassword, setShowPassword] = useState(false)

  // Recent files state
  const [recentFiles, setRecentFiles] = useState<
    { name: string; path: string; lastOpened: number }[]
  >([])

  useEffect(() => {
    // Fetch recent files on mount
    window.electron?.ipcRenderer
      .invoke('app:get-recent-files')
      .then((files) => {
        if (files) setRecentFiles(files)
      })
      .catch(console.error)
  }, [])

  const handleCreateNewFile = (): void => {
    setPendingFilePath(null)
    setInstitutionName('')
    setUsername('admin')
    setPassword('')
    setShowCreateModal(true)
  }

  const handleChangeSaveLocation = async (): Promise<void> => {
    try {
      const defaultFileName = institutionName.trim()
        ? `${institutionName.trim().replace(/[/\\?%*:|"<>]/g, '_')}.temin`
        : 'Yeni_Kurum.temin'
      const res = await window.electron?.ipcRenderer.invoke('dialog:showSaveDialog', {
        defaultPath: defaultFileName
      })
      if (!res.canceled && res.filePath) {
        setPendingFilePath(res.filePath)
        if (!institutionName.trim()) {
          const fileName = res.filePath.split(/[/\\]/).pop() || 'Yeni Kurum'
          setInstitutionName(fileName.replace(/\.temin$/i, ''))
        }
      }
    } catch (e) {
      console.error(e)
    }
  }

  const handleModalSubmit = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault()
    if (!institutionName.trim()) {
      await dialogs.alert({
        message: 'Lütfen geçerli bir kurum adı girin.',
        variant: 'warning'
      })
      return
    }

    let savePath = pendingFilePath
    if (!savePath) {
      try {
        const defaultFileName = `${institutionName.trim().replace(/[/\\?%*:|"<>]/g, '_')}.temin`
        const res = await window.electron?.ipcRenderer.invoke('dialog:showSaveDialog', {
          defaultPath: defaultFileName
        })
        if (res.canceled || !res.filePath) {
          return
        }
        savePath = res.filePath
        setPendingFilePath(savePath)
      } catch (err: any) {
        console.error(err)
        await dialogs.alert({
          message: 'Dosya konumu seçilemedi: ' + (err.message || 'Bilinmeyen hata'),
          variant: 'danger'
        })
        return
      }
    }

    if (!savePath) return

    setCreating(true)
    try {
      const result = await createWorkspace(
        savePath,
        institutionName.trim(),
        undefined,
        username.trim() || 'admin',
        '' // E-posta yapılandırması olmadan parola konulamaz
      )
      if (result.success) {
        queryClient.clear()
        setShowCreateModal(false)
        setPendingFilePath(null)
      } else {
        await dialogs.alert({
          message: `Kurum dosyası oluşturulamadı!\nHata: ${result.error || 'Bilinmeyen hata'}`,
          variant: 'danger'
        })
      }
    } catch (err: any) {
      console.error(err)
      await dialogs.alert({
        message: `Hata oluştu!\nHata: ${err.message || 'Bilinmeyen hata'}`,
        variant: 'danger'
      })
    } finally {
      setCreating(false)
    }
  }

  const handleOpenFile = async (): Promise<void> => {
    try {
      const res = await window.electron?.ipcRenderer.invoke('dialog:showOpenDialog')
      if (!res.canceled && res.filePath) {
        if (!res.filePath.toLowerCase().endsWith('.temin')) {
          await dialogs.alert({
            message: 'Yalnızca .temin uzantılı Temin 360 proje dosyaları desteklenmektedir.',
            variant: 'warning'
          })
          return
        }

        const result = await openWorkspace(res.filePath, false)

        if (result.requiresMigration) {
          setMigrationData({
            filePath: res.filePath,
            pendingUpdates: result.pendingUpdates || []
          })
          setShowMigrationModal(true)
          return
        }

        if (result.requiresUnlock) {
          return
        }

        if (result.success) {
          queryClient.clear()
        } else {
          await dialogs.alert({
            message: `Kurum dosyası açılamadı!\nHata: ${result.error || 'Bilinmeyen hata'}`,
            variant: 'danger'
          })
        }
      }
    } catch (e) {
      console.error(e)
    }
  }

  const handleOpenRecent = async (filePath: string): Promise<void> => {
    try {
      if (!filePath.toLowerCase().endsWith('.temin')) {
        await dialogs.alert({
          message: 'Yalnızca .temin uzantılı Temin 360 proje dosyaları desteklenmektedir.',
          variant: 'warning'
        })
        return
      }

      const result = await openWorkspace(filePath, false)
      if (result.requiresMigration) {
        setMigrationData({
          filePath,
          pendingUpdates: result.pendingUpdates || []
        })
        setShowMigrationModal(true)
        return
      }
      if (result.requiresUnlock) {
        return
      }
      if (result.success) {
        queryClient.clear()
      } else {
        const errorMsg = result.error || 'Bilinmeyen hata'
        if (
          errorMsg.includes('ENOENT') ||
          errorMsg.includes('bulunamadı') ||
          errorMsg.includes('no such file')
        ) {
          const remove = await dialogs.confirm({
            message: `Dosya bulunamadı veya taşınmış:\n${filePath}\n\nBu dosyayı son açılanlar listesinden kaldırmak ister misiniz?`,
            variant: 'warning'
          })
          if (remove) {
            const updated = await window.electron?.ipcRenderer.invoke(
              'app:remove-recent-file',
              filePath
            )
            if (Array.isArray(updated)) {
              setRecentFiles(updated)
            } else {
              setRecentFiles((prev) => prev.filter((f) => f.path !== filePath))
            }
          }
        } else {
          await dialogs.alert({
            message: `Kurum dosyası açılamadı!\nHata: ${errorMsg}`,
            variant: 'danger'
          })
        }
      }
    } catch (e: any) {
      console.error(e)
      await dialogs.alert({
        message: `Hata oluştu!\nHata: ${e?.message || 'Bilinmeyen hata'}`,
        variant: 'danger'
      })
    }
  }

  const handleRemoveRecent = async (filePath: string, e: React.MouseEvent): Promise<void> => {
    e.stopPropagation()
    const confirmDelete = await dialogs.confirm({
      message: 'Bu dosyayı son açılanlar listesinden kaldırmak istediğinize emin misiniz?',
      variant: 'warning'
    })
    if (!confirmDelete) return

    try {
      const res = await window.electron?.ipcRenderer.invoke('app:remove-recent-file', filePath)
      if (Array.isArray(res)) {
        setRecentFiles(res)
      } else {
        setRecentFiles((prev) => prev.filter((file) => file.path !== filePath))
      }
    } catch (err) {
      console.error('Son açılan dosya kaldırılırken hata oluştu:', err)
      setRecentFiles((prev) => prev.filter((file) => file.path !== filePath))
    }
  }

  const handleConfirmMigration = async (): Promise<void> => {
    if (!migrationData) return
    setCreating(true)
    try {
      const result = await openWorkspace(migrationData.filePath, true)
      if (result.success) {
        queryClient.clear()
        setShowMigrationModal(false)
        setMigrationData(null)
      } else {
        await dialogs.alert({
          message: `Veritabanı güncellenemedi veya dosya açılamadı!\nHata: ${result.error}`,
          variant: 'danger'
        })
      }
    } catch (err: any) {
      await dialogs.alert({
        message: `Hata oluştu!\nHata: ${err.message}`,
        variant: 'danger'
      })
    } finally {
      setCreating(false)
    }
  }

  const handleMinimize = (): void => window.electron?.ipcRenderer.send('window-minimize')
  const handleMaximize = (): void => window.electron?.ipcRenderer.send('window-maximize')
  const handleClose = (): void => {
    window.electron?.ipcRenderer.invoke('app:force-quit').catch(() => {
      window.electron?.ipcRenderer.send('window-close')
    })
  }

  return {
    theme,
    setTheme,
    showCreateModal,
    setShowCreateModal,
    showNetworkModal,
    setShowNetworkModal,
    pendingFilePath,
    setPendingFilePath,
    showMigrationModal,
    setShowMigrationModal,
    migrationData,
    setMigrationData,
    institutionName,
    setInstitutionName,
    username,
    setUsername,
    password,
    setPassword,
    creating,
    showPassword,
    setShowPassword,
    recentFiles,
    handleCreateNewFile,
    handleChangeSaveLocation,
    handleModalSubmit,
    handleOpenFile,
    handleOpenRecent,
    handleRemoveRecent,
    handleConfirmMigration,
    handleMinimize,
    handleMaximize,
    handleClose
  }
}
