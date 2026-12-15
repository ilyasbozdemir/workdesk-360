import {
    AppError,
    failure,
    NotFoundError,
    type Result,
    type SqlExecutor,
    success,
} from "@worksuite-360/core";
import type { IProcurementFileRepository } from "../contracts/IProcurementFileRepository";
import type { IDossierItemRepository } from "../contracts/IDossierItemRepository";
import type { IDossierFirmRepository } from "../contracts/IDossierFirmRepository";
import type {
    DossierContextBid,
    DossierContextCommissionMember,
    DossierContextFirm,
    DossierContextItem,
    DossierContextPersonnel,
    DossierContextUnit,
    DossierDocumentContext,
} from "../contracts/IDocumentContext";
import { ProcurementFileMapper } from "../../presentation/mappers/ProcurementFileMapper";
import {
    evaluateDossierPricing,
    kurusToTlExact,
    type PricingMatrixFirmLike,
    type PricingMatrixItemLike,
} from "../../domain/pricing/DossierPricingEvaluator";

export type DocumentHeaderResolverPort = (
    dossierId: number,
) => Promise<Record<string, unknown> | null>;

export interface DocumentContextServiceDeps {
    fileRepository: IProcurementFileRepository;
    dossierItemRepository: IDossierItemRepository;
    dossierFirmRepository: IDossierFirmRepository;
    db: SqlExecutor;
    /** Aktif çalışma alanı / veritabanı kimliği (workspace değişiminde cache izolasyonu) */
    getWorkspaceIdentity?: () => string;
    /** AGENTS.md Kural 6: InstitutionalHeaderProvider otoritesinden antet çözümleme portu */
    headerResolver?: DocumentHeaderResolverPort;
    /** Header önbelleğini temizleme kancası (örn. InstitutionalHeaderProvider.clearCache) */
    clearHeaderCache?: (dossierId?: number) => void;
}

export interface GetDocumentContextOptions {
    forceRefresh?: boolean;
}

interface CacheEntry {
    context: DossierDocumentContext;
    expiresAt: number;
}

const DEFAULT_CACHE_TTL_MS = 10_000;

function safeStr(val: unknown, fallback = ""): string {
    if (val === null || val === undefined) return fallback;
    const s = String(val).trim();
    return s.length > 0 ? s : fallback;
}

function classifyCommissionCategory(rawType: string): "fiyat" | "muayene" | "yaklasik" | "diger" {
    const lower = rawType.toLocaleLowerCase("tr-TR");
    if (lower.includes("muayene") || lower.includes("kabul")) return "muayene";
    if (lower.includes("yaklaşık") || lower.includes("yaklasik")) return "yaklasik";
    if (lower.includes("fiyat") || lower.includes("piyasa") || lower.includes("araştırma") || lower.includes("arastirma")) {
        return "fiyat";
    }
    return "diger";
}

/**
 * Merkezi DocumentContext Application Servisi (P2.2-C).
 *
 * Verilen `dossierId` için dosya üst bilgileri, kurum/birim antet verileri,
 * kalemler, firmalar, teklifler, yaklaşık maliyet, komisyonlar, personel ve
 * mali bilgileri mevcut repository'ler ve toplu SQL sorgularıyla (N+1 olmadan)
 * tek bir izole `DossierDocumentContext` nesnesinde derler.
 */
export class DocumentContextService {
    private readonly cache = new Map<string, CacheEntry>();
    private lastWorkspaceId = "default";

    constructor(
        private readonly deps: DocumentContextServiceDeps,
        private readonly cacheTtlMs: number = DEFAULT_CACHE_TTL_MS,
    ) {}

    private resolveWorkspaceId(): string {
        const wsId = this.deps.getWorkspaceIdentity?.() || "default";
        if (wsId !== this.lastWorkspaceId) {
            this.cache.clear();
            this.deps.clearHeaderCache?.();
            this.lastWorkspaceId = wsId;
        }
        return wsId;
    }

    private makeCacheKey(workspaceId: string, dossierId: number): string {
        return `${workspaceId}:${dossierId}`;
    }

    /**
     * Dosya bazlı veya tüm önbelleği temizler.
     */
    invalidate(dossierId?: number): void {
        if (dossierId !== undefined) {
            const wsId = this.resolveWorkspaceId();
            this.cache.delete(this.makeCacheKey(wsId, dossierId));
            this.deps.clearHeaderCache?.(dossierId);
        } else {
            this.cache.clear();
            this.deps.clearHeaderCache?.();
        }
    }

    async getDocumentContext(
        dossierId: number,
        options?: GetDocumentContextOptions,
    ): Promise<Result<DossierDocumentContext, AppError>> {
        if (!Number.isInteger(dossierId) || dossierId <= 0) {
            return failure(
                new AppError({
                    code: "VALIDATION_ERROR",
                    message: "Geçerli bir dosya kimliği (dossierId > 0) gereklidir.",
                }),
            );
        }

        const workspaceId = this.resolveWorkspaceId();
        const cacheKey = this.makeCacheKey(workspaceId, dossierId);

        if (!options?.forceRefresh) {
            const cached = this.cache.get(cacheKey);
            if (cached && cached.expiresAt > Date.now()) {
                return success(cached.context);
            }
        } else {
            this.deps.clearHeaderCache?.(dossierId);
        }

        try {
            // 1. Kanonik repository üzerinden dosyanın varlığını ve temel domain modelini doğrula
            const fileRes = await this.deps.fileRepository.getById(dossierId);
            if (!fileRes.success) {
                return failure(fileRes.error);
            }
            const fileDto = ProcurementFileMapper.toDto(fileRes.data);

            // 2. İlişkili tüm verileri paralel toplu sorgularla yükle (N+1 yok, sabit sorgu sayısı)
            const [
                rawDossierRows,
                itemBundle,
                dossierFirms,
                bidRows,
                commissionRows,
                kurumRows,
                personnelRows,
                resolvedHeader,
            ] = await Promise.all([
                this.deps.db.query<Record<string, unknown>>(
                    `SELECT d.*,
                            b.id AS b_id,
                            b.birim_adi AS b_birim_adi,
                            b.ad AS b_ad,
                            b.antet_ek_satir AS b_antet_ek_satir,
                            b.harcama_kodu AS b_harcama_kodu,
                            b.muhasebe_kodu AS b_muhasebe_kodu,
                            b.detsis_kodu AS b_detsis_kodu,
                            b.sunum_makami AS b_sunum_makami
                     FROM DATA_TeminDosyasi d
                     LEFT JOIN TANIM_Birim b ON d.birim_id = b.id
                     WHERE d.id = ? AND COALESCE(d.is_deleted, 0) = 0
                     LIMIT 1`,
                    [dossierId],
                ),
                this.deps.dossierItemRepository.fetchBundle(dossierId),
                this.deps.dossierFirmRepository.listDossierFirms(dossierId),
                this.deps.db.query<{
                    temin_kalem_id: number;
                    temin_firma_id: number;
                    birim_fiyat: number;
                    kdv_tutari?: number;
                }>(
                    `SELECT temin_kalem_id, temin_firma_id, birim_fiyat, COALESCE(kdv_tutari, 0) AS kdv_tutari
                     FROM DATA_TeminKalemTeklif
                     WHERE temin_dosya_id = ?`,
                    [dossierId],
                ),
                this.safeQuery<Record<string, unknown>>(
                    "DATA_TeminKomisyon",
                    `SELECT tk.id, tk.personel_id,
                            COALESCE(NULLIF(tk.ad_soyad, ''), NULLIF(p.ad_soyad, ''), '') AS ad_soyad,
                            COALESCE(NULLIF(p.unvan, ''), NULLIF(tk.unvan, ''), '') AS unvan,
                            COALESCE(NULLIF(tk.gorev, ''), NULLIF(tk.rol, ''), 'Üye') AS gorev,
                            COALESCE(NULLIF(k.ad, ''), NULLIF(tk.komisyon_turu, ''), '') AS komisyon_turu
                     FROM DATA_TeminKomisyon tk
                     LEFT JOIN TANIM_Personel p ON tk.personel_id = p.id
                     LEFT JOIN TANIM_Komisyon k ON tk.komisyon_id = k.id
                     WHERE tk.temin_dosya_id = ?
                       AND COALESCE(tk.belgede_goster, 1) = 1
                     ORDER BY tk.id ASC`,
                    [dossierId],
                ),
                this.safeQuery<Record<string, unknown>>(
                    "TANIM_Kurum",
                    `SELECT * FROM TANIM_Kurum
                     ORDER BY CASE WHEN TRIM(COALESCE(kurum_adi, '')) != '' THEN 0 ELSE 1 END, id ASC
                     LIMIT 1`,
                    [],
                ),
                this.safeQuery<Record<string, unknown>>(
                    "TANIM_Personel",
                    `SELECT id, ad_soyad, COALESCE(unvan, '') AS unvan, COALESCE(gorev, '') AS gorev,
                            COALESCE(birim, '') AS birim, birim_id,
                            COALESCE(telefon, '') AS telefon, COALESCE(eposta, '') AS eposta
                     FROM TANIM_Personel
                     WHERE COALESCE(aktif_mi, 1) = 1
                     ORDER BY ad_soyad ASC`,
                    [],
                ),
                this.deps.headerResolver
                    ? this.deps.headerResolver(dossierId).catch((err) => {
                          console.warn("[DocumentContextService] InstitutionalHeaderProvider çözümleme hatası:", err);
                          return null;
                      })
                    : Promise.resolve(null),
            ]);

            const rawDossier = rawDossierRows[0];
            if (!rawDossier) {
                return failure(
                    new NotFoundError({
                        resource: "ProcurementFile",
                        resourceId: String(dossierId),
                    }),
                );
            }

            const kurumRow = kurumRows[0] ?? {};
            const unitName = safeStr(
                rawDossier.b_birim_adi ?? rawDossier.b_ad ?? rawDossier.birim ?? fileDto.unitName,
            );
            const unit: DossierContextUnit | null =
                rawDossier.b_id || unitName
                    ? {
                          id: rawDossier.b_id ? Number(rawDossier.b_id) : (fileRes.data.unitId ?? null),
                          ad: unitName,
                          antetEkSatir: safeStr(rawDossier.b_antet_ek_satir),
                          harcamaKodu: safeStr(rawDossier.b_harcama_kodu),
                          muhasebeKodu: safeStr(rawDossier.b_muhasebe_kodu),
                          detsisKodu: safeStr(rawDossier.b_detsis_kodu),
                          sunumMakami: safeStr(rawDossier.b_sunum_makami),
                      }
                    : null;

            const institution = {
                kurumAdi: safeStr(kurumRow.kurum_adi ?? kurumRow.ad, "İdare"),
                mudurluk: unitName,
                il: safeStr(kurumRow.il),
                ilce: safeStr(kurumRow.ilce),
                detsisNo: safeStr(kurumRow.detsis_kodu ?? kurumRow.detsis_no ?? unit?.detsisKodu),
                solLogo: (kurumRow.logo_sol ?? kurumRow.logo_kurum ?? kurumRow.logo_url ?? null) as string | null,
                sagLogo: (kurumRow.logo_sag ?? null) as string | null,
                vergiNo: safeStr(kurumRow.vergi_no),
                adres: safeStr(kurumRow.adres),
                telefon: safeStr(kurumRow.telefon),
                eposta: safeStr(kurumRow.eposta ?? kurumRow.email),
            };

            // 3. Firmalar ve teklifler haritası (O(n))
            const firmByTeminFirmaId = new Map<number, DossierContextFirm>();
            const firms: DossierContextFirm[] = dossierFirms.map((df) => {
                const teklifToplamiKurus = Number(df.teklif_toplami_kurus ?? 0);
                const teklifToplami = kurusToTlExact(teklifToplamiKurus);
                const mapped: DossierContextFirm = {
                    id: df.id,
                    teminFirmaId: df.id,
                    firmaId: df.firma_id,
                    unvan: safeStr(df.unvan, "İstekli Firma"),
                    vergiNo: safeStr(df.vergi_no),
                    adres: safeStr(df.adres),
                    yetkili: safeStr(df.ilgili_kisi),
                    telefon: safeStr(df.telefon),
                    eposta: safeStr(df.email),
                    teklifDurumu: safeStr(df.teklif_durumu, "Davet Edildi"),
                    teklifToplami,
                    teklifToplamiKurus,
                    kazandiMi: df.teklif_durumu === "Kazandı" || Boolean(df.kazandi_mi),
                };
                firmByTeminFirmaId.set(df.id, mapped);
                return mapped;
            });

            const bidsByItemId = new Map<number, DossierContextBid[]>();
            const latestBidMatrix: Record<string, number> = {};
            const bids: DossierContextBid[] = bidRows.map((b) => {
                const firm = firmByTeminFirmaId.get(Number(b.temin_firma_id));
                const bid: DossierContextBid = {
                    teminKalemId: Number(b.temin_kalem_id),
                    teminFirmaId: Number(b.temin_firma_id),
                    firmaAdi: firm?.unvan ?? `Firma #${b.temin_firma_id}`,
                    birimFiyat: Number(b.birim_fiyat ?? 0),
                    kdvTutari: Number(b.kdv_tutari ?? 0),
                };
                const list = bidsByItemId.get(bid.teminKalemId) ?? [];
                list.push(bid);
                bidsByItemId.set(bid.teminKalemId, list);
                if (Number.isFinite(bid.birimFiyat) && bid.birimFiyat > 0) {
                    latestBidMatrix[`${bid.teminKalemId}_${bid.teminFirmaId}`] = bid.birimFiyat;
                }
                return bid;
            });

            // 4. Merkezi Kanonik Domain Fiyatlandırma Motoru (P2.3)
            const pricingItemsInput: PricingMatrixItemLike[] = itemBundle.items.map((row) => ({
                id: Number(row.id),
                miktar: row.miktar ?? 1,
            }));
            const pricingFirmsInput: PricingMatrixFirmLike[] = firms.map((f) => ({
                id: f.teminFirmaId,
                temin_firma_id: f.teminFirmaId,
                firma_id: f.firmaId,
                unvan: f.unvan,
                vergi_no: f.vergiNo,
                teklif_toplami: f.teklifToplami,
                teklif_toplami_kurus: f.teklifToplamiKurus,
                teklif_durumu: f.teklifDurumu,
                kazandi_mi: f.kazandiMi,
            }));

            const storedApproxCost = Number(rawDossier.yaklasik_maliyet ?? fileDto.estimatedCost ?? 0);
            const pricingEval = evaluateDossierPricing({
                items: pricingItemsInput,
                firms: pricingFirmsInput,
                bids: latestBidMatrix,
                hesaplamaEsasi: rawDossier.hesaplama_esasi ?? rawDossier.yaklasik_maliyet_hesaplamasi,
                storedApproximateCost: storedApproxCost,
                preferStoredApproximateCost: true,
            });

            const evalItemById = new Map(pricingEval.items.map((it) => [it.kalemId, it]));
            const evalFirmById = new Map(pricingEval.firms.map((f) => [f.firmaId, f]));

            // Firma toplamlarını merkezi değerlendirme sonucuyla senkronize et
            for (const f of firms) {
                const ev = evalFirmById.get(f.teminFirmaId);
                if (ev && f.teklifToplamiKurus <= 0 && ev.effectiveTotalKurus > 0) {
                    f.teklifToplamiKurus = ev.effectiveTotalKurus;
                    f.teklifToplami = ev.effectiveTotal;
                }
            }

            const items: DossierContextItem[] = itemBundle.items.map((row, idx) => {
                const itemId = Number(row.id);
                const ev = evalItemById.get(itemId);
                const miktar = ev ? ev.miktar : Number(row.miktar ?? 1);
                const itemBids = (bidsByItemId.get(itemId) ?? []).filter((b) => b.birimFiyat > 0);
                const firmaTeklifleri = itemBids.map((b) => ({
                    firmaId: b.teminFirmaId,
                    temin_firma_id: b.teminFirmaId,
                    firmaAdi: b.firmaAdi,
                    birimFiyat: b.birimFiyat,
                }));

                return {
                    id: itemId,
                    siraNo: Number(row.sira_no ?? idx + 1),
                    malzemeAdi: safeStr(row.kalem_adi),
                    ozelligi: safeStr(row.aciklama),
                    birimi: safeStr(row.birim, "Adet"),
                    miktar,
                    kdvOrani: Number(row.kdv_orani ?? 20),
                    tipi: safeStr(row.tipi, "Mal"),
                    tasinirKodu: safeStr(row.tasinir_kodu),
                    okasKodu: safeStr(row.okas_kodu),
                    firmaTeklifleri,
                    enDusukFiyat: ev ? ev.lowestUnitPrice : null,
                    ortalamaFiyat: ev ? ev.averageUnitPrice : null,
                    enUygunFirmaAdi: ev ? ev.lowestFirmaAdi : "",
                };
            });

            const winner =
                pricingEval.winner.firmaId !== null
                    ? (firmByTeminFirmaId.get(pricingEval.winner.firmaId) ?? null)
                    : null;

            const pricing = {
                yaklasikMaliyet: pricingEval.approximateCost.effectiveTotal,
                yaklasikMaliyetKurus: pricingEval.approximateCost.effectiveTotalKurus,
                enUygunTeklifToplami: pricingEval.lowestFirm ? pricingEval.lowestFirm.total : null,
                enUygunTeklifKurus: pricingEval.lowestFirm ? pricingEval.lowestFirm.totalKurus : null,
                kazananFirmaId: pricingEval.winner.firmaId,
                kazananFirmaAdi: pricingEval.winner.firmaId !== null ? pricingEval.winner.unvan : null,
                kazananFirmaVergiNo: pricingEval.winner.firmaId !== null ? pricingEval.winner.vergiNo : null,
                teklifVerenFirmaSayisi: pricingEval.quotingFirmCount,
            };

            // 6. Komisyonlar ve Personel
            const allCommissions: DossierContextCommissionMember[] = commissionRows.map((c, idx) => ({
                id: Number(c.id),
                personelId: c.personel_id ? Number(c.personel_id) : null,
                adSoyad: safeStr(c.ad_soyad),
                unvan: safeStr(c.unvan),
                gorevi: safeStr(c.gorev ?? c.rol, "Üye"),
                komisyonTuru: safeStr(c.komisyon_turu),
                sira: idx + 1,
            }));

            const commissions = {
                all: allCommissions,
                fiyatArastirma: allCommissions.filter(
                    (c) => classifyCommissionCategory(c.komisyonTuru) === "fiyat",
                ),
                muayeneKabul: allCommissions.filter(
                    (c) => classifyCommissionCategory(c.komisyonTuru) === "muayene",
                ),
                yaklasikMaliyet: allCommissions.filter(
                    (c) => classifyCommissionCategory(c.komisyonTuru) === "yaklasik",
                ),
            };

            const personnel: DossierContextPersonnel[] = personnelRows.map((p) => ({
                id: Number(p.id),
                adSoyad: safeStr(p.ad_soyad),
                unvan: safeStr(p.unvan),
                gorev: safeStr(p.gorev),
                birim: safeStr(p.birim),
                birimId: p.birim_id ? Number(p.birim_id) : null,
                telefon: safeStr(p.telefon),
                eposta: safeStr(p.eposta),
            }));

            // 7. Mali bilgiler ve belge üst verileri
            const financial = {
                butceYili: Number(rawDossier.butce_yili ?? fileDto.budgetYear ?? new Date().getFullYear()),
                butceTipi: safeStr(rawDossier.butce_tipi ?? fileDto.budgetType, "Öz Bütçe"),
                odenekTutari: Number(rawDossier.odenek_tutari ?? pricing.yaklasikMaliyet),
                butceTertibi: safeStr(
                    rawDossier.butce_tertibi ?? rawDossier.ekonomik_kod ?? rawDossier.butce_kodu,
                ),
                maddeNo: safeStr(
                    rawDossier.ihale_sekli ?? rawDossier.ihale_maddesi ?? rawDossier.madde_no,
                    "22/d",
                ),
            };

            const personnelById = new Map(personnel.map((p) => [p.id, p]));
            const resolvePersonById = (rawId: unknown) => {
                const idNum = Number(rawId);
                return Number.isInteger(idNum) && idNum > 0 ? personnelById.get(idNum) : undefined;
            };

            const hazirlayanPerson = resolvePersonById(rawDossier.hazirlayan_personel_id);
            const onaylayanPerson = resolvePersonById(rawDossier.onay_personel_id);
            const talepEdenPerson = resolvePersonById(rawDossier.talep_eden_personel_id);
            const gerceklestirmeMember = allCommissions.find((m) =>
                m.gorevi.toLocaleLowerCase("tr-TR").includes("gerçekleştirme"),
            );

            const resolvedHazirlayanAdi = safeStr(
                hazirlayanPerson?.adSoyad ?? gerceklestirmeMember?.adSoyad,
            );
            const resolvedHazirlayanUnvan = safeStr(
                hazirlayanPerson?.unvan ?? gerceklestirmeMember?.unvan,
            );
            const resolvedOnaylayanAdi = safeStr(
                onaylayanPerson?.adSoyad ?? resolvedHeader?.harcamaYetkilisiAdi,
            );
            const resolvedOnaylayanUnvan = safeStr(
                onaylayanPerson?.unvan ?? resolvedHeader?.harcamaYetkilisiUnvan,
            );

            const rawAvans = rawDossier.avans_verilecek_mi;
            const resolvedAvansSartlari =
                rawAvans === 1 || rawAvans === true || String(rawAvans).trim() === "1"
                    ? "Avans verilecektir."
                    : rawAvans === 0 || rawAvans === false || String(rawAvans).trim() === "0"
                      ? "Avans verilmeyecektir."
                      : "";

            const resolvedIsinAciklamasi = safeStr(rawDossier.isin_aciklamasi, fileDto.subject);
            const resolvedSure =
                rawDossier.teslim_gun !== undefined &&
                rawDossier.teslim_gun !== null &&
                Number(rawDossier.teslim_gun) > 0
                    ? `${Number(rawDossier.teslim_gun)} Gün`
                    : "";

            const documentMeta = {
                dosyaNo: safeStr(rawDossier.temin_no ?? fileDto.procurementNumber, `${financial.butceYili}/${dossierId}`),
                evrakSayisi: safeStr(rawDossier.evrak_sayisi ?? fileDto.documentNumber),
                dosyaTarihi: safeStr(rawDossier.dosya_acilis_tarihi ?? rawDossier.tarih),
                onayTarihi: safeStr(rawDossier.onay_tarihi ?? rawDossier.dosya_acilis_tarihi),
                sunulacakMakam: safeStr(rawDossier.sunulacak_makam ?? unit?.sunumMakami, `${institution.kurumAdi} MAKAMINA`),
                alimTuru: safeStr(rawDossier.tur ?? fileDto.procurementType, "mal"),
            };

            // 8. Antet verisi: AGENTS.md Kural 6 — InstitutionalHeaderProvider otoritesinden alınır;
            // enjekte edilmediyse (saf core ortamı) yalnızca TANIM_Kurum.kurum_anteti JSON verisi okunur.
            const headerAntetLines = Array.isArray(resolvedHeader?.antetSatirlari)
                ? (resolvedHeader.antetSatirlari as string[]).filter((s) => typeof s === "string" && s.trim().length > 0)
                : this.parseKurumAntetiColumn(kurumRow.kurum_anteti);

            const effectiveKurumAdi = safeStr(resolvedHeader?.kurumAdi, institution.kurumAdi);
            const effectiveMudurluk = safeStr(resolvedHeader?.mudurluk ?? resolvedHeader?.harcamaBirimi, institution.mudurluk);
            const effectiveEvrakSayisi = safeStr(resolvedHeader?.evrakSayisi, documentMeta.evrakSayisi);
            const effectiveSunulacakMakam = safeStr(
                rawDossier.sunulacak_makam,
                safeStr(
                    resolvedHeader?.sunulacakMakamAdi ?? resolvedHeader?.sunulacakMakam,
                    documentMeta.sunulacakMakam,
                ),
            );
            const effectiveSolLogo = (resolvedHeader?.solLogo ?? institution.solLogo) as string | null;
            const effectiveSagLogo = (resolvedHeader?.sagLogo ?? institution.sagLogo) as string | null;

            institution.kurumAdi = effectiveKurumAdi;
            institution.mudurluk = effectiveMudurluk;
            institution.solLogo = effectiveSolLogo;
            institution.sagLogo = effectiveSagLogo;
            documentMeta.evrakSayisi = effectiveEvrakSayisi;
            documentMeta.sunulacakMakam = effectiveSunulacakMakam;

            const templateBaseData: Record<string, unknown> = {
                dosyaId: dossierId,
                schemaVersion: 2,
                kurumAdi: effectiveKurumAdi,
                idareAdi: effectiveKurumAdi,
                mudurluk: effectiveMudurluk,
                harcamaBirimi: effectiveMudurluk || (unit?.ad ?? ""),
                birimAdi: unit?.ad ?? effectiveMudurluk,
                birimId: unit?.id ?? null,
                antetSatirlari: headerAntetLines,
                ...(resolvedHeader?.headerDefinition ? { headerDefinition: resolvedHeader.headerDefinition } : {}),
                antetEkSatir: safeStr(resolvedHeader?.antetEkSatir, unit?.antetEkSatir ?? ""),
                solLogo: effectiveSolLogo,
                sagLogo: effectiveSagLogo,
                detsisNo: safeStr(resolvedHeader?.detsisNo, institution.detsisNo),
                dosyaNo: documentMeta.dosyaNo,
                teminNo: documentMeta.dosyaNo,
                sayisi: documentMeta.dosyaNo,
                evrakSayisi: effectiveEvrakSayisi,
                evrakNo: effectiveEvrakSayisi,
                dosyaTarihi: documentMeta.dosyaTarihi,
                tarih: documentMeta.dosyaTarihi,
                onayTarihi: documentMeta.onayTarihi,
                sunulacakMakam: effectiveSunulacakMakam,
                sunulacakMakamAdi: effectiveSunulacakMakam,
                vmakamina: effectiveSunulacakMakam,
                makam: effectiveSunulacakMakam,
                makamAdi: effectiveSunulacakMakam,
                isAdi: fileDto.subject,
                isinAdi: fileDto.subject,
                dosyaKonusu: fileDto.subject,
                konu: fileDto.subject,
                isinAciklamasi: resolvedIsinAciklamasi,
                aciklama: resolvedIsinAciklamasi,
                gerekce: safeStr(rawDossier.isin_aciklamasi),
                sure: resolvedSure,
                alimTuru: documentMeta.alimTuru,
                maddeNo: financial.maddeNo,
                teminSekli: financial.maddeNo,
                butceYili: financial.butceYili,
                butceTipi: financial.butceTipi,
                butceTertibi: financial.butceTertibi,
                butceKodu: safeStr(rawDossier.butce_kodu),
                projeNo: safeStr(rawDossier.yatirim_proje_no),
                ...(resolvedAvansSartlari ? { avansSartlari: resolvedAvansSartlari } : {}),
                hesaplamaEsasi: pricingEval.canonicalBasisLabel,
                yaklasikMaliyet: pricing.yaklasikMaliyet,
                odenekTutari: financial.odenekTutari,
                hazirlayanPersonelAdi: resolvedHazirlayanAdi,
                hazirlayanPersonelUnvan: resolvedHazirlayanUnvan,
                gerceklestirmeGorevlisiAdi: resolvedHazirlayanAdi,
                gerceklestirmeGorevlisiUnvan: resolvedHazirlayanUnvan,
                gerceklestirmeGorevlisiUnvani: resolvedHazirlayanUnvan,
                onaylayanPersonelAdi: resolvedOnaylayanAdi,
                onaylayanPersonelUnvan: resolvedOnaylayanUnvan,
                harcamaYetkilisiAdi: resolvedOnaylayanAdi,
                harcamaYetkilisiUnvan: resolvedOnaylayanUnvan,
                harcamaYetkilisiUnvani: resolvedOnaylayanUnvan,
                baskanAdi: resolvedOnaylayanAdi,
                baskanUnvan: resolvedOnaylayanUnvan,
                talepEdenPersonelAdi: safeStr(talepEdenPerson?.adSoyad),
                talepEdenPersonelUnvan: safeStr(talepEdenPerson?.unvan),
                enUygunFirmaAdi: pricing.kazananFirmaAdi ?? "",
                yukleniciFirma: winner ? winner.unvan : "",
                kazananFirma: winner
                    ? {
                          id: winner.id,
                          temin_firma_id: winner.teminFirmaId,
                          firma_id: winner.firmaId,
                          unvan: winner.unvan,
                          firmaAdi: winner.unvan,
                          vergiNo: winner.vergiNo,
                          adres: winner.adres,
                          yetkili: winner.yetkili,
                          teklifToplami: winner.teklifToplami,
                      }
                    : null,
                firmalar: firms.map((f) => ({
                    id: f.id,
                    temin_firma_id: f.teminFirmaId,
                    firma_id: f.firmaId,
                    unvan: f.unvan,
                    firmaAdi: f.unvan,
                    firma_adi: f.unvan,
                    vergiNo: f.vergiNo,
                    vergi_no: f.vergiNo,
                    adres: f.adres,
                    yetkili: f.yetkili,
                    telefon: f.telefon,
                    eposta: f.eposta,
                    teklifToplami: f.teklifToplami,
                    kazandi_mi: f.kazandiMi ? 1 : 0,
                })),
                ihtiyacKalemleri: items.map((it) => ({
                    id: it.id,
                    siraNo: it.siraNo,
                    malzemeAdi: it.malzemeAdi,
                    ozelligi: it.ozelligi,
                    birimi: it.birimi,
                    miktar: it.miktar,
                    kdvOrani: it.kdvOrani,
                    tipi: it.tipi,
                    tasinirKodu: it.tasinirKodu,
                    okasKodu: it.okasKodu,
                    firmaTeklifleri: it.firmaTeklifleri,
                    firmaTeklifleriDetay: it.firmaTeklifleri,
                    enDusukFiyat: it.enDusukFiyat,
                    ortalamaFiyat: it.ortalamaFiyat,
                    enUygunFirmaAdi: it.enUygunFirmaAdi,
                })),
                komisyon: commissions.fiyatArastirma.length > 0 ? commissions.fiyatArastirma : commissions.all,
                fiyatKomisyonu: commissions.fiyatArastirma,
                muayeneKomisyonu: commissions.muayeneKabul,
                yaklasikMaliyetKomisyonu: commissions.yaklasikMaliyet,
            };

            const context: DossierDocumentContext = {
                dossierId,
                generatedAt: new Date().toISOString(),
                file: fileDto,
                rawDossier,
                institution,
                unit,
                items,
                firms,
                bids,
                commissions,
                personnel,
                pricing,
                financial,
                documentMeta,
                templateBaseData,
            };

            this.cache.set(cacheKey, {
                context,
                expiresAt: Date.now() + this.cacheTtlMs,
            });

            return success(context);
        } catch (error) {
            return failure(
                error instanceof AppError
                    ? error
                    : new AppError({
                          code: "DOCUMENT_CONTEXT_ERROR",
                          message: error instanceof Error ? error.message : String(error),
                      }),
            );
        }
    }

    private parseKurumAntetiColumn(raw: unknown): string[] {
        if (!raw) return [];
        if (Array.isArray(raw)) {
            return raw.map((s) => String(s ?? "").trim()).filter(Boolean);
        }
        if (typeof raw === "string") {
            const trimmed = raw.trim();
            if (!trimmed) return [];
            try {
                const parsed = JSON.parse(trimmed);
                if (Array.isArray(parsed)) {
                    return parsed.map((s) => String(s ?? "").trim()).filter(Boolean);
                }
            } catch {
                return trimmed
                    .split("\n")
                    .map((s) => s.trim())
                    .filter(Boolean);
            }
        }
        return [];
    }

    private async safeQuery<T>(
        label: string,
        sql: string,
        params: readonly unknown[],
    ): Promise<T[]> {
        try {
            return await this.deps.db.query<T>(sql, params);
        } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            console.warn(`[DocumentContextService] ${label} sorgusu başarısız oldu:`, msg);
            return [];
        }
    }
}
