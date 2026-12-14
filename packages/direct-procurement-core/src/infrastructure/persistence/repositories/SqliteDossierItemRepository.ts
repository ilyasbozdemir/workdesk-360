import type { SqlExecutor, SqlStatement } from "@worksuite-360/core";
import type {
  BatchInsertCommonData,
  BatchInsertDossierRow,
  DossierItemBundle,
  IDossierItemRepository,
  InsertDossierItemInput,
  UpdateDossierItemInput,
} from "../../../application/contracts/IDossierItemRepository";

/**
 * Doğrudan temin dosyası ihtiyaç kalemleri, ölçü birimleri ve
 * genel kütüphane (`TANIM_Kalem`) senkronizasyonunu yürüten SQLite repository sınıfı.
 */
export class SqliteDossierItemRepository implements IDossierItemRepository {
  constructor(private readonly db: SqlExecutor) {}

  async fetchBundle(dosyaId: number): Promise<DossierItemBundle> {
    const [items, units, libraryItems, snapRows, quoteRows] = await Promise.all([
      this.db.query<any>(
        `SELECT * FROM DATA_TeminKalem
         WHERE temin_dosya_id = ?
         ORDER BY COALESCE(sira_no, id) ASC, id ASC`,
        [dosyaId],
      ),
      this.db.query<{ ad: string }>(
        `SELECT ad FROM TANIM_OlcuBirimi WHERE aktif_mi = 1 ORDER BY ad ASC`,
      ),
      this.db.query<any>(
        `SELECT * FROM TANIM_Kalem WHERE aktif_mi = 1 ORDER BY kalem_adi ASC`,
      ),
      this.db.query<any>(
        `SELECT
           s.sablon_kodu,
           s.updated_at,
           s.created_at,
           t.ad AS sablon_adi,
           t.dosya_adi AS sablon_dosya_adi
         FROM DATA_TeminBelgeSnapshot s
         LEFT JOIN TANIM_Sablon t ON s.sablon_id = t.id
         WHERE s.dosya_id = ? AND (s.is_deleted = 0 OR s.is_deleted IS NULL)
         ORDER BY s.updated_at DESC, s.id DESC`,
        [dosyaId],
      ),
      this.db.query<{ cnt: number }>(
        `SELECT COUNT(*) as cnt
         FROM DATA_TeminKalemTeklif
         WHERE temin_dosya_id = ? AND COALESCE(birim_fiyat, 0) > 0`,
        [dosyaId],
      ),
    ]);

    return {
      items,
      units,
      libraryItems,
      snapRows,
      quoteCount: Number(quoteRows?.[0]?.cnt || 0),
    };
  }

  async insertItem(input: InsertDossierItemInput): Promise<boolean> {
    const statements: SqlStatement[] = [];

    if (input.autoAddToLibrary) {
      const existing = await this.db.query<{ id: number }>(
        `SELECT id FROM TANIM_Kalem WHERE kalem_adi = ? LIMIT 1`,
        [input.kalemAdi],
      );
      if (existing.length === 0) {
        statements.push({
          sql: `INSERT INTO TANIM_Kalem
                (kalem_adi, tipi, birim, kdv_orani, tasinir_kodu, okas_kodu, aktif_mi, barkod_id)
                VALUES (?, ?, ?, ?, ?, ?, 1, ?)`,
          params: [
            input.kalemAdi,
            input.tipi,
            input.birim,
            input.kdvOrani,
            input.tasinirKodu || null,
            input.okasKodu || null,
            Date.now().toString(),
          ],
        });
      }
    }

    statements.push({
      sql: `INSERT INTO DATA_TeminKalem
            (temin_dosya_id, tasinir_kodu, okas_kodu, kalem_adi, tipi, birim, miktar, kdv_orani, aciklama)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      params: [
        input.dosyaId,
        input.tasinirKodu || null,
        input.okasKodu || null,
        input.kalemAdi,
        input.tipi,
        input.birim,
        input.miktar,
        input.kdvOrani,
        input.aciklama || null,
      ],
    });

    await this.db.transaction(statements);
    return true;
  }

  async updateItem(
    dosyaId: number,
    itemId: number,
    patch: UpdateDossierItemInput,
  ): Promise<boolean> {
    const sets: string[] = [];
    const params: unknown[] = [];

    if (patch.kalem_adi !== undefined) {
      sets.push("kalem_adi = ?");
      params.push(patch.kalem_adi.trim());
    }
    if (patch.aciklama !== undefined) {
      sets.push("aciklama = ?");
      params.push(patch.aciklama === null ? null : String(patch.aciklama).trim() || null);
    }
    if (patch.miktar !== undefined) {
      sets.push("miktar = ?");
      params.push(patch.miktar);
    }
    if (patch.birim !== undefined) {
      sets.push("birim = ?");
      params.push(patch.birim.trim());
    }
    if (patch.kdv_orani !== undefined) {
      sets.push("kdv_orani = ?");
      params.push(patch.kdv_orani);
    }
    if (patch.tasinir_kodu !== undefined) {
      sets.push("tasinir_kodu = ?");
      params.push(patch.tasinir_kodu === null ? null : String(patch.tasinir_kodu).trim() || null);
    }
    if (patch.okas_kodu !== undefined) {
      sets.push("okas_kodu = ?");
      params.push(patch.okas_kodu === null ? null : String(patch.okas_kodu).trim() || null);
    }
    if (patch.tipi !== undefined) {
      sets.push("tipi = ?");
      params.push(patch.tipi);
    }
    if (patch.sira_no !== undefined) {
      sets.push("sira_no = ?");
      params.push(patch.sira_no);
    }

    if (sets.length === 0) return true;

    sets.push("updated_at = CURRENT_TIMESTAMP");
    params.push(itemId, dosyaId);
    const sql = `UPDATE DATA_TeminKalem SET ${sets.join(", ")} WHERE id = ? AND temin_dosya_id = ?`;
    if (this.db.execute) {
      const res = await this.db.execute(sql, params);
      return (res?.changes ?? 0) > 0;
    }
    await this.db.transaction([{ sql, params }]);
    return true;
  }

  async deleteItem(dosyaId: number, itemId: number): Promise<boolean> {
    await this.db.transaction([
      {
        sql: `DELETE FROM DATA_TeminKalemTeklif
              WHERE temin_kalem_id IN (
                SELECT id FROM DATA_TeminKalem WHERE id = ? AND temin_dosya_id = ?
              )`,
        params: [itemId, dosyaId],
      },
      {
        sql: `DELETE FROM DATA_TeminKalem WHERE id = ? AND temin_dosya_id = ?`,
        params: [itemId, dosyaId],
      },
    ]);
    return true;
  }

  async reorderItems(dosyaId: number, orderedIds: number[]): Promise<boolean> {
    if (orderedIds.length === 0) return true;
    const statements: SqlStatement[] = orderedIds.map((id, idx) => ({
      sql: `UPDATE DATA_TeminKalem SET sira_no = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND temin_dosya_id = ?`,
      params: [idx + 1, id, dosyaId],
    }));
    await this.db.transaction(statements);
    return true;
  }

  async batchInsertItems(
    validRows: BatchInsertDossierRow[],
    commonData: BatchInsertCommonData,
    dosyaId: number | null,
    autoAddToLibrary: boolean,
  ): Promise<boolean> {
    const names = Array.from(new Set(validRows.map((r) => r.kalem_adi.trim())));
    const existingNames = new Set<string>();

    if (autoAddToLibrary && names.length > 0) {
      const placeholders = names.map(() => "?").join(",");
      const existingRows = await this.db.query<{ kalem_adi: string }>(
        `SELECT kalem_adi FROM TANIM_Kalem WHERE kalem_adi IN (${placeholders})`,
        names,
      );
      existingRows.forEach((row) => {
        if (row.kalem_adi) existingNames.add(String(row.kalem_adi).toLowerCase());
      });
    }

    const statements: SqlStatement[] = [];
    const nowBase = Date.now();
    let seq = 0;

    for (const row of validRows) {
      const name = row.kalem_adi.trim();
      const rowTipi = row.tipi || commonData.tipi || "Mal";
      const rowTasinir = row.tasinir_kodu?.trim() || commonData.tasinir_kodu_prefix || null;
      const rowOkas = row.okas_kodu?.trim() || commonData.okas_kodu || null;
      const rowBirim = row.birim || commonData.birim || "Adet";
      const rowKdv = row.kdv_orani !== undefined ? row.kdv_orani : commonData.kdv_orani;
      const rowMiktar = row.miktar > 0 ? row.miktar : 1;
      const rowAciklama = row.aciklama?.trim() || null;

      if (autoAddToLibrary && !existingNames.has(name.toLowerCase())) {
        existingNames.add(name.toLowerCase());
        seq += 1;
        statements.push({
          sql: `INSERT INTO TANIM_Kalem
                (kalem_adi, tipi, birim, kdv_orani, tasinir_kodu, okas_kodu, aktif_mi, barkod_id)
                VALUES (?, ?, ?, ?, ?, ?, 1, ?)`,
          params: [
            name,
            rowTipi,
            rowBirim,
            rowKdv,
            rowTasinir,
            rowOkas,
            `${nowBase}-${seq}`,
          ],
        });
      }

      if (dosyaId) {
        statements.push({
          sql: `INSERT INTO DATA_TeminKalem
                (temin_dosya_id, tasinir_kodu, okas_kodu, kalem_adi, tipi, birim, miktar, kdv_orani, aciklama)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          params: [
            dosyaId,
            rowTasinir,
            rowOkas,
            name,
            rowTipi,
            rowBirim,
            rowMiktar,
            rowKdv,
            rowAciklama,
          ],
        });
      }
    }

    if (statements.length === 0) return true;
    await this.db.transaction(statements);
    return true;
  }

  async duplicateItems(dosyaId: number, selectedItems: any[]): Promise<boolean> {
    if (selectedItems.length === 0) return true;
    const statements: SqlStatement[] = selectedItems.map((item) => ({
      sql: `INSERT INTO DATA_TeminKalem
            (temin_dosya_id, tasinir_kodu, okas_kodu, kalem_adi, tipi, birim, miktar, kdv_orani, aciklama)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      params: [
        dosyaId,
        item.tasinir_kodu || null,
        item.okas_kodu || null,
        `${item.kalem_adi} (Kopya)`,
        item.tipi || "Mal",
        item.birim || "Adet",
        Number(item.miktar) || 1,
        Number(item.kdv_orani) ?? 20,
        item.aciklama || null,
      ],
    }));

    await this.db.transaction(statements);
    return true;
  }

  async syncAllDossierItemsToLibrary(): Promise<number> {
    const [dossierItems, existingLib] = await Promise.all([
      this.db.query<{
        kalem_adi: string;
        tipi?: string;
        birim?: string;
        kdv_orani?: number;
        tasinir_kodu?: string | null;
        okas_kodu?: string | null;
        aciklama?: string | null;
      }>(
        `SELECT kalem_adi, tipi, birim, kdv_orani, tasinir_kodu, okas_kodu, aciklama
         FROM DATA_TeminKalem
         WHERE TRIM(COALESCE(kalem_adi, '')) != ''
         ORDER BY id DESC`,
      ),
      this.db.query<{ kalem_adi: string }>(
        `SELECT kalem_adi FROM TANIM_Kalem WHERE TRIM(COALESCE(kalem_adi, '')) != ''`,
      ),
    ]);

    const known = new Set(
      existingLib.map((r) => String(r.kalem_adi || "").trim().toLocaleLowerCase("tr-TR")),
    );

    const statements: SqlStatement[] = [];
    const nowBase = Date.now();
    let seq = 0;

    for (const row of dossierItems) {
      const cleanName = String(row.kalem_adi || "").trim();
      if (!cleanName) continue;
      const key = cleanName.toLocaleLowerCase("tr-TR");
      if (known.has(key)) continue;
      known.add(key);

      seq += 1;
      statements.push({
        sql: `INSERT INTO TANIM_Kalem
              (kalem_adi, tipi, birim, kdv_orani, tasinir_kodu, okas_kodu, ozelligi, aktif_mi, barkod_id)
              VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)`,
        params: [
          cleanName,
          row.tipi || "Mal",
          row.birim || "Adet",
          row.kdv_orani ?? 20,
          row.tasinir_kodu || null,
          row.okas_kodu || null,
          row.aciklama || null,
          `${nowBase}-${seq}`,
        ],
      });
    }

    if (statements.length === 0) return 0;
    await this.db.transaction(statements);
    return statements.length;
  }
}
