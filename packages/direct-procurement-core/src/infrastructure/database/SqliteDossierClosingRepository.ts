import type { SqlExecutor } from "@worksuite-360/core";
import type {
    ClosingCloseInputDto,
    ClosingMutationResultDto,
    ClosingNormalizeTeminNosResultDto,
    ClosingSetLockInputDto,
    ClosingUpdateEkapInputDto,
} from "../../dependency-injection/IpcProcurementBridge";

function assertDossierId(rawId: unknown): number {
    const id = Number(rawId);
    if (!Number.isInteger(id) || id <= 0) {
        throw new Error("Geçersiz dosya kimliği.");
    }
    return id;
}

/**
 * SqliteDossierClosingRepository
 *
 * Dosya kapatma, kilitleme ve EKAP durum güncelleme işlemleri için
 * tek kaynak SQLite veri erişim katmanı.
 */
export class SqliteDossierClosingRepository {
    constructor(private readonly sqlExecutor: SqlExecutor) {}

    async listDossiers(): Promise<Record<string, unknown>[]> {
        try {
            return await this.sqlExecutor.query<Record<string, unknown>>(
                `SELECT d.*,
                  (SELECT COUNT(*) FROM DATA_TeminBelgeSnapshot s WHERE s.dosya_id = d.id AND COALESCE(s.is_deleted, 0) = 0) AS ready_count
                 FROM DATA_TeminDosyasi d
                 WHERE COALESCE(d.is_deleted, 0) = 0
                 ORDER BY d.id DESC`,
            );
        } catch {
            try {
                return await this.sqlExecutor.query<Record<string, unknown>>(
                    `SELECT * FROM DATA_TeminDosyasi WHERE COALESCE(is_deleted, 0) = 0 ORDER BY id DESC`,
                );
            } catch {
                return await this.sqlExecutor.query<Record<string, unknown>>(
                    `SELECT * FROM DATA_TeminDosyasi ORDER BY id DESC`,
                );
            }
        }
    }

    async setLock(params: ClosingSetLockInputDto): Promise<ClosingMutationResultDto> {
        const id = assertDossierId(params?.id);
        const isLocked = params?.isLocked ? 1 : 0;
        const lockReason =
            typeof params?.lockReason === "string" && params.lockReason.trim().length > 0
                ? params.lockReason.trim()
                : null;

        const existing = await this.sqlExecutor.query<{ id: number }>(
            "SELECT id FROM DATA_TeminDosyasi WHERE id = ? LIMIT 1",
            [id],
        );
        if (!existing.length) {
            throw new Error("Dosya bulunamadı.");
        }

        await this.sqlExecutor.transaction([
            {
                sql: `UPDATE DATA_TeminDosyasi SET is_locked = ?, lock_reason = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
                params: [isLocked, lockReason, id],
            },
        ]);
        return { updated: true };
    }

    async close(params: ClosingCloseInputDto): Promise<ClosingMutationResultDto> {
        const id = assertDossierId(params?.id);
        const existing = await this.sqlExecutor.query<{ id: number }>(
            "SELECT id FROM DATA_TeminDosyasi WHERE id = ? LIMIT 1",
            [id],
        );
        if (!existing.length) {
            throw new Error("Dosya bulunamadı.");
        }

        await this.sqlExecutor.transaction([
            {
                sql: `UPDATE DATA_TeminDosyasi SET status = 'kapandi', dosya_kapali_mi = 1, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
                params: [id],
            },
        ]);
        return { updated: true };
    }

    async updateEkap(params: ClosingUpdateEkapInputDto): Promise<ClosingMutationResultDto> {
        const id = assertDossierId(params?.id);
        const ekapNo =
            typeof params?.ekapNo === "string" && params.ekapNo.trim().length > 0
                ? params.ekapNo.trim()
                : null;
        const isEkapSent = params?.isEkapSent ? 1 : 0;

        const existing = await this.sqlExecutor.query<{ id: number }>(
            "SELECT id FROM DATA_TeminDosyasi WHERE id = ? LIMIT 1",
            [id],
        );
        if (!existing.length) {
            throw new Error("Dosya bulunamadı.");
        }

        await this.sqlExecutor.transaction([
            {
                sql: `UPDATE DATA_TeminDosyasi SET ekap_no = ?, is_ekap_sent = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
                params: [ekapNo, isEkapSent, id],
            },
        ]);
        return { updated: true };
    }

    async normalizeTeminNos(): Promise<ClosingNormalizeTeminNosResultDto> {
        const rows = await this.listDossiers();
        const updates: Array<{ sql: string; params: unknown[] }> = [];

        for (const row of rows) {
            const id = Number(row.id);
            if (!Number.isInteger(id) || id <= 0) continue;

            const rawNo = String(row.temin_no ?? "").trim();
            if (!/^\d+$/.test(rawNo)) continue;

            const parsedButceYili = Number(row.butce_yili);
            let year: number | null =
                Number.isFinite(parsedButceYili) && parsedButceYili > 1900
                    ? Math.trunc(parsedButceYili)
                    : null;

            if (year === null) {
                const dateCandidates = [
                    row.temin_tarihi,
                    row.tarih,
                    row.onay_tarihi,
                    row.dosya_acilis_tarihi,
                    row.created_at,
                    row.updated_at,
                ];
                for (const candidate of dateCandidates) {
                    const m = String(candidate ?? "")
                        .trim()
                        .match(/^(\d{4})-\d{2}-\d{2}/);
                    if (m) {
                        year = Number(m[1]);
                        break;
                    }
                }
            }

            if (!year || year <= 1900) continue;

            const nextTeminNo = `${year}/${rawNo}`;
            updates.push({
                sql: `UPDATE DATA_TeminDosyasi SET temin_no = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
                params: [nextTeminNo, id],
            });
        }

        if (updates.length > 0) {
            await this.sqlExecutor.transaction(updates);
        }

        return { updatedCount: updates.length };
    }
}
