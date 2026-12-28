import type { SqlExecutor } from "@worksuite-360/core";
import type {
    BirimDonusumDto,
    OlcuBirimiDto,
} from "../../dependency-injection/IpcProcurementBridge";

/**
 * SqliteMeasureUnitRepository
 *
 * `TANIM_OlcuBirimi` ve `TANIM_BirimDonusum` tabloları için
 * tek kaynak SQLite veri erişim katmanı.
 */
export class SqliteMeasureUnitRepository {
    constructor(private readonly sqlExecutor: SqlExecutor) {}

    async listUnits(): Promise<OlcuBirimiDto[]> {
        return await this.sqlExecutor.query<OlcuBirimiDto>(
            "SELECT * FROM TANIM_OlcuBirimi ORDER BY kategori ASC, temel_birim_mi DESC, ad ASC",
        );
    }

    async saveUnit(birim: Partial<OlcuBirimiDto>): Promise<{ changes: number }> {
        if (birim.id) {
            await this.sqlExecutor.transaction([
                {
                    sql: `UPDATE TANIM_OlcuBirimi SET
                      ad = ?, kisa_ad = ?, kategori = ?, sembol = ?, donusum_faktoru = ?,
                      temel_birim_mi = ?, donusum_tipi = ?, ondalik_basamak = ?,
                      iliskili_birimler = ?, aciklama = ?, aktif_mi = ?
                    WHERE id = ?`,
                    params: [
                        birim.ad,
                        birim.kisa_ad || null,
                        birim.kategori || "Adet/Miktar",
                        birim.sembol || null,
                        birim.donusum_faktoru ?? 1.0,
                        birim.temel_birim_mi ? 1 : 0,
                        birim.donusum_tipi || "linear",
                        birim.ondalik_basamak ?? 2,
                        birim.iliskili_birimler || null,
                        birim.aciklama || null,
                        birim.aktif_mi ?? 1,
                        birim.id,
                    ],
                },
            ]);
        } else {
            await this.sqlExecutor.transaction([
                {
                    sql: `INSERT INTO TANIM_OlcuBirimi (
                      ad, kisa_ad, kategori, sembol, donusum_faktoru,
                      temel_birim_mi, donusum_tipi, ondalik_basamak,
                      iliskili_birimler, aciklama, aktif_mi
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                    params: [
                        birim.ad,
                        birim.kisa_ad || null,
                        birim.kategori || "Adet/Miktar",
                        birim.sembol || null,
                        birim.donusum_faktoru ?? 1.0,
                        birim.temel_birim_mi ? 1 : 0,
                        birim.donusum_tipi || "linear",
                        birim.ondalik_basamak ?? 2,
                        birim.iliskili_birimler || null,
                        birim.aciklama || null,
                        birim.aktif_mi ?? 1,
                    ],
                },
            ]);
        }
        return { changes: 1 };
    }

    async deleteUnit(id: number): Promise<{ deleted: boolean }> {
        const birimRows = await this.sqlExecutor.query<{ ad: string }>(
            "SELECT ad FROM TANIM_OlcuBirimi WHERE id = ?",
            [id],
        );
        if (birimRows.length > 0) {
            const countRows = await this.sqlExecutor.query<{ count: number }>(
                "SELECT COUNT(*) as count FROM TANIM_Kalem WHERE birim = ?",
                [birimRows[0].ad],
            );
            const count = Number(countRows[0]?.count ?? 0);
            if (count > 0) {
                throw new Error(
                    "Bu ölçü birimi " +
                        count +
                        ' adet malzemede kullanıldığı için silinemez! Bunun yerine "Pasif" duruma getirebilirsiniz.',
                );
            }
        }
        await this.sqlExecutor.transaction([
            { sql: "DELETE FROM TANIM_OlcuBirimi WHERE id = ?", params: [id] },
        ]);
        return { deleted: true };
    }

    async listConversions(): Promise<BirimDonusumDto[]> {
        return await this.sqlExecutor.query<BirimDonusumDto>(
            `SELECT d.*,
                    kb.ad as kaynak_ad, kb.kisa_ad as kaynak_kisa_ad,
                    hb.ad as hedef_ad, hb.kisa_ad as hedef_kisa_ad
             FROM TANIM_BirimDonusum d
             JOIN TANIM_OlcuBirimi kb ON d.kaynak_birim_id = kb.id
             JOIN TANIM_OlcuBirimi hb ON d.hedef_birim_id = hb.id
             ORDER BY d.id DESC`,
        );
    }

    async saveConversion(donusum: Partial<BirimDonusumDto>): Promise<{ changes: number }> {
        if (donusum.id) {
            await this.sqlExecutor.transaction([
                {
                    sql: `UPDATE TANIM_BirimDonusum SET
                      kaynak_birim_id = ?, hedef_birim_id = ?, donusum_faktoru = ?,
                      formul = ?, ters_formul = ?, aciklama = ?, aktif_mi = ?
                    WHERE id = ?`,
                    params: [
                        donusum.kaynak_birim_id,
                        donusum.hedef_birim_id,
                        donusum.donusum_faktoru ?? null,
                        donusum.formul || null,
                        donusum.ters_formul || null,
                        donusum.aciklama || null,
                        donusum.aktif_mi ?? 1,
                        donusum.id,
                    ],
                },
            ]);
        } else {
            await this.sqlExecutor.transaction([
                {
                    sql: `INSERT INTO TANIM_BirimDonusum (
                      kaynak_birim_id, hedef_birim_id, donusum_faktoru,
                      formul, ters_formul, aciklama, aktif_mi
                    ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
                    params: [
                        donusum.kaynak_birim_id,
                        donusum.hedef_birim_id,
                        donusum.donusum_faktoru ?? null,
                        donusum.formul || null,
                        donusum.ters_formul || null,
                        donusum.aciklama || null,
                        donusum.aktif_mi ?? 1,
                    ],
                },
            ]);
        }
        return { changes: 1 };
    }

    async deleteConversion(id: number): Promise<{ deleted: boolean }> {
        await this.sqlExecutor.transaction([
            { sql: "DELETE FROM TANIM_BirimDonusum WHERE id = ?", params: [id] },
        ]);
        return { deleted: true };
    }
}
