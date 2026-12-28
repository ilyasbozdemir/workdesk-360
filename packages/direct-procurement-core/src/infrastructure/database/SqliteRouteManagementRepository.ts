import type { SqlExecutor } from "@worksuite-360/core";

/**
 * SqliteRouteManagementRepository
 *
 * Rota yönetimi ekranı için personel, birim, kurum ve dosya komisyon
 * verilerini tek kaynak SQLite katmanından sağlar.
 */
export class SqliteRouteManagementRepository {
    constructor(private readonly sqlExecutor: SqlExecutor) {}

    async getBootstrapData(dosyaId?: number | null): Promise<{
        personel: Array<Record<string, any>>;
        birimler: Array<Record<string, any>>;
        kurum: Record<string, any> | null;
        dosya: Record<string, any> | null;
        komisyonlar: Array<Record<string, any>>;
    }> {
        const [personel, birimler, kurumRows] = await Promise.all([
            this.sqlExecutor.query(
                "SELECT * FROM TANIM_Personel WHERE aktif_mi = 1 ORDER BY ad_soyad ASC",
            ),
            this.sqlExecutor.query(
                "SELECT * FROM TANIM_Birim WHERE aktif_mi = 1 ORDER BY birim_adi ASC",
            ),
            this.sqlExecutor.query("SELECT * FROM TANIM_Kurum LIMIT 1"),
        ]);

        let dosya: Record<string, any> | null = null;
        let komisyonlar: Array<Record<string, any>> = [];

        const parsedId = dosyaId ? Number(dosyaId) : null;
        if (parsedId && Number.isFinite(parsedId)) {
            const dRows = await this.sqlExecutor.query(
                "SELECT * FROM DATA_TeminDosyasi WHERE id = ?",
                [parsedId],
            );
            dosya = (dRows[0] as Record<string, any>) ?? null;
            if (dosya) {
                try {
                    komisyonlar = await this.sqlExecutor.query(
                        `SELECT tk.*,
                                COALESCE(NULLIF(tk.ad_soyad, ''), NULLIF(p.ad_soyad, ''), '') as resolved_ad_soyad,
                                p.unvan as personel_unvan,
                                COALESCE(NULLIF(tk.birim, ''), NULLIF(p.birim, ''), '') as resolved_birim
                         FROM DATA_TeminKomisyon tk
                         LEFT JOIN TANIM_Personel p ON (
                           (tk.personel_id IS NOT NULL AND tk.personel_id > 0 AND tk.personel_id = p.id)
                           OR
                           ((tk.personel_id IS NULL OR tk.personel_id = 0) AND LOWER(TRIM(tk.ad_soyad)) = LOWER(TRIM(p.ad_soyad)))
                         )
                         WHERE tk.temin_dosya_id = ? AND (tk.belgede_goster = 1 OR tk.belgede_goster IS NULL)
                         ORDER BY tk.id ASC`,
                        [parsedId],
                    );
                } catch (err) {
                    console.warn("Dosya komisyon üyeleri yüklenemedi:", err);
                }
            }
        }

        return {
            personel: personel as Array<Record<string, any>>,
            birimler: birimler as Array<Record<string, any>>,
            kurum: (kurumRows[0] as Record<string, any>) ?? null,
            dosya,
            komisyonlar,
        };
    }

    async autoLinkDosyaBirim(payload: {
        dosyaId: number;
        birimAdi: string;
        antetEkSatir: string;
        sunumMakami: string;
        ihtiyacYeriEki: string;
    }): Promise<{ birim: Record<string, any> | null }> {
        await this.sqlExecutor.transaction([
            {
                sql: `INSERT INTO TANIM_Birim (ad, birim_adi, antet_ek_satir, sunum_makami, ihtiyac_yeri_eki, aktif_mi)
                      VALUES (?, ?, ?, ?, ?, 1)`,
                params: [
                    payload.birimAdi,
                    payload.birimAdi,
                    payload.antetEkSatir,
                    payload.sunumMakami,
                    payload.ihtiyacYeriEki,
                ],
            },
        ]);
        const idRows = await this.sqlExecutor.query<{ id: number }>(
            "SELECT last_insert_rowid() as id",
        );
        const newBirimId = Number(idRows[0]?.id ?? 0);
        if (newBirimId <= 0) return { birim: null };

        await this.sqlExecutor.transaction([
            {
                sql: "UPDATE DATA_TeminDosyasi SET birim_id = ? WHERE id = ? AND (birim_id IS NULL OR birim_id = 0)",
                params: [newBirimId, payload.dosyaId],
            },
        ]);

        return {
            birim: {
                id: newBirimId,
                birim_adi: payload.birimAdi,
                antet_ek_satir: payload.antetEkSatir,
                sunum_makami: payload.sunumMakami,
                ihtiyac_yeri_eki: payload.ihtiyacYeriEki,
                aktif_mi: 1,
            },
        };
    }
}
