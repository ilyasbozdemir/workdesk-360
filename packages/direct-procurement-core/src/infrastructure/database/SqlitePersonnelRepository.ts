import type { SqlExecutor } from "@worksuite-360/core";
import type {
    PersonelRecordDto,
    PersonelRolDto,
    PersonelUnvanGecmisiDto,
    PersonelWithRolesInputDto,
} from "../../dependency-injection/IpcProcurementBridge";

function normalizeOptionalText(value: unknown): string | null {
    if (value === undefined || value === null) return null;
    const str = String(value);
    return str.trim() === "" ? null : str;
}

function normalizeForCompare(value: unknown): string {
    return (value ?? "").toString().trim();
}

/**
 * SqlitePersonnelRepository
 *
 * `TANIM_Personel`, `TANIM_Roller` ve `TANIM_PersonelUnvanGecmisi`
 * tabloları için tek kaynak SQLite veri erişim katmanı.
 */
export class SqlitePersonnelRepository {
    constructor(private readonly sqlExecutor: SqlExecutor) {}

    private async ensureUnvanGecmisiTable(): Promise<void> {
        await this.sqlExecutor.transaction([
            {
                sql: `CREATE TABLE IF NOT EXISTS TANIM_PersonelUnvanGecmisi (
                  id INTEGER PRIMARY KEY AUTOINCREMENT,
                  personel_id INTEGER,
                  unvan TEXT,
                  gorev TEXT,
                  birim TEXT,
                  baslangic_tarihi TEXT,
                  bitis_tarihi TEXT,
                  aktif_mi INTEGER DEFAULT 1,
                  dayanak_belge TEXT,
                  aciklama TEXT,
                  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                  FOREIGN KEY(personel_id) REFERENCES TANIM_Personel(id) ON DELETE CASCADE
                )`,
                params: [],
            },
        ]);
    }

    async list(): Promise<PersonelRecordDto[]> {
        await this.ensureUnvanGecmisiTable();
        return await this.sqlExecutor.query<PersonelRecordDto>(
            "SELECT * FROM TANIM_Personel ORDER BY id DESC",
        );
    }

    async listRoller(): Promise<PersonelRolDto[]> {
        return await this.sqlExecutor.query<PersonelRolDto>(
            "SELECT * FROM TANIM_Roller WHERE rol_kodu != 'ilgili_personel' ORDER BY id ASC",
        );
    }

    async listUnvanGecmisi(personelId?: number): Promise<PersonelUnvanGecmisiDto[]> {
        const parsed = Number(personelId);
        if (!Number.isFinite(parsed) || parsed <= 0) return [];
        await this.ensureUnvanGecmisiTable();
        return await this.sqlExecutor.query<PersonelUnvanGecmisiDto>(
            "SELECT * FROM TANIM_PersonelUnvanGecmisi WHERE personel_id = ? ORDER BY baslangic_tarihi DESC, id DESC",
            [parsed],
        );
    }

    async getUnvanAtDate(
        personelId: number,
        targetDate?: string | null,
    ): Promise<{ unvan: string; gorev: string | null; birim: string | null }> {
        try {
            await this.ensureUnvanGecmisiTable();
            const queryDate = targetDate
                ? targetDate.split("T")[0]
                : new Date().toISOString().split("T")[0];

            const rows = await this.sqlExecutor.query<{
                unvan: string;
                gorev: string | null;
                birim: string | null;
            }>(
                `SELECT unvan, gorev, birim
                 FROM TANIM_PersonelUnvanGecmisi
                 WHERE personel_id = ?
                   AND baslangic_tarihi <= ?
                   AND (bitis_tarihi IS NULL OR bitis_tarihi = '' OR bitis_tarihi >= ?)
                 ORDER BY baslangic_tarihi DESC LIMIT 1`,
                [personelId, queryDate, queryDate],
            );
            if (rows.length > 0) {
                return { unvan: rows[0].unvan, gorev: rows[0].gorev, birim: rows[0].birim };
            }

            const fallbackRows = await this.sqlExecutor.query<{
                unvan?: string | null;
                gorev?: string | null;
                birim?: string | null;
            }>("SELECT unvan, gorev, birim FROM TANIM_Personel WHERE id = ? LIMIT 1", [
                personelId,
            ]);
            if (fallbackRows.length > 0) {
                return {
                    unvan: fallbackRows[0].unvan || "",
                    gorev: fallbackRows[0].gorev || null,
                    birim: fallbackRows[0].birim || null,
                };
            }
        } catch (err) {
            console.error("getPersonelUnvanAtDate hatası:", err);
        }
        return { unvan: "", gorev: null, birim: null };
    }

    async add(personel: PersonelWithRolesInputDto): Promise<{ id: number }> {
        await this.ensureUnvanGecmisiTable();
        await this.sqlExecutor.transaction([
            {
                sql: `INSERT INTO TANIM_Personel (ad_soyad, unvan, gorev, birim, birim_id, sicil_no, telefon, eposta, aktif_mi, avatar)
                      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                params: [
                    personel.ad_soyad,
                    personel.unvan || null,
                    personel.gorev || null,
                    personel.birim || null,
                    personel.birim_id ?? null,
                    personel.sicil_no || null,
                    personel.telefon || null,
                    personel.eposta || null,
                    personel.aktif_mi !== undefined ? personel.aktif_mi : 1,
                    personel.avatar || null,
                ],
            },
        ]);

        const idRows = await this.sqlExecutor.query<{ id: number }>(
            "SELECT last_insert_rowid() as id",
        );
        const newPersonelId = Number(idRows[0]?.id ?? 0);
        const followUp: Array<{ sql: string; params: unknown[] }> = [];

        if (personel.unvan && newPersonelId > 0) {
            followUp.push({
                sql: `INSERT INTO TANIM_PersonelUnvanGecmisi (personel_id, unvan, gorev, birim, baslangic_tarihi, aktif_mi, aciklama)
                      VALUES (?, ?, ?, ?, ?, 1, 'İlk Personel Kaydı / Atama')`,
                params: [
                    newPersonelId,
                    personel.unvan,
                    personel.gorev || null,
                    personel.birim || null,
                    new Date().toISOString().split("T")[0],
                ],
            });
        }

        if (personel.assignedRoles && personel.assignedRoles.length > 0 && newPersonelId > 0) {
            for (const r of personel.assignedRoles) {
                followUp.push({
                    sql: "UPDATE TANIM_Roller SET varsayilan_personel_id = ? WHERE rol_kodu = ?",
                    params: [newPersonelId, r],
                });
            }
        }

        if (followUp.length > 0) {
            await this.sqlExecutor.transaction(followUp);
        }

        return { id: newPersonelId };
    }

    async update(
        personel: PersonelWithRolesInputDto & { id: number },
    ): Promise<{ updated: boolean }> {
        const oldRows = await this.sqlExecutor.query<PersonelRecordDto>(
            "SELECT * FROM TANIM_Personel WHERE id = ?",
            [personel.id],
        );
        const old = oldRows[0];
        if (!old) throw new Error("Personel bulunamadı");

        const has = (key: keyof PersonelRecordDto): boolean =>
            Object.prototype.hasOwnProperty.call(personel, key) &&
            (personel as unknown as Record<string, unknown>)[key as string] !== undefined;

        const nextAdSoyad = personel.ad_soyad ?? old.ad_soyad;
        const nextUnvan = has("unvan")
            ? normalizeOptionalText(personel.unvan)
            : normalizeOptionalText(old.unvan);
        const nextGorev = has("gorev")
            ? normalizeOptionalText(personel.gorev)
            : normalizeOptionalText(old.gorev);
        const nextBirim = has("birim")
            ? normalizeOptionalText(personel.birim)
            : normalizeOptionalText(old.birim);
        const nextBirimId =
            personel.birim_id !== undefined ? personel.birim_id : (old.birim_id ?? null);
        const nextSicilNo = has("sicil_no")
            ? normalizeOptionalText(personel.sicil_no)
            : normalizeOptionalText(old.sicil_no);
        const nextTelefon = has("telefon")
            ? normalizeOptionalText(personel.telefon)
            : normalizeOptionalText(old.telefon);
        const nextEposta = has("eposta")
            ? normalizeOptionalText(personel.eposta)
            : normalizeOptionalText(old.eposta);
        const nextAktifMi =
            personel.aktif_mi !== undefined ? personel.aktif_mi : (old.aktif_mi ?? 1);
        const nextAvatar = has("avatar")
            ? normalizeOptionalText(personel.avatar)
            : normalizeOptionalText(old.avatar);

        const statements: Array<{ sql: string; params: unknown[] }> = [
            {
                sql: `UPDATE TANIM_Personel SET
                        ad_soyad = ?, unvan = ?, gorev = ?, birim = ?, birim_id = ?,
                        sicil_no = ?, telefon = ?, eposta = ?, aktif_mi = ?, avatar = ?
                      WHERE id = ?`,
                params: [
                    nextAdSoyad,
                    nextUnvan,
                    nextGorev,
                    nextBirim,
                    nextBirimId,
                    nextSicilNo,
                    nextTelefon,
                    nextEposta,
                    nextAktifMi,
                    nextAvatar,
                    personel.id,
                ],
            },
        ];

        const historyChanged =
            normalizeForCompare(nextUnvan) !== normalizeForCompare(old.unvan) ||
            normalizeForCompare(nextGorev) !== normalizeForCompare(old.gorev) ||
            normalizeForCompare(nextBirim) !== normalizeForCompare(old.birim);

        if (nextUnvan && historyChanged) {
            const today = new Date().toISOString().split("T")[0];
            statements.push(
                {
                    sql: `UPDATE TANIM_PersonelUnvanGecmisi
                          SET bitis_tarihi = ?, aktif_mi = 0, updated_at = CURRENT_TIMESTAMP
                          WHERE personel_id = ? AND (bitis_tarihi IS NULL OR bitis_tarihi = '')`,
                    params: [today, personel.id],
                },
                {
                    sql: `INSERT INTO TANIM_PersonelUnvanGecmisi
                            (personel_id, unvan, gorev, birim, baslangic_tarihi, aktif_mi, aciklama)
                          VALUES (?, ?, ?, ?, ?, 1, 'Unvan/Görev Güncellemesi')`,
                    params: [personel.id, nextUnvan, nextGorev, nextBirim, today],
                },
            );
        }

        if (personel.assignedRoles !== undefined) {
            statements.push({
                sql: "UPDATE TANIM_Roller SET varsayilan_personel_id = NULL WHERE varsayilan_personel_id = ?",
                params: [personel.id],
            });
            for (const r of personel.assignedRoles) {
                statements.push({
                    sql: "UPDATE TANIM_Roller SET varsayilan_personel_id = ? WHERE rol_kodu = ?",
                    params: [personel.id, r],
                });
            }
        }

        await this.sqlExecutor.transaction(statements);
        return { updated: true };
    }

    async delete(id: number): Promise<{ deleted: boolean }> {
        await this.sqlExecutor.transaction([
            {
                sql: "UPDATE TANIM_Roller SET varsayilan_personel_id = NULL WHERE varsayilan_personel_id = ?",
                params: [id],
            },
            {
                sql: `UPDATE TANIM_Birim SET
                        harcama_yetkilisi_id = CASE WHEN harcama_yetkilisi_id = ? THEN NULL ELSE harcama_yetkilisi_id END,
                        gerceklestirme_gorevlisi_id = CASE WHEN gerceklestirme_gorevlisi_id = ? THEN NULL ELSE gerceklestirme_gorevlisi_id END,
                        ilgili_personel_id = CASE WHEN ilgili_personel_id = ? THEN NULL ELSE ilgili_personel_id END
                      WHERE harcama_yetkilisi_id = ? OR gerceklestirme_gorevlisi_id = ? OR ilgili_personel_id = ?`,
                params: [id, id, id, id, id, id],
            },
            { sql: "DELETE FROM TANIM_PersonelUnvanGecmisi WHERE personel_id = ?", params: [id] },
            { sql: "DELETE FROM TANIM_Personel WHERE id = ?", params: [id] },
        ]);
        return { deleted: true };
    }

    async addUnvanGecmisi(
        item: Omit<PersonelUnvanGecmisiDto, "id" | "created_at" | "updated_at">,
    ): Promise<{ changes: number }> {
        await this.ensureUnvanGecmisiTable();
        await this.sqlExecutor.transaction([
            {
                sql: `INSERT INTO TANIM_PersonelUnvanGecmisi
                      (personel_id, unvan, gorev, birim, baslangic_tarihi, bitis_tarihi, aktif_mi, dayanak_belge, aciklama)
                      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                params: [
                    item.personel_id,
                    item.unvan,
                    item.gorev || null,
                    item.birim || null,
                    item.baslangic_tarihi,
                    item.bitis_tarihi || null,
                    item.aktif_mi ?? (item.bitis_tarihi ? 0 : 1),
                    item.dayanak_belge || null,
                    item.aciklama || null,
                ],
            },
        ]);
        return { changes: 1 };
    }

    async updateUnvanGecmisi(
        item: Partial<PersonelUnvanGecmisiDto> & { id: number },
    ): Promise<{ changes: number }> {
        await this.ensureUnvanGecmisiTable();
        const sets: string[] = [];
        const params: unknown[] = [];
        const assign = (column: string, value: unknown): void => {
            sets.push(`${column} = ?`);
            params.push(value);
        };

        if (item.unvan !== undefined) assign("unvan", item.unvan);
        if (item.gorev !== undefined) assign("gorev", normalizeOptionalText(item.gorev));
        if (item.birim !== undefined) assign("birim", normalizeOptionalText(item.birim));
        if (item.baslangic_tarihi !== undefined) assign("baslangic_tarihi", item.baslangic_tarihi);
        if (item.bitis_tarihi !== undefined) assign("bitis_tarihi", item.bitis_tarihi || null);
        if (item.aktif_mi !== undefined) {
            assign("aktif_mi", item.aktif_mi);
        } else if (item.bitis_tarihi !== undefined) {
            assign("aktif_mi", item.bitis_tarihi ? 0 : 1);
        }
        if (item.dayanak_belge !== undefined) {
            assign("dayanak_belge", normalizeOptionalText(item.dayanak_belge));
        }
        if (item.aciklama !== undefined) {
            assign("aciklama", normalizeOptionalText(item.aciklama));
        }

        if (sets.length === 0) return { changes: 0 };
        sets.push("updated_at = CURRENT_TIMESTAMP");
        params.push(item.id);

        await this.sqlExecutor.transaction([
            {
                sql: `UPDATE TANIM_PersonelUnvanGecmisi SET ${sets.join(", ")} WHERE id = ?`,
                params,
            },
        ]);
        return { changes: 1 };
    }

    async deleteUnvanGecmisi(id: number): Promise<{ deleted: boolean }> {
        await this.ensureUnvanGecmisiTable();
        await this.sqlExecutor.transaction([
            { sql: "DELETE FROM TANIM_PersonelUnvanGecmisi WHERE id = ?", params: [id] },
        ]);
        return { deleted: true };
    }
}
