import {
  AppError,
  failure,
  success,
  type DirectProcurementFacade,
  type DossierDocumentContext,
  type IDocumentInstanceRepository,
  type Result,
  type SqlExecutor
} from '@temin360/direct-procurement-core'
import {
  DocumentEngine,
  migrateDocumentToV2,
  projectTemplateData,
  resolveDocument,
  smartMergeDocumentData,
  TemplateRegistry
} from '@worksuite-360/document-engine'
import {
  getTemplateMapping,
  registerTeminTemplates,
  resolveTemplateKey
} from '@temin360/document-templates'
import { renderPdfBuffer, type RenderPdfOptions } from '../pdfService'

export type PdfRenderFn = (htmlContent: string, options?: RenderPdfOptions) => Promise<Buffer>

export interface AvailableTemplateInfo {
  templateId: string
  title: string
  category: string
  defaultOrientation: 'portrait' | 'landscape'
}

export interface DocumentPreviewResult {
  dossierId: number
  templateId: string
  title: string
  orientation: 'portrait' | 'landscape'
  isLocked: boolean
  context: DossierDocumentContext
  viewModel: Record<string, unknown>
  html: string
}

export interface DocumentPdfExportResult extends DocumentPreviewResult {
  pdfBase64: string
  byteLength: number
}

export interface CompileDocumentHtmlParams {
  dossierId?: number
  documentId?: string
  templateId: string
  data?: Record<string, unknown>
  dataOverride?: Record<string, unknown>
  orientation?: 'portrait' | 'landscape'
  personelListesi?: unknown[]
  firmaListesi?: unknown[]
  birimListesi?: unknown[]
  firstPageLimit?: number
  /** true (varsayılan) ise `data` zaten projekte edilmiş kabul edilir. */
  skipProjection?: boolean
}

export interface CompileDocumentHtmlResult {
  templateId: string
  title: string
  orientation: 'portrait' | 'landscape'
  html: string
}

export interface TeminDocumentPipelineDeps {
  facade: DirectProcurementFacade
  db: SqlExecutor
  documentInstanceRepository?: IDocumentInstanceRepository
  pdfRenderer?: PdfRenderFn
}

let templatesRegistered = false

function ensureTemplatesRegistered(): void {
  if (!templatesRegistered || TemplateRegistry.getAll().length === 0) {
    registerTeminTemplates()
    templatesRegistered = true
  }
}

/**
 * TEMİN 360 Merkezi Belge Önizleme ve PDF Üretim Orkestratörü (P2.2-C).
 *
 * Yeni bir DocumentEngine oluşturmaz; mevcut:
 *   DirectProcurementFacade (DocumentContextService)
 *   → DATA_TeminBelgeSnapshot (salt-okunur kilit/merge denetimi)
 *   → projectTemplateData + TemplateRegistry
 *   → DocumentEngine.compileHtml
 *   → pdfService.renderPdfBuffer
 * zincirini tekil sözleşme altında koordine eder.
 */
export class TeminDocumentPipelineService {
  private readonly pdfRenderer: PdfRenderFn

  constructor(private readonly deps: TeminDocumentPipelineDeps) {
    this.pdfRenderer = deps.pdfRenderer ?? renderPdfBuffer
  }

  async getDocumentContext(params: {
    dossierId: number
    forceRefresh?: boolean
  }): Promise<Result<DossierDocumentContext, AppError>> {
    return this.deps.facade.getDocumentContext(params.dossierId, {
      forceRefresh: params.forceRefresh
    })
  }

  async getAvailableTemplates(params: {
    dossierId: number
  }): Promise<Result<AvailableTemplateInfo[], AppError>> {
    const ctxRes = await this.deps.facade.getDocumentContext(params.dossierId)
    if (!ctxRes.success) return failure(ctxRes.error)

    ensureTemplatesRegistered()
    const defs = TemplateRegistry.getAll()
    const templates: AvailableTemplateInfo[] = defs.map((def) => ({
      templateId: def.templateKey,
      title: def.title || def.templateKey,
      category: def.category || 'genel',
      defaultOrientation: def.orientation === 'landscape' ? 'landscape' : 'portrait'
    }))
    return success(templates)
  }

  /**
   * Verilen `dossierId` ve `templateId` için salt-okunur önizleme ViewModel ve HTML çıktısı üretir.
   * Preview sırasında veritabanına hiçbir yazma yapmaz; kilitli snapshot'ları korur.
   */
  async preview(params: {
    dossierId: number
    templateId: string
    documentId?: string
    scopeKey?: string
    dataOverride?: Record<string, unknown>
    orientation?: 'portrait' | 'landscape'
    forceRefresh?: boolean
  }): Promise<Result<DocumentPreviewResult, AppError>> {
    const dossierId = Number(params?.dossierId)
    if (!Number.isInteger(dossierId) || dossierId <= 0) {
      return failure(
        new AppError({
          code: 'VALIDATION_ERROR',
          message: 'Geçerli bir dosya kimliği (dossierId > 0) gereklidir.'
        })
      )
    }

    const rawTemplateId = String(params?.templateId || '').trim()
    if (!rawTemplateId) {
      return failure(
        new AppError({
          code: 'INVALID_TEMPLATE_KEY',
          message: 'Geçerli bir şablon kimliği (templateId) gereklidir.'
        })
      )
    }

    ensureTemplatesRegistered()
    const canonicalKey = resolveTemplateKey(rawTemplateId)
    if (!canonicalKey || !TemplateRegistry.has(canonicalKey)) {
      return failure(
        new AppError({
          code: 'INVALID_TEMPLATE_KEY',
          message: `Bilinmeyen veya kayıtlı olmayan şablon kimliği: "${rawTemplateId}".`
        })
      )
    }

    // 1. Merkezi DocumentContext yükle (dosya izolasyonlu, N+1'siz)
    const ctxRes = await this.deps.facade.getDocumentContext(dossierId, {
      forceRefresh: params.forceRefresh
    })
    if (!ctxRes.success) return failure(ctxRes.error)
    const context = ctxRes.data

    // 2. Mevcut snapshot'ı salt-okunur kontrol et (kilit ve kullanıcı düzenlemelerini koru)
    const snapshotData = params.dataOverride
      ? params.dataOverride
      : await this.readExistingSnapshot(
          dossierId,
          canonicalKey,
          rawTemplateId,
          params.documentId,
          params.scopeKey
        )
    const isLocked = Boolean((snapshotData as any)?.snapshot?.locked === true)

    let mergedData: Record<string, unknown>
    if (params.dataOverride) {
      mergedData = { ...params.dataOverride }
    } else if (snapshotData && isLocked) {
      // Kilitli snapshot taze veriyle ezilmez; ancak personelId/birimId hidrasyonu master veriden çözülür
      mergedData = resolveDocument(
        { ...snapshotData, dosyaId: dossierId },
        {
          personelListesi: context.personnel.map((p) => ({
            id: p.id,
            ad_soyad: p.adSoyad,
            adSoyad: p.adSoyad,
            unvan: p.unvan
          })),
          firmaListesi: context.firms.map((f) => ({
            id: f.firmaId,
            unvan: f.unvan,
            vergi_no: f.vergiNo,
            adres: f.adres
          }))
        }
      )
    } else if (snapshotData) {
      const v2Snapshot =
        snapshotData.schemaVersion === undefined || Number(snapshotData.schemaVersion) < 2
          ? migrateDocumentToV2(snapshotData)
          : snapshotData
      mergedData = smartMergeDocumentData(
        v2Snapshot as Record<string, any>,
        context.templateBaseData as Record<string, any>,
        { overwritePersonnel: 'titles-and-commissions' }
      )
    } else {
      mergedData = { ...context.templateBaseData }
    }

    // 3. Şablona özgü mapping projeksiyonu uygula
    const tplMapping = getTemplateMapping(canonicalKey)
    const projectedData = projectTemplateData(mergedData, tplMapping)
    const viewModel: Record<string, unknown> = {
      ...projectedData,
      dosyaId: dossierId,
      ...(snapshotData && (snapshotData as any).snapshot
        ? { snapshot: (snapshotData as any).snapshot }
        : {})
    }

    // 4. Tekil DocumentEngine.compileHtml ile A4 HTML derle
    const definition = TemplateRegistry.get(canonicalKey)
    const orientation: 'portrait' | 'landscape' =
      params.orientation ??
      ((definition as any).defaultOrientation === 'landscape' ? 'landscape' : 'portrait')

    try {
      const html = DocumentEngine.compileHtml({
        templateKey: canonicalKey,
        data: viewModel,
        orientation,
        personelListesi: context.personnel,
        firmaListesi: context.firms,
        birimListesi: context.unit ? [context.unit] : []
      })

      return success({
        dossierId,
        templateId: canonicalKey,
        title: definition.title || canonicalKey,
        orientation,
        isLocked,
        context,
        viewModel,
        html
      })
    } catch (error) {
      return failure(
        new AppError({
          code: 'DOCUMENT_RENDER_ERROR',
          message:
            error instanceof Error
              ? `Belge derlenirken hata oluştu: ${error.message}`
              : 'Belge derlenirken bilinmeyen hata oluştu.'
        })
      )
    }
  }

  /**
   * Renderer'da hazırlanmış (projeksiyonu yapılmış) veriyi kanonik
   * `DocumentEngine.compileHtml` ile HTML'e derler.
   *
   * Amaç: Preview (ekran) ve PDF/Yazdır çıktısının AYNI veri + AYNI motor ile
   * üretilmesi. Renderer kendi HTML'ini üretmez; SQL çalıştırmaz.
   */
  async compileHtml(
    params: CompileDocumentHtmlParams
  ): Promise<Result<CompileDocumentHtmlResult, AppError>> {
    const rawTemplateId = String(params?.templateId || '').trim()
    if (!rawTemplateId) {
      return failure(
        new AppError({
          code: 'INVALID_TEMPLATE_KEY',
          message: 'Geçerli bir şablon kimliği (templateId) gereklidir.'
        })
      )
    }

    ensureTemplatesRegistered()
    const canonicalKey = resolveTemplateKey(rawTemplateId)
    if (!canonicalKey || !TemplateRegistry.has(canonicalKey)) {
      return failure(
        new AppError({
          code: 'INVALID_TEMPLATE_KEY',
          message: `Bilinmeyen veya kayıtlı olmayan şablon kimliği: "${rawTemplateId}".`
        })
      )
    }

    const definition = TemplateRegistry.get(canonicalKey)
    const orientation: 'portrait' | 'landscape' =
      params.orientation ??
      ((definition as any).defaultOrientation === 'landscape' ? 'landscape' : 'portrait')

    try {
      const resolvedDataPayload =
        params.dataOverride ??
        (params.data && typeof params.data === 'object' ? params.data : {})
      const html = DocumentEngine.compileHtml({
        templateKey: canonicalKey,
        data: resolvedDataPayload,
        orientation,
        personelListesi: params.personelListesi ?? [],
        firmaListesi: params.firmaListesi ?? [],
        birimListesi: params.birimListesi ?? [],
        firstPageLimit: params.firstPageLimit,
        // Renderer `buildProjectedDocumentData` ile projeksiyonu zaten yaptı.
        skipProjection: params.skipProjection !== false
      })

      return success({
        templateId: canonicalKey,
        title: definition.title || canonicalKey,
        orientation,
        html
      })
    } catch (error) {
      return failure(
        new AppError({
          code: 'DOCUMENT_RENDER_ERROR',
          message:
            error instanceof Error
              ? `Belge derlenirken hata oluştu: ${error.message}`
              : 'Belge derlenirken bilinmeyen hata oluştu.'
        })
      )
    }
  }

  /**
   * Preview ile birebir aynı DocumentContext, ViewModel ve derlenmiş HTML üzerinden PDF üretir.
   */
  async exportPdf(params: {
    dossierId: number
    templateId: string
    documentId?: string
    scopeKey?: string
    dataOverride?: Record<string, unknown>
    orientation?: 'portrait' | 'landscape'
    forceRefresh?: boolean
  }): Promise<Result<DocumentPdfExportResult, AppError>> {
    const previewRes = await this.preview(params)
    if (!previewRes.success) return failure(previewRes.error)

    const preview = previewRes.data
    try {
      const pdfBuffer = await this.pdfRenderer(preview.html, {
        pageSize: 'A4',
        landscape: preview.orientation === 'landscape',
        printBackground: true
      })
      if (!pdfBuffer || pdfBuffer.byteLength === 0) {
        return failure(
          new AppError({
            code: 'PDF_GENERATION_ERROR',
            message: 'PDF üretici boş çıktı döndürdü.'
          })
        )
      }

      return success({
        ...preview,
        pdfBase64: pdfBuffer.toString('base64'),
        byteLength: pdfBuffer.byteLength
      })
    } catch (error) {
      return failure(
        new AppError({
          code: 'PDF_GENERATION_ERROR',
          message:
            error instanceof Error
              ? `PDF üretilemedi: ${error.message}`
              : 'PDF üretilirken bilinmeyen hata oluştu.'
        })
      )
    }
  }

  private async readExistingSnapshot(
    dossierId: number,
    templateKey: string,
    rawTemplateId?: string,
    documentId?: string,
    scopeKey?: string
  ): Promise<Record<string, unknown> | null> {
    if (this.deps.documentInstanceRepository) {
      try {
        const instance =
          documentId && String(documentId).trim() !== ''
            ? await this.deps.documentInstanceRepository.findByDocumentId(String(documentId).trim())
            : await this.deps.documentInstanceRepository.findByLookup({
                dosyaId: dossierId,
                sablonKodu: templateKey,
                candidateKeys: Array.from(
                  new Set(
                    [
                      templateKey,
                      rawTemplateId,
                      (rawTemplateId || templateKey).replace(/\.html$/i, '').trim()
                    ].filter((k): k is string => Boolean(k && k.trim()))
                  )
                ),
                scopeKey: scopeKey && String(scopeKey).trim() ? String(scopeKey).trim() : 'default'
              })
        if (!instance || !instance.data || typeof instance.data !== 'object') return null
        const obj = { ...(instance.data as Record<string, unknown>) }
        if (instance.isLocked && (obj.snapshot as { locked?: boolean } | undefined)?.locked !== true) {
          obj.snapshot = {
            ...(obj.snapshot && typeof obj.snapshot === 'object'
              ? (obj.snapshot as Record<string, unknown>)
              : {}),
            locked: true
          }
        }
        return obj
      } catch (repoErr) {
        console.warn(
          `[TeminDocumentPipelineService] Snapshot repository okuma hatası (dosyaId=${dossierId}, template=${templateKey}):`,
          repoErr instanceof Error ? repoErr.message : String(repoErr)
        )
        return null
      }
    }

    const normalizedRaw = (rawTemplateId || templateKey).replace(/\.html$/i, '').trim()
    let rows: Array<{ veri_json?: string | null; is_locked?: number | null }>
    try {
      if (documentId && String(documentId).trim() !== '') {
        rows = await this.deps.db.query<{ veri_json?: string | null; is_locked?: number | null }>(
          `SELECT veri_json, is_locked
           FROM DATA_TeminBelgeSnapshot
           WHERE document_id = ?
             AND COALESCE(is_deleted, 0) = 0
           LIMIT 1`,
          [String(documentId).trim()]
        )
      } else {
        const targetScope = scopeKey && String(scopeKey).trim() ? String(scopeKey).trim() : 'default'
        rows = await this.deps.db.query<{ veri_json?: string | null; is_locked?: number | null }>(
          `SELECT veri_json, is_locked
           FROM DATA_TeminBelgeSnapshot
           WHERE dosya_id = ?
             AND (sablon_kodu = ? OR sablon_kodu = ? OR LOWER(REPLACE(sablon_kodu, '.html', '')) = LOWER(?))
             AND COALESCE(scope_key, 'default') = ?
             AND COALESCE(is_deleted, 0) = 0
           ORDER BY updated_at DESC, id DESC
           LIMIT 1`,
          [dossierId, templateKey, normalizedRaw, templateKey, targetScope]
        )
      }
    } catch (sqlErr) {
      console.warn(
        `[TeminDocumentPipelineService] Snapshot SQL okuma hatası (dosyaId=${dossierId}, template=${templateKey}):`,
        sqlErr instanceof Error ? sqlErr.message : String(sqlErr)
      )
      return null
    }

    const raw = rows[0]?.veri_json
    if (!raw) return null
    try {
      const parsed = JSON.parse(raw)
      if (!parsed || typeof parsed !== 'object') return null
      const obj = parsed as Record<string, unknown>
      if (rows[0]?.is_locked === 1 && (obj.snapshot as { locked?: boolean } | undefined)?.locked !== true) {
        obj.snapshot = {
          ...(obj.snapshot && typeof obj.snapshot === 'object' ? (obj.snapshot as Record<string, unknown>) : {}),
          locked: true
        }
      }
      return obj
    } catch (parseErr) {
      console.warn(
        `[TeminDocumentPipelineService] Bozuk snapshot JSON (dosyaId=${dossierId}, template=${templateKey}):`,
        parseErr instanceof Error ? parseErr.message : String(parseErr)
      )
      return null
    }
  }
}
