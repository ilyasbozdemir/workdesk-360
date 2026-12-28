import type { SqlExecutor } from "@worksuite-360/core";

export interface NotVeGorevDto {
    id?: number;
    uuid?: string;
    temin_dosya_id?: number | null;
    baslik?: string;
    icerik?: string;
    tip?: string;
    kategori?: string;
    oncelik?: string;
    tamamlandi?: number | boolean;
    tamamlanma_tarihi?: string | null;
    vade_tarihi?: string | null;
    renk?: string;
    sabitlendi?: number | boolean;
    sira?: number;
    etiketler?: string | null;
    dosya_no?: string | null;
    dosya_konusu?: string | null;
}

export interface NotDosyaOptionDto {
    id: number;
    dosya_no?: string | null;
    isin_adi?: string | null;
    yil?: number;
}

/**
 * SqliteNotesRepository
 *
 * `DATA_NotVeGorev` tablosu ve ilişkili dosya seçenekleri için
 * tek kaynak SQLite veri erişim katmanı.
 */
export class SqliteNotesRepository {
    constructor(private readonly sqlExecutor: SqlExecutor) {}

    async list(): Promise<NotVeGorevDto[]> {
        try {
            return await this.sqlExecutor.query<NotVeGorevDto>(
                `SELECT
                   n.*,
                   d.temin_no as dosya_no,
                   d.konu as dosya_konusu
                 FROM DATA_NotVeGorev n
                 LEFT JOIN DATA_TeminDosyasi d ON n.temin_dosya_id = d.id
                 ORDER BY n.sabitlendi DESC, n.tamamlandi ASC, n.id DESC`,
            );
        } catch (err) {
            console.warn("DATA_NotVeGorev sorgulanamadı:", err);
            return [];
        }
    }

    async listDosyalar(): Promise<NotDosyaOptionDto[]> {
        try {
            return await this.sqlExecutor.query<NotDosyaOptionDto>(
                `SELECT id, temin_no as dosya_no, konu as isin_adi, coalesce(butce_yili, 2026) as yil
                 FROM DATA_TeminDosyasi
                 ORDER BY id DESC`,
            );
        } catch {
            return [];
        }
    }

    async create(input: Partial<NotVeGorevDto>): Promise<{ changes: number }> {
        const uuid =
            input?.uuid || `not_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
        const sql = `
            INSERT INTO DATA_NotVeGorev (
              uuid, temin_dosya_id, baslik, icerik, tip, kategori, oncelik,
              tamamlandi, vade_tarihi, renk, sabitlendi, sira, etiketler
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `;
        const params = [
            uuid,
            input?.temin_dosya_id || null,
            input?.baslik || "Yeni Görev",
            input?.icerik || "",
            input?.tip || "todo",
            input?.kategori || "Genel",
            input?.oncelik || "orta",
            input?.tamamlandi ? 1 : 0,
            input?.vade_tarihi || null,
            input?.renk || "slate",
            input?.sabitlendi ? 1 : 0,
            input?.sira || 0,
            input?.etiketler || null,
        ];
        await this.sqlExecutor.transaction([{ sql, params }]);
        return { changes: 1 };
    }

    async toggle(payload: { id: number; tamamlandi: boolean }): Promise<{ changes: number }> {
        const completedVal = payload?.tamamlandi ? 1 : 0;
        const completedTime = payload?.tamamlandi ? new Date().toISOString() : null;
        await this.sqlExecutor.transaction([
            {
                sql: `UPDATE DATA_NotVeGorev
                      SET tamamlandi = ?, tamamlanma_tarihi = ?, updated_at = CURRENT_TIMESTAMP
                      WHERE id = ?`,
                params: [completedVal, completedTime, payload.id],
            },
        ]);
        return { changes: 1 };
    }

    async togglePin(payload: { id: number; sabitlendi: boolean }): Promise<{ changes: number }> {
        await this.sqlExecutor.transaction([
            {
                sql: `UPDATE DATA_NotVeGorev
                      SET sabitlendi = ?, updated_at = CURRENT_TIMESTAMP
                      WHERE id = ?`,
                params: [payload?.sabitlendi ? 1 : 0, payload.id],
            },
        ]);
        return { changes: 1 };
    }

    async update(item: Partial<NotVeGorevDto> & { id: number }): Promise<{ changes: number }> {
        const sql = `
            UPDATE DATA_NotVeGorev
            SET
              temin_dosya_id = ?,
              baslik = ?,
              icerik = ?,
              tip = ?,
              kategori = ?,
              oncelik = ?,
              vade_tarihi = ?,
              renk = ?,
              sabitlendi = ?,
              updated_at = CURRENT_TIMESTAMP
            WHERE id = ?
        `;
        const params = [
            item?.temin_dosya_id || null,
            item?.baslik,
            item?.icerik || "",
            item?.tip || "todo",
            item?.kategori || "Genel",
            item?.oncelik || "orta",
            item?.vade_tarihi || null,
            item?.renk || "slate",
            item?.sabitlendi ? 1 : 0,
            item.id,
        ];
        await this.sqlExecutor.transaction([{ sql, params }]);
        return { changes: 1 };
    }

    async delete(payload: { id: number }): Promise<{ deleted: boolean }> {
        await this.sqlExecutor.transaction([
            { sql: "DELETE FROM DATA_NotVeGorev WHERE id = ?", params: [payload.id] },
        ]);
        return { deleted: true };
    }
}
