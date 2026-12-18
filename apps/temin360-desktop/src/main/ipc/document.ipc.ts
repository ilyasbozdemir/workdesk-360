import { ipcMain } from 'electron'
import { workspaceManager } from '../database/workspace'
import { getMainProcurementRuntime } from './procurement.ipc'
import {
  exportDocxHandler,
  exportUdfHandler,
  printHtmlHandler,
  getPrintersHandler,
  previewPdfHandler,
  openPdfExternalHandler,
  exportPdfHandler,
  exportZipHandler,
  exportHtmlHandler,
  exportXlsxHandler,
  importDocxHandler,
  importXlsxHandler,
  openExcelHandler,
  convertDocxToPdfHandler,
  convertImagesToPdfHandler,
  saveBase64FileHandler,
  resolveDocumentPayload,
  resolveAllCiktiData
} from './document'

export function registerDocumentIpcHandlers(): void {
  // Helper to register both namespaced channel and legacy aliases
  const handleDoc = (
    channel: string,
    alias: string,
    handler: (event: any, ...args: any[]) => Promise<any> | any
  ): void => {
    ipcMain.handle(channel, handler)
    if (alias) {
      ipcMain.handle(alias, handler)
    }
  }

  // 1. DOCX Export
  handleDoc('belge:export-docx', 'export-docx', (_, payload: any, legacyFileName?: string) =>
    exportDocxHandler(payload, legacyFileName)
  )
  ipcMain.handle('app:export-docx', (_, payload: any, legacyFileName?: string) =>
    exportDocxHandler(payload, legacyFileName)
  )
  ipcMain.handle('app:save-docx-as', (_, payload: any, legacyFileName?: string) =>
    exportDocxHandler(payload, legacyFileName)
  )
  ipcMain.handle('save-docx-as', (_, payload: any, legacyFileName?: string) =>
    exportDocxHandler(payload, legacyFileName)
  )

  // 2. UDF Export
  handleDoc('belge:export-udf', 'export-udf', (_, payload: any, legacyFileName?: string) =>
    exportUdfHandler(payload, legacyFileName)
  )
  ipcMain.handle('app:export-udf', (_, payload: any, legacyFileName?: string) =>
    exportUdfHandler(payload, legacyFileName)
  )

  // 3. Print HTML
  handleDoc('belge:print-html', 'print-html', (_, payload: any, legacyOptions?: any) =>
    printHtmlHandler(payload, legacyOptions)
  )
  ipcMain.handle('app:print-html', (_, payload: any, legacyOptions?: any) =>
    printHtmlHandler(payload, legacyOptions)
  )

  // 3.1 Get System Printers (Excel-Style Printer Listing)
  handleDoc('belge:get-printers', 'get-printers', (event: any) =>
    getPrintersHandler(event)
  )
  ipcMain.handle('app:get-printers', (event: any) =>
    getPrintersHandler(event)
  )

  // 4. Preview PDF
  handleDoc('belge:preview-pdf', 'preview-pdf', (_, payload: any) =>
    previewPdfHandler(payload)
  )

  // 5. Open PDF External
  handleDoc('belge:open-pdf-external', 'open-pdf-external', (_, payload: any) =>
    openPdfExternalHandler(payload)
  )

  // 5.1 Save PDF As & Export PDF
  handleDoc(
    'belge:export-pdf',
    'export-pdf',
    (_, payload: any, legacyOptions?: any, legacyFileName?: string) =>
      exportPdfHandler(payload, legacyOptions, legacyFileName)
  )
  handleDoc(
    'app:save-pdf-as',
    'save-pdf-as',
    (_, payload: any, legacyOptions?: any, legacyFileName?: string) =>
      exportPdfHandler(payload, legacyOptions, legacyFileName)
  )
  ipcMain.handle(
    'app:export-pdf',
    (_, payload: any, legacyOptions?: any, legacyFileName?: string) =>
      exportPdfHandler(payload, legacyOptions, legacyFileName)
  )

  // 5.2 Open PDF Preview
  handleDoc('app:open-pdf-preview', 'open-pdf-preview', (_, payload: any) =>
    openPdfExternalHandler(payload)
  )

  // 5.3 Batch Export as ZIP
  handleDoc('belge:export-zip', 'export-zip', (_, payload: any, legacyZipName?: string) =>
    exportZipHandler(payload, legacyZipName)
  )
  ipcMain.handle('app:export-zip', (_, payload: any, legacyZipName?: string) =>
    exportZipHandler(payload, legacyZipName)
  )

  // 6. Export HTML
  handleDoc(
    'belge:export-html',
    'export-html',
    (_, htmlContent: string, options?: { paperSize?: string }, fileName?: string) =>
      exportHtmlHandler(htmlContent, options, fileName)
  )

  // 7. Export XLSX
  handleDoc('belge:export-xlsx', 'export-xlsx', (_, bufferData: Uint8Array | ArrayBuffer) =>
    exportXlsxHandler(bufferData)
  )

  // 8. Import DOCX
  handleDoc('belge:import-docx', 'import-docx', () => importDocxHandler())

  // 9. Import XLSX
  handleDoc('belge:import-xlsx', 'import-xlsx', () => importXlsxHandler())

  // 10. Open Excel External
  handleDoc('belge:open-excel', 'open-excel', () => openExcelHandler())

  // 11. Complete Document & Stage Data Resolver
  handleDoc(
    'belge:get-document-payload',
    'get-document-payload',
    async (_, payload: { dosyaId?: number; documentId?: string }) => {
      try {
        const db = workspaceManager.getDb()
        if (!db) return { success: false, error: 'Çalışma alanı veritabanı aktif değil' }
        return resolveDocumentPayload(db, payload)
      } catch (e: any) {
        return { success: false, error: e?.message || 'Payload hatası' }
      }
    }
  )

  // 12. Full Dossier Document Center & Templates Engine
  handleDoc(
    'belge:get-all-cikti-data',
    'get-all-cikti-data',
    async (
      _,
      payload: {
        dosyaId?: number
        sablonId?: number
        documentId?: string
        templateId?: string
      }
    ) => {
      try {
        const db = workspaceManager.getDb()
        if (!db) return { success: false, error: 'Çalışma alanı veritabanı aktif değil' }
        return resolveAllCiktiData(db, payload)
      } catch (e: any) {
        return { success: false, error: e?.message || 'Çıktı verisi hatası' }
      }
    }
  )

  // 13. Word (DOCX) ➔ PDF Converter
  handleDoc('belge:convert-docx-to-pdf', 'convert-docx-to-pdf', (_, payload?: any) =>
    convertDocxToPdfHandler(payload)
  )

  // 14. Images (JPG/PNG/WEBP) ➔ PDF Converter
  handleDoc('belge:convert-images-to-pdf', 'convert-images-to-pdf', (_, payload: any) =>
    convertImagesToPdfHandler(payload)
  )

  // 15. Save Base64 File Directly
  handleDoc('belge:save-base64-file', 'save-base64-file', (_, payload: any) =>
    saveBase64FileHandler(payload)
  )

  // 16. Get Document (Merkezi DocumentInstanceService üzerinden dosya/documentId/scope bazlı okuma)
  handleDoc(
    'belge:get-document',
    'get-document',
    async (
      _,
      payload: {
        documentId?: string | null
        dosyaId?: number
        templateKey?: string
        scopeType?: 'general' | 'firm' | 'custom'
        scopeId?: string | number | null
        scopeKey?: string | null
      }
    ) => {
      try {
        const db = workspaceManager.getDb()
        if (!db) {
          return { success: false, error: 'Çalışma alanı veritabanı aktif değil' }
        }
        if (!payload?.documentId && (!payload?.dosyaId || !payload?.templateKey)) {
          return { success: false, error: 'dosyaId ve templateKey (veya documentId) zorunludur' }
        }

        const svc = getMainProcurementRuntime().documentInstanceService
        const res = await svc.getDocument({
          documentId: payload.documentId,
          dosyaId: payload.dosyaId,
          templateKey: payload.templateKey,
          scope:
            payload.scopeKey || payload.scopeType || payload.scopeId !== undefined
              ? {
                  scopeType: payload.scopeType,
                  scopeId: payload.scopeId,
                  scopeKey: payload.scopeKey
                }
              : undefined
        })

        if (!res.success) {
          return { success: false, error: res.error.message, code: res.error.code }
        }
        if (!res.data) {
          return { success: true, exists: false, record: null }
        }

        const inst = res.data
        return {
          success: true,
          exists: true,
          record: {
            id: inst.id,
            documentId: inst.documentId,
            dosyaId: inst.dosyaId,
            templateKey: inst.sablonKodu,
            scopeType: inst.scopeType,
            scopeId: inst.scopeId,
            scopeKey: inst.scopeKey,
            title: inst.title,
            data: inst.data,
            version: inst.version,
            isLocked: inst.isLocked,
            sablonVersiyon: inst.sablonVersiyon,
            createdAt: inst.createdAt,
            updatedAt: inst.updatedAt
          }
        }
      } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : String(e)
        return { success: false, error: msg }
      }
    }
  )

  // 17. Save Document (Merkezi DocumentInstanceService: atomik transaction, optimistic locking ve kilit koruması)
  handleDoc(
    'belge:save-document',
    'save-document',
    async (
      _,
      payload: {
        documentId?: string | null
        dosyaId?: number
        templateKey?: string
        scopeType?: 'general' | 'firm' | 'custom'
        scopeId?: string | number | null
        scopeKey?: string | null
        title?: string | null
        data: unknown
        expectedVersion?: number
        sablonVersiyon?: number
        allowUnlock?: boolean
        lockAfterSave?: boolean
        revisionReason?: string | null
      }
    ) => {
      try {
        const db = workspaceManager.getDb()
        if (!db) {
          return { success: false, error: 'Çalışma alanı veritabanı aktif değil' }
        }
        if (!payload?.documentId && (!payload?.dosyaId || !payload?.templateKey)) {
          return { success: false, error: 'dosyaId ve templateKey (veya documentId) zorunludur' }
        }

        let parsedData: Record<string, unknown> = {}
        if (typeof payload.data === 'string') {
          try {
            parsedData = JSON.parse(payload.data) as Record<string, unknown>
          } catch {
            parsedData = {}
          }
        } else if (payload.data && typeof payload.data === 'object') {
          parsedData = payload.data as Record<string, unknown>
        }

        const svc = getMainProcurementRuntime().documentInstanceService
        const res = await svc.saveDocument({
          documentId: payload.documentId,
          dosyaId: payload.dosyaId,
          templateKey: payload.templateKey,
          scope:
            payload.scopeKey || payload.scopeType || payload.scopeId !== undefined
              ? {
                  scopeType: payload.scopeType,
                  scopeId: payload.scopeId,
                  scopeKey: payload.scopeKey
                }
              : undefined,
          title: payload.title,
          data: parsedData,
          expectedVersion: payload.expectedVersion,
          sablonVersiyon: payload.sablonVersiyon || 1,
          allowUnlock: payload.allowUnlock,
          lockAfterSave: payload.lockAfterSave,
          revisionReason: payload.revisionReason
        })

        if (!res.success) {
          return {
            success: false,
            code: res.error.code,
            error: res.error.message,
            ...(res.error.code === 'DOCUMENT_VERSION_CONFLICT'
              ? { conflict: res.error.details }
              : {})
          }
        }

        const inst = res.data
        return {
          success: true,
          id: inst.id,
          documentId: inst.documentId,
          version: inst.version,
          isLocked: inst.isLocked,
          scopeType: inst.scopeType,
          scopeId: inst.scopeId,
          scopeKey: inst.scopeKey,
          updatedAt: inst.updatedAt,
          dosyaId: inst.dosyaId,
          templateKey: payload.templateKey || inst.sablonKodu
        }
      } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : String(e)
        return { success: false, error: msg }
      }
    }
  )

  // 18. Reset Document to Default (Merkezi DocumentInstanceService: kilit kontrolü + DATA_TeminBelgeRevizyon arşivi)
  handleDoc(
    'belge:reset-document',
    'reset-document',
    async (
      _,
      payload: {
        documentId?: string | null
        dosyaId?: number
        templateKey?: string
        scopeType?: 'general' | 'firm' | 'custom'
        scopeId?: string | number | null
        scopeKey?: string | null
      }
    ) => {
      try {
        const db = workspaceManager.getDb()
        if (!db) {
          return { success: false, error: 'Çalışma alanı veritabanı aktif değil' }
        }
        if (!payload?.documentId && (!payload?.dosyaId || !payload?.templateKey)) {
          return { success: false, error: 'dosyaId ve templateKey (veya documentId) zorunludur' }
        }

        const svc = getMainProcurementRuntime().documentInstanceService
        const res = await svc.resetDocument({
          documentId: payload.documentId,
          dosyaId: payload.dosyaId,
          templateKey: payload.templateKey,
          scope:
            payload.scopeKey || payload.scopeType || payload.scopeId !== undefined
              ? {
                  scopeType: payload.scopeType,
                  scopeId: payload.scopeId,
                  scopeKey: payload.scopeKey
                }
              : undefined
        })

        if (!res.success) {
          return { success: false, code: res.error.code, error: res.error.message }
        }

        return {
          success: true,
          dosyaId: payload.dosyaId,
          templateKey: payload.templateKey,
          documentId: payload.documentId
        }
      } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : String(e)
        return { success: false, error: msg }
      }
    }
  )

  // 19. Delete Document (Merkezi DocumentInstanceService: kilit kontrolü + revizyon arşivi)
  handleDoc(
    'belge:delete-document',
    'delete-document',
    async (
      _,
      payload: {
        documentId?: string | null
        dosyaId?: number
        templateKey?: string
        scopeType?: 'general' | 'firm' | 'custom'
        scopeId?: string | number | null
        scopeKey?: string | null
      }
    ) => {
      try {
        const db = workspaceManager.getDb()
        if (!db) {
          return { success: false, error: 'Çalışma alanı veritabanı aktif değil' }
        }
        if (!payload?.documentId && (!payload?.dosyaId || !payload?.templateKey)) {
          return { success: false, error: 'dosyaId ve templateKey (veya documentId) zorunludur' }
        }

        const svc = getMainProcurementRuntime().documentInstanceService
        const res = await svc.deleteDocument({
          documentId: payload.documentId,
          dosyaId: payload.dosyaId,
          templateKey: payload.templateKey,
          scope:
            payload.scopeKey || payload.scopeType || payload.scopeId !== undefined
              ? {
                  scopeType: payload.scopeType,
                  scopeId: payload.scopeId,
                  scopeKey: payload.scopeKey
                }
              : undefined
        })

        if (!res.success) {
          return { success: false, code: res.error.code, error: res.error.message }
        }

        return {
          success: true,
          dosyaId: payload.dosyaId,
          templateKey: payload.templateKey,
          documentId: payload.documentId
        }
      } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : String(e)
        return { success: false, error: msg }
      }
    }
  )
}
