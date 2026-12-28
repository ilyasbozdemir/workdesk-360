import type { SqlExecutor } from "@worksuite-360/core";

export interface DetsisCacheRow {
    detsis_no: string;
    is_verified: number;
    birim_adi?: string | null;
    kurum_adi?: string | null;
    kurum_hiyerarsisi?: string | null;
    ulke_adi?: string | null;
    il_adi?: string | null;
    ilce_adi?: string | null;
    kategori_adi?: string | null;
    statu_adi?: string | null;
    logo_base64?: string | null;
    ingilizce_adi?: string | null;
    url?: string | null;
    status_code?: number | null;
    response_data?: string | null;
    verified_at?: string | null;
}

/**
 * SqliteDetsisCacheRepository
 *
 * `TANIM_DetsisCache` önbellek tablosu için tek kaynak SQLite veri erişim katmanı.
 */
export class SqliteDetsisCacheRepository {
    constructor(private readonly sqlExecutor: SqlExecutor) {}

    async ensureTable(): Promise<void> {
        await this.sqlExecutor.transaction([
            {
                sql: `CREATE TABLE IF NOT EXISTS TANIM_DetsisCache (
                  detsis_no TEXT PRIMARY KEY,
                  is_verified INTEGER DEFAULT 0,
                  birim_adi TEXT,
                  kurum_adi TEXT,
                  kurum_hiyerarsisi TEXT,
                  ulke_adi TEXT,
                  il_adi TEXT,
                  ilce_adi TEXT,
                  kategori_adi TEXT,
                  statu_adi TEXT,
                  logo_base64 TEXT,
                  ingilizce_adi TEXT,
                  url TEXT,
                  status_code INTEGER,
                  response_data TEXT,
                  verified_at TEXT,
                  updated_at TEXT
                )`,
                params: [],
            },
        ]);
    }

    async getByDetsisNo(cleanNo: string): Promise<DetsisCacheRow | null> {
        await this.ensureTable();
        const rows = await this.sqlExecutor.query<DetsisCacheRow>(
            "SELECT * FROM TANIM_DetsisCache WHERE detsis_no = ? LIMIT 1",
            [cleanNo],
        );
        return rows[0] ?? null;
    }

    async upsert(row: DetsisCacheRow): Promise<void> {
        await this.ensureTable();
        await this.sqlExecutor.transaction([
            {
                sql: `INSERT OR REPLACE INTO TANIM_DetsisCache (
                        detsis_no, is_verified, birim_adi, kurum_adi, kurum_hiyerarsisi, ulke_adi, il_adi, ilce_adi,
                        kategori_adi, statu_adi, logo_base64, ingilizce_adi, url, status_code, response_data, verified_at, updated_at
                      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now', 'localtime'))`,
                params: [
                    row.detsis_no,
                    row.is_verified,
                    row.birim_adi || null,
                    row.kurum_adi || null,
                    row.kurum_hiyerarsisi || null,
                    row.ulke_adi || null,
                    row.il_adi || null,
                    row.ilce_adi || null,
                    row.kategori_adi || null,
                    row.statu_adi || null,
                    row.logo_base64 || null,
                    row.ingilizce_adi || null,
                    row.url || null,
                    row.status_code ?? 0,
                    row.response_data || null,
                    row.verified_at || null,
                ],
            },
        ]);
    }
}
