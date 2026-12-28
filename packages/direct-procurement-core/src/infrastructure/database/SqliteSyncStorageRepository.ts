import type { SqlExecutor } from "@worksuite-360/core";

export interface SyncServerSettings {
    url?: string;
    token?: string;
}

export interface SyncPulledFile {
    id: string;
    title?: string;
    ad?: string;
    created_at?: string;
}

/**
 * SqliteSyncStorageRepository
 *
 * Ağ senkronizasyonu için ayar okuma (`settings`) ve yerel `dosyalar`
 * okuma/yazma işlemlerini tek kaynak altında toplar.
 */
export class SqliteSyncStorageRepository {
    constructor(private readonly sqlExecutor: SqlExecutor) {}

    async getSyncServerSettings(): Promise<SyncServerSettings> {
        try {
            const urlRows = await this.sqlExecutor.query<{ value?: string }>(
                "SELECT value FROM settings WHERE key = 'sync_server_url' LIMIT 1",
            );
            const tokenRows = await this.sqlExecutor.query<{ value?: string }>(
                "SELECT value FROM settings WHERE key = 'sync_server_token' LIMIT 1",
            );
            return {
                url: urlRows[0]?.value,
                token: tokenRows[0]?.value,
            };
        } catch {
            return {};
        }
    }

    async listLegacyFiles(options?: {
        columns?: "summary" | "all";
        limit?: number;
    }): Promise<Record<string, unknown>[]> {
        try {
            const check = await this.sqlExecutor.query<{ name: string }>(
                "SELECT name FROM sqlite_master WHERE type='table' AND name='dosyalar'",
            );
            if (!check.length) return [];
            const cols = options?.columns === "all" ? "*" : "id, title, created_at";
            const limit = Number.isInteger(options?.limit) ? Number(options?.limit) : 50;
            return await this.sqlExecutor.query<Record<string, unknown>>(
                `SELECT ${cols} FROM dosyalar LIMIT ?`,
                [limit],
            );
        } catch {
            return [];
        }
    }

    async upsertLegacyFiles(files: SyncPulledFile[]): Promise<number> {
        if (!Array.isArray(files) || files.length === 0) return 0;
        try {
            const check = await this.sqlExecutor.query<{ name: string }>(
                "SELECT name FROM sqlite_master WHERE type='table' AND name='dosyalar'",
            );
            if (!check.length) return 0;

            const now = new Date().toISOString();
            await this.sqlExecutor.transaction(
                files.map((f) => ({
                    sql: `INSERT OR REPLACE INTO dosyalar (id, title, created_at, updated_at)
                          VALUES (?, ?, ?, ?)`,
                    params: [
                        f.id,
                        f.title || f.ad || "İhale/Temin Dosyası",
                        f.created_at || now,
                        now,
                    ],
                })),
            );
            return files.length;
        } catch {
            return 0;
        }
    }
}
