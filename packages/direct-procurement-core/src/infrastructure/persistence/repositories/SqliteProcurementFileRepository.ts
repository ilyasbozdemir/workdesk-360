import {
    AppError,
    failure,
    NotFoundError,
    type Result,
    type SqlExecutor,
    success,
} from "@worksuite-360/core";
import {
    ProcurementFile,
    type ProcurementFileType,
    type BudgetType,
    type ContractType,
} from "../../../domain/procurement-file/ProcurementFile";
import { ProcurementFileStatus } from "../../../domain/procurement-file/ProcurementFileStatus";
import type { IProcurementFileRepository } from "../../../application/contracts/IProcurementFileRepository";
import type {
    CreateEntity,
    UpdateEntity,
} from "@worksuite-360/core";

/**
 * Fiziksel `DATA_TeminDosyasi` tablosunun (`packages/database/src/tables/DATA_TeminDosyasi.ts`)
 * gerçek kolon sözleşmesi. Eski `.temin` dosyalarıyla uyumluluk için alias kolonları da opsiyonel okunur.
 */
interface RowTeminDosyasi {
    id: number;
    temin_no?: string | null;
    evrak_sayisi?: string | null;
    konu?: string | null;
    isin_aciklamasi?: string | null;
    tur?: string | null;
    ihale_tipi?: string | null;
    status?: string | null;
    durum?: string | null;
    butce_yili?: number | null;
    butce_tipi?: string | null;
    birim_id?: number | null;
    birim?: string | null;
    harcama_birimi?: string | null;
    teklif_sozlesme_turu?: string | null;
    yaklasik_maliyet?: number | null;
    teslim_gun?: number | null;
    teslim_tarihi?: string | null;
    sozlesme_yapilacak_mi?: number | null;
    hesaplama_esasi?: string | null;
    maliyet_cetveli_tarihi?: string | null;
    temin_tarihi?: string | null;
    piyasa_fiyat_onay_durumu?: string | null;
    piyasa_fiyat_onay_tarihi?: string | null;
    klasor_checklist?: string | null;
    arsiv_lokasyon?: string | null;
    klasor_no?: string | null;
    raf_no?: string | null;
    dosya_kapali_mi?: number | null;
    sablon_tercihleri?: string | null;
    sunulacak_makam?: string | null;
    is_locked?: number | null;
    lock_reason?: string | null;
    is_deleted?: number | null;
    dosya_acilis_tarihi?: string | null;
    ihale_sekli?: string | null;
    ekonomik_kod?: string | null;
    project_id?: number | null;
    proje_kodu?: string | null;
    proje_adi?: string | null;
    proje_renk?: string | null;
    tags?: string | null;
    yaklasik_maliyet_hesaplamasi?: string | null;
    yaklasik_maliyet_kdv_dahil_mi?: number | null;
    kdv?: string | null;
    durum_asama_id?: number | null;
    tekrar_no?: number | null;
    ekap_no?: string | null;
    is_ekap_sent?: number | null;
    kayit_kaynagi?: string | null;
    kaynak_kayit_id?: string | null;
    firma_id?: number | null;
    kazanan_firma_adi?: string | null;
    birim_adi?: string | null;
    irtibat_ad?: string | null;
    onaylayan_ad?: string | null;
    sunan_ad?: string | null;
    hazirlayan_ad?: string | null;
    talep_eden_ad?: string | null;
    created_at?: string | null;
    updated_at?: string | null;
}

const VALID_STATUSES = new Set<string>(Object.values(ProcurementFileStatus));

function mapDbStatusToDomain(raw?: string | null): ProcurementFileStatus {
    if (!raw) return ProcurementFileStatus.Draft;
    const trimmed = raw.trim();
    if (VALID_STATUSES.has(trimmed)) return trimmed as ProcurementFileStatus;
    const lower = trimmed.toLocaleLowerCase("tr-TR");
    if (lower.includes("tamam") || lower.includes("kapan") || lower === "completed") {
        return ProcurementFileStatus.Completed;
    }
    if (lower.includes("iptal") || lower === "cancelled") {
        return ProcurementFileStatus.Cancelled;
    }
    if (lower.includes("devam") || lower.includes("aktif") || lower === "in_progress") {
        return ProcurementFileStatus.InProgress;
    }
    return ProcurementFileStatus.Draft;
}

type OptionalColumnMapping = {
    prop: string;
    column: string;
    transform?: (value: unknown) => unknown;
};

const toDateStr = (v: unknown): unknown =>
    v instanceof Date ? v.toISOString().split("T")[0] : v;
const toBoolInt = (v: unknown): unknown => (v === null ? null : v ? 1 : 0);
const toJsonStr = (v: unknown): unknown =>
    v === null ? null : typeof v === "string" ? v : JSON.stringify(v);

const OPTIONAL_COLUMN_MAPPINGS: readonly OptionalColumnMapping[] = [
    { prop: "openingDate", column: "dosya_acilis_tarihi", transform: toDateStr },
    { prop: "workDefinition", column: "isin_tanimi" },
    { prop: "additionalHeaderLine", column: "antet_ek_satir" },
    { prop: "placeOfNeed", column: "ihtiyac_yeri" },
    { prop: "eBudget", column: "e_butce" },
    { prop: "functionalCode", column: "fonksiyonel_kod" },
    { prop: "accountingUnit", column: "muhasebe_birimi" },
    { prop: "spendingUnit", column: "harcama_birimi" },
    { prop: "financingCode", column: "finansman_kodu" },
    { prop: "economicCode", column: "ekonomik_kod" },
    { prop: "tenderType", column: "ihale_tipi" },
    { prop: "tenderMethod", column: "ihale_sekli" },
    { prop: "hasSubcontractor", column: "alt_yuklenici_olacak_mi", transform: toBoolInt },
    { prop: "allowsPartialOffers", column: "kismi_teklif_verilecek_mi", transform: toBoolInt },
    { prop: "investmentProjectNumber", column: "yatirim_proje_no" },
    { prop: "projectId", column: "project_id" },
    { prop: "projectName", column: "proje_adi" },
    { prop: "tags", column: "tags", transform: toJsonStr },
    { prop: "hasAdvancePayment", column: "avans_verilecek_mi", transform: toBoolInt },
    { prop: "isMultiYear", column: "yillara_yaygin", transform: toBoolInt },
    { prop: "requiresContract", column: "sozlesme_yapilacak_mi", transform: toBoolInt },
    { prop: "commissionSeedStatus", column: "komisyon_seed_edildi" },
    { prop: "workDescriptionItems", column: "isin_aciklama_maddeleri", transform: toJsonStr },
    { prop: "estimatedCostCalculation", column: "yaklasik_maliyet_hesaplamasi" },
    { prop: "estimatedCostIncludesVat", column: "yaklasik_maliyet_kdv_dahil_mi", transform: toBoolInt },
    { prop: "vatRate", column: "kdv" },
    { prop: "calculationBasis", column: "hesaplama_esasi" },
    { prop: "commissionOpinion", column: "komisyon_takdiri" },
    { prop: "isMedicalDeviceProcurement", column: "tibbi_cihaz_alimi_mi", transform: toBoolInt },
    { prop: "contactPersonId", column: "irtibat_yetkilisi_id" },
    { prop: "offerDeadline", column: "son_teklif_verme_tarihi", transform: toDateStr },
    { prop: "deliveryDate", column: "teslim_tarihi", transform: toDateStr },
    { prop: "budgetCode", column: "butce_kodu" },
    { prop: "estimatedCostDate", column: "maliyet_cetveli_tarihi", transform: toDateStr },
    { prop: "procurementDate", column: "temin_tarihi", transform: toDateStr },
    { prop: "winningCompanyId", column: "firma_id" },
    { prop: "approvingPersonnelId", column: "onay_personel_id" },
    { prop: "preparingPersonnelId", column: "hazirlayan_personel_id" },
    { prop: "requestingPersonnelId", column: "talep_eden_personel_id" },
    { prop: "presentingPersonnelId", column: "sunan_personel_id" },
    { prop: "stageId", column: "durum_asama_id" },
    { prop: "legislationId", column: "mevzuat_id" },
    { prop: "processTemplateId", column: "surec_taslak_id" },
    { prop: "notes", column: "notlar" },
    { prop: "repetitionNumber", column: "tekrar_no" },
    { prop: "ekapNumber", column: "ekap_no" },
    { prop: "isEkapSent", column: "is_ekap_sent", transform: toBoolInt },
    { prop: "orderedDocuments", column: "ordered_docs", transform: toJsonStr },
    { prop: "starredDocuments", column: "starred_docs", transform: toJsonStr },
    { prop: "skippedDocuments", column: "skipped_docs", transform: toJsonStr },
    { prop: "source", column: "kayit_kaynagi" },
    { prop: "transferGroupId", column: "aktarim_grubu_id" },
    { prop: "sourceRecordId", column: "kaynak_kayit_id" },
    { prop: "priceResearchApprovalStatus", column: "piyasa_fiyat_onay_durumu" },
    { prop: "priceResearchApprovalDate", column: "piyasa_fiyat_onay_tarihi" },
    { prop: "archiveChecklist", column: "klasor_checklist" },
    { prop: "archiveLocation", column: "arsiv_lokasyon" },
    { prop: "archiveFolderNo", column: "klasor_no" },
    { prop: "archiveShelfNo", column: "raf_no" },
    { prop: "isClosed", column: "dosya_kapali_mi", transform: toBoolInt },
    { prop: "templatePreferences", column: "sablon_tercihleri", transform: toJsonStr },
];

export class SqliteProcurementFileRepository implements IProcurementFileRepository {
    private createQueue: Promise<unknown> = Promise.resolve();

    constructor(private readonly db: SqlExecutor) {}

    /**
     * Eski `index.hooks.old.ts` çakışma kontrolü ile birebir uyumlu:
     * Aynı bütçe yılında çakışan `temin_no` varsa `${targetYear}/${maxSeq + 1}` döner.
     */
    private async resolveUniqueProcurementNumber(
        rawNumber: string,
        targetYear: number,
    ): Promise<string> {
        const cleanNumber = rawNumber.trim();
        if (!cleanNumber) return cleanNumber;

        const rows = await this.db.query<{
            id: number;
            temin_no?: string | null;
            butce_yili?: number | null;
            dosya_acilis_tarihi?: string | null;
        }>(
            `SELECT id, temin_no, butce_yili, dosya_acilis_tarihi
             FROM DATA_TeminDosyasi
             WHERE COALESCE(is_deleted, 0) = 0`,
        );

        const hasCollision = rows.some((r) => {
            const rYear =
                Number(r.butce_yili) ||
                (r.dosya_acilis_tarihi
                    ? new Date(r.dosya_acilis_tarihi).getFullYear()
                    : targetYear);
            if (rYear !== targetYear && rYear !== 0) return false;
            const cleanR = String(r.temin_no || "").trim();
            return (
                cleanR.toLowerCase() === cleanNumber.toLowerCase() ||
                cleanR.toLowerCase() === `${targetYear}/${cleanNumber}`.toLowerCase() ||
                `${targetYear}/${cleanR}`.toLowerCase() === cleanNumber.toLowerCase()
            );
        });

        if (!hasCollision) return cleanNumber;

        let maxSeq = 0;
        for (const r of rows) {
            const raw = String(r.temin_no || "").trim();
            const parts = raw.split(/[/_ -]+/);
            for (let i = parts.length - 1; i >= 0; i--) {
                const num = parseInt(parts[i], 10);
                if (!Number.isNaN(num) && num !== targetYear && num > 0 && num < 100000) {
                    if (num > maxSeq) maxSeq = num;
                    break;
                }
            }
        }
        return `${targetYear}/${maxSeq + 1}`;
    }

    private mapRowToEntity(row: RowTeminDosyasi): ProcurementFile {
        const rawId = Number(row.id);
        const validId = Number.isInteger(rawId) && rawId > 0 ? rawId : 1;
        const validSubject =
            row.konu && row.konu.trim()
                ? row.konu.trim()
                : row.temin_no
                  ? `Dosya ${row.temin_no}`
                  : "Doğrudan Temin Dosyası";

        let parsedPrefs: Record<string, unknown> | undefined;
        if (row.sablon_tercihleri) {
            try {
                const rawParsed = JSON.parse(row.sablon_tercihleri);
                if (rawParsed && typeof rawParsed === "object") {
                    parsedPrefs = rawParsed as Record<string, unknown>;
                }
            } catch {
                // Bozuk JSON varsayılan olarak boş bırakılır
            }
        }

        const durumUpper = row.durum?.trim().toLocaleUpperCase("tr-TR") ?? "";
        const isClosedByDurum = durumUpper === "KAPANDI" || durumUpper === "ARŞİVLENDİ";
        const isClosed = row.dosya_kapali_mi === 1 || isClosedByDurum;

        let parsedTags: string[] | undefined;
        if (row.tags) {
            try {
                const rawTags = JSON.parse(row.tags);
                if (Array.isArray(rawTags)) {
                    parsedTags = rawTags.map((t) => String(t).trim()).filter(Boolean);
                }
            } catch {
                parsedTags = row.tags
                    .split(",")
                    .map((t) => t.trim())
                    .filter(Boolean);
            }
        }

        const openingDate = row.dosya_acilis_tarihi ? new Date(row.dosya_acilis_tarihi) : undefined;
        const safeOpeningDate = openingDate && !Number.isNaN(openingDate.getTime()) ? openingDate : undefined;

        return new ProcurementFile({
            id: validId,
            procurementNumber: row.temin_no ?? undefined,
            documentNumber: row.evrak_sayisi ?? undefined,
            openingDate: safeOpeningDate,
            subject: validSubject,
            description: row.isin_aciklamasi ?? undefined,
            procurementType: (row.tur as ProcurementFileType) || "mal",
            tenderMethod: row.ihale_sekli ?? undefined,
            economicCode: row.ekonomik_kod ?? undefined,
            status: mapDbStatusToDomain(row.status ?? (isClosedByDurum ? row.durum : undefined)),
            budgetYear: row.butce_yili ?? new Date().getFullYear(),
            budgetType: (row.butce_tipi as BudgetType) || "Öz Bütçe",
            unitId: row.birim_id ?? undefined,
            unitName: row.birim_adi ?? row.birim ?? row.harcama_birimi ?? undefined,
            projectId: row.project_id ?? undefined,
            projectCode: row.proje_kodu ?? undefined,
            projectName: row.proje_adi ?? undefined,
            projectColor: row.proje_renk ?? undefined,
            tags: parsedTags,
            contractType:
                ((row.teklif_sozlesme_turu || row.ihale_tipi) as ContractType) ||
                "Doğrudan Temin",
            estimatedCost: row.yaklasik_maliyet ?? 0,
            estimatedCostCalculation: row.yaklasik_maliyet_hesaplamasi ?? undefined,
            estimatedCostIncludesVat: row.yaklasik_maliyet_kdv_dahil_mi === 1,
            vatRate: row.kdv ?? undefined,
            deliveryDays: row.teslim_gun ?? undefined,
            deliveryDate: row.teslim_tarihi ? new Date(row.teslim_tarihi) : undefined,
            requiresContract: row.sozlesme_yapilacak_mi === 1,
            calculationBasis: row.hesaplama_esasi ?? undefined,
            estimatedCostDate: row.maliyet_cetveli_tarihi ?? undefined,
            procurementDate: row.temin_tarihi ? new Date(row.temin_tarihi) : undefined,
            priceResearchApprovalStatus: row.piyasa_fiyat_onay_durumu ?? undefined,
            priceResearchApprovalDate: row.piyasa_fiyat_onay_tarihi ?? undefined,
            archiveChecklist: row.klasor_checklist ?? undefined,
            archiveLocation: row.arsiv_lokasyon ?? undefined,
            archiveFolderNo: row.klasor_no ?? undefined,
            archiveShelfNo: row.raf_no ?? undefined,
            isClosed,
            templatePreferences: parsedPrefs,
            presentedAuthority: row.sunulacak_makam ?? undefined,
            stageId: row.durum_asama_id ?? undefined,
            repetitionNumber: row.tekrar_no ?? undefined,
            ekapNumber: row.ekap_no ?? undefined,
            isEkapSent: row.is_ekap_sent === 1,
            contactPersonName: row.irtibat_ad ?? undefined,
            approvingPersonnelName: row.onaylayan_ad ?? undefined,
            presentingPersonnelName: row.sunan_ad ?? undefined,
            preparingPersonnelName: row.hazirlayan_ad ?? undefined,
            requestingPersonnelName: row.talep_eden_ad ?? undefined,
            source: (row.kayit_kaynagi as ProcurementFile["properties"]["source"]) ?? undefined,
            sourceRecordId: row.kaynak_kayit_id ?? undefined,
            winningCompanyId: row.firma_id ?? undefined,
            winningCompanyName: row.kazanan_firma_adi ?? undefined,
            isLocked: row.is_locked === 1,
            lockReason: row.lock_reason ?? undefined,
            isDeleted: row.is_deleted === 1,
            createdAt: row.created_at ?? undefined,
            updatedAt: row.updated_at ?? undefined,
        });
    }

    private async runSql(sql: string, params: readonly unknown[] = []): Promise<void> {
        if (this.db.execute) {
            await this.db.execute(sql, params);
        } else if (this.db.transaction) {
            await this.db.transaction([{ sql, params }]);
        } else {
            await this.db.query(sql, params);
        }
    }

    private static readonly SELECT_COLUMNS = `id, temin_no, evrak_sayisi, konu, isin_aciklamasi, tur, ihale_tipi, status,
                        butce_yili, butce_tipi, birim_id, birim, harcama_birimi,
                        teklif_sozlesme_turu, yaklasik_maliyet, teslim_gun, teslim_tarihi,
                        sozlesme_yapilacak_mi, hesaplama_esasi, maliyet_cetveli_tarihi, temin_tarihi,
                        piyasa_fiyat_onay_durumu, piyasa_fiyat_onay_tarihi,
                        klasor_checklist, arsiv_lokasyon, klasor_no, raf_no, dosya_kapali_mi,
                        sablon_tercihleri, sunulacak_makam, is_locked, lock_reason, is_deleted`;

    private async getTableColumns(tableName: string): Promise<Set<string>> {
        try {
            const info = await this.db.query<{ name?: string }>(`PRAGMA table_info(${tableName})`);
            return new Set(info.map((col) => col.name).filter((n): n is string => Boolean(n)));
        } catch {
            return new Set();
        }
    }

    private async hasDurumColumn(): Promise<boolean> {
        const cols = await this.getTableColumns("DATA_TeminDosyasi");
        return cols.has("durum");
    }

    private async getSelectQueryConfig(): Promise<{
        columns: string;
        hasDurum: boolean;
        joins: string;
        orderBy: string;
    }> {
        const dosCols = await this.getTableColumns("DATA_TeminDosyasi");
        const hasDurum = dosCols.has("durum");
        const optionalCols = [
            "durum",
            "dosya_acilis_tarihi",
            "ihale_sekli",
            "ekonomik_kod",
            "project_id",
            "proje_adi",
            "tags",
            "yaklasik_maliyet_hesaplamasi",
            "yaklasik_maliyet_kdv_dahil_mi",
            "kdv",
            "durum_asama_id",
            "tekrar_no",
            "ekap_no",
            "is_ekap_sent",
            "kayit_kaynagi",
            "kaynak_kayit_id",
            "firma_id",
            "created_at",
            "updated_at",
        ].filter((col) => dosCols.has(col));

        const baseSelect = SqliteProcurementFileRepository.SELECT_COLUMNS.split(",")
            .map((c) => `DATA_TeminDosyasi.${c.trim()}`)
            .join(", ");

        const selectParts = [baseSelect, ...optionalCols.map((c) => `DATA_TeminDosyasi.${c}`)];
        const joinParts: string[] = [];

        const birimCols = await this.getTableColumns("TANIM_Birim");
        if (birimCols.has("id") && birimCols.has("birim_adi") && dosCols.has("birim_id")) {
            selectParts.push("tb.birim_adi AS birim_adi");
            joinParts.push("LEFT JOIN TANIM_Birim tb ON DATA_TeminDosyasi.birim_id = tb.id");
        }

        const firmaCols = await this.getTableColumns("TANIM_Firma");
        if (firmaCols.has("id") && firmaCols.has("unvan") && dosCols.has("firma_id")) {
            selectParts.push("tf.unvan AS kazanan_firma_adi");
            joinParts.push("LEFT JOIN TANIM_Firma tf ON DATA_TeminDosyasi.firma_id = tf.id");
        }

        const projeCols = await this.getTableColumns("TANIM_Proje");
        if (projeCols.has("id") && dosCols.has("project_id")) {
            if (projeCols.has("proje_kodu")) selectParts.push("tp.proje_kodu AS proje_kodu");
            if (projeCols.has("proje_adi")) {
                selectParts.push(
                    dosCols.has("proje_adi")
                        ? "COALESCE(tp.proje_adi, DATA_TeminDosyasi.proje_adi) AS proje_adi"
                        : "tp.proje_adi AS proje_adi",
                );
            }
            if (projeCols.has("renk")) selectParts.push("tp.renk AS proje_renk");
            joinParts.push("LEFT JOIN TANIM_Proje tp ON DATA_TeminDosyasi.project_id = tp.id");
        }

        const personelCols = await this.getTableColumns("TANIM_Personel");
        if (personelCols.has("id") && personelCols.has("ad_soyad")) {
            const personelJoins: Array<[string, string, string]> = [
                ["irtibat_yetkilisi_id", "p_irtibat", "irtibat_ad"],
                ["onay_personel_id", "p_onay", "onaylayan_ad"],
                ["sunan_personel_id", "p_sunan", "sunan_ad"],
                ["hazirlayan_personel_id", "p_hazir", "hazirlayan_ad"],
                ["talep_eden_personel_id", "p_talep", "talep_eden_ad"],
            ];
            for (const [fkCol, alias, outCol] of personelJoins) {
                if (dosCols.has(fkCol)) {
                    selectParts.push(`${alias}.ad_soyad AS ${outCol}`);
                    joinParts.push(
                        `LEFT JOIN TANIM_Personel ${alias} ON DATA_TeminDosyasi.${fkCol} = ${alias}.id`,
                    );
                }
            }
        }

        const hasOpening = dosCols.has("dosya_acilis_tarihi");
        const hasCreated = dosCols.has("created_at");
        const orderBy =
            hasOpening && hasCreated
                ? "COALESCE(DATA_TeminDosyasi.dosya_acilis_tarihi, DATA_TeminDosyasi.created_at) DESC, DATA_TeminDosyasi.id DESC"
                : hasCreated
                  ? "DATA_TeminDosyasi.created_at DESC, DATA_TeminDosyasi.id DESC"
                  : "DATA_TeminDosyasi.id DESC";

        return {
            columns: selectParts.join(", "),
            hasDurum,
            joins: joinParts.join(" "),
            orderBy,
        };
    }

    async getById(id: number): Promise<Result<ProcurementFile, AppError>> {
        if (!Number.isInteger(id) || id <= 0) {
            return failure(
                new AppError({
                    code: "VALIDATION_ERROR",
                    message: "Geçerli bir dosya kimliği (dossierId > 0) gereklidir.",
                }),
            );
        }
        try {
            const { columns, joins } = await this.getSelectQueryConfig();
            const rows = await this.db.query<RowTeminDosyasi>(
                `SELECT ${columns}
                 FROM DATA_TeminDosyasi
                 ${joins}
                 WHERE DATA_TeminDosyasi.id = ? AND COALESCE(DATA_TeminDosyasi.is_deleted, 0) = 0`,
                [id],
            );
            if (!rows.length) {
                return failure(
                    new NotFoundError({ resource: "ProcurementFile", resourceId: String(id) }),
                );
            }
            return success(this.mapRowToEntity(rows[0]));
        } catch (error) {
            return failure(
                error instanceof AppError
                    ? error
                    : new AppError({
                          code: "DB_ERROR",
                          message: error instanceof Error ? error.message : String(error),
                      }),
            );
        }
    }

    async getAll(): Promise<Result<ProcurementFile[], AppError>> {
        try {
            const files = await this.findAll({ includeDeleted: false });
            return success(files);
        } catch (error) {
            return failure(
                error instanceof AppError
                    ? error
                    : new AppError({
                          code: "DB_ERROR",
                          message: error instanceof Error ? error.message : String(error),
                      }),
            );
        }
    }

    async findAll(options?: { includeDeleted?: boolean }): Promise<ProcurementFile[]> {
        const { columns, joins, orderBy } = await this.getSelectQueryConfig();
        const whereClause = options?.includeDeleted
            ? ""
            : "WHERE COALESCE(DATA_TeminDosyasi.is_deleted, 0) = 0";
        const rows = await this.db.query<RowTeminDosyasi>(
            `SELECT ${columns}
             FROM DATA_TeminDosyasi
             ${joins}
             ${whereClause}
             ORDER BY ${orderBy}`,
        );
        return rows.map((r) => this.mapRowToEntity(r));
    }

    async exists(id: number): Promise<Result<boolean, AppError>> {
        try {
            const rows = await this.db.query<{ count: number }>(
                `SELECT COUNT(*) as count FROM DATA_TeminDosyasi WHERE id = ? AND COALESCE(is_deleted, 0) = 0`,
                [id],
            );
            return success((rows[0]?.count ?? 0) > 0);
        } catch (error) {
            return failure(
                error instanceof AppError
                    ? error
                    : new AppError({
                          code: "DB_ERROR",
                          message: error instanceof Error ? error.message : String(error),
                      }),
            );
        }
    }

    async create(
        data: CreateEntity<ProcurementFile, number>,
    ): Promise<Result<ProcurementFile, AppError>> {
        const task = async (): Promise<Result<ProcurementFile, AppError>> => {
            try {
                const payload = data as Record<string, any>;
                const tableCols = await this.getTableColumns("DATA_TeminDosyasi");
                const targetYear =
                    Number(data.budgetYear) ||
                    (payload.openingDate
                        ? new Date(String(payload.openingDate)).getFullYear()
                        : new Date().getFullYear());

                let safeTeminNo =
                    typeof data.procurementNumber === "string"
                        ? data.procurementNumber.trim()
                        : "";
                if (safeTeminNo && payload.resolveNumberCollision !== false) {
                    try {
                        safeTeminNo = await this.resolveUniqueProcurementNumber(
                            safeTeminNo,
                            targetYear,
                        );
                    } catch {
                        // Çakışma kontrolü okunamazsa orijinal numarayla devam edilir
                    }
                }

                const columns: string[] = [
                    "temin_no",
                    "evrak_sayisi",
                    "konu",
                    "isin_aciklamasi",
                    "tur",
                    "ihale_tipi",
                    "status",
                    "butce_yili",
                    "butce_tipi",
                    "birim_id",
                    "birim",
                    "teklif_sozlesme_turu",
                    "yaklasik_maliyet",
                    "teslim_gun",
                    "sunulacak_makam",
                    "is_locked",
                    "lock_reason",
                    "is_deleted",
                ];
                const values: unknown[] = [
                    safeTeminNo || (data.procurementNumber ?? null),
                    data.documentNumber ?? null,
                    data.subject?.trim() || "Doğrudan Temin Alımı",
                    payload.description ?? null,
                    data.procurementType || "mal",
                    payload.tenderType ?? "Doğrudan Temin",
                    data.status ?? ProcurementFileStatus.Draft,
                    data.budgetYear ?? new Date().getFullYear(),
                    data.budgetType ?? "Öz Bütçe",
                    data.unitId ?? null,
                    data.unitName ?? null,
                    data.contractType ?? "Doğrudan Temin",
                    data.estimatedCost ?? 0,
                    data.deliveryDays !== undefined ? data.deliveryDays : null,
                    payload.presentedAuthority ?? null,
                    payload.isLocked ? 1 : 0,
                    payload.lockReason ?? null,
                    0,
                ];

                const usedColumns = new Set(columns);
                for (const mapping of OPTIONAL_COLUMN_MAPPINGS) {
                    if (
                        usedColumns.has(mapping.column) ||
                        !(mapping.prop in payload) ||
                        payload[mapping.prop] === undefined
                    ) {
                        continue;
                    }
                    if (tableCols.size > 0 && !tableCols.has(mapping.column)) {
                        continue;
                    }
                    usedColumns.add(mapping.column);
                    columns.push(mapping.column);
                    values.push(
                        mapping.transform
                            ? mapping.transform(payload[mapping.prop])
                            : payload[mapping.prop],
                    );
                }

                const placeholders = columns.map(() => "?").join(", ");
                await this.runSql(
                    `INSERT INTO DATA_TeminDosyasi (${columns.join(", ")}) VALUES (${placeholders})`,
                    values,
                );

                const [lastRow] = await this.db.query<{ id: number }>(
                    "SELECT last_insert_rowid() as id",
                );
                const insertedId = lastRow?.id ?? (data.id as number) ?? Date.now();
                return this.getById(insertedId);
            } catch (error) {
                return failure(
                    error instanceof AppError
                        ? error
                        : new AppError({
                              code: "DB_INSERT_ERROR",
                              message: error instanceof Error ? error.message : String(error),
                          }),
                );
            }
        };

        const runPromise = this.createQueue.then(task, task);
        this.createQueue = runPromise.then(
            () => undefined,
            () => undefined,
        );
        return runPromise;
    }

    async update(
        id: number,
        data: UpdateEntity<ProcurementFile>,
    ): Promise<Result<ProcurementFile, AppError>> {
        try {
            const currentRes = await this.getById(id);
            if (!currentRes.success) return currentRes;
            const tableCols = await this.getTableColumns("DATA_TeminDosyasi");
            const hasDurum = tableCols.has("durum");

            const extraSetClauses: string[] = [];
            const extraParams: unknown[] = [];
            const payload = data as Record<string, any>;

            const usedExtraCols = new Set<string>();
            for (const mapping of OPTIONAL_COLUMN_MAPPINGS) {
                if (
                    !(mapping.prop in payload) ||
                    payload[mapping.prop] === undefined ||
                    usedExtraCols.has(mapping.column)
                ) {
                    continue;
                }
                if (tableCols.size > 0 && !tableCols.has(mapping.column)) {
                    continue;
                }
                usedExtraCols.add(mapping.column);
                extraSetClauses.push(`${mapping.column} = ?`);
                extraParams.push(
                    mapping.transform
                        ? mapping.transform(payload[mapping.prop])
                        : payload[mapping.prop],
                );
            }

            if (hasDurum && "isClosed" in payload && payload.isClosed !== undefined) {
                if (payload.isClosed) {
                    extraSetClauses.push("durum = ?");
                    extraParams.push("KAPANDI");
                } else {
                    const nextStatus = payload.status;
                    const isReopeningTransition =
                        currentRes.data.isClosed === true ||
                        nextStatus === ProcurementFileStatus.InProgress ||
                        nextStatus === "devam_ediyor" ||
                        nextStatus === ProcurementFileStatus.Draft;
                    if (isReopeningTransition) {
                        extraSetClauses.push("durum = ?");
                        extraParams.push("devam_ediyor");
                    }
                }
            }

            const baseSetClauses: string[] = [
                "temin_no = COALESCE(?, temin_no)",
                "evrak_sayisi = COALESCE(?, evrak_sayisi)",
                "konu = COALESCE(?, konu)",
                "tur = COALESCE(?, tur)",
                "status = COALESCE(?, status)",
                "butce_yili = COALESCE(?, butce_yili)",
                "butce_tipi = COALESCE(?, butce_tipi)",
                "birim_id = COALESCE(?, birim_id)",
                "birim = COALESCE(?, birim)",
                "teklif_sozlesme_turu = COALESCE(?, teklif_sozlesme_turu)",
                "yaklasik_maliyet = COALESCE(?, yaklasik_maliyet)",
                "teslim_gun = COALESCE(?, teslim_gun)",
                "is_locked = COALESCE(?, is_locked)",
            ];
            const baseParams: unknown[] = [
                data.procurementNumber ?? null,
                data.documentNumber ?? null,
                data.subject ?? null,
                data.procurementType ?? null,
                data.status ?? null,
                data.budgetYear ?? null,
                data.budgetType ?? null,
                data.unitId ?? null,
                data.unitName ?? null,
                data.contractType ?? null,
                data.estimatedCost ?? null,
                data.deliveryDays ?? null,
                payload.isLocked !== undefined ? (payload.isLocked ? 1 : 0) : null,
            ];

            // Açık null değerlerini koruyabilen metin kolonları
            if ("description" in payload && payload.description !== undefined) {
                baseSetClauses.push("isin_aciklamasi = ?");
                baseParams.push(payload.description);
            }
            if ("presentedAuthority" in payload && payload.presentedAuthority !== undefined) {
                baseSetClauses.push("sunulacak_makam = ?");
                baseParams.push(payload.presentedAuthority);
            }
            if ("lockReason" in payload && payload.lockReason !== undefined) {
                baseSetClauses.push("lock_reason = ?");
                baseParams.push(payload.lockReason);
            }

            const allSetClauses = [...baseSetClauses, ...extraSetClauses];
            const updateStmt = {
                sql: `UPDATE DATA_TeminDosyasi SET
                    ${allSetClauses.join(", ")},
                    updated_at = CURRENT_TIMESTAMP
                WHERE id = ? AND COALESCE(is_deleted, 0) = 0`,
                params: [...baseParams, ...extraParams, id],
            };
            if (this.db.transaction) {
                await this.db.transaction([updateStmt]);
            } else {
                await this.runSql(updateStmt.sql, updateStmt.params);
            }

            return this.getById(id);
        } catch (error) {
            return failure(
                error instanceof AppError
                    ? error
                    : new AppError({
                          code: "DB_UPDATE_ERROR",
                          message: error instanceof Error ? error.message : String(error),
                      }),
            );
        }
    }

    async delete(id: number): Promise<Result<void, AppError>> {
        try {
            await this.runSql(
                `UPDATE DATA_TeminDosyasi SET is_deleted = 1 WHERE id = ?`,
                [id],
            );
            return success(undefined);
        } catch (error) {
            return failure(
                error instanceof AppError
                    ? error
                    : new AppError({
                          code: "DB_DELETE_ERROR",
                          message: error instanceof Error ? error.message : String(error),
                      }),
            );
        }
    }

    async hardDelete(id: number): Promise<Result<void, AppError>> {
        try {
            await this.runSql(`DELETE FROM DATA_TeminDosyasi WHERE id = ?`, [id]);
            return success(undefined);
        } catch (error) {
            return failure(
                error instanceof AppError
                    ? error
                    : new AppError({
                          code: "DB_DELETE_ERROR",
                          message: error instanceof Error ? error.message : String(error),
                      }),
            );
        }
    }

    async bulkDelete(ids: number[]): Promise<Result<void, AppError>> {
        if (ids.length === 0) return success(undefined);
        try {
            const placeholders = ids.map(() => "?").join(", ");
            await this.runSql(
                `UPDATE DATA_TeminDosyasi SET is_deleted = 1, updated_at = CURRENT_TIMESTAMP WHERE id IN (${placeholders})`,
                ids,
            );
            return success(undefined);
        } catch (error) {
            return failure(
                error instanceof AppError
                    ? error
                    : new AppError({
                          code: "DB_DELETE_ERROR",
                          message: error instanceof Error ? error.message : String(error),
                      }),
            );
        }
    }

    async bulkHardDelete(ids: number[]): Promise<Result<void, AppError>> {
        if (ids.length === 0) return success(undefined);
        try {
            const placeholders = ids.map(() => "?").join(", ");
            await this.runSql(
                `DELETE FROM DATA_TeminDosyasi WHERE id IN (${placeholders})`,
                ids,
            );
            return success(undefined);
        } catch (error) {
            return failure(
                error instanceof AppError
                    ? error
                    : new AppError({
                          code: "DB_DELETE_ERROR",
                          message: error instanceof Error ? error.message : String(error),
                      }),
            );
        }
    }

    async findByNumber(procurementNumber: string): Promise<ProcurementFile | null> {
        const { columns, joins } = await this.getSelectQueryConfig();
        const rows = await this.db.query<RowTeminDosyasi>(
            `SELECT ${columns}
             FROM DATA_TeminDosyasi
             ${joins}
             WHERE DATA_TeminDosyasi.temin_no = ? AND COALESCE(DATA_TeminDosyasi.is_deleted, 0) = 0
             LIMIT 1`,
            [procurementNumber],
        );
        return rows[0] ? this.mapRowToEntity(rows[0]) : null;
    }

    async findByYear(year: number): Promise<ProcurementFile[]> {
        const { columns, joins, orderBy } = await this.getSelectQueryConfig();
        const rows = await this.db.query<RowTeminDosyasi>(
            `SELECT ${columns}
             FROM DATA_TeminDosyasi
             ${joins}
             WHERE DATA_TeminDosyasi.butce_yili = ? AND COALESCE(DATA_TeminDosyasi.is_deleted, 0) = 0
             ORDER BY ${orderBy}`,
            [year],
        );
        return rows.map((r) => this.mapRowToEntity(r));
    }

    async findActiveFiles(): Promise<ProcurementFile[]> {
        const { columns, hasDurum, joins, orderBy } = await this.getSelectQueryConfig();
        const rows = await this.db.query<RowTeminDosyasi>(
            `SELECT ${columns}
             FROM DATA_TeminDosyasi
             ${joins}
             WHERE COALESCE(DATA_TeminDosyasi.status, 'draft') NOT IN (?, 'Tamamlandı', 'tamamlandi')
               AND COALESCE(DATA_TeminDosyasi.dosya_kapali_mi, 0) = 0
               ${hasDurum ? "AND COALESCE(DATA_TeminDosyasi.durum, '') NOT IN ('KAPANDI', 'ARŞİVLENDİ')" : ""}
               AND COALESCE(DATA_TeminDosyasi.is_deleted, 0) = 0
             ORDER BY ${orderBy}`,
            [ProcurementFileStatus.Completed],
        );
        return rows.map((r) => this.mapRowToEntity(r));
    }
}
