import type { SqlExecutor } from "@worksuite-360/core";
import type {
    ClosingCloseInputDto,
    ClosingMutationResultDto,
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
}
