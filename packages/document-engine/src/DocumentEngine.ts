import React from "react";
import { renderToString } from "react-dom/server";
import { InvalidTemplateKeyError, TemplateRegistry } from "./TemplateRegistry";
import {
  CompileHtmlParams,
  DeleteDocumentParams,
  DocumentDefinition,
  DocumentHeaderContext,
  DocumentHeaderProvider,
  DocumentRecord,
  DocumentRenderEngineType,
  DocumentResolveContext,
  DocumentStorageAdapter,
  InstitutionalHeaderData,
  LoadOrCreateDocumentParams,
  PrepareDocumentParams,
  ResetDocumentParams,
  SaveDocumentParams,
  SyncDocumentParams,
  ValidationReport,
} from "./types/contracts";
import { smartMergeDocumentData } from "./mergers/smartMerge";
import { buildDocumentHtmlShell } from "./format/pageFormat";
import {
  migrateDocumentToV2,
  normalizeDocumentForStorage,
  projectTemplateData,
  resolveDocument,
} from "./adapters/documentNormalizer";
import {
  reconcileDataWithHeader,
} from "./adapters/hbsDataProjector";
import {
  createDefaultRenderProviders,
  type DocumentProjectionSummary,
  type DocumentRenderProvider,
} from "./providers/documentRenderProviders";

/** Merkezi şablon snapshot şema sürümü */
export const DEFAULT_TEMPLATE_SNAPSHOT_VERSION = 1;

/**
 * Eski snapshot sürümlerini mevcut sürüme veri kaybı olmadan uyarlar.
 */
export function migrateSnapshotDataIfNeeded<T extends Record<string, unknown>>(
  data: T,
  fromVersion: number = DEFAULT_TEMPLATE_SNAPSHOT_VERSION,
  toVersion: number = DEFAULT_TEMPLATE_SNAPSHOT_VERSION,
): T {
  if (!data || typeof data !== "object" || fromVersion >= toVersion) {
    return data;
  }
  return { ...data };
}

export type HeaderResolverFn<THeader = unknown> = (
  contextOrDosyaId: DocumentHeaderContext | number,
  queryExecutor?: (sql: string, params: any[]) => Promise<any[]>,
) => Promise<THeader>;

export type DocumentValidatorFn = (
  templateKey: string,
  data: Record<string, unknown>,
) => ValidationReport;

export type DocumentSavedListener = (record: {
  dosyaId: number;
  templateKey: string;
  data: Record<string, unknown>;
}) => void;

/**
 * Bağımsız Belge Yönetim ve Çıktı Motoru (DocumentEngine)
 * - Verilen templateKey üzerinden TemplateRegistry'deki doğru belge tanımını bulur.
 * - Belgenin resolver ve renderer'ını koordine eder.
 * - Sektör bağımsız orkestrasyon motorudur; depolama adaptörü, header sağlayıcı ve çözümleyiciler dışarıdan enjekte edilir.
 * - Başlık sağlayıcı ve depolama adaptörü enjeksiyon (setHeaderResolver, setQueryExecutor) ile dışarıdan verilir.
 * - UI bağımlılığı yoktur; FlowDesk veya diğer modüller tarafından doğrudan tüketilebilir.
 */
export class DocumentEngine {
  private static storageAdapter: DocumentStorageAdapter | null = null;
  private static customQueryExecutor:
    | ((sql: string, params: any[]) => Promise<any[]>)
    | null = null;
  private static headerProvider: DocumentHeaderProvider<any> | null = null;
  private static headerResolver: HeaderResolverFn<any> | null = null;
  private static validator: DocumentValidatorFn | null = null;
  private static savedListeners: Set<DocumentSavedListener> = new Set();
  private static renderProviders: Map<
    DocumentRenderEngineType,
    DocumentRenderProvider
  > = createDefaultRenderProviders();

  /**
   * Render motoru provider'ını kaydeder veya üzerine yazar ('react' | 'hbs' | 'mustache').
   */
  static registerRenderProvider(provider: DocumentRenderProvider): void {
    this.renderProviders.set(provider.engine, provider);
  }

  /**
   * Kayıtlı render provider'ı döndürür.
   */
  static getRenderProvider(
    engine: DocumentRenderEngineType = "react",
  ): DocumentRenderProvider {
    const provider = this.renderProviders.get(engine);
    if (!provider) {
      throw new Error(
        `Kayıtlı render provider bulunamadı: "${engine}". Mevcut provider'lar: ${Array.from(this.renderProviders.keys()).join(", ")}`,
      );
    }
    return provider;
  }

  /**
   * Kayıtlı tüm render provider anahtarlarını döndürür.
   */
  static listRenderProviders(): DocumentRenderEngineType[] {
    return Array.from(this.renderProviders.keys());
  }

  /**
   * Seçilen engine/provider'a göre veriyi projekte eder (render etmeden önizleme/debug için).
   */
  static projectForEngine(params: {
    templateKey: string;
    data: Record<string, unknown>;
    headerData?: Record<string, unknown> | null;
    engine?: DocumentRenderEngineType;
    orientation?: "portrait" | "landscape";
    skipProjection?: boolean;
  }): DocumentProjectionSummary {
    const canonicalKey = this.resolveKey(params.templateKey);
    const definition = TemplateRegistry.get(canonicalKey);
    const targetEngine: DocumentRenderEngineType =
      params.engine ?? definition.engine ?? "react";
    const provider = this.getRenderProvider(targetEngine);
    return provider.projectData({
      canonicalKey,
      definition,
      data: params.data,
      headerData: params.headerData ?? null,
      orientation: params.orientation ?? definition.orientation ?? "portrait",
      skipProjection: params.skipProjection,
    });
  }

  /**
   * Depolama adaptörünü tanımlar (Masaüstü IPC veya Mock)
   */
  static setStorageAdapter(adapter: DocumentStorageAdapter | null): void {
    this.storageAdapter = adapter;
  }

  static getStorageAdapter(): DocumentStorageAdapter | null {
    return this.storageAdapter;
  }

  /**
   * Doğrulama motorunu enjekte eder (IoC)
   */
  static setValidator(validator: DocumentValidatorFn | null): void {
    this.validator = validator;
  }

  /**
   * Belgeyi doğrular (Önce şablonun kendi validate metoduna, yoksa enjekte edilmiş validatöre bakar)
   */
  static validate(
    templateKey: string,
    data: Record<string, unknown>,
  ): ValidationReport {
    if (TemplateRegistry.has(templateKey)) {
      const def = TemplateRegistry.get(templateKey);
      if (def?.validate) {
        return def.validate(data);
      }
    }
    if (this.validator) {
      return this.validator(templateKey, data);
    }
    return { isValid: true, errors: [] };
  }

  private static getEffectiveStorageAdapter(): DocumentStorageAdapter | null {
    return this.storageAdapter;
  }

  /**
   * Veritabanı sorgu yürütücüsünü tanımlar
   */
  static setQueryExecutor(
    executor: (sql: string, params: any[]) => Promise<any[]>,
  ): void {
    this.customQueryExecutor = executor;
  }

  /**
   * Kurumsal başlık / antet çözümleyicisini tanımlar
   */
  static setHeaderResolver<THeader = unknown>(
    resolver: HeaderResolverFn<THeader>,
  ): void {
    this.headerResolver = resolver;
  }

  /**
   * Genel belge başlık sağlayıcı nesnesini tanımlar (IoC)
   */
  static setHeaderProvider<THeader = unknown>(
    provider: DocumentHeaderProvider<THeader>,
  ): void {
    this.headerProvider = provider;
    this.headerResolver = (ctxOrId) => {
      const ctx: DocumentHeaderContext = typeof ctxOrId === "number"
        ? { dosyaId: ctxOrId, queryExecutor: this.queryExecutor }
        : { queryExecutor: this.queryExecutor, ...ctxOrId };
      return provider.resolve(ctx);
    };
  }

  /**
   * Belge kaydedildiğinde bildirim dinleyicisi ekler
   */
  static onDocumentSaved(listener: DocumentSavedListener): () => void {
    this.savedListeners.add(listener);
    return () => {
      this.savedListeners.delete(listener);
    };
  }

  /**
   * Aktif sorgu yürütücüsünü döner
   */
  static queryExecutor = async (sql: string, params: any[]): Promise<any[]> => {
    if (DocumentEngine.customQueryExecutor) {
      return DocumentEngine.customQueryExecutor(sql, params);
    }
    if (DocumentEngine.storageAdapter?.executeQuery) {
      return DocumentEngine.storageAdapter.executeQuery(sql, params);
    }
    throw new Error(
      "[DocumentEngine] queryExecutor yapılandırılmamış. Lütfen 'DocumentEngine.setQueryExecutor()' veya 'DocumentEngine.setStorageAdapter()' ile bir sorgu yürütücü sağlayınız.",
    );
  };

  /**
   * Şablon anahtarını kanonik biçime dönüştürür ve varlığını doğrular
   */
  static resolveKey(templateKey: string): string {
    if (!templateKey || typeof templateKey !== "string") {
      throw new InvalidTemplateKeyError(String(templateKey));
    }
    const cleanKey = TemplateRegistry.normalizeKey(templateKey);

    if (!TemplateRegistry.has(cleanKey)) {
      throw new InvalidTemplateKeyError(templateKey);
    }

    return TemplateRegistry.get(cleanKey).templateKey;
  }

  /**
   * Belgeye ait kurumsal üst veriyi çözer (Generic THeader)
   */
  static async resolveHeaderData<THeader = InstitutionalHeaderData>(
    contextOrDosyaId: DocumentHeaderContext | number,
  ): Promise<THeader> {
    const ctx: DocumentHeaderContext = typeof contextOrDosyaId === "number"
      ? { dosyaId: contextOrDosyaId, queryExecutor: this.queryExecutor }
      : { queryExecutor: this.queryExecutor, ...contextOrDosyaId };

    if (this.headerProvider) {
      return (await this.headerProvider.resolve(ctx)) as THeader;
    }
    if (this.headerResolver) {
      return (await this.headerResolver(ctx, this.queryExecutor)) as THeader;
    }
    throw new Error(
      `[DocumentEngine] headerResolver veya headerProvider yapılandırılmamış. Lütfen 'configureTeminEngine()' veya 'DocumentEngine.setHeaderProvider()' çağrınız.`,
    );
  }

  /**
   * Belgeye ait verileri TemplateRegistry ve ilişkili özel resolver ile çözümler.
   */
  /**
   * @purpose Şablonun resolver'ı üzerinden taze veri çözümlemesi yapar ve antet ile birleştirir.
   * @source TemplateRegistry, DefaultDocumentResolver, headerResolver (IoC)
   * @scope dosyaId, templateKey
   * @usedBy DocumentEngine.loadOrCreateDocument, DocumentEngine.compileHtml
   * @see packages/document-templates/src/engine/resolvers/DefaultDocumentResolver.ts
   *
   * Veri çözümleme Document Engine tarafından yürütülür.
   * Bu fonksiyon ikinci bir SQL çözümleme zinciri oluşturmamalıdır.
   */
  static async resolveDocumentData<
    T = Record<string, unknown>,
    THeader = InstitutionalHeaderData,
  >(params: {
    dosyaId: number;
    documentId?: string | number;
    templateKey: string;
    invitedFirms?: unknown[];
    context?: DocumentResolveContext;
  }): Promise<
    {
      data: T;
      headerData: THeader;
      definition: DocumentDefinition<T, THeader>;
    }
  > {
    const { dosyaId, documentId, templateKey, invitedFirms, context } = params;
    const canonicalKey = this.resolveKey(templateKey);

    const definition = TemplateRegistry.get<T, THeader>(canonicalKey);
    const headerContext: DocumentHeaderContext = {
      ...(context && typeof context === "object" ? context : {}),
      dosyaId,
      documentId: typeof documentId === "string" && documentId.length > 0 ? documentId : dosyaId,
      templateKey: canonicalKey,
      queryExecutor: this.queryExecutor,
      invitedFirms,
    };
    const headerData = await this.resolveHeaderData<THeader>(headerContext);

    if (!definition.resolver) {
      throw new Error(
        `Şablon için veri çözümleyicisi (resolver) tanımlanmamış: "${canonicalKey}"`,
      );
    }

    const resolvedData = await definition.resolver.resolve({
      dosyaId,
      templateKey: canonicalKey,
      headerData,
      queryExecutor: this.queryExecutor,
      invitedFirms,
      ...headerContext,
    });

    return {
      data: resolvedData,
      headerData,
      definition,
    };
  }

  /**
   * @purpose Tekil ve standart belge hazırlama giriş noktası (Unified Document Preparation Flow).
   * @source DATA_TeminBelgeSnapshot, headerResolver (IoC), DefaultDocumentResolver
   * @scope dosyaId, templateId
   * @usedBy Desktop DocumentPreviewModalV3, PDF Derleyici, Dışa Aktarım Servisleri
   * @see packages/document-engine/src/DocumentEngine.ts:loadOrCreateDocument
   *
   * Veri çözümleme Document Engine tarafından yürütülür.
   * Bu fonksiyon ikinci bir SQL çözümleme zinciri oluşturmamalıdır.
   */
  static async prepare<
    T = Record<string, unknown>,
    THeader = InstitutionalHeaderData,
  >(
    params: PrepareDocumentParams,
  ): Promise<DocumentRecord<T, THeader>> {
    const {
      templateId,
      documentId,
      context,
      forceDefault = false,
      persistIfMissing = false,
    } = params;
    const dosyaId = typeof documentId === "number"
      ? documentId
      : Number(documentId) || 0;
    const instanceDocumentId =
      typeof documentId === "string" && Number.isNaN(Number(documentId))
        ? documentId
        : undefined;
    return await this.loadOrCreateDocument<T, THeader>({
      dosyaId,
      documentId: instanceDocumentId,
      templateKey: templateId,
      context,
      forceDefault,
      persistIfMissing,
    });
  }

  /**
   * @purpose Belgeyi disk/veritabanı snapshot'ından yükler, yoksa ilk kez çözümler ve akıllı birleştirme uygular.
   * @source DATA_TeminBelgeSnapshot, DATA_TeminKalem, DATA_TeminDosyasi, TANIM_Kurum
   * @scope dosyaId, templateKey
   * @usedBy DocumentPreviewModalV3, DocumentEngine.prepare
   * @see packages/document-engine/src/mergers/smartMerge.ts
   *
   * Veri çözümleme Document Engine tarafından yürütülür.
   * Kullanıcının manuel düzenlemelerini korur (smartMerge), eksik kalemleri otomatik tamamlar.
   */
  static async loadOrCreateDocument<
    T = Record<string, unknown>,
    THeader = InstitutionalHeaderData,
  >(
    params: LoadOrCreateDocumentParams & { documentId?: string | number | null },
  ): Promise<DocumentRecord<T, THeader>> {
    const {
      dosyaId,
      documentId,
      templateKey,
      scopeType,
      scopeId,
      scopeKey,
      context,
      forceDefault = false,
      persistIfMissing = false,
    } = params;
    const rawInstanceId =
      typeof documentId === "string" && documentId.trim() !== ""
        ? documentId.trim()
        : typeof context?.documentId === "string" && context.documentId.trim() !== ""
        ? context.documentId.trim()
        : undefined;
    const effectiveScopeType = scopeType ?? context?.scopeType;
    const effectiveScopeId = scopeId ?? context?.scopeId;
    const effectiveScopeKey = scopeKey ?? context?.scopeKey;

    let canonicalKey: string;
    try {
      canonicalKey = this.resolveKey(templateKey);
    } catch (keyErr) {
      // Şablon defterde bulunamadı; eğer veritabanında bu şablona ait kayıtlı snapshot varsa onu kurtar
      const adapter = this.getEffectiveStorageAdapter();
      if (adapter && !forceDefault) {
        const fallbackKey = TemplateRegistry.normalizeKey(templateKey);
        try {
          const storageRes = await adapter.getDocument({
            documentId: rawInstanceId,
            dosyaId,
            templateKey: fallbackKey,
            scopeType: effectiveScopeType,
            scopeId: effectiveScopeId,
            scopeKey: effectiveScopeKey,
          });
          if (storageRes?.success && storageRes.exists && storageRes.record) {
            console.warn(
              `[DocumentEngine] "${templateKey}" için kayıtlı bir şablon bulunamadı, mevcut veritabanı snapshot'ı kullanılıyor.`,
            );
            return {
              id: storageRes.record.id,
              documentId: storageRes.record.documentId,
              dosyaId,
              templateKey: fallbackKey,
              scopeType: storageRes.record.scopeType,
              scopeId: storageRes.record.scopeId,
              scopeKey: storageRes.record.scopeKey,
              title: storageRes.record.title,
              version: storageRes.record.version ?? 1,
              isLocked: storageRes.record.isLocked ?? false,
              data: storageRes.record.data as T,
              sablonVersiyon: storageRes.record.sablonVersiyon || DEFAULT_TEMPLATE_SNAPSHOT_VERSION,
              createdAt: storageRes.record.createdAt,
              updatedAt: storageRes.record.updatedAt,
              isExisting: true,
              headerData: {} as THeader,
            };
          }
        } catch {}
      }
      throw keyErr;
    }
    const headerContext: DocumentHeaderContext = {
      ...(context && typeof context === "object" ? context : {}),
      dosyaId,
      documentId: typeof rawInstanceId === "string" && rawInstanceId.length > 0 ? rawInstanceId : dosyaId,
      templateKey: canonicalKey,
      queryExecutor: this.queryExecutor,
    };
    const headerData = await this.resolveHeaderData<THeader>(headerContext);
    const adapter = this.getEffectiveStorageAdapter();

    // 1. Mevcut kayıtlı snapshot kontrolü
    if (adapter && !forceDefault) {
      const storageRes = await adapter.getDocument({
        documentId: rawInstanceId,
        dosyaId,
        templateKey: canonicalKey,
        scopeType: effectiveScopeType,
        scopeId: effectiveScopeId,
        scopeKey: effectiveScopeKey,
      });

      if (!storageRes?.success) {
        throw new Error(
          storageRes?.error || "Belge veritabanından yüklenirken hata oluştu",
        );
      }

      if (storageRes.exists && storageRes.record) {
        const existingData = (storageRes.record.data || {}) as Record<
          string,
          unknown
        >;
        const sourceVersion = storageRes.record.sablonVersiyon || DEFAULT_TEMPLATE_SNAPSHOT_VERSION;
        const migratedExistingData = migrateSnapshotDataIfNeeded(
          existingData,
          sourceVersion,
          DEFAULT_TEMPLATE_SNAPSHOT_VERSION,
        );
        let finalData = migratedExistingData as T;
        const isLockedSnapshot = Boolean(
          storageRes.record.isLocked ||
            (migratedExistingData.snapshot as { locked?: boolean } | undefined)?.locked,
        );

        // Kilitli (onaylı) snapshot değilse açılışta antet, güncel kalemler/fiyatlar ve
        // güncel komisyon/yetkili personel kadrosunu veritabanından akıllı birleştir;
        // kullanıcının manuel metin düzenlemelerini koru.
        let resolvedMasterData: Record<string, unknown> | undefined;
        if (!isLockedSnapshot) {
          try {
            const { data: freshSourceData } = await this.resolveDocumentData<T>({
              dosyaId,
              templateKey: canonicalKey,
              invitedFirms: context?.invitedFirms as unknown[],
              context,
            });
            resolvedMasterData = freshSourceData as Record<string, unknown>;
            const v2Existing =
              migratedExistingData.schemaVersion === undefined ||
                Number(migratedExistingData.schemaVersion) < 2
                ? migrateDocumentToV2(migratedExistingData)
                : migratedExistingData;
            finalData = smartMergeDocumentData(
              v2Existing,
              freshSourceData as Record<string, unknown>,
              { overwritePersonnel: 'titles-and-commissions' },
            ) as T;
          } catch {
            // Taze veri çözülemezse mevcut snapshot verisi korunur
          }
        }

        const pickNonEmptyMasterList = <M>(ctxList: unknown, freshList: unknown): M[] => {
          if (Array.isArray(ctxList) && ctxList.length > 0) return ctxList as M[];
          if (Array.isArray(freshList) && freshList.length > 0) return freshList as M[];
          return [];
        };

        const masterBundle = {
          personelListesi: pickNonEmptyMasterList<{
            id: number;
            ad_soyad?: string;
            adSoyad?: string;
            unvan?: string;
            unvani?: string;
          }>(context?.personelListesi, resolvedMasterData?.personelListesi),
          birimListesi: pickNonEmptyMasterList<{
            id: number;
            ad?: string;
            birim_adi?: string;
            makam_adi?: string;
          }>(context?.birimListesi, resolvedMasterData?.birimListesi),
          firmaListesi: pickNonEmptyMasterList<{
            id: number;
            unvan?: string;
            firma_adi?: string;
            vergi_no?: string;
            adres?: string;
          }>(context?.firmaListesi, resolvedMasterData?.firmaListesi),
        };

        const hydratedData = resolveDocument(
          (finalData || {}) as Record<string, unknown>,
          masterBundle,
        ) as T;
        const reconciled = reconcileDataWithHeader(
          hydratedData as Record<string, unknown>,
          headerData as Record<string, unknown> | undefined,
        );

        return {
          id: storageRes.record.id,
          documentId: storageRes.record.documentId,
          dosyaId,
          templateKey: canonicalKey,
          scopeType: storageRes.record.scopeType,
          scopeId: storageRes.record.scopeId,
          scopeKey: storageRes.record.scopeKey,
          title: storageRes.record.title,
          version: storageRes.record.version ?? 1,
          isLocked: isLockedSnapshot,
          data: reconciled.data as T,
          sablonVersiyon: storageRes.record.sablonVersiyon || DEFAULT_TEMPLATE_SNAPSHOT_VERSION,
          createdAt: storageRes.record.createdAt,
          updatedAt: storageRes.record.updatedAt,
          isExisting: true,
          headerData: (reconciled.headerData ?? headerData) as THeader,
        };
      }
    }

    // 2. Kayıt yoksa resolver çalıştırılarak taze veri üretilir
    const { data: initialData } = await this.resolveDocumentData<T>({
      dosyaId,
      templateKey: canonicalKey,
      invitedFirms: context?.invitedFirms as unknown[],
      context,
    });

    // 3. Yalnızca persistIfMissing === true istendiğinde ilk snapshot'ı otomatik kaydet
    if (adapter && !forceDefault && persistIfMissing) {
      try {
        const storagePayload = this.preparePayloadForStorage(
          canonicalKey,
          initialData as Record<string, unknown>,
        );
        const saveRes = await adapter.saveDocument({
          documentId: rawInstanceId,
          dosyaId,
          templateKey: canonicalKey,
          scopeType: effectiveScopeType,
          scopeId: effectiveScopeId,
          scopeKey: effectiveScopeKey,
          data: storagePayload,
          sablonVersiyon: DEFAULT_TEMPLATE_SNAPSHOT_VERSION,
        });

        return {
          id: saveRes.id,
          documentId: saveRes.documentId ?? rawInstanceId,
          dosyaId,
          templateKey: canonicalKey,
          scopeType: saveRes.scopeType ?? effectiveScopeType,
          scopeId: saveRes.scopeId ?? (effectiveScopeId != null ? String(effectiveScopeId) : null),
          scopeKey: saveRes.scopeKey ?? effectiveScopeKey ?? "default",
          version: saveRes.version ?? 1,
          isLocked: saveRes.isLocked ?? false,
          data: initialData,
          sablonVersiyon: 1,
          createdAt: saveRes.updatedAt,
          updatedAt: saveRes.updatedAt,
          isExisting: false,
          headerData,
        };
      } catch (saveErr) {
        console.warn(
          "[DocumentEngine] İlk snapshot otomatik kaydetme hatası:",
          saveErr,
        );
      }
    }

    return {
      documentId: rawInstanceId,
      dosyaId,
      templateKey: canonicalKey,
      scopeType: effectiveScopeType,
      scopeId: effectiveScopeId != null ? String(effectiveScopeId) : null,
      scopeKey: effectiveScopeKey ?? "default",
      version: 1,
      isLocked: false,
      data: initialData,
      sablonVersiyon: 1,
      isExisting: false,
      headerData,
    };
  }

  /**
   * Kayıt öncesi normalizasyon + şablon mapping projeksiyonu (kilit/şema meta alanlarını koruyarak).
   */
  private static preparePayloadForStorage(
    canonicalKey: string,
    rawData: Record<string, unknown>,
  ): Record<string, unknown> {
    const normalized = normalizeDocumentForStorage(rawData || {});
    if (!TemplateRegistry.has(canonicalKey)) {
      return normalized;
    }
    const definition = TemplateRegistry.get(canonicalKey);
    if (!definition.dataMapping) {
      return normalized;
    }
    const projected = projectTemplateData(normalized, definition.dataMapping);
    const metaKeys = [
      "schemaVersion",
      "snapshot",
      "documentId",
      "scopeKey",
      "version",
      "dosyaId",
      "birimId",
      "kurumId",
      "showLogoLeft",
      "showLogoRight",
      "allowCrossUnitPersonnel",
      "routeOverrides",
      "firmaId",
      "selectedFirma",
      "firmaUnvani",
      "sayinIlgili",
      "firmaAdresi",
      "firmaSehir",
      "ilgi",
      "ekler",
      "teslimTarihi",
      "faturaNo",
      "faturaTarihi",
      "_clearedFields",
    ] as const;
    for (const mk of metaKeys) {
      if (normalized[mk] !== undefined) {
        projected[mk] = normalized[mk];
      }
    }
    return projected;
  }

  /**
   * Depodaki mevcut belgenin snapshot.locked === true veya is_locked === 1 olup olmadığını denetler.
   */
  private static async isStoredSnapshotLocked(
    adapter: DocumentStorageAdapter,
    lookup: {
      documentId?: string | null;
      dosyaId: number;
      canonicalKey: string;
      scopeType?: "general" | "firm" | "custom";
      scopeId?: string | number | null;
      scopeKey?: string | null;
    },
  ): Promise<boolean> {
    try {
      const existing = await adapter.getDocument({
        documentId: lookup.documentId,
        dosyaId: lookup.dosyaId,
        templateKey: lookup.canonicalKey,
        scopeType: lookup.scopeType,
        scopeId: lookup.scopeId,
        scopeKey: lookup.scopeKey,
      });
      if (!existing?.success) {
        throw new Error(
          existing?.error || "Belge kilit durumu doğrulanamadı; yazma işlemi güvenlik nedeniyle durduruldu.",
        );
      }
      if (!existing.exists || !existing.record) {
        return false;
      }
      if (existing.record.isLocked) {
        return true;
      }
      const snap = (existing.record.data as Record<string, unknown> | undefined)?.snapshot as
        | { locked?: boolean }
        | undefined;
      return snap?.locked === true;
    } catch (err) {
      throw err instanceof Error
        ? err
        : new Error("Belge kilit durumu doğrulanamadı; yazma işlemi güvenlik nedeniyle durduruldu.");
    }
  }

  /**
   * Belgeyi depolar ve dinleyicilere haber verir.
   */
  static async saveDocument<T = Record<string, unknown>>(
    params: SaveDocumentParams<T>,
  ): Promise<{
    success: boolean;
    id?: number;
    documentId?: string;
    version?: number;
    isLocked?: boolean;
    scopeType?: "general" | "firm" | "custom";
    scopeId?: string | null;
    scopeKey?: string;
    updatedAt?: string;
  }> {
    const {
      documentId,
      dosyaId,
      templateKey,
      scopeType,
      scopeId,
      scopeKey,
      title,
      data,
      expectedVersion,
      sablonVersiyon = DEFAULT_TEMPLATE_SNAPSHOT_VERSION,
      validateBeforeSave = true,
      allowUnlock = false,
      lockAfterSave,
      revisionReason,
    } = params;
    const canonicalKey = this.resolveKey(templateKey);

    // Şema ve doğrulama denetimi
    if (validateBeforeSave) {
      const report = this.validate(
        canonicalKey,
        data as Record<string, unknown>,
      );
      if (!report.isValid && report.errors.length > 0) {
        const errorMsgs = report.errors.map((e) => e.message).join(", ");
        throw new Error(
          `Belge doğrulama hataları nedeniyle kaydedilemedi: ${errorMsgs}`,
        );
      }
    }

    const adapter = this.getEffectiveStorageAdapter();
    if (!adapter) {
      throw new Error("Depolama adaptörü tanımlanmamış, belge kaydedilemedi.");
    }

    // Kilitli (onaylı) snapshot sıradan kayıtla (data.snapshot.locked: false gönderilse bile)
    // asla açılamaz; yalnızca açık allowUnlock: true + snapshot.locked === false aksiyonu ile açılabilir.
    const incomingSnapshot = (
      (data || {}) as Record<string, unknown>
    ).snapshot as { locked?: boolean } | undefined;
    const isExplicitUnlock =
      allowUnlock === true && incomingSnapshot?.locked === false;
    if (
      !isExplicitUnlock &&
      (await this.isStoredSnapshotLocked(adapter, {
        documentId,
        dosyaId,
        canonicalKey,
        scopeType,
        scopeId,
        scopeKey,
      }))
    ) {
      throw new Error(
        "Kilitli (onaylı) belge snapshot'ı üzerine yazılamaz.",
      );
    }

    const normalizedPayload = this.preparePayloadForStorage(
      canonicalKey,
      (data || {}) as Record<string, unknown>,
    );

    const res = await adapter.saveDocument({
      documentId,
      dosyaId,
      templateKey: canonicalKey,
      scopeType,
      scopeId,
      scopeKey,
      title,
      data: normalizedPayload,
      expectedVersion,
      sablonVersiyon,
      allowUnlock,
      lockAfterSave,
      revisionReason,
    });

    if (!res?.success) {
      const err = new Error(res?.error || "Belge kaydedilirken hata oluştu.") as Error & {
        code?: string;
        conflict?: unknown;
      };
      if (res?.code) err.code = res.code;
      if (res?.conflict) err.conflict = res.conflict;
      throw err;
    }

    // Dinleyicileri bilgilendir
    for (const listener of this.savedListeners) {
      try {
        listener({
          dosyaId,
          templateKey: canonicalKey,
          data: data as Record<string, unknown>,
        });
      } catch (err) {
        console.warn("[DocumentEngine] onDocumentSaved listener error:", err);
      }
    }

    return {
      success: true,
      id: res.id,
      documentId: res.documentId,
      version: res.version,
      isLocked: res.isLocked,
      scopeType: res.scopeType,
      scopeId: res.scopeId,
      scopeKey: res.scopeKey,
      updatedAt: res.updatedAt,
    };
  }

  /**
   * Kilitli (onaylı) bir belgenin kilidini yalnızca açık ve kontrollü bir kullanıcı
   * aksiyonu ile kaldırır; kilit açma zamanını ve gerekçesini snapshot metasına işler.
   */
  static async unlockDocument(params: {
    documentId?: string | null;
    dosyaId: number;
    templateKey: string;
    scopeType?: "general" | "firm" | "custom";
    scopeId?: string | number | null;
    scopeKey?: string | null;
    expectedVersion?: number;
    reason?: string;
  }): Promise<{ success: boolean; id?: number; documentId?: string; version?: number; updatedAt?: string }> {
    const {
      documentId,
      dosyaId,
      templateKey,
      scopeType,
      scopeId,
      scopeKey,
      expectedVersion,
      reason,
    } = params;
    const canonicalKey = this.resolveKey(templateKey);
    const adapter = this.getEffectiveStorageAdapter();
    if (!adapter) {
      throw new Error("Depolama adaptörü tanımlanmamış, belge kilidi açılamadı.");
    }

    const existing = await adapter.getDocument({
      documentId,
      dosyaId,
      templateKey: canonicalKey,
      scopeType,
      scopeId,
      scopeKey,
    });
    if (!existing?.success || !existing.exists || !existing.record?.data) {
      throw new Error("Kilidi açılacak kayıtlı belge bulunamadı.");
    }

    const currentData = existing.record.data as Record<string, unknown>;
    const prevSnap = (currentData.snapshot as Record<string, unknown> | undefined) || {};
    const unlockedData: Record<string, unknown> = {
      ...currentData,
      snapshot: {
        ...prevSnap,
        locked: false,
        unlockedAt: new Date().toISOString(),
        ...(reason ? { unlockReason: reason } : {}),
      },
    };

    return await this.saveDocument({
      documentId: existing.record.documentId ?? documentId,
      dosyaId,
      templateKey: canonicalKey,
      scopeType: existing.record.scopeType ?? scopeType,
      scopeId: existing.record.scopeId ?? scopeId,
      scopeKey: existing.record.scopeKey ?? scopeKey,
      data: unlockedData,
      expectedVersion: expectedVersion ?? existing.record.version,
      sablonVersiyon: existing.record.sablonVersiyon || DEFAULT_TEMPLATE_SNAPSHOT_VERSION,
      validateBeforeSave: false,
      allowUnlock: true,
      revisionReason: "PRE_UNLOCK",
    });
  }

  /**
   * Kullanıcı açıkça talep ettiğinde belgeyi varsayılan durumuna sıfırlar.
   */
  static async resetToDefault<
    T = Record<string, unknown>,
    THeader = InstitutionalHeaderData,
  >(
    params: ResetDocumentParams,
  ): Promise<DocumentRecord<T, THeader>> {
    const { documentId, dosyaId, templateKey, scopeType, scopeId, scopeKey, context } = params;
    const canonicalKey = this.resolveKey(templateKey);
    const adapter = this.getEffectiveStorageAdapter();
    if (!adapter) {
      throw new Error(
        "Depolama adaptörü tanımlanmamış, belge sıfırlanamadı.",
      );
    }

    if (
      await this.isStoredSnapshotLocked(adapter, {
        documentId,
        dosyaId,
        canonicalKey,
        scopeType,
        scopeId,
        scopeKey,
      })
    ) {
      throw new Error(
        "Kilitli (onaylı) belge sıfırlanamaz.",
      );
    }

    const res = await adapter.resetDocument({
      documentId,
      dosyaId,
      templateKey: canonicalKey,
      scopeType,
      scopeId,
      scopeKey,
    });
    if (!res?.success) {
      throw new Error(res?.error || "Belge sıfırlanırken hata oluştu.");
    }

    return await this.loadOrCreateDocument<T, THeader>({
      documentId,
      dosyaId,
      templateKey: canonicalKey,
      scopeType,
      scopeId,
      scopeKey,
      context,
      forceDefault: true,
    });
  }

  /**
   * Güncel Verileri Al (Sync / Rebase)
   * - Resolver'dan taze veriyi çeker.
   * - Kaydedilmiş mevcut snapshot ile akıllıca birleştirir (kullanıcı notları korunur, yeni kalemler eklenir).
   */
  static async syncWithSource<
    T = Record<string, unknown>,
    THeader = InstitutionalHeaderData,
  >(
    params: SyncDocumentParams<T>,
  ): Promise<DocumentRecord<T, THeader>> {
    const { dosyaId, templateKey, existingData, context } = params;
    const canonicalKey = this.resolveKey(templateKey);

    // Kilitli (onaylı) snapshot kaynak veri ile birleştirilemez; mevcut kayıt aynen korunur
    const existingObj = (existingData || {}) as Record<string, unknown>;
    const existingSnap = existingObj.snapshot as { locked?: boolean } | undefined;
    if (
      existingSnap?.locked === true ||
      existingObj.isLocked === true ||
      existingObj.is_locked === true ||
      existingObj.is_locked === 1
    ) {
      return {
        dosyaId,
        templateKey: canonicalKey,
        data: existingData,
        sablonVersiyon: DEFAULT_TEMPLATE_SNAPSHOT_VERSION,
        isExisting: true,
        validationReport: this.validate(
          canonicalKey,
          existingData as Record<string, unknown>,
        ),
      };
    }

    // Resolver'dan en taze kaynak veriyi çek
    const { data: freshData, headerData } = await this.resolveDocumentData<
      T,
      THeader
    >({
      dosyaId,
      templateKey: canonicalKey,
      invitedFirms: context?.invitedFirms as unknown[],
      context,
    });

    // Akıllı birleştirici ile snapshot + kaynak veriyi harmanla (güncel komisyon/personel dahil)
    const mergedData = smartMergeDocumentData(
      existingData as Record<string, unknown>,
      freshData as Record<string, unknown>,
      { overwritePersonnel: true },
    ) as T;

    const valReport = this.validate(
      canonicalKey,
      mergedData as Record<string, unknown>,
    );

    return {
      dosyaId,
      templateKey: canonicalKey,
      data: mergedData,
      sablonVersiyon: 1,
      isExisting: true,
      headerData,
      validationReport: valReport,
    };
  }

  /**
   * Belirli bir dosyanın belirli belge kaydını siler.
   */
  static async deleteDocument(params: DeleteDocumentParams): Promise<boolean> {
    const { documentId, dosyaId, templateKey, scopeType, scopeId, scopeKey } = params;
    const canonicalKey = this.resolveKey(templateKey);
    const adapter = this.getEffectiveStorageAdapter();
    if (!adapter) {
      throw new Error(
        "Depolama adaptörü tanımlanmamış, belge silinemedi.",
      );
    }

    if (
      await this.isStoredSnapshotLocked(adapter, {
        documentId,
        dosyaId,
        canonicalKey,
        scopeType,
        scopeId,
        scopeKey,
      })
    ) {
      throw new Error(
        "Kilitli (onaylı) belge silinemez.",
      );
    }

    const res = await adapter.deleteDocument({
      documentId,
      dosyaId,
      templateKey: canonicalKey,
      scopeType,
      scopeId,
      scopeKey,
    });
    if (!res?.success) {
      throw new Error(res?.error || "Belge silinirken hata oluştu.");
    }
    return Boolean(res?.success);
  }

  /**
   * Önizleme ve PDF çıktısı için ortak saf HTML derleyicisi.
   */
  static compileHtml(params: CompileHtmlParams): string {
    const {
      templateKey,
      data,
      engine,
      headerData = null,
      orientation = "portrait",
      personelListesi = [],
      firmaListesi = [],
      birimListesi = [],
      firstPageLimit,
      skipProjection = false,
    } = params;

    const canonicalKey = this.resolveKey(templateKey);
    const definition = TemplateRegistry.get(canonicalKey);
    const isLandscape = orientation === "landscape";
    const targetEngine: DocumentRenderEngineType =
      engine ?? definition.engine ?? "react";
    const provider = this.getRenderProvider(targetEngine);

    const rendered = provider.renderHtml({
      canonicalKey,
      definition,
      data: data && typeof data === "object" ? data : {},
      headerData,
      orientation,
      personelListesi,
      firmaListesi,
      birimListesi,
      firstPageLimit,
      skipProjection,
    });

    return buildDocumentHtmlShell({
      title: definition.title || canonicalKey,
      orientation: isLandscape ? "landscape" : "portrait",
      bodyHtml: rendered.bodyHtml,
      wrapBody: false,
    });
  }
}
