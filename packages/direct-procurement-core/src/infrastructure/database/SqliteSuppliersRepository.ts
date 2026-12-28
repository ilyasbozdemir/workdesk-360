import type { SqlExecutor } from "@worksuite-360/core";
import type {
    SupplierAssignCodeResultDto,
    SupplierAttachedDossierDto,
    SupplierAutoAssignCodesResultDto,
    SupplierDeleteResultDto,
    SupplierDossierItemDto,
    SupplierHistoryRecordDto,
    SupplierMatchingDataDto,
    SupplierMergeInputDto,
    SupplierMergeResultDto,
    SupplierSyncOrphanBidsResultDto,
    SupplierUsageStatsDto,
    SupplierWonDossierDto,
} from "../../dependency-injection/IpcProcurementBridge";

function assertPositiveId(rawId: unknown, label = "kimlik"): number {
    const id = Number(rawId);
    if (!Number.isInteger(id) || id <= 0) {
        throw new Error(`Geçersiz ${label}.`);
    }
    return id;
}

/**
 * SqliteSuppliersRepository
 *
 * `TANIM_Firma` ve tedarikçi geçmişi/birleştirme/kod atama işlemleri için
 * tek kaynak SQLite veri erişim katmanı.
 */
export class SqliteSuppliersRepository {
    constructor(private readonly sqlExecutor: SqlExecutor) {}

    async listMatchingData(): Promise<SupplierMatchingDataDto> {
        const firms = await this.sqlExecutor.query<Record<string, unknown>>(
            "SELECT * FROM TANIM_Firma ORDER BY unvan ASC",
        );
        const usageRows = await this.sqlExecutor.query<Record<string, unknown>>(
            `SELECT
              df.firma_id,
              COUNT(DISTINCT df.temin_dosya_id) as dosya_sayisi,
              SUM(ROUND(COALESCE(df.teklif_toplami_kurus, 0) / 100.0, 2)) as toplam_teklif,
              SUM(CASE WHEN df.teklif_durumu = 'Kazandı' THEN 1 ELSE 0 END) as kazandi_sayisi
            FROM DATA_TeminFirma df
            GROUP BY df.firma_id`,
        );
        const usages: SupplierUsageStatsDto[] = usageRows.map((row) => ({
            firma_id: Number(row.firma_id) || 0,
            dosya_sayisi: Number(row.dosya_sayisi) || 0,
            toplam_teklif: Number(row.toplam_teklif) || 0,
            kazandi_sayisi: Number(row.kazandi_sayisi) || 0,
        }));
        return { firms, usages };
    }

    async listAttachedDossiers(params: { supplierId?: number }): Promise<SupplierAttachedDossierDto[]> {
        const supplierId = assertPositiveId(params?.supplierId, "firma kimliği");
        return await this.sqlExecutor.query<SupplierAttachedDossierDto>(
            `SELECT
              d.id as dosya_id,
              d.temin_no,
              d.konu,
              d.tur,
              d.status,
              d.temin_tarihi,
              ROUND(COALESCE(df.teklif_toplami_kurus, 0) / 100.0, 2) as teklif_toplami,
              CASE WHEN df.teklif_durumu = 'Kazandı' THEN 1 ELSE 0 END as kazandi_mi
            FROM DATA_TeminFirma df
            JOIN DATA_TeminDosyasi d ON df.temin_dosya_id = d.id
            WHERE df.firma_id = ? AND d.is_deleted = 0
            ORDER BY d.id DESC`,
            [supplierId],
        );
    }

    async merge(params: SupplierMergeInputDto): Promise<SupplierMergeResultDto> {
        const sourceId = assertPositiveId(params?.sourceId, "kaynak firma kimliği");
        const targetId = assertPositiveId(params?.targetId, "hedef firma kimliği");
        if (sourceId === targetId) {
            throw new Error("Bir firma kendisiyle birleştirilemez.");
        }

        const sourceRows = await this.sqlExecutor.query<Record<string, unknown>>(
            "SELECT * FROM TANIM_Firma WHERE id = ? LIMIT 1",
            [sourceId],
        );
        const targetRows = await this.sqlExecutor.query<Record<string, unknown>>(
            "SELECT * FROM TANIM_Firma WHERE id = ? LIMIT 1",
            [targetId],
        );
        const stub = sourceRows[0];
        const master = targetRows[0];
        if (!stub || !master) {
            throw new Error("Geçerli bir kaynak ve hedef firma bulunamadı.");
        }

        const tableRows = await this.sqlExecutor.query<{ name: string }>(
            "SELECT name FROM sqlite_master WHERE type = 'table'",
        );
        const existingTables = new Set(tableRows.map((r) => r.name));

        const txQueries: Array<{ sql: string; params: unknown[] }> = [];

        if (existingTables.has("DATA_TeminFirma")) {
            txQueries.push({
                sql: `UPDATE DATA_TeminFirma
                      SET firma_id = ?,
                          unvan = COALESCE(NULLIF(?, ''), unvan),
                          vergi_no = COALESCE(NULLIF(?, ''), vergi_no)
                      WHERE firma_id = ?`,
                params: [master.id, master.unvan ?? "", master.vergi_no || null, stub.id],
            });
        }

        if (existingTables.has("DATA_TeminDosyasi")) {
            txQueries.push({
                sql: `UPDATE DATA_TeminDosyasi SET firma_id = ? WHERE firma_id = ?`,
                params: [master.id, stub.id],
            });
        }

        if (existingTables.has("TANIM_FirmaIletisimNotu")) {
            txQueries.push({
                sql: `UPDATE TANIM_FirmaIletisimNotu SET firma_id = ? WHERE firma_id = ?`,
                params: [master.id, stub.id],
            });
        }

        if (existingTables.has("DATA_IhaleFirma")) {
            txQueries.push({
                sql: `UPDATE DATA_IhaleFirma
                      SET firma_id = ?,
                          unvan = COALESCE(NULLIF(?, ''), unvan),
                          vergi_no = COALESCE(NULLIF(?, ''), vergi_no)
                      WHERE firma_id = ?`,
                params: [master.id, master.unvan ?? "", master.vergi_no || null, stub.id],
            });
        }

        if (existingTables.has("DATA_IhaleDosyasi")) {
            txQueries.push({
                sql: `UPDATE DATA_IhaleDosyasi SET firma_id = ? WHERE firma_id = ?`,
                params: [master.id, stub.id],
            });
        }

        txQueries.push({
            sql: `UPDATE TANIM_Firma
                  SET telefon = CASE WHEN (telefon IS NULL OR TRIM(telefon) = '') THEN ? ELSE telefon END,
                      email = CASE WHEN (email IS NULL OR TRIM(email) = '') THEN ? ELSE email END,
                      adres = CASE WHEN (adres IS NULL OR TRIM(adres) = '') THEN ? ELSE adres END,
                      il = CASE WHEN (il IS NULL OR TRIM(il) = '') THEN ? ELSE il END,
                      ilce = CASE WHEN (ilce IS NULL OR TRIM(ilce) = '') THEN ? ELSE ilce END
                  WHERE id = ?`,
            params: [
                stub.telefon || null,
                stub.email || null,
                stub.adres || null,
                stub.il || null,
                stub.ilce || null,
                master.id,
            ],
        });

        txQueries.push({
            sql: "DELETE FROM TANIM_Firma WHERE id = ?",
            params: [stub.id],
        });

        await this.sqlExecutor.transaction(txQueries);
        return { merged: true, sourceId, targetId };
    }

    async assignCode(params: { supplierId?: number }): Promise<SupplierAssignCodeResultDto> {
        const supplierId = assertPositiveId(params?.supplierId, "firma kimliği");
        const codeRows = await this.sqlExecutor.query<{ firma_kodu: string }>(
            `SELECT firma_kodu FROM TANIM_Firma WHERE firma_kodu GLOB '[0-9][0-9][0-9][0-9]' ORDER BY CAST(firma_kodu AS INTEGER) DESC LIMIT 1`,
        );
        const nextNum = codeRows.length > 0 ? (parseInt(codeRows[0].firma_kodu, 10) || 0) + 1 : 1;
        const nextCode = String(nextNum).padStart(4, "0");

        await this.sqlExecutor.transaction([
            {
                sql: "UPDATE TANIM_Firma SET firma_kodu = ? WHERE id = ?",
                params: [nextCode, supplierId],
            },
        ]);
        return { supplierId, code: nextCode };
    }

    async deleteStub(params: { supplierId?: number }): Promise<SupplierDeleteResultDto> {
        const supplierId = assertPositiveId(params?.supplierId, "firma kimliği");
        await this.sqlExecutor.transaction([
            {
                sql: "DELETE FROM TANIM_Firma WHERE id = ?",
                params: [supplierId],
            },
        ]);
        return { deleted: true, supplierId };
    }

    async autoAssignCodes(): Promise<SupplierAutoAssignCodesResultDto> {
        const existingCodeRows = await this.sqlExecutor.query<{ firma_kodu: string }>(
            "SELECT firma_kodu FROM TANIM_Firma WHERE firma_kodu GLOB '[0-9][0-9][0-9][0-9]'",
        );
        let maxNum = 0;
        for (const row of existingCodeRows) {
            const n = parseInt(row.firma_kodu, 10);
            if (!Number.isNaN(n) && n > maxNum) maxNum = n;
        }

        const stubs = await this.sqlExecutor.query<{ id: number }>(
            "SELECT id FROM TANIM_Firma WHERE firma_kodu IS NULL OR TRIM(firma_kodu) = '' OR TRIM(firma_kodu) = '0000' ORDER BY id ASC",
        );
        if (stubs.length === 0) {
            return { assignedCount: 0 };
        }

        const txQueries = stubs.map((s) => {
            maxNum += 1;
            return {
                sql: "UPDATE TANIM_Firma SET firma_kodu = ? WHERE id = ?",
                params: [String(maxNum).padStart(4, "0"), s.id],
            };
        });
        await this.sqlExecutor.transaction(txQueries);
        return { assignedCount: stubs.length };
    }

    async syncOrphanBids(): Promise<SupplierSyncOrphanBidsResultDto> {
        const countRows = await this.sqlExecutor.query<{ count: number }>(
            `SELECT COUNT(*) as count
             FROM DATA_TeminFirma
             WHERE (firma_id IS NULL OR firma_id = 0)
             AND EXISTS (
               SELECT 1 FROM TANIM_Firma f
               WHERE LOWER(TRIM(f.unvan)) = LOWER(TRIM(DATA_TeminFirma.unvan))
             )`,
        );
        const count = Number(countRows[0]?.count ?? 0);
        if (count === 0) {
            return { updatedCount: 0 };
        }
        await this.sqlExecutor.transaction([
            {
                sql: `UPDATE DATA_TeminFirma
                      SET firma_id = (
                        SELECT f.id FROM TANIM_Firma f
                        WHERE LOWER(TRIM(f.unvan)) = LOWER(TRIM(DATA_TeminFirma.unvan))
                        LIMIT 1
                      )
                      WHERE (firma_id IS NULL OR firma_id = 0)
                      AND EXISTS (
                        SELECT 1 FROM TANIM_Firma f
                        WHERE LOWER(TRIM(f.unvan)) = LOWER(TRIM(DATA_TeminFirma.unvan))
                      )`,
                params: [],
            },
        ]);
        return { updatedCount: count };
    }

    async listHistory(params: { supplierId?: number }): Promise<SupplierHistoryRecordDto[]> {
        const supplierId = assertPositiveId(params?.supplierId, "firma kimliği");
        return await this.sqlExecutor.query<SupplierHistoryRecordDto>(
            `SELECT
              d.id as dosya_id,
              d.temin_no,
              d.konu,
              d.tur,
              d.dosya_acilis_tarihi,
              d.temin_tarihi,
              d.status,
              d.yaklasik_maliyet,
              d.firma_id as firma_id_kazanan,
              ROUND(COALESCE(df.teklif_toplami_kurus, 0) / 100.0, 2) as teklif_toplami,
              CASE WHEN df.teklif_durumu = 'Kazandı' THEN 1 ELSE 0 END as kazandi_mi,
              df.teklif_durumu,
              df.davet_tarihi,
              COALESCE(winner.unvan, '') as firma_unvan_kazanan
            FROM DATA_TeminFirma df
            JOIN DATA_TeminDosyasi d ON df.temin_dosya_id = d.id
            LEFT JOIN TANIM_Firma winner ON d.firma_id = winner.id
            WHERE df.firma_id = ? AND d.is_deleted = 0
            ORDER BY d.dosya_acilis_tarihi DESC, d.id DESC`,
            [supplierId],
        );
    }

    async listDossierItems(params: {
        dossierId?: number;
        supplierId?: number;
    }): Promise<SupplierDossierItemDto[]> {
        const dossierId = assertPositiveId(params?.dossierId, "dosya kimliği");
        const supplierId = assertPositiveId(params?.supplierId, "firma kimliği");
        return await this.sqlExecutor.query<SupplierDossierItemDto>(
            `SELECT
              k.kalem_adi,
              k.miktar,
              k.birim,
              k.kdv_orani,
              COALESCE(t.birim_fiyat, 0) as birim_fiyat
            FROM DATA_TeminKalem k
            LEFT JOIN DATA_TeminKalemTeklif t ON t.temin_kalem_id = k.id
              AND t.temin_firma_id = (
                SELECT id FROM DATA_TeminFirma
                WHERE temin_dosya_id = ? AND firma_id = ?
                LIMIT 1
              )
            WHERE k.temin_dosya_id = ?
            ORDER BY k.id ASC`,
            [dossierId, supplierId, dossierId],
        );
    }

    async listWonDossiers(params: { supplierId?: number }): Promise<SupplierWonDossierDto[]> {
        const supplierId = assertPositiveId(params?.supplierId, "firma kimliği");
        return await this.sqlExecutor.query<SupplierWonDossierDto>(
            `SELECT tf.temin_dosya_id, d.temin_no, d.konu
             FROM DATA_TeminFirma tf
             JOIN DATA_TeminDosyasi d ON d.id = tf.temin_dosya_id
             WHERE tf.firma_id = ? AND tf.teklif_durumu = 'Kazandı'`,
            [supplierId],
        );
    }
}
