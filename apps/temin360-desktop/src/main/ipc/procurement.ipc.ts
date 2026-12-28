import { ipcMain, type IpcMainInvokeEvent } from 'electron'
import {
  CompliancePolicyService,
  createDirectProcurementContainer,
  IPC_PROCUREMENT_CHANNELS,
  registerAllProcurementIpcHandlers,
  serializeIpcResult,
  SqliteAuditLog,
  SqliteProcurementQueriesRepository,
  TOKENS,
  type DirectProcurementContainer,
  type DirectProcurementFacade,
  type DirectProcurementService,
  type DocumentInstanceService,
  type IDocumentInstanceRepository,
  type IpcMainLike,
  type RuleEvaluationContext
} from '@temin360/direct-procurement-core'
import {
  getTemplateMapping,
  InstitutionalHeaderProvider,
  registerTeminTemplates,
  resolveTemplateKey,
  TemplateResolver
} from '@temin360/document-templates'
import { TemplateRegistry } from '@worksuite-360/document-engine'
import { workspaceManager } from '../database/workspace'
import { MainSqlExecutor, type MainDb, type WorkspaceLike } from '../infrastructure/MainSqlExecutor'
import {
  TeminDocumentPipelineService,
  type PdfRenderFn
} from '../services/TeminDocumentPipelineService'
import { validateIpcSender } from './utils/senderGuard'
import { registerIhtiyacRaporuIpc } from './requirementReport.ipc'
import { registerBirimlerIpc } from './unit.ipc'
import { registerMaliYonetimIpc } from './financeManagement.ipc'
import { registerKurumIpc } from './institution.ipc'
import { registerButceKodIpc } from './budgetCode.ipc'
import { registerDenetimMasasiIpc } from './auditDesk.ipc'
import { registerDosyaKapatmaIpc } from './dossierClosing.ipc'
import { registerSuppliersIpc } from './suppliers.ipc'
import { registerDosyaDetailIpc } from './dossierDetail.ipc'
import { registerHomeIpc } from './home.ipc'
import { registerCommissionIpc } from './commission.ipc'
import { registerKurulumIpc } from './setup.ipc'
import { registerMalzemelerIpc } from './materials.ipc'
import { registerNotlarIpc } from './notes.ipc'
import { registerOkasKodIpc } from './okasCode.ipc'
import { registerOlcuBirimleriIpc } from './measurementUnits.ipc'
import { registerPersonelIpc } from './personnel.ipc'
import { registerPfaIpc } from './pfa.ipc'
import { registerPozlarIpc } from './constructionItems.ipc'
import { registerRaporlarIpc } from './reports.ipc'
import { registerRotaYonetimiIpc } from './routeManagement.ipc'
import { registerSablonlarIpc } from './templatesCatalog.ipc'
import { registerSystemIpc } from './system.ipc'
import { registerTasinirKodIpc } from './movableCode.ipc'
import { registerTestEkranlariIpc } from './snapshotBrowser.ipc'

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

  // Dosyalar Referans, Hızlı İçerik ve Inspector Kanalları (Main Composition Root)
  const handleSafeMainQuery = async (
    event: unknown,
    channel: string,
    fn: () => Promise<unknown>
  ) => {
    if (!options?.skipSenderGuard) {
      validateIpcSender(event as IpcMainInvokeEvent, channel)
    }
    try {
      const data = await fn()
      return { success: true, data }
    } catch (error) {
      return {
        success: false,
        error: {
          code: 'IPC_ERROR',
          message: error instanceof Error ? error.message : String(error)
        }
      }
    }
  }

  const queriesRepo = new SqliteProcurementQueriesRepository(runtime.sqlExecutor)

  targetIpc.handle('procurement:reference:wizard-bundle', (event) =>
    handleSafeMainQuery(event, 'procurement:reference:wizard-bundle', () =>
      queriesRepo.getWizardBundle()
    )
  )

  targetIpc.handle('procurement:reference:library-summary', (event) =>
    handleSafeMainQuery(event, 'procurement:reference:library-summary', () =>
      queriesRepo.getLibrarySummary()
    )
  )

  targetIpc.handle(
    'procurement:reference:quick-create-unit',
    (event, params: { name: string; defaultSunumMakami: string }) =>
      handleSafeMainQuery(event, 'procurement:reference:quick-create-unit', () =>
        queriesRepo.quickCreateUnit(params)
      )
  )

  targetIpc.handle('procurement:reference:mali-analiz-meta', (event, params: { kurumId?: number }) =>
    handleSafeMainQuery(event, 'procurement:reference:mali-analiz-meta', () =>
      queriesRepo.getMaliAnalizMeta(params)
    )
  )

  targetIpc.handle(
    'procurement:reference:update-kurum-muhasebe',
    (
      event,
      params: { kurumId: number; muhasebeBirimAdi: string; muhasebeBirimKodu?: string }
    ) =>
      handleSafeMainQuery(event, 'procurement:reference:update-kurum-muhasebe', () =>
        queriesRepo.updateKurumMuhasebe(params)
      )
  )

  targetIpc.handle('procurement:dosyalar:get-raw-by-id', (event, params: { dosyaId: number }) =>
    handleSafeMainQuery(event, 'procurement:dosyalar:get-raw-by-id', () =>
      queriesRepo.getRawDosyaById(params.dosyaId)
    )
  )

  targetIpc.handle('procurement:dosyalar:inspector-meta', (event, params: { dosyaId: number }) =>
    handleSafeMainQuery(event, 'procurement:dosyalar:inspector-meta', () =>
      queriesRepo.getInspectorMeta(params.dosyaId)
    )
  )

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.GET_BUDGET_CEILING_SUMMARY, (event) =>
    handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.GET_BUDGET_CEILING_SUMMARY, () =>
      queriesRepo.getBudgetCeilingSummary()
    )
  )

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.GET_PREVIEW_REFERENCE_LISTS, (event) =>
    handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.GET_PREVIEW_REFERENCE_LISTS, () =>
      queriesRepo.getPreviewReferenceLists()
    )
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.GET_PREVIEW_DOSYA_LISTS,
    (event, params: { dosyaId: number }) =>
      handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.GET_PREVIEW_DOSYA_LISTS, () =>
        queriesRepo.getPreviewDosyaLists(params?.dosyaId)
      )
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.SYNC_PREVIEW_DOSSIER_HEADER,
    (
      event,
      params: {
        dosyaId: number
        sunulacakMakam?: string | null
        evrakSayisi?: string | null
        teminNo?: string | null
      }
    ) =>
      handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.SYNC_PREVIEW_DOSSIER_HEADER, () =>
        queriesRepo.syncPreviewDossierHeader(params)
      )
  )

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.GET_PREVIEW_KURUM_INFO, (event) =>
    handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.GET_PREVIEW_KURUM_INFO, () =>
      queriesRepo.getPreviewKurumInfo()
    )
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.PRELOAD_PREVIEW_DOCUMENT,
    (event, params: { dosyaId: number; templateId: string; scopeKey?: string }) =>
      handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.PRELOAD_PREVIEW_DOCUMENT, async () => {
        const dosyaId = Number(params?.dosyaId || 0)
        const resolvedId =
          resolveTemplateKey(String(params?.templateId || '').trim()) ||
          String(params?.templateId || '').trim()
        const scopeKey = String(params?.scopeKey || 'default').trim() || 'default'

        const queryExecutor = async (sql: string, sqlParams: unknown[] = []): Promise<any[]> => {
          return await runtime.sqlExecutor.query(sql, sqlParams)
        }

        const savedSnapshot = await queriesRepo.getLatestSnapshotJson(dosyaId, resolvedId, scopeKey)

        let resolvedData: Record<string, unknown> = {}
        if (savedSnapshot) {
          resolvedData = { ...savedSnapshot }
          try {
            const headerData = await InstitutionalHeaderProvider.resolve(dosyaId, queryExecutor)
            const hMakam = headerData?.sunulacakMakamAdi || headerData?.sunulacakMakam
            const curMakam = String(
              resolvedData.sunulacakMakamAdi || resolvedData.sunulacakMakam || ''
            ).trim()
            const kAdi = String(headerData?.kurumAdi || '').trim()
            const sKurum = String(
              (headerData as Record<string, unknown>)?.sunulacakKurumAdi || ''
            ).trim()
            const isBare =
              !curMakam ||
              (kAdi && curMakam.toLowerCase() === kAdi.toLowerCase()) ||
              (sKurum && curMakam.toLowerCase() === sKurum.toLowerCase()) ||
              !curMakam.toUpperCase().includes('MAKAM')
            if (hMakam && isBare) {
              resolvedData.sunulacakMakamAdi = hMakam
              resolvedData.sunulacakMakam = hMakam
            }
          } catch {
            // Başlık çözümleme hatası mevcut snapshot verisini engellemez
          }
        } else {
          if (TemplateRegistry.getAll().length === 0) {
            registerTeminTemplates()
          }
          const headerData = await InstitutionalHeaderProvider.resolve(dosyaId, queryExecutor)
          const definition = TemplateRegistry.get(resolvedId)
          if (definition?.resolver) {
            resolvedData = (await definition.resolver.resolve({
              dosyaId,
              templateKey: resolvedId,
              headerData,
              queryExecutor
            })) as Record<string, unknown>
          } else {
            const mapping = getTemplateMapping(resolvedId)
            if (mapping) {
              const resolver = new TemplateResolver(queryExecutor)
              resolvedData = (await resolver.resolve(mapping, dosyaId || 0)) as Record<
                string,
                unknown
              >
            }
          }
        }

        return { resolvedData }
      })
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.LIST_CALENDAR_DOSSIERS,
    (event, payload?: { limit?: number }) =>
      handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.LIST_CALENDAR_DOSSIERS, () =>
        queriesRepo.listCalendarDossiers(payload?.limit)
      )
  )

  registerDosyaKapatmaIpc({
    targetIpc,
    sqlExecutor: runtime.sqlExecutor,
    handleSafeMainQuery
  })

  registerSuppliersIpc({
    targetIpc,
    sqlExecutor: runtime.sqlExecutor,
    handleSafeMainQuery
  })

  registerDosyaDetailIpc({
    targetIpc,
    sqlExecutor: runtime.sqlExecutor,
    handleSafeMainQuery
  })

  registerIhtiyacRaporuIpc({
    targetIpc,
    sqlExecutor: runtime.sqlExecutor,
    getDb: () => (options?.workspace ?? workspaceManager).getDb() as unknown as MainDb,
    handleSafeMainQuery
  })

  registerBirimlerIpc({
    targetIpc,
    sqlExecutor: runtime.sqlExecutor,
    handleSafeMainQuery
  })

  registerMaliYonetimIpc({
    targetIpc,
    sqlExecutor: runtime.sqlExecutor,
    handleSafeMainQuery
  })

  registerKurumIpc({
    targetIpc,
    sqlExecutor: runtime.sqlExecutor,
    handleSafeMainQuery
  })

  registerButceKodIpc({
    targetIpc,
    sqlExecutor: runtime.sqlExecutor,
    handleSafeMainQuery
  })

  registerDenetimMasasiIpc({
    targetIpc,
    sqlExecutor: runtime.sqlExecutor,
    handleSafeMainQuery
  })

  registerHomeIpc({
    targetIpc,
    sqlExecutor: runtime.sqlExecutor,
    handleSafeMainQuery
  })

  registerCommissionIpc({
    targetIpc,
    sqlExecutor: runtime.sqlExecutor,
    handleSafeMainQuery
  })

  registerKurulumIpc({
    targetIpc,
    sqlExecutor: runtime.sqlExecutor,
    handleSafeMainQuery
  })

  registerMalzemelerIpc({
    targetIpc,
    sqlExecutor: runtime.sqlExecutor,
    handleSafeMainQuery
  })

  registerNotlarIpc({
    targetIpc,
    sqlExecutor: runtime.sqlExecutor,
    handleSafeMainQuery
  })

  registerOkasKodIpc({
    targetIpc,
    sqlExecutor: runtime.sqlExecutor,
    handleSafeMainQuery
  })

  registerOlcuBirimleriIpc({
    targetIpc,
    sqlExecutor: runtime.sqlExecutor,
    handleSafeMainQuery
  })

  registerPersonelIpc({
    targetIpc,
    sqlExecutor: runtime.sqlExecutor,
    handleSafeMainQuery
  })

  registerPfaIpc({
    targetIpc,
    sqlExecutor: runtime.sqlExecutor,
    handleSafeMainQuery
  })

  registerPozlarIpc({
    targetIpc,
    sqlExecutor: runtime.sqlExecutor,
    handleSafeMainQuery
  })

  registerRaporlarIpc({
    targetIpc,
    sqlExecutor: runtime.sqlExecutor,
    handleSafeMainQuery
  })

  registerRotaYonetimiIpc({
    targetIpc,
    sqlExecutor: runtime.sqlExecutor,
    handleSafeMainQuery
  })

  registerSablonlarIpc({
    targetIpc,
    sqlExecutor: runtime.sqlExecutor,
    handleSafeMainQuery
  })

  registerSystemIpc({
    targetIpc,
    sqlExecutor: runtime.sqlExecutor,
    handleSafeMainQuery
  })

  registerTasinirKodIpc({
    targetIpc,
    sqlExecutor: runtime.sqlExecutor,
    handleSafeMainQuery
  })

  registerTestEkranlariIpc({
    targetIpc,
    sqlExecutor: runtime.sqlExecutor,
    handleSafeMainQuery
  })

  return runtime
}
