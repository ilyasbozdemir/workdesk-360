import type { SqlExecutor } from "@worksuite-360/core";

/**
 * SqliteSnapshotBrowserRepository
 *
 * `DATA_TeminBelgeSnapshot` tablosu için salt okunur test/inceleme veri erişim katmanı.
 */
export class SqliteSnapshotBrowserRepository {
    constructor(private readonly sqlExecutor: SqlExecutor) {}

    async listSnapshots(dosyaId?: number): Promise<Array<Record<string, any>>> {
        const parsedId = Number(dosyaId);
        if (!Number.isFinite(parsedId) || parsedId <= 0) return [];
        return await this.sqlExecutor.query(
            `SELECT *
             FROM DATA_TeminBelgeSnapshot
             WHERE dosya_id = ?
               AND is_deleted = 0
             ORDER BY updated_at DESC`,
            [parsedId],
        );
    }
}
