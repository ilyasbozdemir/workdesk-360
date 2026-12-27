import type { SqlExecutor } from "@worksuite-360/core";
import type {
    AddPersonelToBirimDto,
    AssignPersonelToBirimDto,
    BirimDto,
    BirimInputDto,
    BirimMutationResult,
    BirimPersonelDto,
    BirimUpdateInputDto,
    KurumsalKodDto,
    RemovePersonelFromBirimDto,
} from "../../dependency-injection/IpcProcurementBridge";

const BIRIM_ALLOWED_FIELDS = [
    "birim_adi",
    "antet_ek_satir",
    "ihtiyac_yeri_eki",
    "sunum_makami",
    "e_butce",
    "say2000i",
    "dtvt_kodu",
    "detsis_kodu",
    "muhasebe_kodu",
    "muhasebe_adi",
    "harcama_kodu",
    "harcama_adi",
    "ayrintili_bilgi_personel",
    "ilgili_personel_id",
] as const;

/**
 * SqliteUnitRepository
 *
 * `TANIM_Birim` ve ilişkili personel/kurumsal kod sorguları için
 * tek kaynak SQLite veri erişim katmanı.
 */
export class SqliteUnitRepository {
    constructor(private readonly sqlExecutor: SqlExecutor) {}

    async list(): Promise<BirimDto[]> {
        return await this.sqlExecutor.query<BirimDto>(
            `SELECT b.*,
              (SELECT COUNT(*) FROM TANIM_Personel p
               WHERE COALESCE(p.aktif_mi, 1) = 1
                 AND (p.birim_id = b.id OR (p.birim_id IS NULL AND p.birim = b.birim_adi))
              ) as personel_sayisi
             FROM TANIM_Birim b
             ORDER BY birim_adi ASC`,
        );
    }

    async listPersonel(): Promise<BirimPersonelDto[]> {
        return await this.sqlExecutor.query<BirimPersonelDto>(
            `SELECT id, ad_soyad, unvan, gorev, birim, birim_id, sicil_no, telefon, eposta, aktif_mi
             FROM TANIM_Personel
             WHERE COALESCE(aktif_mi, 1) = 1
             ORDER BY ad_soyad ASC`,
        );
    }

    async listKurumsalKodlar(): Promise<KurumsalKodDto[]> {
        return await this.sqlExecutor.query<KurumsalKodDto>(
            `SELECT kod, aciklama
             FROM TANIM_KodSozlugu
             WHERE tur = 'kurumsal' AND aktif_mi = 1
             ORDER BY aciklama ASC`,
        );
    }

    async create(input: BirimInputDto): Promise<BirimMutationResult> {
        const nameVal = String(input?.birim_adi ?? "").trim();
        if (!nameVal) {
            throw new Error("Birim adı zorunludur.");
        }

        const cols = ["ad", ...BIRIM_ALLOWED_FIELDS];
        const placeholders = cols.map(() => "?").join(", ");
        const values = cols.map((col) => {
            if (col === "ad" || col === "birim_adi") return nameVal;
            return (input as unknown as Record<string, unknown>)[col] ?? null;
        });

        await this.sqlExecutor.transaction([
            {
                sql: `INSERT INTO TANIM_Birim (${cols.join(", ")}, aktif_mi) VALUES (${placeholders}, 1)`,
                params: values,
            },
        ]);

        const rows = await this.sqlExecutor.query<{ id: number }>(
            "SELECT id FROM TANIM_Birim WHERE birim_adi = ? ORDER BY id DESC LIMIT 1",
            [nameVal],
        );
        return { id: Number(rows[0]?.id ?? 0) };
    }

    async update(params: BirimUpdateInputDto): Promise<{ updated: boolean }> {
        const id = Number(params?.id || 0);
        if (!Number.isInteger(id) || id <= 0) {
            throw new Error("Geçersiz birim kimliği.");
        }

        const rawData = params?.data ?? {};
        const updateEntries: [string, unknown][] = [];
        let nextBirimAdi: string | null = null;
        let oldBirimAdi: string | null = null;

        if (rawData.birim_adi !== undefined) {
            nextBirimAdi = String(rawData.birim_adi ?? "").trim();
            if (!nextBirimAdi) {
                throw new Error("Birim adı boş bırakılamaz.");
            }
            const prevRows = await this.sqlExecutor.query<{
                birim_adi?: string | null;
                ad?: string | null;
            }>("SELECT birim_adi, ad FROM TANIM_Birim WHERE id = ?", [id]);
            oldBirimAdi = prevRows[0]?.birim_adi || prevRows[0]?.ad || null;
            updateEntries.push(["ad", nextBirimAdi]);
        }

        for (const field of BIRIM_ALLOWED_FIELDS) {
            const val = (rawData as unknown as Record<string, unknown>)[field];
            if (val !== undefined) {
                updateEntries.push([field, field === "birim_adi" ? nextBirimAdi : val]);
            }
        }

        if (updateEntries.length === 0) {
            return { updated: false };
        }

        const setClause = updateEntries.map(([k]) => `${k} = ?`).join(", ");
        const values = [...updateEntries.map(([, v]) => v), id];
        const statements: { sql: string; params: unknown[] }[] = [
            {
                sql: `UPDATE TANIM_Birim SET ${setClause} WHERE id = ?`,
                params: values,
            },
        ];

        // Çift yönlü tutarlılık: Birim adı değiştiyse bağlı personellerin birim adını senkronize et
        if (nextBirimAdi && nextBirimAdi !== oldBirimAdi) {
            statements.push({
                sql: `UPDATE TANIM_Personel
                      SET birim = ?, birim_id = ?, updated_at = CURRENT_TIMESTAMP
                      WHERE birim_id = ? OR (birim_id IS NULL AND birim = ?)`,
                params: [nextBirimAdi, id, id, oldBirimAdi || nextBirimAdi],
            });
        }

        await this.sqlExecutor.transaction(statements);
        return { updated: true };
    }

    async delete(params: { id: number }): Promise<{ deleted: boolean }> {
        const id = Number(params?.id || 0);
        if (!Number.isInteger(id) || id <= 0) {
            throw new Error("Geçersiz birim kimliği.");
        }

        const existingRows = await this.sqlExecutor.query<{
            id: number;
            birim_adi?: string | null;
            ad?: string | null;
        }>("SELECT id, birim_adi, ad FROM TANIM_Birim WHERE id = ?", [id]);

        const statements: { sql: string; params: unknown[] }[] = [];
        if (existingRows.length > 0) {
            const birimRow = existingRows[0];
            const birimAdi = birimRow.birim_adi || birimRow.ad || "";
            // Birime bağlı personellerin ve temin dosyalarının referanslarını atomik temizle
            statements.push({
                sql: `UPDATE TANIM_Personel
                      SET birim = NULL, birim_id = NULL, updated_at = CURRENT_TIMESTAMP
                      WHERE birim_id = ? OR birim = ? OR birim = ?`,
                params: [id, birimAdi, birimRow.ad || birimAdi],
            });
            statements.push({
                sql: "UPDATE DATA_TeminDosyasi SET birim_id = NULL WHERE birim_id = ?",
                params: [id],
            });
        }

        statements.push({
            sql: "DELETE FROM TANIM_Birim WHERE id = ?",
            params: [id],
        });

        await this.sqlExecutor.transaction(statements);
        return { deleted: true };
    }

    async addPersonel(input: AddPersonelToBirimDto): Promise<BirimMutationResult> {
        const adSoyad = String(input?.ad_soyad ?? "").trim();
        if (!adSoyad) {
            throw new Error("Personel adı soyadı zorunludur.");
        }

        const birimId = Number(input?.birimId || 0);
        if (!Number.isInteger(birimId) || birimId <= 0) {
            throw new Error("Geçersiz birim kimliği.");
        }

        const birimAdi = String(input?.birimAdi ?? "").trim();
        const unvan = input?.unvan?.trim() || null;
        const gorev = input?.gorev?.trim() || null;

        const statements: { sql: string; params: unknown[] }[] = [
            {
                sql: `INSERT INTO TANIM_Personel
                        (ad_soyad, unvan, gorev, birim, birim_id, sicil_no, telefon, eposta, aktif_mi)
                      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)`,
                params: [
                    adSoyad,
                    unvan,
                    gorev,
                    birimAdi,
                    birimId,
                    input?.sicil_no?.trim() || null,
                    input?.telefon?.trim() || null,
                    input?.eposta?.trim() || null,
                ],
            },
        ];

        // UPDATE does not alter SQLite last_insert_rowid(), so run it before any second INSERT.
        if (input?.setAsIlgiliPersonel) {
            statements.push({
                sql: `UPDATE TANIM_Birim
                      SET ilgili_personel_id = last_insert_rowid(), ayrintili_bilgi_personel = ?
                      WHERE id = ?`,
                params: [adSoyad, birimId],
            });
        }

        if (unvan) {
            statements.push({
                sql: `INSERT INTO TANIM_PersonelUnvanGecmisi
                        (personel_id, unvan, gorev, birim, baslangic_tarihi, aktif_mi, aciklama)
                      VALUES (last_insert_rowid(), ?, ?, ?, ?, 1, 'Birim Yönetimi Üzerinden İlk Kayıt')`,
                params: [unvan, gorev, birimAdi, new Date().toISOString().split("T")[0]],
            });
        }

        await this.sqlExecutor.transaction(statements);

        const rows = await this.sqlExecutor.query<{ id: number }>(
            "SELECT id FROM TANIM_Personel WHERE ad_soyad = ? AND birim_id = ? ORDER BY id DESC LIMIT 1",
            [adSoyad, birimId],
        );
        return { id: Number(rows[0]?.id ?? 0) };
    }

    async assignPersonel(input: AssignPersonelToBirimDto): Promise<{ updatedCount: number }> {
        const personelIds = Array.isArray(input?.personelIds)
            ? input.personelIds
                  .map((pid) => Number(pid))
                  .filter((pid) => Number.isInteger(pid) && pid > 0)
            : [];
        if (personelIds.length === 0) {
            return { updatedCount: 0 };
        }

        const birimId = Number(input?.birimId || 0);
        if (!Number.isInteger(birimId) || birimId <= 0) {
            throw new Error("Geçersiz birim kimliği.");
        }

        const birimAdi = String(input?.birimAdi ?? "").trim();
        const statements = personelIds.map((pid) => ({
            sql: `UPDATE TANIM_Personel
                  SET birim_id = ?, birim = ?, updated_at = CURRENT_TIMESTAMP
                  WHERE id = ?`,
            params: [birimId, birimAdi, pid],
        }));

        await this.sqlExecutor.transaction(statements);
        return { updatedCount: personelIds.length };
    }

    async removePersonel(input: RemovePersonelFromBirimDto): Promise<{ removed: boolean }> {
        const personelId = Number(input?.personelId || 0);
        const birimId = Number(input?.birimId || 0);
        if (!Number.isInteger(personelId) || personelId <= 0) {
            throw new Error("Geçersiz personel kimliği.");
        }
        if (!Number.isInteger(birimId) || birimId <= 0) {
            throw new Error("Geçersiz birim kimliği.");
        }

        await this.sqlExecutor.transaction([
            {
                sql: `UPDATE TANIM_Personel
                      SET birim_id = NULL, birim = NULL, updated_at = CURRENT_TIMESTAMP
                      WHERE id = ?`,
                params: [personelId],
            },
            {
                sql: `UPDATE TANIM_Birim
                      SET ilgili_personel_id = NULL
                      WHERE id = ? AND ilgili_personel_id = ?`,
                params: [birimId, personelId],
            },
        ]);

        return { removed: true };
    }
}
