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

export class SqliteProcurementFileRepository implements IProcurementFileRepository {
    constructor(private readonly db: SqlExecutor) {}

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

        return new ProcurementFile({
            id: validId,
            procurementNumber: row.temin_no ?? undefined,
            documentNumber: row.evrak_sayisi ?? undefined,
            subject: validSubject,
            description: row.isin_aciklamasi ?? undefined,
            procurementType: (row.tur as ProcurementFileType) || "mal",
            status: mapDbStatusToDomain(row.status ?? (isClosedByDurum ? row.durum : undefined)),
            budgetYear: row.butce_yili ?? new Date().getFullYear(),
            budgetType: (row.butce_tipi as BudgetType) || "Öz Bütçe",
            unitId: row.birim_id ?? undefined,
            unitName: row.birim ?? row.harcama_birimi ?? undefined,
            contractType:
                ((row.teklif_sozlesme_turu || row.ihale_tipi) as ContractType) ||
                "Doğrudan Temin",
            estimatedCost: row.yaklasik_maliyet ?? 0,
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
            isLocked: row.is_locked === 1,
            lockReason: row.lock_reason ?? undefined,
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

    private async hasDurumColumn(): Promise<boolean> {
        try {
            const info = await this.db.query<{ name?: string }>(
                "PRAGMA table_info(DATA_TeminDosyasi)",
            );
            return info.some((col) => col.name === "durum");
        } catch {
            return false;
        }
    }

    private async getSelectQueryConfig(): Promise<{ columns: string; hasDurum: boolean }> {
        const hasDurum = await this.hasDurumColumn();
        const columns = hasDurum
            ? `${SqliteProcurementFileRepository.SELECT_COLUMNS}, durum`
            : SqliteProcurementFileRepository.SELECT_COLUMNS;
        return { columns, hasDurum };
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
            const { columns } = await this.getSelectQueryConfig();
            const rows = await this.db.query<RowTeminDosyasi>(
                `SELECT ${columns}
                 FROM DATA_TeminDosyasi
                 WHERE id = ? AND COALESCE(is_deleted, 0) = 0`,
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
            const { columns } = await this.getSelectQueryConfig();
            const rows = await this.db.query<RowTeminDosyasi>(
                `SELECT ${columns}
                 FROM DATA_TeminDosyasi
                 WHERE COALESCE(is_deleted, 0) = 0
                 ORDER BY id DESC`,
            );
            return success(rows.map((r) => this.mapRowToEntity(r)));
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
        try {
            await this.runSql(
                `INSERT INTO DATA_TeminDosyasi (
                    temin_no, evrak_sayisi, konu, isin_aciklamasi, tur, ihale_tipi, status,
                    butce_yili, butce_tipi, birim_id, birim, teklif_sozlesme_turu,
                    yaklasik_maliyet, teslim_gun, sunulacak_makam, is_locked, lock_reason, is_deleted
                ) VALUES (?, ?, ?, ?, ?, 'Doğrudan Temin', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`,
                [
                    data.procurementNumber ?? null,
                    data.documentNumber ?? null,
                    data.subject?.trim() || "Doğrudan Temin Alımı",
                    (data as any).description ?? null,
                    data.procurementType || "mal",
                    data.status ?? ProcurementFileStatus.Draft,
                    data.budgetYear ?? new Date().getFullYear(),
                    data.budgetType ?? "Öz Bütçe",
                    data.unitId ?? null,
                    data.unitName ?? null,
                    data.contractType ?? "Doğrudan Temin",
                    data.estimatedCost ?? 0,
                    data.deliveryDays ?? null,
                    (data as any).presentedAuthority ?? null,
                    (data as any).isLocked ? 1 : 0,
                    (data as any).lockReason ?? null,
                ],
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
    }

    async update(
        id: number,
        data: UpdateEntity<ProcurementFile>,
    ): Promise<Result<ProcurementFile, AppError>> {
        try {
            const currentRes = await this.getById(id);
            if (!currentRes.success) return currentRes;
            const hasDurum = await this.hasDurumColumn();

            const extraSetClauses: string[] = [];
            const extraParams: unknown[] = [];
            const payload = data as Record<string, any>;

            const appendOptionalColumn = (propKey: string, column: string, transform?: (v: any) => any) => {
                if (propKey in payload && payload[propKey] !== undefined) {
                    extraSetClauses.push(`${column} = ?`);
                    extraParams.push(transform ? transform(payload[propKey]) : payload[propKey]);
                }
            };

            appendOptionalColumn("deliveryDate", "teslim_tarihi", (v) =>
                v instanceof Date ? v.toISOString().split("T")[0] : v,
            );
            appendOptionalColumn("requiresContract", "sozlesme_yapilacak_mi", (v) => (v ? 1 : 0));
            appendOptionalColumn("calculationBasis", "hesaplama_esasi");
            appendOptionalColumn("estimatedCostDate", "maliyet_cetveli_tarihi");
            appendOptionalColumn("procurementDate", "temin_tarihi", (v) =>
                v instanceof Date ? v.toISOString().split("T")[0] : v,
            );
            appendOptionalColumn("priceResearchApprovalStatus", "piyasa_fiyat_onay_durumu");
            appendOptionalColumn("priceResearchApprovalDate", "piyasa_fiyat_onay_tarihi");
            appendOptionalColumn("archiveChecklist", "klasor_checklist");
            appendOptionalColumn("archiveLocation", "arsiv_lokasyon");
            appendOptionalColumn("archiveFolderNo", "klasor_no");
            appendOptionalColumn("archiveShelfNo", "raf_no");
            appendOptionalColumn("isClosed", "dosya_kapali_mi", (v) => (v ? 1 : 0));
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
            appendOptionalColumn("templatePreferences", "sablon_tercihleri", (v) =>
                v === null ? null : typeof v === "string" ? v : JSON.stringify(v),
            );

            const updateStmt = {
                sql: `UPDATE DATA_TeminDosyasi SET
                    temin_no = COALESCE(?, temin_no),
                    evrak_sayisi = COALESCE(?, evrak_sayisi),
                    konu = COALESCE(?, konu),
                    isin_aciklamasi = COALESCE(?, isin_aciklamasi),
                    tur = COALESCE(?, tur),
                    status = COALESCE(?, status),
                    butce_yili = COALESCE(?, butce_yili),
                    butce_tipi = COALESCE(?, butce_tipi),
                    birim_id = COALESCE(?, birim_id),
                    birim = COALESCE(?, birim),
                    teklif_sozlesme_turu = COALESCE(?, teklif_sozlesme_turu),
                    yaklasik_maliyet = COALESCE(?, yaklasik_maliyet),
                    teslim_gun = COALESCE(?, teslim_gun),
                    sunulacak_makam = COALESCE(?, sunulacak_makam),
                    is_locked = COALESCE(?, is_locked),
                    lock_reason = COALESCE(?, lock_reason)${
                        extraSetClauses.length > 0 ? `, ${extraSetClauses.join(", ")}` : ""
                    },
                    updated_at = CURRENT_TIMESTAMP
                WHERE id = ? AND COALESCE(is_deleted, 0) = 0`,
                params: [
                    data.procurementNumber ?? null,
                    data.documentNumber ?? null,
                    data.subject ?? null,
                    payload.description ?? null,
                    data.procurementType ?? null,
                    data.status ?? null,
                    data.budgetYear ?? null,
                    data.budgetType ?? null,
                    data.unitId ?? null,
                    data.unitName ?? null,
                    data.contractType ?? null,
                    data.estimatedCost ?? null,
                    data.deliveryDays ?? null,
                    payload.presentedAuthority ?? null,
                    payload.isLocked !== undefined ? (payload.isLocked ? 1 : 0) : null,
                    payload.lockReason ?? null,
                    ...extraParams,
                    id,
                ],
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

    async findByNumber(procurementNumber: string): Promise<ProcurementFile | null> {
        const { columns } = await this.getSelectQueryConfig();
        const rows = await this.db.query<RowTeminDosyasi>(
            `SELECT ${columns}
             FROM DATA_TeminDosyasi
             WHERE temin_no = ? AND COALESCE(is_deleted, 0) = 0
             LIMIT 1`,
            [procurementNumber],
        );
        return rows[0] ? this.mapRowToEntity(rows[0]) : null;
    }

    async findByYear(year: number): Promise<ProcurementFile[]> {
        const { columns } = await this.getSelectQueryConfig();
        const rows = await this.db.query<RowTeminDosyasi>(
            `SELECT ${columns}
             FROM DATA_TeminDosyasi
             WHERE butce_yili = ? AND COALESCE(is_deleted, 0) = 0`,
            [year],
        );
        return rows.map((r) => this.mapRowToEntity(r));
    }

    async findActiveFiles(): Promise<ProcurementFile[]> {
        const { columns, hasDurum } = await this.getSelectQueryConfig();
        const rows = await this.db.query<RowTeminDosyasi>(
            `SELECT ${columns}
             FROM DATA_TeminDosyasi
             WHERE COALESCE(status, 'draft') NOT IN (?, 'Tamamlandı', 'tamamlandi')
               AND COALESCE(dosya_kapali_mi, 0) = 0
               ${hasDurum ? "AND COALESCE(durum, '') NOT IN ('KAPANDI', 'ARŞİVLENDİ')" : ""}
               AND COALESCE(is_deleted, 0) = 0`,
            [ProcurementFileStatus.Completed],
        );
        return rows.map((r) => this.mapRowToEntity(r));
    }
}
