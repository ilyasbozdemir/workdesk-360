import type { SqlExecutor, SqlStatement } from "@worksuite-360/core";
import type {
    CreatePoolFirmInput,
    DossierFirmRecord,
    IDossierFirmRepository,
    PoolFirmRecord,
    UpdateDossierFirmInput,
} from "../../../application/contracts/IDossierFirmRepository";

const DOSSIER_FIRM_SELECT = `
SELECT
  df.id as id,
  df.id as temin_firma_id,
  df.temin_dosya_id as temin_dosya_id,
  COALESCE(df.firma_id, f.id, 0) as firma_id,
  df.ilgili_kisi_id as ilgili_kisi_id,
  COALESCE(f.firma_tipi, 'TUZEL') as firma_tipi,
  COALESCE(NULLIF(df.unvan, ''), NULLIF(f.unvan, ''), 'İstekli Firma') as unvan,
  f.vergi_no as vergi_no,
  f.tc_kimlik_no as tc_kimlik_no,
  f.vergi_dairesi as vergi_dairesi,
  COALESCE(NULLIF(fk.ad_soyad, ''), NULLIF(df.ilgili_kisi, ''), NULLIF(f.ilgili_adi, '')) as ilgili_kisi,
  COALESCE(NULLIF(fk.ad_soyad, ''), NULLIF(df.ilgili_kisi, ''), NULLIF(f.ilgili_adi, '')) as yetkili_ad_soyad,
  COALESCE(NULLIF(df.telefon, ''), NULLIF(fk.telefon, ''), NULLIF(fk.cep_telefonu, ''), NULLIF(f.telefon, '')) as telefon,
  COALESCE(NULLIF(df.email, ''), NULLIF(fk.email, ''), NULLIF(f.email, '')) as email,
  COALESCE(NULLIF(df.email, ''), NULLIF(fk.email, ''), NULLIF(f.email, '')) as eposta,
  f.adres as adres,
  f.il as il,
  f.kara_liste as kara_liste,
  f.kara_liste_neden as kara_liste_neden,
  f.deneyim_skoru as deneyim_skoru,
  1 as davet_edildi_mi,
  COALESCE(NULLIF(df.teklif_durumu, ''), 'Davet Edildi') as teklif_durumu,
  df.teklif_toplami_kurus as teklif_toplami_kurus,
  CASE WHEN df.teklif_toplami_kurus IS NOT NULL THEN ROUND(df.teklif_toplami_kurus / 100.0, 2) ELSE NULL END as teklif_toplami,
  df.para_birimi as para_birimi,
  df.kur as kur,
  df.teklif_toplami_try_kurus as teklif_toplami_try_kurus,
  df.kdv_dahil_mi as kdv_dahil_mi,
  df.iskonto_orani as iskonto_orani,
  df.davet_tarihi as davet_tarihi,
  df.davet_yontemi as davet_yontemi,
  df.cevap_tarihi as cevap_tarihi,
  df.teklif_tarihi as teklif_tarihi,
  df.teklif_gecerlilik_tarihi as teklif_gecerlilik_tarihi,
  df.teklif_belgesi_yolu as teklif_belgesi_yolu,
  df.teslim_suresi as teslim_suresi,
  df.teknik_uygunluk as teknik_uygunluk,
  df.teknik_uygunluk_notu as teknik_uygunluk_notu,
  df.siralama as siralama,
  df.kazanma_nedeni as kazanma_nedeni,
  df.red_nedeni as red_nedeni,
  df.notlar as notlar,
  df.yasaklilik_durumu as yasaklilik_durumu,
  df.yasaklilik_sorgu_tarihi as yasaklilik_sorgu_tarihi,
  df.yasaklilik_sorgulayan_id as yasaklilik_sorgulayan_id,
  df.yasaklilik_kaynagi as yasaklilik_kaynagi,
  df.yasaklilik_belgesi as yasaklilik_belgesi,
  df.yasaklilik_belge_gecerlilik as yasaklilik_belge_gecerlilik,
  CASE WHEN df.teklif_durumu IN ('Teklif Verdi', 'Kazandı', 'Elendi') THEN 1 ELSE 0 END as teklif_verdi_mi,
  CASE WHEN df.teklif_durumu = 'Kazandı' THEN 1 ELSE 0 END as kazandi_mi,
  CASE WHEN df.teklif_durumu = 'Kazandı' THEN 1 ELSE 0 END as kazanan_mi,
  df.aktif_mi as aktif_mi,
  (
    SELECT COUNT(*)
    FROM DATA_TeminKalemTeklif tkt
    WHERE tkt.temin_dosya_id = df.temin_dosya_id
      AND tkt.temin_firma_id = df.id
      AND COALESCE(tkt.birim_fiyat, 0) > 0
  ) as offer_count
FROM DATA_TeminFirma df
LEFT JOIN TANIM_Firma f ON df.firma_id = f.id
LEFT JOIN TANIM_FirmaKisi fk ON df.ilgili_kisi_id = fk.id
`;

/**
 * `TANIM_Firma`, `DATA_TeminFirma` ve `DATA_TeminKalemTeklif` tabloları için
 * gerçek TEMİN 360 şemasıyla birebir uyumlu atomik SQLite repository.
 *
 * Tüm okumalar `SqlExecutor.query`, tüm yazmalar `SqlExecutor.transaction`
 * üzerinden yürür; böylece Electron Main sürecinde `sqlGuard`, `recordMutation`
 * ve `.temin` dosya kaydı otomatik olarak korunur.
 */
export class SqliteDossierFirmRepository implements IDossierFirmRepository {
    constructor(private readonly db: SqlExecutor) {}

    async listPoolFirms(): Promise<PoolFirmRecord[]> {
        const rows = await this.db.query<PoolFirmRecord>(
            `SELECT
               f.*,
               k.id AS birincil_kisi_id,
               k.ad_soyad AS birincil_kisi_adi,
               COALESCE(NULLIF(k.cep_telefonu, ''), k.telefon) AS birincil_kisi_telefon,
               k.email AS birincil_kisi_email
             FROM TANIM_Firma f
             LEFT JOIN TANIM_FirmaKisi k
               ON k.firma_id = f.id AND k.birincil_mi = 1 AND k.aktif_mi = 1
             WHERE COALESCE(f.aktif_mi, 1) = 1
             ORDER BY f.unvan ASC`,
        );
        const seen = new Set<number>();
        return rows.filter((row) => {
            if (seen.has(row.id)) return false;
            seen.add(row.id);
            return true;
        });
    }

    async listDossierFirms(dosyaId: number): Promise<DossierFirmRecord[]> {
        const rows = await this.db.query<DossierFirmRecord>(
            `${DOSSIER_FIRM_SELECT}
             WHERE df.temin_dosya_id = ? AND COALESCE(df.aktif_mi, 1) = 1
             ORDER BY df.id ASC`,
            [dosyaId],
        );
        const seen = new Set<number>();
        return rows.filter((row) => {
            if (seen.has(row.id)) return false;
            seen.add(row.id);
            return true;
        });
    }

    async findDossierFirmById(
        dosyaId: number,
        teminFirmaId: number,
    ): Promise<DossierFirmRecord | null> {
        const rows = await this.db.query<DossierFirmRecord>(
            `${DOSSIER_FIRM_SELECT}
             WHERE df.temin_dosya_id = ? AND df.id = ? AND COALESCE(df.aktif_mi, 1) = 1
             LIMIT 1`,
            [dosyaId, teminFirmaId],
        );
        return rows[0] ?? null;
    }

    async findPoolFirmById(firmaId: number): Promise<PoolFirmRecord | null> {
        const rows = await this.db.query<PoolFirmRecord>(
            `SELECT * FROM TANIM_Firma WHERE id = ? LIMIT 1`,
            [firmaId],
        );
        return rows[0] ?? null;
    }

    async findPoolFirmByTaxNoOrName(
        vergiNo?: string,
        unvan?: string,
    ): Promise<PoolFirmRecord | null> {
        const cleanTaxNo = vergiNo?.trim();
        if (cleanTaxNo) {
            const byTax = await this.db.query<PoolFirmRecord>(
                `SELECT * FROM TANIM_Firma WHERE TRIM(COALESCE(vergi_no, '')) = ? AND TRIM(COALESCE(vergi_no, '')) != '' LIMIT 1`,
                [cleanTaxNo],
            );
            if (byTax[0]) return byTax[0];
        }

        const cleanName = unvan?.trim();
        if (cleanName) {
            const byName = await this.db.query<PoolFirmRecord>(
                `SELECT * FROM TANIM_Firma WHERE LOWER(TRIM(unvan)) = LOWER(TRIM(?)) LIMIT 1`,
                [cleanName],
            );
            if (byName[0]) return byName[0];
        }

        return null;
    }

    async createPoolFirm(input: CreatePoolFirmInput): Promise<PoolFirmRecord> {
        const [maxRow] = await this.db.query<{ max_id: number }>(
            `SELECT COALESCE(MAX(id), 0) as max_id FROM TANIM_Firma`,
        );
        const nextNum = Number(maxRow?.max_id ?? 0) + 1;
        const firmaKodu = String(nextNum).padStart(4, "0");

        const cleanUnvan = input.unvan.trim();
        const cleanVergiNo = input.vergi_no?.trim() || null;
        const cleanTckn = input.tc_kimlik_no?.trim() || null;
        const firmaTipi =
            input.firma_tipi === "GERCEK" || input.firma_tipi === "TUZEL"
                ? input.firma_tipi
                : cleanTckn && !cleanVergiNo
                  ? "GERCEK"
                  : "TUZEL";
        const cleanVergiDairesi = input.vergi_dairesi?.trim() || null;
        const cleanIlgili = input.ilgili_adi?.trim() || null;
        const cleanTelefon = input.telefon?.trim() || null;
        const cleanEmail = input.email?.trim() || null;
        const cleanAdres = input.adres?.trim() || null;
        const cleanSehir = input.sehir?.trim() || null;

        await this.db.transaction([
            {
                sql: `INSERT INTO TANIM_Firma (
                        firma_kodu, firma_tipi, unvan, vergi_no, tc_kimlik_no, vergi_dairesi, ilgili_adi, telefon, email, adres, il, aktif_mi
                      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
                params: [
                    firmaKodu,
                    firmaTipi,
                    cleanUnvan,
                    cleanVergiNo,
                    cleanTckn,
                    cleanVergiDairesi,
                    cleanIlgili,
                    cleanTelefon,
                    cleanEmail,
                    cleanAdres,
                    cleanSehir,
                ],
            },
        ]);

        const rows = await this.db.query<PoolFirmRecord>(
            `SELECT * FROM TANIM_Firma WHERE firma_kodu = ? AND unvan = ? ORDER BY id DESC LIMIT 1`,
            [firmaKodu, cleanUnvan],
        );

        if (!rows[0]) {
            throw new Error(`Yeni firma havuza kaydedildikten sonra okunamadı: ${cleanUnvan}`);
        }

        if (cleanIlgili) {
            await this.db.transaction([
                {
                    sql: `INSERT OR IGNORE INTO TANIM_FirmaKisi (
                            firma_id, ad_soyad, kisi_rolu, birincil_mi, telefon, email, aktif_mi
                          ) VALUES (?, ?, 'Yetkili', 1, ?, ?, 1)`,
                    params: [rows[0].id, cleanIlgili, cleanTelefon, cleanEmail],
                },
            ]);
        }

        return rows[0];
    }

    async linkPoolFirmsToDossier(
        dosyaId: number,
        poolFirms: PoolFirmRecord[],
    ): Promise<DossierFirmRecord[]> {
        if (poolFirms.length === 0) return [];

        const existingBefore = await this.listDossierFirms(dosyaId);
        const existingIds = new Set(existingBefore.map((f) => f.id));

        const statements: SqlStatement[] = [];
        for (const pf of poolFirms) {
            const [primaryContact] = await this.db.query<{
                id: number;
                ad_soyad: string;
                telefon: string | null;
                cep_telefonu: string | null;
                email: string | null;
            }>(
                `SELECT id, ad_soyad, telefon, cep_telefonu, email
                 FROM TANIM_FirmaKisi
                 WHERE firma_id = ? AND birincil_mi = 1 AND aktif_mi = 1
                 LIMIT 1`,
                [pf.id],
            );

            statements.push({
                sql: `INSERT INTO DATA_TeminFirma (
                        temin_dosya_id, firma_id, ilgili_kisi_id, unvan, ilgili_kisi, telefon, email,
                        teklif_durumu, aktif_mi
                      ) VALUES (?, ?, ?, ?, ?, ?, ?, 'Davet Edildi', 1)`,
                params: [
                    dosyaId,
                    pf.id,
                    primaryContact?.id ?? null,
                    pf.unvan?.trim() || "İstekli Firma",
                    primaryContact?.ad_soyad || pf.ilgili_adi?.trim() || null,
                    primaryContact?.cep_telefonu || primaryContact?.telefon || pf.telefon?.trim() || null,
                    primaryContact?.email || pf.email?.trim() || null,
                ],
            });
        }

        await this.db.transaction(statements);

        const after = await this.listDossierFirms(dosyaId);
        return after.filter((f) => !existingIds.has(f.id));
    }

    async updateDossierFirm(
        dosyaId: number,
        teminFirmaId: number,
        patch: UpdateDossierFirmInput,
    ): Promise<DossierFirmRecord | null> {
        const setClauses: string[] = [];
        const params: unknown[] = [];

        const pushField = (col: string, val: unknown) => {
            setClauses.push(`${col} = ?`);
            params.push(val);
        };

        if (patch.unvan !== undefined) pushField("unvan", patch.unvan.trim());
        if (patch.ilgili_kisi_id !== undefined) pushField("ilgili_kisi_id", patch.ilgili_kisi_id);
        if (patch.ilgili_kisi !== undefined) pushField("ilgili_kisi", patch.ilgili_kisi);
        if (patch.telefon !== undefined) pushField("telefon", patch.telefon);
        if (patch.email !== undefined) pushField("email", patch.email);
        if (patch.teklif_durumu !== undefined) pushField("teklif_durumu", patch.teklif_durumu);
        if (patch.teklif_toplami_kurus !== undefined) {
            pushField("teklif_toplami_kurus", patch.teklif_toplami_kurus);
        } else if (patch.teklif_toplami !== undefined) {
            const kurus =
                patch.teklif_toplami === null
                    ? null
                    : Math.round(Number(patch.teklif_toplami) * 100);
            pushField("teklif_toplami_kurus", kurus);
        }
        if (patch.para_birimi !== undefined) pushField("para_birimi", patch.para_birimi);
        if (patch.kur !== undefined) pushField("kur", patch.kur);
        if (patch.teklif_toplami_try_kurus !== undefined) {
            pushField("teklif_toplami_try_kurus", patch.teklif_toplami_try_kurus);
        }
        if (patch.kdv_dahil_mi !== undefined) pushField("kdv_dahil_mi", patch.kdv_dahil_mi);
        if (patch.iskonto_orani !== undefined) pushField("iskonto_orani", patch.iskonto_orani);
        if (patch.davet_tarihi !== undefined) pushField("davet_tarihi", patch.davet_tarihi);
        if (patch.davet_yontemi !== undefined) pushField("davet_yontemi", patch.davet_yontemi);
        if (patch.cevap_tarihi !== undefined) pushField("cevap_tarihi", patch.cevap_tarihi);
        if (patch.teklif_tarihi !== undefined) pushField("teklif_tarihi", patch.teklif_tarihi);
        if (patch.teklif_gecerlilik_tarihi !== undefined) {
            pushField("teklif_gecerlilik_tarihi", patch.teklif_gecerlilik_tarihi);
        }
        if (patch.teklif_belgesi_yolu !== undefined) {
            pushField("teklif_belgesi_yolu", patch.teklif_belgesi_yolu);
        }
        if (patch.teslim_suresi !== undefined) pushField("teslim_suresi", patch.teslim_suresi);
        if (patch.teknik_uygunluk !== undefined) pushField("teknik_uygunluk", patch.teknik_uygunluk);
        if (patch.teknik_uygunluk_notu !== undefined) {
            pushField("teknik_uygunluk_notu", patch.teknik_uygunluk_notu);
        }
        if (patch.siralama !== undefined) pushField("siralama", patch.siralama);
        if (patch.kazanma_nedeni !== undefined) pushField("kazanma_nedeni", patch.kazanma_nedeni);
        if (patch.red_nedeni !== undefined) pushField("red_nedeni", patch.red_nedeni);
        if (patch.notlar !== undefined) pushField("notlar", patch.notlar);
        if (patch.yasaklilik_durumu !== undefined) {
            pushField("yasaklilik_durumu", patch.yasaklilik_durumu);
        }
        if (patch.yasaklilik_sorgu_tarihi !== undefined) {
            pushField("yasaklilik_sorgu_tarihi", patch.yasaklilik_sorgu_tarihi);
        }
        if (patch.yasaklilik_sorgulayan_id !== undefined) {
            pushField("yasaklilik_sorgulayan_id", patch.yasaklilik_sorgulayan_id);
        }
        if (patch.yasaklilik_kaynagi !== undefined) {
            pushField("yasaklilik_kaynagi", patch.yasaklilik_kaynagi);
        }
        if (patch.yasaklilik_belgesi !== undefined) {
            pushField("yasaklilik_belgesi", patch.yasaklilik_belgesi);
        }
        if (patch.yasaklilik_belge_gecerlilik !== undefined) {
            pushField("yasaklilik_belge_gecerlilik", patch.yasaklilik_belge_gecerlilik);
        }

        if (setClauses.length > 0) {
            const statements: SqlStatement[] = [];
            // Tek kazanan kuralı: Kazandı yapılırken aynı dosyadaki önceki kazananı atomik olarak Elendi yap
            if (patch.teklif_durumu === "Kazandı") {
                statements.push({
                    sql: `UPDATE DATA_TeminFirma
                          SET teklif_durumu = 'Elendi'
                          WHERE temin_dosya_id = ? AND id != ? AND teklif_durumu = 'Kazandı' AND aktif_mi = 1`,
                    params: [dosyaId, teminFirmaId],
                });
            }
            params.push(teminFirmaId, dosyaId);
            statements.push({
                sql: `UPDATE DATA_TeminFirma SET ${setClauses.join(", ")} WHERE id = ? AND temin_dosya_id = ?`,
                params,
            });
            await this.db.transaction(statements);
        }

        return this.findDossierFirmById(dosyaId, teminFirmaId);
    }

    async removeDossierFirm(
        dosyaId: number,
        teminFirmaId: number,
    ): Promise<{
        removedFirmaId: number | null;
        deletedOfferCount: number;
        winnerCleared: boolean;
    }> {
        const target = await this.findDossierFirmById(dosyaId, teminFirmaId);
        if (!target) {
            return {
                removedFirmaId: null,
                deletedOfferCount: 0,
                winnerCleared: false,
            };
        }

        const [offerCountRow] = await this.db.query<{ cnt: number }>(
            `SELECT COUNT(*) as cnt FROM DATA_TeminKalemTeklif WHERE temin_firma_id = ? AND temin_dosya_id = ?`,
            [teminFirmaId, dosyaId],
        );
        const deletedOfferCount = Number(offerCountRow?.cnt ?? 0);

        const [dosyaRow] = await this.db.query<{ firma_id: number | null }>(
            `SELECT firma_id FROM DATA_TeminDosyasi WHERE id = ? LIMIT 1`,
            [dosyaId],
        );
        const currentWinner = dosyaRow?.firma_id ?? null;
        const winnerMatchesRemoved =
            currentWinner !== null &&
            (currentWinner === teminFirmaId ||
                (target.firma_id > 0 && currentWinner === target.firma_id));

        const statements: SqlStatement[] = [
            {
                sql: `DELETE FROM DATA_TeminKalemTeklif WHERE temin_firma_id = ? AND temin_dosya_id = ?`,
                params: [teminFirmaId, dosyaId],
            },
            {
                sql: `DELETE FROM DATA_TeminFirma WHERE id = ? AND temin_dosya_id = ?`,
                params: [teminFirmaId, dosyaId],
            },
        ];

        if (winnerMatchesRemoved) {
            statements.push({
                sql: `UPDATE DATA_TeminDosyasi SET firma_id = NULL WHERE id = ?`,
                params: [dosyaId],
            });
        }

        await this.db.transaction(statements);

        return {
            removedFirmaId: target.firma_id || null,
            deletedOfferCount,
            winnerCleared: winnerMatchesRemoved,
        };
    }
}
