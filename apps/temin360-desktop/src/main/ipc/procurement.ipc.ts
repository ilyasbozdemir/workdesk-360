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

  targetIpc.handle('procurement:reference:wizard-bundle', (event) =>
    handleSafeMainQuery(event, 'procurement:reference:wizard-bundle', async () => {
      const [birimler, personeller, kodlar, roller, kurumRows] = await Promise.all([
        runtime.sqlExecutor.query('SELECT * FROM TANIM_Birim WHERE aktif_mi = 1'),
        runtime.sqlExecutor.query('SELECT * FROM TANIM_Personel WHERE aktif_mi = 1'),
        runtime.sqlExecutor.query('SELECT * FROM TANIM_KodSozlugu WHERE aktif_mi = 1'),
        runtime.sqlExecutor.query('SELECT * FROM TANIM_Roller'),
        runtime.sqlExecutor.query('SELECT * FROM TANIM_Kurum LIMIT 1')
      ])
      return { birimler, personeller, kodlar, roller, kurumRows }
    })
  )

  targetIpc.handle(
    'procurement:reference:library-summary',
    (event) =>
      handleSafeMainQuery(event, 'procurement:reference:library-summary', async () => {
        const [kalemCountRows, firmaCountRows, sampleKalemler, sampleFirmalar] = await Promise.all([
          runtime.sqlExecutor.query<{ count: number }>(
            'SELECT COUNT(*) as count FROM TANIM_Kalem WHERE aktif_mi = 1'
          ),
          runtime.sqlExecutor.query<{ count: number }>(
            'SELECT COUNT(*) as count FROM TANIM_Firma WHERE aktif_mi = 1'
          ),
          runtime.sqlExecutor.query(
            'SELECT id, kalem_adi, birim, tasinir_kodu FROM TANIM_Kalem WHERE aktif_mi = 1 ORDER BY id DESC LIMIT 3'
          ),
          runtime.sqlExecutor.query(
            'SELECT id, unvan, il, vergi_no FROM TANIM_Firma WHERE aktif_mi = 1 ORDER BY id DESC LIMIT 3'
          )
        ])
        return {
          totalKalem: kalemCountRows[0]?.count ?? 0,
          totalFirma: firmaCountRows[0]?.count ?? 0,
          sampleKalemler,
          sampleFirmalar
        }
      })
  )

  targetIpc.handle(
    'procurement:reference:quick-create-unit',
    (
      event,
      params: { name: string; defaultSunumMakami: string }
    ) =>
      handleSafeMainQuery(event, 'procurement:reference:quick-create-unit', async () => {
        const cleanName = String(params.name || '').trim()
        await runtime.sqlExecutor.transaction([
          {
            sql: `INSERT INTO TANIM_Birim (ad, birim_adi, antet_ek_satir, sunum_makami, ihtiyac_yeri_eki, aktif_mi)
                  VALUES (?, ?, ?, ?, ?, 1)`,
            params: [
              cleanName,
              cleanName,
              cleanName,
              params.defaultSunumMakami,
              `${cleanName} Hizmet Binası`
            ]
          }
        ])
        const [lastRow] = await runtime.sqlExecutor.query<{ id: number }>(
          'SELECT last_insert_rowid() as id'
        )
        return { lastInsertRowid: lastRow?.id ?? null }
      })
  )

  targetIpc.handle(
    'procurement:reference:mali-analiz-meta',
    (event, params: { kurumId?: number }) =>
      handleSafeMainQuery(event, 'procurement:reference:mali-analiz-meta', async () => {
        const [birimler, kurumRows] = await Promise.all([
          runtime.sqlExecutor.query(
            'SELECT id, birim_adi, ad, sunum_makami, muhasebe_kodu, muhasebe_adi FROM TANIM_Birim WHERE COALESCE(aktif_mi, 1) = 1 ORDER BY birim_adi ASC'
          ),
          runtime.sqlExecutor.query(
            'SELECT id, muhasebe_birim_adi, muhasebe_birim_kodu FROM TANIM_Kurum WHERE id = ? LIMIT 1',
            [Number(params?.kurumId || 1)]
          )
        ])
        return { birimler, kurumRows }
      })
  )

  targetIpc.handle(
    'procurement:reference:update-kurum-muhasebe',
    (
      event,
      params: { kurumId: number; muhasebeBirimAdi: string; muhasebeBirimKodu?: string }
    ) =>
      handleSafeMainQuery(event, 'procurement:reference:update-kurum-muhasebe', async () => {
        if (params.muhasebeBirimKodu !== undefined) {
          await runtime.sqlExecutor.transaction([
            {
              sql: 'UPDATE TANIM_Kurum SET muhasebe_birim_adi = ?, muhasebe_birim_kodu = ? WHERE id = ?',
              params: [params.muhasebeBirimAdi, params.muhasebeBirimKodu, Number(params.kurumId || 1)]
            }
          ])
        } else {
          await runtime.sqlExecutor.transaction([
            {
              sql: 'UPDATE TANIM_Kurum SET muhasebe_birim_adi = ? WHERE id = ?',
              params: [params.muhasebeBirimAdi, Number(params.kurumId || 1)]
            }
          ])
        }
        return { updated: true }
      })
  )

  targetIpc.handle(
    'procurement:dosyalar:get-raw-by-id',
    (event, params: { dosyaId: number }) =>
      handleSafeMainQuery(event, 'procurement:dosyalar:get-raw-by-id', async () => {
        return await runtime.sqlExecutor.query(
          'SELECT * FROM DATA_TeminDosyasi WHERE id = ?',
          [Number(params.dosyaId)]
        )
      })
  )

  targetIpc.handle(
    'procurement:dosyalar:inspector-meta',
    (event, params: { dosyaId: number }) =>
      handleSafeMainQuery(event, 'procurement:dosyalar:inspector-meta', async () => {
        const numId = Number(params.dosyaId)
        const [dosyaRows, komisyonRows, snapshotRows, belgeRows] = await Promise.all([
          runtime.sqlExecutor.query(
            `SELECT d.*,
                    b.ad as birim_adi,
                    p_irt.ad_soyad as irtibat_ad,
                    p_onay.ad_soyad as onaylayan_ad,
                    p_sunan.ad_soyad as sunan_ad,
                    p_haz.ad_soyad as hazirlayan_ad,
                    p_talep.ad_soyad as talep_eden_ad
             FROM DATA_TeminDosyasi d
             LEFT JOIN TANIM_Birim b ON d.birim_id = b.id
             LEFT JOIN TANIM_Personel p_irt ON d.irtibat_yetkilisi_id = p_irt.id
             LEFT JOIN TANIM_Personel p_onay ON d.onay_personel_id = p_onay.id
             LEFT JOIN TANIM_Personel p_sunan ON d.sunan_personel_id = p_sunan.id
             LEFT JOIN TANIM_Personel p_haz ON d.hazirlayan_personel_id = p_haz.id
             LEFT JOIN TANIM_Personel p_talep ON d.talep_eden_personel_id = p_talep.id
             WHERE d.id = ?`,
            [numId]
          ),
          runtime.sqlExecutor.query(
            'SELECT tk.*, p.ad_soyad, p.unvan as personel_unvan, tk.gorev as gorev_adi FROM DATA_TeminKomisyon tk LEFT JOIN TANIM_Personel p ON tk.personel_id = p.id WHERE tk.temin_dosya_id = ? ORDER BY tk.id ASC',
            [numId]
          ),
          runtime.sqlExecutor.query(
            'SELECT * FROM DATA_TeminBelgeSnapshot WHERE dosya_id = ? AND (is_deleted = 0 OR is_deleted IS NULL)',
            [numId]
          ),
          runtime.sqlExecutor.query(
            'SELECT id, belge_adi, is_signed, created_at FROM DATA_TeminBelge WHERE temin_dosya_id = ? ORDER BY id DESC',
            [numId]
          )
        ])
        return { dosyaRows, komisyonRows, snapshotRows, belgeRows }
      })
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.GET_BUDGET_CEILING_SUMMARY,
    (event) =>
      handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.GET_BUDGET_CEILING_SUMMARY, async () => {
        return await runtime.sqlExecutor.query(
          `SELECT d.id,
                  d.temin_no AS dosya_no,
                  d.konu AS ad,
                  d.tur,
                  d.temin_tarihi AS tarih,
                  d.kullanilabilir_odenek,
                  COALESCE(d.yaklasik_maliyet, 0) AS toplam_tutar
           FROM DATA_TeminDosyasi d
           WHERE COALESCE(d.is_deleted, 0) = 0
           ORDER BY d.id DESC`
        )
      })
  )

  return runtime
}
