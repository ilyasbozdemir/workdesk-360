import type { SqlExecutor } from "@worksuite-360/core";

/**
 * SqliteMovableCodeRepository
 *
 * `TANIM_TasinirKod` tablosu için tek kaynak SQLite veri erişim katmanı.
 */
export class SqliteMovableCodeRepository {
    constructor(private readonly sqlExecutor: SqlExecutor) {}

    async list(): Promise<Array<Record<string, any>>> {
        return await this.sqlExecutor.query(
            "SELECT * FROM TANIM_TasinirKod ORDER BY tam_kod ASC",
        );
    }

    async add(kod: Record<string, any>): Promise<{ changes: number }> {
        await this.sqlExecutor.transaction([
            {
                sql: "INSERT INTO TANIM_TasinirKod (hesap_kodu, duzey_1, duzey_2, duzey_3, duzey_4, duzey_5, tam_kod, aciklama) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
                params: [
                    kod.hesap_kodu,
                    kod.duzey_1 || null,
                    kod.duzey_2 || null,
                    kod.duzey_3 || null,
                    kod.duzey_4 || null,
                    kod.duzey_5 || null,
                    kod.tam_kod,
                    kod.aciklama,
                ],
            },
        ]);
        return { changes: 1 };
    }

    async delete(id: number): Promise<{ deleted: boolean }> {
        await this.sqlExecutor.transaction([
            { sql: "DELETE FROM TANIM_TasinirKod WHERE id = ?", params: [id] },
        ]);
        return { deleted: true };
    }
}
