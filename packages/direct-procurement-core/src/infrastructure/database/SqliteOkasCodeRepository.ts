import type { SqlExecutor } from "@worksuite-360/core";
import type { OkasKodDto } from "../../dependency-injection/IpcProcurementBridge";

/**
 * SqliteOkasCodeRepository
 *
 * `TANIM_OkasKod` tablosu için tek kaynak SQLite veri erişim katmanı.
 */
export class SqliteOkasCodeRepository {
    constructor(private readonly sqlExecutor: SqlExecutor) {}

    async list(): Promise<OkasKodDto[]> {
        return await this.sqlExecutor.query<OkasKodDto>(
            "SELECT * FROM TANIM_OkasKod ORDER BY kod ASC",
        );
    }

    async add(kayit: Omit<OkasKodDto, "id">): Promise<{ changes: number }> {
        await this.sqlExecutor.transaction([
            {
                sql: "INSERT INTO TANIM_OkasKod (kod, bolum, grup, sinif, aciklama) VALUES (?, ?, ?, ?, ?)",
                params: [kayit.kod, kayit.bolum, kayit.grup, kayit.sinif, kayit.aciklama],
            },
        ]);
        return { changes: 1 };
    }

    async delete(id: number): Promise<{ deleted: boolean }> {
        await this.sqlExecutor.transaction([
            { sql: "DELETE FROM TANIM_OkasKod WHERE id = ?", params: [id] },
        ]);
        return { deleted: true };
    }
}
