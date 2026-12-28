import type { SqlExecutor } from "@worksuite-360/core";

const ACTIVE_PERSONEL_SQL =
    "SELECT id, ad_soyad, COALESCE(NULLIF(unvan, ''), NULLIF(gorev, ''), '') AS unvan, gorev, telefon, eposta, birim, birim_id, sicil_no FROM TANIM_Personel WHERE COALESCE(aktif_mi, 1) = 1 OR aktif_mi = '1' OR aktif_mi = 'true' ORDER BY ad_soyad ASC";
const ACTIVE_BIRIM_SQL =
    "SELECT id, ad, birim_adi, kisa_ad, sunum_makami, antet_ek_satir, harcama_yetkilisi_id, harcama_yetkilisi_unvan FROM TANIM_Birim WHERE COALESCE(aktif_mi, 1) = 1 ORDER BY birim_adi ASC";

/**
 * SqliteProcurementQueriesRepository
 *
 * `procurement.ipc.ts` composition root içindeki yardımcı okuma/yazma SQL
 * sorgularını (wizard bundle, kütüphane özeti, hızlı birim oluşturma,
 * mali analiz meta, dosya inspector, önizleme listeleri, takvim dosyaları)
 * tek kaynakta toplar.
 */
export class SqliteProcurementQueriesRepository {
    constructor(private readonly sqlExecutor: SqlExecutor) {}

    async getWizardBundle(): Promise<{
        birimler: Record<string, unknown>[];
        personeller: Record<string, unknown>[];
        kodlar: Record<string, unknown>[];
        roller: Record<string, unknown>[];
        kurumRows: Record<string, unknown>[];
    }> {
        const [birimler, personeller, kodlar, roller, kurumRows] = await Promise.all([
            this.sqlExecutor.query("SELECT * FROM TANIM_Birim WHERE aktif_mi = 1"),
            this.sqlExecutor.query("SELECT * FROM TANIM_Personel WHERE aktif_mi = 1"),
            this.sqlExecutor.query("SELECT * FROM TANIM_KodSozlugu WHERE aktif_mi = 1"),
            this.sqlExecutor.query("SELECT * FROM TANIM_Roller"),
            this.sqlExecutor.query("SELECT * FROM TANIM_Kurum LIMIT 1"),
        ]);
        return { birimler, personeller, kodlar, roller, kurumRows };
    }

    async getLibrarySummary(): Promise<{
        totalKalem: number;
        totalFirma: number;
        sampleKalemler: Record<string, unknown>[];
        sampleFirmalar: Record<string, unknown>[];
    }> {
        const [kalemCountRows, firmaCountRows, sampleKalemler, sampleFirmalar] = await Promise.all([
            this.sqlExecutor.query<{ count: number }>(
                "SELECT COUNT(*) as count FROM TANIM_Kalem WHERE aktif_mi = 1",
            ),
            this.sqlExecutor.query<{ count: number }>(
                "SELECT COUNT(*) as count FROM TANIM_Firma WHERE aktif_mi = 1",
            ),
            this.sqlExecutor.query(
                "SELECT id, kalem_adi, birim, tasinir_kodu FROM TANIM_Kalem WHERE aktif_mi = 1 ORDER BY id DESC LIMIT 3",
            ),
            this.sqlExecutor.query(
                "SELECT id, unvan, il, vergi_no FROM TANIM_Firma WHERE aktif_mi = 1 ORDER BY id DESC LIMIT 3",
            ),
        ]);
        return {
            totalKalem: kalemCountRows[0]?.count ?? 0,
            totalFirma: firmaCountRows[0]?.count ?? 0,
            sampleKalemler,
            sampleFirmalar,
        };
    }

    async quickCreateUnit(params: {
        name: string;
        defaultSunumMakami: string;
    }): Promise<{ lastInsertRowid: number | null }> {
        const cleanName = String(params.name || "").trim();
        await this.sqlExecutor.transaction([
            {
                sql: `INSERT INTO TANIM_Birim (ad, birim_adi, antet_ek_satir, sunum_makami, ihtiyac_yeri_eki, aktif_mi)
                      VALUES (?, ?, ?, ?, ?, 1)`,
                params: [
                    cleanName,
                    cleanName,
                    cleanName,
                    params.defaultSunumMakami,
                    `${cleanName} Hizmet Binası`,
                ],
            },
        ]);
        const [lastRow] = await this.sqlExecutor.query<{ id: number }>(
            "SELECT last_insert_rowid() as id",
        );
        return { lastInsertRowid: lastRow?.id ?? null };
    }

    async getMaliAnalizMeta(params: { kurumId?: number }): Promise<{
        birimler: Record<string, unknown>[];
        kurumRows: Record<string, unknown>[];
    }> {
        const [birimler, kurumRows] = await Promise.all([
            this.sqlExecutor.query(
                "SELECT id, birim_adi, ad, sunum_makami, muhasebe_kodu, muhasebe_adi FROM TANIM_Birim WHERE COALESCE(aktif_mi, 1) = 1 ORDER BY birim_adi ASC",
            ),
            this.sqlExecutor.query(
                "SELECT id, muhasebe_birim_adi, muhasebe_birim_kodu FROM TANIM_Kurum WHERE id = ? LIMIT 1",
                [Number(params?.kurumId || 1)],
            ),
        ]);
        return { birimler, kurumRows };
    }

    async updateKurumMuhasebe(params: {
        kurumId: number;
        muhasebeBirimAdi: string;
        muhasebeBirimKodu?: string;
    }): Promise<{ updated: boolean }> {
        if (params.muhasebeBirimKodu !== undefined) {
            await this.sqlExecutor.transaction([
                {
                    sql: "UPDATE TANIM_Kurum SET muhasebe_birim_adi = ?, muhasebe_birim_kodu = ? WHERE id = ?",
                    params: [
                        params.muhasebeBirimAdi,
                        params.muhasebeBirimKodu,
                        Number(params.kurumId || 1),
                    ],
                },
            ]);
        } else {
            await this.sqlExecutor.transaction([
                {
                    sql: "UPDATE TANIM_Kurum SET muhasebe_birim_adi = ? WHERE id = ?",
                    params: [params.muhasebeBirimAdi, Number(params.kurumId || 1)],
                },
            ]);
        }
        return { updated: true };
    }

    async getRawDosyaById(dosyaId: number): Promise<Record<string, unknown>[]> {
        return this.sqlExecutor.query("SELECT * FROM DATA_TeminDosyasi WHERE id = ?", [
            Number(dosyaId),
        ]);
    }

    async getInspectorMeta(dosyaId: number): Promise<{
        dosyaRows: Record<string, unknown>[];
        komisyonRows: Record<string, unknown>[];
        snapshotRows: Record<string, unknown>[];
        belgeRows: Record<string, unknown>[];
    }> {
        const numId = Number(dosyaId);
        const [dosyaRows, komisyonRows, snapshotRows, belgeRows] = await Promise.all([
            this.sqlExecutor.query(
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
                [numId],
            ),
            this.sqlExecutor.query(
                "SELECT tk.*, p.ad_soyad, p.unvan as personel_unvan, tk.gorev as gorev_adi FROM DATA_TeminKomisyon tk LEFT JOIN TANIM_Personel p ON tk.personel_id = p.id WHERE tk.temin_dosya_id = ? ORDER BY tk.id ASC",
                [numId],
            ),
            this.sqlExecutor.query(
                "SELECT * FROM DATA_TeminBelgeSnapshot WHERE dosya_id = ? AND (is_deleted = 0 OR is_deleted IS NULL)",
                [numId],
            ),
            this.sqlExecutor.query(
                "SELECT id, belge_adi, is_signed, created_at FROM DATA_TeminBelge WHERE temin_dosya_id = ? ORDER BY id DESC",
                [numId],
            ),
        ]);
        return { dosyaRows, komisyonRows, snapshotRows, belgeRows };
    }

    async getBudgetCeilingSummary(): Promise<Record<string, unknown>[]> {
        return this.sqlExecutor.query(
            `SELECT d.id,
                    d.temin_no AS dosya_no,
                    d.konu AS ad,
                    d.tur,
                    d.temin_tarihi AS tarih,
                    d.kullanilabilir_odenek,
                    COALESCE(d.yaklasik_maliyet, 0) AS toplam_tutar
             FROM DATA_TeminDosyasi d
             WHERE COALESCE(d.is_deleted, 0) = 0
             ORDER BY d.id DESC`,
        );
    }

    async getPreviewReferenceLists(): Promise<{
        personel: Record<string, unknown>[];
        birim: Record<string, unknown>[];
    }> {
        const [personel, birim] = await Promise.all([
            this.sqlExecutor.query(ACTIVE_PERSONEL_SQL),
            this.sqlExecutor.query(ACTIVE_BIRIM_SQL),
        ]);
        return { personel, birim };
    }

    async getPreviewDosyaLists(dosyaIdRaw: number): Promise<{
        personel: Record<string, unknown>[];
        birim: Record<string, unknown>[];
        firma: Record<string, unknown>[];
        komisyon: Record<string, unknown>[];
    }> {
        const dosyaId = Number(dosyaIdRaw || 0);
        const [personel, birim, firma, komisyon] = await Promise.all([
            this.sqlExecutor.query(ACTIVE_PERSONEL_SQL),
            this.sqlExecutor.query(ACTIVE_BIRIM_SQL),
            this.sqlExecutor.query(
                "SELECT f.id, f.unvan, f.vergi_no, f.adres, f.telefon, f.email FROM DATA_TeminFirma tf JOIN TANIM_Firma f ON tf.firma_id = f.id WHERE tf.temin_dosya_id = ? ORDER BY tf.id ASC",
                [dosyaId],
            ),
            this.sqlExecutor.query(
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
                [dosyaId],
            ),
        ]);

        const firmaFinal =
            Array.isArray(firma) && firma.length > 0
                ? firma
                : await this.sqlExecutor.query(
                      "SELECT id, unvan, vergi_no, adres, telefon, email FROM TANIM_Firma ORDER BY unvan ASC LIMIT 200",
                  );

        return { personel, birim, firma: firmaFinal, komisyon };
    }

    async syncPreviewDossierHeader(params: {
        dosyaId: number;
        sunulacakMakam?: string | null;
        evrakSayisi?: string | null;
        teminNo?: string | null;
    }): Promise<{ updated: boolean; changes: number }> {
        const dosyaId = Number(params?.dosyaId || 0);
        if (!Number.isInteger(dosyaId) || dosyaId <= 0) {
            throw new Error("Geçersiz dosya kimliği.");
        }

        const dossierSets: string[] = [];
        const dossierParams: unknown[] = [];

        if (typeof params?.sunulacakMakam === "string" && params.sunulacakMakam.trim().length > 0) {
            dossierSets.push("sunulacak_makam = ?");
            dossierParams.push(params.sunulacakMakam.trim());
        }
        if (typeof params?.evrakSayisi === "string" && params.evrakSayisi.trim().length > 0) {
            dossierSets.push("evrak_sayisi = ?");
            dossierParams.push(params.evrakSayisi.trim());
        }
        if (typeof params?.teminNo === "string" && params.teminNo.trim().length > 0) {
            dossierSets.push("temin_no = ?");
            dossierParams.push(params.teminNo.trim());
        }

        if (dossierSets.length === 0) {
            return { updated: false, changes: 0 };
        }

        dossierSets.push("updated_at = CURRENT_TIMESTAMP");
        dossierParams.push(dosyaId);

        const existing = await this.sqlExecutor.query<{ id: number }>(
            "SELECT id FROM DATA_TeminDosyasi WHERE id = ? LIMIT 1",
            [dosyaId],
        );
        if (!existing.length) {
            return { updated: false, changes: 0 };
        }

        await this.sqlExecutor.transaction([
            {
                sql: `UPDATE DATA_TeminDosyasi SET ${dossierSets.join(", ")} WHERE id = ?`,
                params: dossierParams,
            },
        ]);
        return { updated: true, changes: 1 };
    }

    async getPreviewKurumInfo(): Promise<Record<string, unknown> | null> {
        const rows = await this.sqlExecutor.query(
            "SELECT kurum_adi, kurum_anteti, makam_adi, sunulacak_makam_secimi, sunulacak_kurum_adi, makam_adi_custom, harcama_birim_adi, il, ilce FROM TANIM_Kurum LIMIT 1",
        );
        return rows[0] ?? null;
    }

    async getLatestSnapshotJson(
        dosyaId: number,
        templateKey: string,
        scopeKey = "default",
    ): Promise<Record<string, unknown> | null> {
        if (dosyaId <= 0 || !templateKey) return null;
        const snapRows = await this.sqlExecutor.query<{ veri_json?: string | null }>(
            `SELECT veri_json
             FROM DATA_TeminBelgeSnapshot
             WHERE dosya_id = ?
               AND sablon_kodu = ?
               AND COALESCE(scope_key, 'default') = ?
               AND (is_deleted = 0 OR is_deleted IS NULL)
             ORDER BY id DESC
             LIMIT 1`,
            [dosyaId, templateKey, scopeKey],
        );
        const rawJson = snapRows[0]?.veri_json;
        if (!rawJson) return null;
        try {
            const parsed = JSON.parse(rawJson);
            return parsed && typeof parsed === "object"
                ? (parsed as Record<string, unknown>)
                : null;
        } catch {
            return null;
        }
    }

    async listCalendarDossiers(limitRaw?: number): Promise<Record<string, unknown>[]> {
        const rawLimit = Number(limitRaw ?? 500);
        const safeLimit = Number.isFinite(rawLimit)
            ? Math.max(1, Math.min(2000, Math.floor(rawLimit)))
            : 500;
        try {
            return await this.sqlExecutor.query<Record<string, unknown>>(
                "SELECT * FROM DATA_TeminDosyasi WHERE COALESCE(is_deleted, 0) = 0 ORDER BY id DESC LIMIT ?",
                [safeLimit],
            );
        } catch {
            return await this.sqlExecutor.query<Record<string, unknown>>(
                "SELECT * FROM DATA_TeminDosyasi ORDER BY id DESC LIMIT ?",
                [safeLimit],
            );
        }
    }
}
