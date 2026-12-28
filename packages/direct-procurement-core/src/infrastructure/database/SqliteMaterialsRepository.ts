import type { SqlExecutor } from "@worksuite-360/core";
import type {
    MalzemeDossierCompanionRowDto,
    MalzemeDossierLinkFilterDto,
    MalzemeDossierSearchRowDto,
    MalzemeDossierUsageRowDto,
    MalzemeKalemDto,
    MalzemeLinkedDossierRowDto,
} from "../../dependency-injection/IpcProcurementBridge";

function buildDossierLinkWhere(item: MalzemeDossierLinkFilterDto): {
    conditions: string[];
    params: unknown[];
} {
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (item.barkod_id && item.barkod_id.trim()) {
        conditions.push("TRIM(k.barkod_id) = TRIM(?)");
        params.push(item.barkod_id);
    }
    if (item.kalem_adi && item.kalem_adi.trim()) {
        conditions.push("LOWER(TRIM(k.kalem_adi)) = LOWER(TRIM(?))");
        params.push(item.kalem_adi);
    }
    if (item.tasinir_kodu && item.tasinir_kodu.trim()) {
        conditions.push("(k.tasinir_kodu IS NOT NULL AND TRIM(k.tasinir_kodu) = TRIM(?))");
        params.push(item.tasinir_kodu);
    }
    if (item.poz_no && item.poz_no.trim()) {
        conditions.push("(k.poz_no IS NOT NULL AND TRIM(k.poz_no) = TRIM(?))");
        params.push(item.poz_no);
    }

    return { conditions, params };
}

function buildKalemParams(kalem: Partial<MalzemeKalemDto>): unknown[] {
    return [
        kalem.barkod_id,
        kalem.tasinir_kodu || null,
        kalem.okas_kodu || null,
        kalem.kalem_adi,
        kalem.tipi || "Mal",
        kalem.birim || "Adet",
        kalem.kategori || null,
        kalem.ozelligi || null,
        kalem.kdv_orani !== undefined ? kalem.kdv_orani : 20,
        kalem.mensei || null,
        kalem.is_personel ? 1 : 0,
        kalem.personel_asgari_fark_oran || 0,
        kalem.poz_no || null,
        kalem.poz_yili || null,
        kalem.poz_tanimi || null,
        kalem.poz_grubu_ref_id || null,
        kalem.olcu_birimi || null,
        kalem.yapi_sinifi || null,
        kalem.hizmet_kodu || null,
        kalem.hizmet_sinifi || null,
        kalem.sure || null,
        kalem.personel_sayisi || null,
        kalem.meslek_kodu || null,
        kalem.fiyat_donemi || null,
        kalem.gorsel_url || null,
        kalem.gorseller || null,
        kalem.aktif_mi !== undefined ? kalem.aktif_mi : 1,
        kalem.notlar || null,
    ];
}

/**
 * SqliteMaterialsRepository
 *
 * `TANIM_Kalem` ve dosya kullanım ilişkileri için tek kaynak SQLite veri erişim katmanı.
 */
export class SqliteMaterialsRepository {
    constructor(private readonly sqlExecutor: SqlExecutor) {}

    async list(): Promise<MalzemeKalemDto[]> {
        return await this.sqlExecutor.query<MalzemeKalemDto>(
            "SELECT * FROM TANIM_Kalem ORDER BY id DESC",
        );
    }

    async getById(id?: number): Promise<MalzemeKalemDto | null> {
        const parsedId = Number(id);
        if (!Number.isFinite(parsedId) || parsedId <= 0) return null;
        const rows = await this.sqlExecutor.query<MalzemeKalemDto>(
            "SELECT * FROM TANIM_Kalem WHERE id = ?",
            [parsedId],
        );
        return rows[0] ?? null;
    }

    async listPozlar(): Promise<MalzemeKalemDto[]> {
        return await this.sqlExecutor.query<MalzemeKalemDto>(
            `SELECT * FROM TANIM_Kalem
             WHERE tipi = 'Yapım'
                OR (poz_no IS NOT NULL AND poz_no != '')
             ORDER BY id DESC`,
        );
    }

    async listLinkedDossierRows(): Promise<MalzemeLinkedDossierRowDto[]> {
        return await this.sqlExecutor.query<MalzemeLinkedDossierRowDto>(
            `SELECT DISTINCT
               k.temin_dosya_id,
               k.barkod_id,
               LOWER(TRIM(k.kalem_adi)) as norm_name,
               TRIM(k.tasinir_kodu) as tasinir_kodu,
               TRIM(k.poz_no) as poz_no
             FROM DATA_TeminKalem k
             INNER JOIN DATA_TeminDosyasi d ON d.id = k.temin_dosya_id
             WHERE COALESCE(d.is_deleted, 0) = 0`,
        );
    }

    async countDossierLinks(filter?: MalzemeDossierLinkFilterDto): Promise<{ count: number }> {
        const { conditions, params } = buildDossierLinkWhere(filter ?? {});
        if (conditions.length === 0) return { count: 0 };
        const rows = await this.sqlExecutor.query<{ sayi: number }>(
            `SELECT COUNT(DISTINCT k.temin_dosya_id) as sayi
             FROM DATA_TeminKalem k
             INNER JOIN DATA_TeminDosyasi d ON d.id = k.temin_dosya_id
             WHERE COALESCE(d.is_deleted, 0) = 0
               AND (${conditions.join(" OR ")})`,
            params,
        );
        return { count: rows[0]?.sayi ? Number(rows[0].sayi) : 0 };
    }

    async checkName(excludeId?: number): Promise<Array<{ id: number; kalem_adi: string }>> {
        const parsed = Number(excludeId ?? 0);
        return await this.sqlExecutor.query<{ id: number; kalem_adi: string }>(
            "SELECT id, kalem_adi FROM TANIM_Kalem WHERE id != ?",
            [Number.isFinite(parsed) ? parsed : 0],
        );
    }

    async checkBarkod(barkodId?: string, excludeId?: number): Promise<{ exists: boolean }> {
        const trimmed = String(barkodId ?? "").trim();
        if (!trimmed) return { exists: false };
        const parsed = Number(excludeId ?? 0);
        const rows = await this.sqlExecutor.query<{ id: number }>(
            "SELECT id FROM TANIM_Kalem WHERE barkod_id = ? AND id != ?",
            [trimmed, Number.isFinite(parsed) ? parsed : 0],
        );
        return { exists: rows.length > 0 };
    }

    async add(kalem?: Partial<MalzemeKalemDto>): Promise<{ changes: number }> {
        const sql = `INSERT INTO TANIM_Kalem (
          barkod_id, tasinir_kodu, okas_kodu, kalem_adi, tipi, birim, kategori, ozelligi,
          kdv_orani, mensei, is_personel, personel_asgari_fark_oran,
          poz_no, poz_yili, poz_tanimi, poz_grubu_ref_id, olcu_birimi, yapi_sinifi,
          hizmet_kodu, hizmet_sinifi, sure, personel_sayisi, meslek_kodu, fiyat_donemi,
          gorsel_url, gorseller, aktif_mi, notlar
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;
        await this.sqlExecutor.transaction([{ sql, params: buildKalemParams(kalem ?? {}) }]);
        return { changes: 1 };
    }

    async update(kalem: Partial<MalzemeKalemDto> & { id: number }): Promise<{ changes: number }> {
        const id = Number(kalem?.id);
        if (!Number.isFinite(id) || id <= 0) {
            throw new Error("Geçersiz malzeme ID.");
        }
        const sql = `UPDATE TANIM_Kalem SET
          barkod_id = ?, tasinir_kodu = ?, okas_kodu = ?, kalem_adi = ?, tipi = ?, birim = ?, kategori = ?, ozelligi = ?,
          kdv_orani = ?, mensei = ?, is_personel = ?, personel_asgari_fark_oran = ?,
          poz_no = ?, poz_yili = ?, poz_tanimi = ?, poz_grubu_ref_id = ?, olcu_birimi = ?, yapi_sinifi = ?,
          hizmet_kodu = ?, hizmet_sinifi = ?, sure = ?, personel_sayisi = ?, meslek_kodu = ?, fiyat_donemi = ?,
          gorsel_url = ?, gorseller = ?, aktif_mi = ?, notlar = ?
        WHERE id = ?`;
        await this.sqlExecutor.transaction([{ sql, params: [...buildKalemParams(kalem), id] }]);
        return { changes: 1 };
    }

    async delete(id?: number): Promise<{ deleted: boolean }> {
        const parsedId = Number(id);
        if (!Number.isFinite(parsedId) || parsedId <= 0) {
            throw new Error("Geçersiz malzeme ID.");
        }
        const rows = await this.sqlExecutor.query<{
            barkod_id?: string | null;
            kalem_adi?: string | null;
            tasinir_kodu?: string | null;
            poz_no?: string | null;
        }>("SELECT barkod_id, kalem_adi, tasinir_kodu, poz_no FROM TANIM_Kalem WHERE id = ? LIMIT 1", [
            parsedId,
        ]);
        const row = rows[0] ?? null;
        if (row) {
            const { count: linkedCount } = await this.countDossierLinks(row);
            if (linkedCount > 0) {
                throw new Error(
                    `"${row.kalem_adi}" kaydı ${linkedCount} doğrudan temin dosyasıyla ilişkili olduğu için silinemez.`,
                );
            }
        }
        await this.sqlExecutor.transaction([
            { sql: "DELETE FROM TANIM_Kalem WHERE id = ?", params: [parsedId] },
        ]);
        return { deleted: true };
    }

    async searchInDossiers(query?: string): Promise<MalzemeDossierSearchRowDto[]> {
        const q = String(query ?? "").trim();
        if (q.length < 2) return [];
        return await this.sqlExecutor.query<MalzemeDossierSearchRowDto>(
            `SELECT
               d.id as dosya_id,
               d.temin_no,
               d.konu as dosya_konu,
               COALESCE(NULLIF(d.harcama_birimi, ''), NULLIF(b.ad, ''), 'Harcama Birimi') as harcama_birimi,
               d.temin_tarihi,
               d.dosya_acilis_tarihi,
               d.tur,
               d.status,
               tk.id as temin_kalem_id,
               tk.kalem_adi,
               tk.miktar,
               tk.birim,
               tk.tasinir_kodu,
               tk.poz_no,
               tk.aciklama,
               COALESCE(NULLIF(f.unvan, ''), NULLIF(df.unvan, '')) as kazanan_firma_unvan,
               (
                 SELECT tkt.birim_fiyat
                 FROM DATA_TeminKalemTeklif tkt
                 WHERE tkt.temin_kalem_id = tk.id AND tkt.birim_fiyat > 0
                 ORDER BY tkt.birim_fiyat ASC
                 LIMIT 1
               ) as birim_fiyat
             FROM DATA_TeminKalem tk
             INNER JOIN DATA_TeminDosyasi d ON (tk.temin_dosya_id = d.id OR tk.dosya_id = d.id)
             LEFT JOIN TANIM_Birim b ON d.birim_id = b.id
             LEFT JOIN TANIM_Firma f ON d.firma_id = f.id
             LEFT JOIN DATA_TeminFirma df ON (df.temin_dosya_id = d.id AND (df.firma_id = d.firma_id OR df.id = d.firma_id))
             WHERE (
               LOWER(tk.kalem_adi) LIKE LOWER(?)
               OR (tk.tasinir_kodu IS NOT NULL AND tk.tasinir_kodu LIKE ?)
               OR (tk.poz_no IS NOT NULL AND tk.poz_no LIKE ?)
               OR (tk.aciklama IS NOT NULL AND LOWER(tk.aciklama) LIKE LOWER(?))
               OR (LOWER(d.konu) LIKE LOWER(?))
             )
             ORDER BY COALESCE(d.temin_tarihi, d.dosya_acilis_tarihi, d.created_at) DESC
             LIMIT 60`,
            [`%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`],
        );
    }

    async listDossierUsages(payload?: {
        kalemAdi?: string;
        tasinirKodu?: string;
        pozNo?: string;
    }): Promise<MalzemeDossierUsageRowDto[]> {
        const kalemAdi = String(payload?.kalemAdi ?? "").trim();
        const tasinirKodu = String(payload?.tasinirKodu ?? "").trim();
        const pozNo = String(payload?.pozNo ?? "").trim();
        if (!kalemAdi && !tasinirKodu && !pozNo) return [];
        return await this.sqlExecutor.query<MalzemeDossierUsageRowDto>(
            `SELECT
               d.id as dosya_id,
               d.temin_no,
               d.konu,
               COALESCE(NULLIF(d.harcama_birimi, ''), NULLIF(b.ad, ''), 'Harcama Birimi') as harcama_birimi,
               d.temin_tarihi,
               d.dosya_acilis_tarihi,
               d.tur,
               d.status,
               d.ihale_sekli,
               d.firma_id as kazanan_firma_id,
               tk.id as temin_kalem_id,
               tk.kalem_adi as dosya_kalem_adi,
               tk.miktar,
               tk.birim,
               tk.kdv_orani,
               tk.aciklama,
               COALESCE(NULLIF(f.unvan, ''), NULLIF(df.unvan, '')) as kazanan_firma_unvan,
               (
                 SELECT tkt.birim_fiyat
                 FROM DATA_TeminKalemTeklif tkt
                 WHERE tkt.temin_kalem_id = tk.id AND tkt.birim_fiyat > 0
                 ORDER BY tkt.birim_fiyat ASC
                 LIMIT 1
               ) as birim_fiyat
             FROM DATA_TeminKalem tk
             INNER JOIN DATA_TeminDosyasi d ON (tk.temin_dosya_id = d.id OR tk.dosya_id = d.id)
             LEFT JOIN TANIM_Birim b ON d.birim_id = b.id
             LEFT JOIN TANIM_Firma f ON d.firma_id = f.id
             LEFT JOIN DATA_TeminFirma df ON (df.temin_dosya_id = d.id AND (df.firma_id = d.firma_id OR df.id = d.firma_id))
             WHERE (
               (NULLIF(?, '') IS NOT NULL AND LOWER(TRIM(tk.kalem_adi)) = LOWER(TRIM(?)))
               OR (NULLIF(?, '') IS NOT NULL AND tk.tasinir_kodu = ?)
               OR (NULLIF(?, '') IS NOT NULL AND tk.poz_no = ?)
             )
             ORDER BY COALESCE(d.temin_tarihi, d.dosya_acilis_tarihi, d.created_at) DESC`,
            [kalemAdi, kalemAdi, tasinirKodu, tasinirKodu, pozNo, pozNo],
        );
    }

    async listDossierCompanions(dosyaIds?: number[]): Promise<MalzemeDossierCompanionRowDto[]> {
        const ids = Array.isArray(dosyaIds)
            ? dosyaIds.map((id) => Number(id)).filter((id) => Number.isFinite(id) && id > 0)
            : [];
        if (ids.length === 0) return [];
        const placeholders = ids.map(() => "?").join(", ");
        return await this.sqlExecutor.query<MalzemeDossierCompanionRowDto>(
            `SELECT
               COALESCE(tk.temin_dosya_id, tk.dosya_id) as dosya_id,
               tk.id as temin_kalem_id,
               tk.kalem_adi,
               tk.aciklama,
               tk.miktar,
               tk.birim,
               tk.tasinir_kodu,
               tk.poz_no,
               tk.tipi,
               (
                 SELECT tkt.birim_fiyat
                 FROM DATA_TeminKalemTeklif tkt
                 WHERE tkt.temin_kalem_id = tk.id AND tkt.birim_fiyat > 0
                 ORDER BY tkt.birim_fiyat ASC
                 LIMIT 1
               ) as birim_fiyat
             FROM DATA_TeminKalem tk
             WHERE COALESCE(tk.temin_dosya_id, tk.dosya_id) IN (${placeholders})
             ORDER BY COALESCE(tk.sira_no, tk.id) ASC`,
            ids,
        );
    }
}
