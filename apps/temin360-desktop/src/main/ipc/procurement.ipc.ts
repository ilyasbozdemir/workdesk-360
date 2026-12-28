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
import { registerMalzemelerIpc } from './malzemeler.ipc'
import { registerNotlarIpc } from './notlar.ipc'
import { registerOkasKodIpc } from './okaskod.ipc'
import { registerOlcuBirimleriIpc } from './olcubirimleri.ipc'
import { registerPersonelIpc } from './personel.ipc'
import { registerPfaIpc } from './pfa.ipc'
import { registerPozlarIpc } from './pozlar.ipc'
import { registerRaporlarIpc } from './raporlar.ipc'
import { registerRotaYonetimiIpc } from './rotaYonetimi.ipc'
import { registerSablonlarIpc } from './sablonlar.ipc'
import { registerSystemIpc } from './system.ipc'
import { registerTasinirKodIpc } from './tasinirkod.ipc'
import { registerTestEkranlariIpc } from './testEkranlari.ipc'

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

  const ACTIVE_PERSONEL_SQL =
    "SELECT id, ad_soyad, COALESCE(NULLIF(unvan, ''), NULLIF(gorev, ''), '') AS unvan, gorev, telefon, eposta, birim, birim_id, sicil_no FROM TANIM_Personel WHERE COALESCE(aktif_mi, 1) = 1 OR aktif_mi = '1' OR aktif_mi = 'true' ORDER BY ad_soyad ASC"
  const ACTIVE_BIRIM_SQL =
    'SELECT id, ad, birim_adi, kisa_ad, sunum_makami, antet_ek_satir, harcama_yetkilisi_id, harcama_yetkilisi_unvan FROM TANIM_Birim WHERE COALESCE(aktif_mi, 1) = 1 ORDER BY birim_adi ASC'

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.GET_PREVIEW_REFERENCE_LISTS,
    (event) =>
      handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.GET_PREVIEW_REFERENCE_LISTS, async () => {
        const [personel, birim] = await Promise.all([
          runtime.sqlExecutor.query(ACTIVE_PERSONEL_SQL),
          runtime.sqlExecutor.query(ACTIVE_BIRIM_SQL)
        ])
        return { personel, birim }
      })
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.GET_PREVIEW_DOSYA_LISTS,
    (event, params: { dosyaId: number }) =>
      handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.GET_PREVIEW_DOSYA_LISTS, async () => {
        const dosyaId = Number(params?.dosyaId || 0)
        const [personel, birim, firma, komisyon] = await Promise.all([
          runtime.sqlExecutor.query(ACTIVE_PERSONEL_SQL),
          runtime.sqlExecutor.query(ACTIVE_BIRIM_SQL),
          runtime.sqlExecutor.query(
            'SELECT f.id, f.unvan, f.vergi_no, f.adres, f.telefon, f.email FROM DATA_TeminFirma tf JOIN TANIM_Firma f ON tf.firma_id = f.id WHERE tf.temin_dosya_id = ? ORDER BY tf.id ASC',
            [dosyaId]
          ),
          runtime.sqlExecutor.query(
            `SELECT tk.*,
                    COALESCE(NULLIF(tk.ad_soyad, ''), NULLIF(p.ad_soyad, ''), '') as resolved_ad_soyad,
                    CASE
                      WHEN tk.unvan IS NOT NULL
                       AND LOWER(TRIM(tk.unvan)) NOT IN (
                         'komisyon başkanı', 'komisyon baskani', 'başkan', 'baskan',
                         'üye', 'uye', 'yedek üye', 'yedek uye', 'komisyon üyesi', 'komisyon uyesi',
                         'fiyat araştırma görevlisi', 'fiyat arastirma gorevlisi',
                         'muayene kabul başkanı', 'muayene kabul baskani',
                         'muayene ve kabul komisyon başkanı', 'muayene ve kabul komisyon baskani',
                         'muayene komisyon başkanı', 'muayene komisyon baskani',
                         'asil üye', 'asil uye',
                         'Üye', 'Uye', 'ÜYE', 'Başkan', 'Baskan', 'BAŞKAN',
                         'Komisyon Başkanı', 'Komisyon Baskani', 'KOMİSYON BAŞKANI',
                         'Yedek Üye', 'Yedek Uye', 'Komisyon Üyesi', 'Komisyon Uyesi',
                         'Asil Üye', 'Asil Uye', 'Fiyat Araştırma Görevlisi', 'Muayene Kabul Başkanı'
                       )
                      THEN tk.unvan
                      ELSE COALESCE(NULLIF(p.unvan, ''), NULLIF(tk.unvan, ''), '')
                    END as resolved_unvan,
                    COALESCE(NULLIF(tk.birim, ''), NULLIF(p.birim, ''), '') as resolved_birim
             FROM DATA_TeminKomisyon tk
             LEFT JOIN TANIM_Personel p ON (
               (tk.personel_id IS NOT NULL AND tk.personel_id > 0 AND tk.personel_id = p.id)
               OR
               ((tk.personel_id IS NULL OR tk.personel_id = 0) AND LOWER(TRIM(tk.ad_soyad)) = LOWER(TRIM(p.ad_soyad)))
             )
             WHERE tk.temin_dosya_id = ? AND (tk.belgede_goster = 1 OR tk.belgede_goster IS NULL)
             ORDER BY tk.id ASC`,
            [dosyaId]
          )
        ])

        const firmaFinal =
          Array.isArray(firma) && firma.length > 0
            ? firma
            : await runtime.sqlExecutor.query(
                'SELECT id, unvan, vergi_no, adres, telefon, email FROM TANIM_Firma ORDER BY unvan ASC LIMIT 200'
              )

        return { personel, birim, firma: firmaFinal, komisyon }
      })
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
      handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.SYNC_PREVIEW_DOSSIER_HEADER, async () => {
        const dosyaId = Number(params?.dosyaId || 0)
        if (!Number.isInteger(dosyaId) || dosyaId <= 0) {
          throw new Error('Geçersiz dosya kimliği.')
        }

        const dossierSets: string[] = []
        const dossierParams: unknown[] = []

        if (typeof params?.sunulacakMakam === 'string' && params.sunulacakMakam.trim().length > 0) {
          dossierSets.push('sunulacak_makam = ?')
          dossierParams.push(params.sunulacakMakam.trim())
        }
        if (typeof params?.evrakSayisi === 'string' && params.evrakSayisi.trim().length > 0) {
          dossierSets.push('evrak_sayisi = ?')
          dossierParams.push(params.evrakSayisi.trim())
        }
        if (typeof params?.teminNo === 'string' && params.teminNo.trim().length > 0) {
          dossierSets.push('temin_no = ?')
          dossierParams.push(params.teminNo.trim())
        }

        if (dossierSets.length === 0) {
          return { updated: false, changes: 0 }
        }

        dossierSets.push('updated_at = CURRENT_TIMESTAMP')
        dossierParams.push(dosyaId)

        const existing = await runtime.sqlExecutor.query<{ id: number }>(
          'SELECT id FROM DATA_TeminDosyasi WHERE id = ? LIMIT 1',
          [dosyaId]
        )
        if (!existing.length) {
          return { updated: false, changes: 0 }
        }

        await runtime.sqlExecutor.transaction([
          {
            sql: `UPDATE DATA_TeminDosyasi SET ${dossierSets.join(', ')} WHERE id = ?`,
            params: dossierParams
          }
        ])
        return { updated: true, changes: 1 }
      })
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.GET_PREVIEW_KURUM_INFO,
    (event) =>
      handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.GET_PREVIEW_KURUM_INFO, async () => {
        const rows = await runtime.sqlExecutor.query(
          'SELECT kurum_adi, kurum_anteti, makam_adi, sunulacak_makam_secimi, sunulacak_kurum_adi, makam_adi_custom, harcama_birim_adi, il, ilce FROM TANIM_Kurum LIMIT 1'
        )
        return rows[0] ?? null
      })
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.PRELOAD_PREVIEW_DOCUMENT,
    (event, params: { dosyaId: number; templateId: string; scopeKey?: string }) =>
      handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.PRELOAD_PREVIEW_DOCUMENT, async () => {
        const dosyaId = Number(params?.dosyaId || 0)
        const resolvedId = resolveTemplateKey(String(params?.templateId || '').trim()) || String(params?.templateId || '').trim()
        const scopeKey = String(params?.scopeKey || 'default').trim() || 'default'

        const queryExecutor = async (sql: string, sqlParams: unknown[] = []): Promise<any[]> => {
          return await runtime.sqlExecutor.query(sql, sqlParams)
        }

        let savedSnapshot: Record<string, unknown> | null = null
        if (dosyaId > 0 && resolvedId) {
          const snapRows = await runtime.sqlExecutor.query<{ veri_json?: string | null }>(
            `SELECT veri_json
             FROM DATA_TeminBelgeSnapshot
             WHERE dosya_id = ?
               AND sablon_kodu = ?
               AND COALESCE(scope_key, 'default') = ?
               AND (is_deleted = 0 OR is_deleted IS NULL)
             ORDER BY id DESC
             LIMIT 1`,
            [dosyaId, resolvedId, scopeKey]
          )
          const rawJson = snapRows[0]?.veri_json
          if (rawJson) {
            try {
              const parsed = JSON.parse(rawJson)
              if (parsed && typeof parsed === 'object') {
                savedSnapshot = parsed as Record<string, unknown>
              }
            } catch {
              savedSnapshot = null
            }
          }
        }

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
            const sKurum = String((headerData as Record<string, unknown>)?.sunulacakKurumAdi || '').trim()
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
              resolvedData = (await resolver.resolve(mapping, dosyaId || 0)) as Record<string, unknown>
            }
          }
        }

        return { resolvedData }
      })
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.LIST_CALENDAR_DOSSIERS,
    (event, payload?: { limit?: number }) =>
      handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.LIST_CALENDAR_DOSSIERS, async () => {
        const rawLimit = Number(payload?.limit ?? 500)
        const safeLimit = Number.isFinite(rawLimit)
          ? Math.max(1, Math.min(2000, Math.floor(rawLimit)))
          : 500
        try {
          return await runtime.sqlExecutor.query<Record<string, unknown>>(
            `SELECT * FROM DATA_TeminDosyasi WHERE COALESCE(is_deleted, 0) = 0 ORDER BY id DESC LIMIT ?`,
            [safeLimit]
          )
        } catch {
          return await runtime.sqlExecutor.query<Record<string, unknown>>(
            `SELECT * FROM DATA_TeminDosyasi ORDER BY id DESC LIMIT ?`,
            [safeLimit]
          )
        }
      })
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
