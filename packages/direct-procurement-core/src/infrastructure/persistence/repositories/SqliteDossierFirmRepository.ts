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
  COALESCE(NULLIF(df.unvan, ''), NULLIF(f.unvan, ''), 'İstekli Firma') as unvan,
  COALESCE(NULLIF(df.vergi_no, ''), NULLIF(f.vergi_no, '')) as vergi_no,
  f.vergi_dairesi as vergi_dairesi,
  COALESCE(NULLIF(df.ilgili_kisi, ''), NULLIF(f.ilgili_adi, '')) as ilgili_kisi,
  COALESCE(NULLIF(df.ilgili_kisi, ''), NULLIF(f.ilgili_adi, '')) as yetkili_ad_soyad,
  COALESCE(NULLIF(df.telefon, ''), NULLIF(f.telefon, '')) as telefon,
  COALESCE(NULLIF(df.email, ''), NULLIF(f.email, '')) as email,
  COALESCE(NULLIF(df.email, ''), NULLIF(f.email, '')) as eposta,
  f.adres as adres,
  f.il as il,
  f.kara_liste as kara_liste,
  f.kara_liste_neden as kara_liste_neden,
  f.deneyim_skoru as deneyim_skoru,
  df.davet_edildi_mi as davet_edildi_mi,
  COALESCE(NULLIF(df.teklif_durumu, ''), 'Davet Edildi') as teklif_durumu,
  df.teklif_toplami as teklif_toplami,
  df.para_birimi as para_birimi,
  df.yasaklilik_durumu as yasaklilik_durumu,
  df.yasaklilik_belgesi as yasaklilik_belgesi,
  df.kazandi_mi as kazandi_mi,
  df.kazanan_mi as kazanan_mi,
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
            `SELECT * FROM TANIM_Firma WHERE COALESCE(aktif_mi, 1) = 1 ORDER BY unvan ASC`,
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
        const cleanVergiNo = input.vergi_no?.trim() ?? "";
        const cleanVergiDairesi = input.vergi_dairesi?.trim() ?? "";
        const cleanIlgili = input.ilgili_adi?.trim() ?? "";
        const cleanTelefon = input.telefon?.trim() ?? "";
        const cleanEmail = input.email?.trim() ?? "";
        const cleanAdres = input.adres?.trim() ?? "";
        const cleanSehir = input.sehir?.trim() ?? "";

        await this.db.transaction([
            {
                sql: `INSERT INTO TANIM_Firma (
                        firma_kodu, unvan, vergi_no, vergi_dairesi, ilgili_adi, telefon, email, adres, il, aktif_mi
                      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
                params: [
                    firmaKodu,
                    cleanUnvan,
                    cleanVergiNo,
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
        return rows[0];
    }

    async linkPoolFirmsToDossier(
        dosyaId: number,
        poolFirms: PoolFirmRecord[],
    ): Promise<DossierFirmRecord[]> {
        if (poolFirms.length === 0) return [];

        const existingBefore = await this.listDossierFirms(dosyaId);
        const existingIds = new Set(existingBefore.map((f) => f.id));

        const statements: SqlStatement[] = poolFirms.map((pf) => ({
            sql: `INSERT INTO DATA_TeminFirma (
                    temin_dosya_id, firma_id, unvan, vergi_no, ilgili_kisi, telefon, email,
                    davet_edildi_mi, teklif_durumu, aktif_mi
                  ) VALUES (?, ?, ?, ?, ?, ?, ?, 1, 'Davet Edildi', 1)`,
            params: [
                dosyaId,
                pf.id,
                pf.unvan?.trim() || "İstekli Firma",
                pf.vergi_no?.trim() || "",
                pf.ilgili_adi?.trim() || "",
                pf.telefon?.trim() || "",
                pf.email?.trim() || "",
            ],
        }));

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

        if (patch.unvan !== undefined) {
            setClauses.push("unvan = ?");
            params.push(patch.unvan.trim());
        }
        if (patch.vergi_no !== undefined) {
            setClauses.push("vergi_no = ?");
            params.push(patch.vergi_no);
        }
        if (patch.ilgili_kisi !== undefined) {
            setClauses.push("ilgili_kisi = ?");
            params.push(patch.ilgili_kisi);
        }
        if (patch.telefon !== undefined) {
            setClauses.push("telefon = ?");
            params.push(patch.telefon);
        }
        if (patch.email !== undefined) {
            setClauses.push("email = ?");
            params.push(patch.email);
        }
        if (patch.teklif_durumu !== undefined) {
            setClauses.push("teklif_durumu = ?");
            params.push(patch.teklif_durumu);
        }
        if (patch.yasaklilik_durumu !== undefined) {
            setClauses.push("yasaklilik_durumu = ?");
            params.push(patch.yasaklilik_durumu);
        }
        if (patch.yasaklilik_belgesi !== undefined) {
            setClauses.push("yasaklilik_belgesi = ?");
            params.push(patch.yasaklilik_belgesi);
        }

        if (setClauses.length > 0) {
            params.push(teminFirmaId, dosyaId);
            await this.db.transaction([
                {
                    sql: `UPDATE DATA_TeminFirma SET ${setClauses.join(", ")} WHERE id = ? AND temin_dosya_id = ?`,
                    params,
                },
            ]);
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
