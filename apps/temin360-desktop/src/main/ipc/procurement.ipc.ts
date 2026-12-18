import { ipcMain, type IpcMainInvokeEvent } from 'electron'
import {
  CompliancePolicyService,
  createDirectProcurementContainer,
  IPC_PROCUREMENT_CHANNELS,
  registerAllProcurementIpcHandlers,
  serializeIpcResult,
  SqliteAuditLog,
  TOKENS,
  type DirectProcurementContainer,
  type DirectProcurementFacade,
  type DirectProcurementService,
  type DocumentInstanceService,
  type IDocumentInstanceRepository,
  type IpcMainLike,
  type RuleEvaluationContext
} from '@temin360/direct-procurement-core'
import { InstitutionalHeaderProvider } from '@temin360/document-templates'
import { workspaceManager } from '../database/workspace'
import { MainSqlExecutor, type MainDb, type WorkspaceLike } from '../infrastructure/MainSqlExecutor'
import {
  TeminDocumentPipelineService,
  type PdfRenderFn
} from '../services/TeminDocumentPipelineService'
import { validateIpcSender } from './utils/senderGuard'

export interface MainProcurementRuntime {
  sqlExecutor: MainSqlExecutor
  container: DirectProcurementContainer
  service: DirectProcurementService
  facade: DirectProcurementFacade
  documentPipeline: TeminDocumentPipelineService
  documentInstanceService: DocumentInstanceService
}

/**
 * `workspaceManager` üzerinde `WorkspaceLike` uyumlu ince sarmalayıcı.
 * Her sorgu ve işlemde aktif açık `.temin` veritabanını dinamik olarak okur.
 */
function createWorkspaceAdapter(): WorkspaceLike {
  return {
    getDb: () => workspaceManager.getDb() as unknown as MainDb,
    recordMutation: (tableName, action, count) =>
      workspaceManager.recordMutation(tableName, action, count),
    isDirty: () => workspaceManager.isDirty(),
    save: () => workspaceManager.save()
  }
}

/**
 * Electron Main Composition Root:
 * `MainSqlExecutor` üzerinden `@temin360/direct-procurement-core` konteynerini,
 * `DirectProcurementService` ve `DirectProcurementFacade` örneklerini oluşturur.
 */
export function createMainProcurementRuntime(
  workspace: WorkspaceLike = createWorkspaceAdapter(),
  options?: { pdfRenderer?: PdfRenderFn }
): MainProcurementRuntime {
  const sqlExecutor = new MainSqlExecutor(workspace)
  let documentPipelineRef: TeminDocumentPipelineService | null = null
  const container = createDirectProcurementContainer(sqlExecutor, {
    getWorkspaceIdentity: () => sqlExecutor.getWorkspaceIdentity(),
    headerResolver: async (dossierId) => {
      const header = await InstitutionalHeaderProvider.resolve(dossierId, (sql, params) =>
        sqlExecutor.query(sql, params)
      )
      return header as unknown as Record<string, unknown>
    },
    clearHeaderCache: (dossierId) => {
      InstitutionalHeaderProvider.clearCache(dossierId)
    },
    documentOutputCompiler: {
      compileHtml: async (compileParams) => {
        if (!documentPipelineRef) {
          throw new Error('[MainProcurementRuntime] TeminDocumentPipelineService henüz başlatılmadı.')
        }
        return await documentPipelineRef.compileHtml(compileParams)
      }
    }
  })
  const service = container.resolve<DirectProcurementService>(TOKENS.DirectProcurementService)
  const facade = container.resolve<DirectProcurementFacade>(TOKENS.DirectProcurementFacade)
  const documentInstanceService = container.resolve<DocumentInstanceService>(
    TOKENS.DocumentInstanceService
  )
  const documentInstanceRepository = container.resolve<IDocumentInstanceRepository>(
    TOKENS.DocumentInstanceRepository
  )
  const documentPipeline = new TeminDocumentPipelineService({
    facade,
    db: sqlExecutor,
    documentInstanceRepository,
    pdfRenderer: options?.pdfRenderer
  })
  documentPipelineRef = documentPipeline

  return {
    sqlExecutor,
    container,
    service,
    facade,
    documentPipeline,
    documentInstanceService
  }
}

let activeRuntime: MainProcurementRuntime | null = null

export function getMainProcurementRuntime(): MainProcurementRuntime {
  if (!activeRuntime) {
    activeRuntime = createMainProcurementRuntime()
  }
  return activeRuntime
}

/**
 * Legacy `db:run` / `db:transaction` veya workspace değişimi sonrası Main'deki
 * aktif DocumentContext ve InstitutionalHeaderProvider önbelleğini temizler.
 */
export function invalidateActiveDocumentContext(dossierId?: number): void {
  activeRuntime?.facade.invalidateDocumentContext(dossierId)
  InstitutionalHeaderProvider.clearCache(dossierId)
}

/**
 * `@temin360/direct-procurement-core` IPC kanallarını (`procurement:*`) Main sürecine kaydeder.
 * Testlerde bağımlılık enjeksiyonu için özel `ipc` ve `workspace` verilebilir.
 */
export function registerProcurementIpc(options?: {
  ipc?: IpcMainLike
  workspace?: WorkspaceLike
  skipSenderGuard?: boolean
  pdfRenderer?: PdfRenderFn
}): MainProcurementRuntime {
  const runtime = options?.workspace
    ? createMainProcurementRuntime(options.workspace, { pdfRenderer: options.pdfRenderer })
    : getMainProcurementRuntime()

  const targetIpc: IpcMainLike = options?.ipc ?? ipcMain

  registerAllProcurementIpcHandlers(
    targetIpc,
    {
      service: runtime.service,
      facade: runtime.facade,
      documentInstanceService: runtime.documentInstanceService
    },
    options?.skipSenderGuard
      ? undefined
      : {
          onBeforeHandle: (event, channel) => {
            validateIpcSender(event as IpcMainInvokeEvent, channel)
          }
        }
  )

  // Fiyat farkı / ek fiyat farkı mevzuat doğrulaması (backend re-validation).
  // UI'daki disabled durumu atlatılsa bile kayıt öncesi burada reddedilir ve
  // LOG_SystemLog'a denetim kaydı yazılır.
  const complianceService = runtime.container.resolve<CompliancePolicyService>(
    TOKENS.CompliancePolicyService
  )
  const auditLog = new SqliteAuditLog(runtime.sqlExecutor)
  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.CHECK_COMPLIANCE,
    async (event, context: RuleEvaluationContext, actor?: string) => {
      if (!options?.skipSenderGuard) {
        validateIpcSender(event as IpcMainInvokeEvent, IPC_PROCUREMENT_CHANNELS.CHECK_COMPLIANCE)
      }
      const result = await complianceService.validatePriceDifferenceRequest(
        context,
        auditLog,
        actor || 'SYSTEM'
      )
      return serializeIpcResult(result)
    }
  )

  // Merkezi Belge Önizleme, Şablon Listeleme ve PDF Üretim Kanalları (P2.2-C)
  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.LIST_AVAILABLE_TEMPLATES,
    async (event, params: { dossierId: number }) => {
      if (!options?.skipSenderGuard) {
        validateIpcSender(
          event as IpcMainInvokeEvent,
          IPC_PROCUREMENT_CHANNELS.LIST_AVAILABLE_TEMPLATES
        )
      }
      const result = await runtime.documentPipeline.getAvailableTemplates(params)
      return serializeIpcResult(result)
    }
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.PREVIEW_DOCUMENT,
    async (
      event,
      params: {
        dossierId: number
        templateId: string
        orientation?: 'portrait' | 'landscape'
        forceRefresh?: boolean
      }
    ) => {
      if (!options?.skipSenderGuard) {
        validateIpcSender(event as IpcMainInvokeEvent, IPC_PROCUREMENT_CHANNELS.PREVIEW_DOCUMENT)
      }
      const result = await runtime.documentPipeline.preview(params)
      return serializeIpcResult(result)
    }
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.EXPORT_DOCUMENT_PDF,
    async (
      event,
      params: {
        dossierId: number
        templateId: string
        orientation?: 'portrait' | 'landscape'
        forceRefresh?: boolean
      }
    ) => {
      if (!options?.skipSenderGuard) {
        validateIpcSender(
          event as IpcMainInvokeEvent,
          IPC_PROCUREMENT_CHANNELS.EXPORT_DOCUMENT_PDF
        )
      }
      const result = await runtime.documentPipeline.exportPdf(params)
      return serializeIpcResult(result)
    }
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.COMPILE_DOCUMENT_HTML,
    async (
      event,
      params: {
        templateId: string
        data: Record<string, unknown>
        orientation?: 'portrait' | 'landscape'
        personelListesi?: unknown[]
        firmaListesi?: unknown[]
        birimListesi?: unknown[]
        firstPageLimit?: number
        skipProjection?: boolean
      }
    ) => {
      if (!options?.skipSenderGuard) {
        validateIpcSender(
          event as IpcMainInvokeEvent,
          IPC_PROCUREMENT_CHANNELS.COMPILE_DOCUMENT_HTML
        )
      }
      const result = await runtime.documentPipeline.compileHtml(params)
      return serializeIpcResult(result)
    }
  )

  return runtime
}
