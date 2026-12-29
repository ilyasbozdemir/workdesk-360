import { resolveEvrakSayisi } from '@temin360/document-templates'
import { InstitutionalHeaderProvider } from '@temin360/document-templates'
import { create } from 'zustand'
import { documentPreloadService } from '../services/documentPreloadService'
import { useGlobalDocumentPreviewStore } from './globalDocumentPreviewStore'
import { usePrintQueueStore } from './printQueueStore'
import { useTabStore } from './tabStore'
import { clearGlobalQueryCache } from '../utils/appEvents'

function clearRendererWorkspaceCaches(): void {
  clearGlobalQueryCache()
  documentPreloadService.invalidateCache()
  useGlobalDocumentPreviewStore.getState().closeAllTabs()
  useTabStore.getState().clearTabs()
  usePrintQueueStore.getState().clearAllQueue()
}

export interface WorkspaceMeta {
  dtal_version: string
  app_version: string
  created_at: string
  institution: string
  schema_version: number
  updated_at?: string
  last_user_mutation_at?: string
  integrity_hash?: string
  package_format?: 'TM36PKG1' | 'legacy-zip' | 'raw-sqlite'
  security_signature?: string
  project_id?: string
  data_revision?: number
  last_backup_id?: string | null
  warnings?: string[]
  is_read_only?: boolean
  is_tampered?: boolean
  tamper_reason?: string
}

interface WorkspaceState {
  activeFilePath: string | null
  fileName: string
  isAuthenticated: boolean
  activeDosyaId: number | null
  /** Aktif dosyanın resmi temin numarası (örn: 2026/57) */
  activeTeminNo: string | null
  /** Aktif dosyanın bütçe/dosya yılı */
  activeDosyaYili: number | null
  /** Aktif dosyanın yaklaşık maliyeti (üst çubukta gösterilir) */
  activeYaklasikMaliyet: number | null
  isCreatingDosya: boolean
  activeMeta: WorkspaceMeta | null
  activeStarredDocs: string[]
  isDirty: boolean
  isReadOnly: boolean
  isTampered: boolean
  tamperReason?: string
  setIsDirty: (dirty: boolean) => void
  saveWorkspace: () => Promise<{ success: boolean; error?: string }>
  saveAsWorkspace: (
    targetFilePath?: string
  ) => Promise<{ success: boolean; newFilePath?: string; error?: string }>
  setIsCreatingDosya: (flag: boolean) => void
  setActiveFile: (path: string | null) => void
  setIsAuthenticated: (auth: boolean) => void
  setActiveDosyaId: (id: number | null) => void
  /** Aktif dosyanın temin_no / bütçe yılını veritabanından yeniden yükler. */
  loadActiveDosyaIdentity: () => Promise<void>
  setActiveStarredDocs: (docs: string[]) => void
  pendingUnlock: {
    filePath: string
    allowMigration: boolean
    projectId: string
    keyId: string
    hasPassphrase: boolean
    hasRecovery: boolean
  } | null
  clearPendingUnlock: () => void
  openWorkspace: (
    filePath: string,
    allowMigration?: boolean,
    unlockOptions?: { passphrase?: string; recoveryKey?: string }
  ) => Promise<{
    success: boolean
    error?: string
    requiresMigration?: boolean
    requiresUnlock?: boolean
    pendingUpdates?: any[]
  }>
  createWorkspace: (
    filePath: string,
    institutionName: string,
    eButceKodu?: string,
    adminUsername?: string,
    adminPassword?: string
  ) => Promise<{ success: boolean; error?: string }>

  closeWorkspace: () => Promise<void>
  loadActiveMeta: () => Promise<void>
}

export const useWorkspaceStore = create<WorkspaceState>((set, get) => ({
  activeFilePath:
    sessionStorage.getItem('workspace_path') || localStorage.getItem('workspace_path') || null,
  fileName:
    sessionStorage.getItem('workspace_path') || localStorage.getItem('workspace_path')
      ? (sessionStorage.getItem('workspace_path') || localStorage.getItem('workspace_path'))!
          .split('\\')
          .pop()
          ?.split('/')
          .pop() || 'Bilinmeyen Dosya'
      : 'Veri Dosyası Seçilmedi',
  isAuthenticated: sessionStorage.getItem('workspace_auth') === 'true',
  activeDosyaId: sessionStorage.getItem('workspace_dosya_id')
    ? parseInt(sessionStorage.getItem('workspace_dosya_id')!, 10)
    : null,
  activeTeminNo: null,
  activeDosyaYili: null,
  activeYaklasikMaliyet: null,
  isCreatingDosya: false,
  activeMeta: null,
  activeStarredDocs: [],
  isDirty: false,
  isReadOnly: false,
  isTampered: false,
  tamperReason: undefined,
  setIsDirty: (dirty) => set({ isDirty: dirty }),
  saveWorkspace: async () => {
    if (get().isReadOnly || get().isTampered) {
      return {
        success: false,
        error:
          'Bu dosya adli tahrifat nedeniyle salt-okunur (teftiş) moduna alınmıştır. Değişiklik kaydedilemez.'
      }
    }
    const res = await window.electron.ipcRenderer.invoke('workspace:save')
    if (res?.success) {
      set({ isDirty: false })
      window.dispatchEvent(new CustomEvent('workspace-saved'))
    }
    return res
  },
  saveAsWorkspace: async (targetFilePath?: string) => {
    if (get().isReadOnly || get().isTampered) {
      return {
        success: false,
        error:
          'Bu dosya adli tahrifat nedeniyle salt-okunur (teftiş) modundadır. Farklı kaydedilemez.'
      }
    }
    const res = await window.electron.ipcRenderer.invoke('workspace:save-as', targetFilePath)
    if (res?.success && res.newFilePath) {
      const newPath = res.newFilePath
      sessionStorage.setItem('workspace_path', newPath)
      localStorage.setItem('workspace_path', newPath)
      const baseName = newPath.split(/[/\\]/).pop() || 'Bilinmeyen Dosya'
      set({
        activeFilePath: newPath,
        fileName: baseName,
        isDirty: false
      })
      window.dispatchEvent(new CustomEvent('workspace-saved'))
    }
    return res
  },
  setIsCreatingDosya: (flag) => set({ isCreatingDosya: flag }),
  setActiveStarredDocs: (docs) => set({ activeStarredDocs: docs }),
  setActiveFile: (path) => {
    if (path) {
      sessionStorage.setItem('workspace_path', path)
    } else {
      sessionStorage.removeItem('workspace_path')
    }
    set({
      activeFilePath: path,
      fileName: path
        ? path.split('\\').pop()?.split('/').pop() || 'Bilinmeyen Dosya'
        : 'Veri Dosyası Seçilmedi'
    })
  },
  setIsAuthenticated: (auth) => {
    sessionStorage.setItem('workspace_auth', auth ? 'true' : 'false')
    set({ isAuthenticated: auth })
  },
  setActiveDosyaId: (id) => {
    const previousDosyaId = get().activeDosyaId
    const isChanged = previousDosyaId !== id

    // Tüm antet ve belge önizleme önbelleklerini derhal temizle
    InstitutionalHeaderProvider.clearCache()
    documentPreloadService.invalidateCache()

    if (id !== null) {
      sessionStorage.setItem('workspace_dosya_id', id.toString())
      localStorage.setItem('active_dosya_id', id.toString())

      // Aktif dosya ID'sini senkron güncelle (navigate ve açık modallar bayat ID görmesin)
      set({
        activeDosyaId: id,
        activeTeminNo: null,
        activeDosyaYili: null,
        activeYaklasikMaliyet: null,
        ...(isChanged ? { activeStarredDocs: [] } : {})
      })

      // Açık belge önizleme sekmelerini ve yüzen belge balonunu yeni aktif dosyaya geçir
      if (isChanged) {
        useGlobalDocumentPreviewStore.getState().syncActiveDosya(id)
        if (typeof window !== 'undefined') {
          window.dispatchEvent(
            new CustomEvent('temin360:active-dosya-changed', {
              detail: { dosyaId: id, previousDosyaId }
            })
          )
          window.dispatchEvent(new CustomEvent('dossier:updated', { detail: { dosyaId: id } }))
        }
      }

      const queryExecutor = async (sql: string, params: any[] = []): Promise<any[]> => {
        const trimmed = sql.trim().toUpperCase()
        if (trimmed.startsWith('INSERT') || trimmed.startsWith('UPDATE') || trimmed.startsWith('DELETE')) {
          const res = await window.electron.ipcRenderer.invoke('db:run', sql, params)
          return res?.data || []
        }
        const res = await window.electron.ipcRenderer.invoke('db:query', sql, params)
        return res?.data || []
      }

      window.electron.ipcRenderer
        .invoke('db:query', 'SELECT starred_docs, evrak_sayisi, temin_no, butce_yili, yaklasik_maliyet FROM DATA_TeminDosyasi WHERE id = ?', [id])
        .then(async (res: { success: boolean; data?: Array<{ starred_docs?: string; evrak_sayisi?: string; temin_no?: string; butce_yili?: number; yaklasik_maliyet?: number }> }) => {
          // Kullanıcı bu sırada başka dosyaya geçtiyse eski sorgu sonucunu yoksay
          if (get().activeDosyaId !== id) return

          if (res.success && res.data && res.data.length > 0) {
            const row = res.data[0]
            set({
              activeTeminNo: row.temin_no ? String(row.temin_no).trim() : null,
              activeDosyaYili:
                typeof row.butce_yili === 'number' && row.butce_yili > 0 ? row.butce_yili : null,
              activeYaklasikMaliyet:
                typeof row.yaklasik_maliyet === 'number' ? row.yaklasik_maliyet : null
            })
            try {
              const docs = row.starred_docs ? JSON.parse(row.starred_docs) : []
              set({ activeStarredDocs: docs })
            } catch {
              set({ activeStarredDocs: [] })
            }

            // Aktif dosya seçildiğinde: evrak_sayisi kolonunu kontrol et, yoksa veya temin_no ile uyumsuzsa oluşturup kolona yaz
            const curEvrak = String(row.evrak_sayisi || '').replace(/^E-/i, '').trim()
            const dosyaTeminNo = String(row.temin_no || '').trim()
            let dosyaSeq: number | null = null
            if (dosyaTeminNo) {
              const parts = dosyaTeminNo.split(/[/_ -]+/)
              for (let i = parts.length - 1; i >= 0; i--) {
                const n = parseInt(parts[i], 10)
                if (!isNaN(n) && n > 0 && n < 100000) {
                  dosyaSeq = n
                  break
                }
              }
            }
            let evrakSeq: number | null = null
            if (curEvrak) {
              const match = curEvrak.match(/-(\d+)$/)
              if (match) {
                evrakSeq = parseInt(match[1], 10)
              }
            }
            const isSeqMismatch = dosyaSeq !== null && evrakSeq !== null && dosyaSeq !== evrakSeq

            // Kamu idaresinde doğrudan temin dosya sayısı, resmi belgeye verilen sayıdır (evrak sayısıdır).
            // Eğer dosyada geçerli resmi evrak sayısı varsa (örn: 56383307-934.01-0020) ve temin_no ile uyumsuzsa,
            // temin_no'yu belge sayısıyla senkronize et!
            if (evrakSeq !== null && isSeqMismatch) {
              const fileYear = new Date().getFullYear()
              const syncedTeminNo = `${fileYear}/${evrakSeq}`
              try {
                await queryExecutor(
                  'UPDATE DATA_TeminDosyasi SET temin_no = ? WHERE id = ?',
                  [syncedTeminNo, id]
                )
                InstitutionalHeaderProvider.clearCache(id)
              } catch (err) {
                console.warn('[workspaceStore] temin_no sync failed on setActiveDosyaId:', err)
              }
            } else if (!curEvrak || /^\d{4}\/\d+$/.test(curEvrak)) {
              // Yalnızca boşsa veya eski otomatik "yyyy/n" (temin_no kopyası) ise üret.
              // Mevcut resmi/kullanıcı evrak sayısı (A, B veya serbest metin) asla ezilmez.
              try {
                const officialSayi = await resolveEvrakSayisi(id, queryExecutor)
                if (officialSayi) {
                  await queryExecutor(
                    'UPDATE DATA_TeminDosyasi SET evrak_sayisi = ? WHERE id = ?',
                    [officialSayi, id]
                  )
                  InstitutionalHeaderProvider.clearCache(id)
                }
              } catch (err) {
                console.warn('[workspaceStore] resolveEvrakSayisi failed on setActiveDosyaId:', err)
              }
            }
            return
          }
          set({ activeStarredDocs: [] })
        })
        .catch(() => {
          if (get().activeDosyaId === id) {
            set({ activeStarredDocs: [] })
          }
        })
    } else {
      sessionStorage.removeItem('workspace_dosya_id')
      localStorage.removeItem('active_dosya_id')
      set({ activeDosyaId: null, activeTeminNo: null, activeDosyaYili: null, activeYaklasikMaliyet: null, activeStarredDocs: [] })
      useGlobalDocumentPreviewStore.getState().syncActiveDosya(null)
      if (isChanged && typeof window !== 'undefined') {
        window.dispatchEvent(
          new CustomEvent('temin360:active-dosya-changed', {
            detail: { dosyaId: null, previousDosyaId }
          })
        )
      }
    }
  },
  loadActiveDosyaIdentity: async () => {
    const id = get().activeDosyaId
    if (!id) return
    try {
      const res = await window.electron.ipcRenderer.invoke(
        'db:query',
        'SELECT temin_no, butce_yili, yaklasik_maliyet FROM DATA_TeminDosyasi WHERE id = ?',
        [id]
      )
      // Kullanıcı bu sırada başka dosyaya geçtiyse eski sonucu yoksay
      if (get().activeDosyaId !== id) return
      const row = res?.data?.[0] as
        | { temin_no?: string; butce_yili?: number; yaklasik_maliyet?: number }
        | undefined
      if (!row) return
      set({
        activeTeminNo: row.temin_no ? String(row.temin_no).trim() : null,
        activeDosyaYili:
          typeof row.butce_yili === 'number' && row.butce_yili > 0 ? row.butce_yili : null,
        activeYaklasikMaliyet:
          typeof row.yaklasik_maliyet === 'number' ? row.yaklasik_maliyet : null
      })
    } catch (err) {
      console.warn('[workspaceStore] loadActiveDosyaIdentity failed:', err)
    }
  },
  pendingUnlock: null,
  clearPendingUnlock: () => set({ pendingUnlock: null }),
  openWorkspace: async (
    filePath: string,
    allowMigration: boolean = false,
    unlockOptions?: { passphrase?: string; recoveryKey?: string }
  ) => {
    try {
      const result = await window.electron.ipcRenderer.invoke(
        'workspace:open',
        filePath,
        allowMigration,
        unlockOptions
      )

      if (result.requiresUnlock) {
        set({
          pendingUnlock: {
            filePath,
            allowMigration,
            projectId: result.projectId || '',
            keyId: result.keyId || '',
            hasPassphrase: Boolean(result.hasPassphrase),
            hasRecovery: Boolean(result.hasRecovery)
          }
        })
        return { success: false, requiresUnlock: true, error: result.error }
      }

      if (result.requiresMigration) {
        set({ pendingUnlock: null })
        return { success: false, requiresMigration: true, pendingUpdates: result.pendingUpdates }
      }

      if (result.success) {
        set({ pendingUnlock: null })
        clearRendererWorkspaceCaches()
        const actualFilePath = result.newFilePath || filePath
        const isSameFile = sessionStorage.getItem('workspace_path') === actualFilePath
        const wasAuth = sessionStorage.getItem('workspace_auth') === 'true'
        const keepAuth = isSameFile && wasAuth

        sessionStorage.setItem('workspace_path', actualFilePath)
        sessionStorage.setItem('workspace_auth', keepAuth ? 'true' : 'false')

        if (!keepAuth) {
          sessionStorage.removeItem('workspace_dosya_id')
          clearRendererWorkspaceCaches()
        }

        const isReadOnly = Boolean(result.meta?.is_read_only)
        const isTampered = Boolean(result.meta?.is_tampered)
        const tamperReason = result.meta?.tamper_reason

        set({
          activeFilePath: actualFilePath,
          fileName: actualFilePath.split(/[/\\]/).pop() || 'Bilinmeyen Dosya',
          isAuthenticated: keepAuth,
          isDirty: false,
          activeMeta: result.meta || null,
          isReadOnly,
          isTampered,
          tamperReason,
          activeDosyaId: keepAuth
            ? sessionStorage.getItem('workspace_dosya_id')
              ? parseInt(sessionStorage.getItem('workspace_dosya_id')!, 10)
              : null
            : null
        })

        // Add to recent files
        const nameWithoutExt =
          result.meta?.institution ||
          actualFilePath
            .split(/[/\\]/)
            .pop()
            ?.replace(/\.temin$/i, '') ||
          'Bilinmeyen Kurum'
        window.electron.ipcRenderer
          .invoke('app:add-recent-file', actualFilePath, nameWithoutExt)
          .catch(console.error)

        return { success: true }
      }
      return { success: false, error: result.error }
    } catch (e: any) {
      console.error(e)
      return { success: false, error: e.message }
    }
  },
  createWorkspace: async (
    filePath: string,
    institutionName: string,
    eButceKodu?: string,
    adminUsername?: string,
    adminPassword?: string
  ) => {
    try {
      const result = await window.electron.ipcRenderer.invoke(
        'workspace:create',
        filePath,
        institutionName,
        eButceKodu || '',
        adminUsername || '',
        adminPassword || ''
      )
      if (result.success) {
        clearRendererWorkspaceCaches()
        const actualFilePath = result.newFilePath || filePath
        sessionStorage.setItem('workspace_path', actualFilePath)
        sessionStorage.setItem('workspace_auth', 'true')
        sessionStorage.removeItem('workspace_dosya_id')
        localStorage.setItem('workspace_path', actualFilePath)
        localStorage.setItem('workspace_auth', 'true')
        set({
          activeFilePath: actualFilePath,
          fileName: actualFilePath.split(/[/\\]/).pop() || 'Bilinmeyen Dosya',
          isAuthenticated: true, // Auto-logged in on create
          isDirty: false,
          activeMeta: result.meta || null,
          isReadOnly: false,
          isTampered: false,
          tamperReason: undefined,
          activeDosyaId: null,
          activeTeminNo: null,
          activeDosyaYili: null,
          activeYaklasikMaliyet: null
        })

        // Add to recent files
        const nameWithoutExt =
          result.meta?.institution ||
          actualFilePath
            .split(/[/\\]/)
            .pop()
            ?.replace(/\.temin$/i, '') ||
          'Bilinmeyen Kurum'
        window.electron.ipcRenderer
          .invoke('app:add-recent-file', actualFilePath, nameWithoutExt)
          .catch(console.error)

        return { success: true }
      }
      return { success: false, error: result.error }
    } catch (e: any) {
      console.error(e)
      return { success: false, error: e.message }
    }
  },

  closeWorkspace: async () => {
    await window.electron.ipcRenderer.invoke('workspace:close')
    clearRendererWorkspaceCaches()
    sessionStorage.removeItem('workspace_path')
    sessionStorage.removeItem('workspace_auth')
    sessionStorage.removeItem('workspace_dosya_id')
    localStorage.removeItem('workspace_path')
    localStorage.removeItem('workspace_auth')
    set({
      activeFilePath: null,
      fileName: 'Veri Dosyası Seçilmedi',
      isAuthenticated: false,
      isDirty: false,
      isCreatingDosya: false,
      activeMeta: null,
      activeStarredDocs: [],
      isReadOnly: false,
      isTampered: false,
      tamperReason: undefined,
      activeDosyaId: null,
      activeTeminNo: null,
      activeDosyaYili: null,
      activeYaklasikMaliyet: null
    })
  },
  loadActiveMeta: async () => {
    if (!get().activeFilePath) return
    try {
      const result = await window.electron.ipcRenderer.invoke('workspace:get-meta')
      if (result.success) {
        set({
          activeMeta: result.meta || null,
          isReadOnly: Boolean(result.meta?.is_read_only),
          isTampered: Boolean(result.meta?.is_tampered),
          tamperReason: result.meta?.tamper_reason
        })
      }
    } catch (e) {
      console.error(e)
    }
  }
}))

if (typeof window !== 'undefined' && window.electron?.ipcRenderer) {
  window.electron.ipcRenderer.on('workspace:dirty-changed', (_event, dirty: boolean) => {
    useWorkspaceStore.setState({ isDirty: !!dirty })
  })
}
