import {
    AppError,
    failure,
    NotFoundError,
    type Result,
    type SqlExecutor,
    success,
} from "@worksuite-360/core";
import { Commission } from "../../../domain/commission/Commission";
import { ProcurementCommissionMember } from "../../../domain/commission/ProcurementCommission";
import type { ICommissionRepository } from "../../../application/contracts/ICommissionRepository";
import type { CreateEntity, UpdateEntity } from "@worksuite-360/core";

/**
 * Fiziksel `TANIM_Komisyon` tablosunun (`packages/database/src/tables/TANIM_Komisyon.ts`)
 * gerçek kolon sözleşmesi.
 */
interface RowCommission {
    id: number;
    ad: string;
    tur?: string | null;
    aciklama?: string | null;
    aktif_mi?: number | null;
}

/**
 * Fiziksel `DATA_TeminKomisyon` tablosunun (`packages/database/src/tables/DATA_TeminKomisyon.ts`)
 * gerçek kolon sözleşmesi.
 */
interface RowCommissionMember {
    id: number;
    temin_dosya_id: number;
    dosya_id?: number | null;
    komisyon_id: number;
    personel_id: number;
    ad_soyad: string;
    unvan?: string | null;
    gorev?: string | null;
    rol?: string | null;
    asli_yedek?: string | null;
    komisyon_turu?: string | null;
    birim_id?: number | null;
    birim?: string | null;
}

export class SqliteCommissionRepository implements ICommissionRepository {
    constructor(private readonly db: SqlExecutor) {}

    private async runSql(sql: string, params: readonly unknown[] = []): Promise<void> {
        if (this.db.execute) {
            await this.db.execute(sql, params);
        } else {
            await this.db.query(sql, params);
        }
    }

    private mapRowToCommission(row: RowCommission): Commission {
        return new Commission({
            id: row.id,
            name: row.ad,
            type: row.tur ?? null,
            description: row.aciklama ?? null,
            isActive: row.aktif_mi !== 0,
        });
    }

    private mapRowToMember(row: RowCommissionMember): ProcurementCommissionMember {
        return new ProcurementCommissionMember({
            id: row.id,
            procurementFileId: row.temin_dosya_id ?? row.dosya_id ?? 1,
            commissionId: row.komisyon_id ?? 1,
            personnelId: row.personel_id,
            fullName: row.ad_soyad || "Bilinmeyen Personel",
            title: row.unvan ?? null,
            duty: row.gorev ?? null,
            role: row.rol ?? row.asli_yedek ?? "Asil",
            commissionType: row.komisyon_turu ?? null,
            unitId: row.birim_id ?? null,
            unitName: row.birim ?? null,
        });
    }

    async getById(id: number): Promise<Result<Commission, AppError>> {
        try {
            const rows = await this.db.query<RowCommission>(
                `SELECT id, ad, tur, aciklama, aktif_mi FROM TANIM_Komisyon WHERE id = ?`,
                [id],
            );
            if (!rows.length) {
                return failure(
                    new NotFoundError({ resource: "Commission", resourceId: String(id) }),
                );
            }
            return success(this.mapRowToCommission(rows[0]));
        } catch (error) {
            return failure(
                error instanceof AppError
                    ? error
                    : new AppError({
                          code: "DB_ERROR",
                          message: error instanceof Error ? error.message : String(error),
                      }),
            );
        }
    }

    async getAll(): Promise<Result<Commission[], AppError>> {
        try {
            const rows = await this.db.query<RowCommission>(
                `SELECT id, ad, tur, aciklama, aktif_mi FROM TANIM_Komisyon ORDER BY ad ASC`,
            );
            return success(rows.map((r) => this.mapRowToCommission(r)));
        } catch (error) {
            return failure(
                error instanceof AppError
                    ? error
                    : new AppError({
                          code: "DB_ERROR",
                          message: error instanceof Error ? error.message : String(error),
                      }),
            );
        }
    }

    async exists(id: number): Promise<Result<boolean, AppError>> {
        try {
            const rows = await this.db.query<{ count: number }>(
                `SELECT COUNT(*) as count FROM TANIM_Komisyon WHERE id = ?`,
                [id],
            );
            return success((rows[0]?.count ?? 0) > 0);
        } catch (error) {
            return failure(
                error instanceof AppError
                    ? error
                    : new AppError({
                          code: "DB_ERROR",
                          message: error instanceof Error ? error.message : String(error),
                      }),
            );
        }
    }

    async create(
        data: CreateEntity<Commission, number>,
    ): Promise<Result<Commission, AppError>> {
        try {
            await this.runSql(
                `INSERT INTO TANIM_Komisyon (ad, tur, aciklama, aktif_mi) VALUES (?, ?, ?, ?)`,
                [
                    (data as any).name ?? (data as any).ad,
                    (data as any).type ?? (data as any).tur ?? null,
                    (data as any).description ?? (data as any).aciklama ?? null,
                    (data as any).isActive !== false ? 1 : 0,
                ],
            );
            const [lastRow] = await this.db.query<{ id: number }>(
                "SELECT last_insert_rowid() as id",
            );
            const insertedId = lastRow?.id ?? Date.now();
            return this.getById(insertedId);
        } catch (error) {
            return failure(
                error instanceof AppError
                    ? error
                    : new AppError({
                          code: "DB_INSERT_ERROR",
                          message: error instanceof Error ? error.message : String(error),
                      }),
            );
        }
    }

    async update(
        id: number,
        data: UpdateEntity<Commission>,
    ): Promise<Result<Commission, AppError>> {
        try {
            await this.runSql(
                `UPDATE TANIM_Komisyon SET
                    ad = COALESCE(?, ad),
                    tur = COALESCE(?, tur),
                    aciklama = COALESCE(?, aciklama),
                    aktif_mi = COALESCE(?, aktif_mi)
                 WHERE id = ?`,
                [
                    (data as any).name ?? null,
                    (data as any).type ?? null,
                    (data as any).description ?? null,
                    (data as any).isActive !== undefined ? ((data as any).isActive ? 1 : 0) : null,
                    id,
                ],
            );
            return this.getById(id);
        } catch (error) {
            return failure(
                error instanceof AppError
                    ? error
                    : new AppError({
                          code: "DB_UPDATE_ERROR",
                          message: error instanceof Error ? error.message : String(error),
                      }),
            );
        }
    }

    async delete(id: number): Promise<Result<void, AppError>> {
        try {
            await this.runSql(`DELETE FROM TANIM_Komisyon WHERE id = ?`, [id]);
            return success(undefined);
        } catch (error) {
            return failure(
                error instanceof AppError
                    ? error
                    : new AppError({
                          code: "DB_DELETE_ERROR",
                          message: error instanceof Error ? error.message : String(error),
                      }),
            );
        }
    }

    async findMembersByProcurementFileId(fileId: number): Promise<ProcurementCommissionMember[]> {
        const rows = await this.db.query<RowCommissionMember>(
            `SELECT id, temin_dosya_id, dosya_id, komisyon_id, personel_id,
                    ad_soyad, unvan, gorev, rol, asli_yedek, komisyon_turu, birim_id, birim
             FROM DATA_TeminKomisyon
             WHERE COALESCE(temin_dosya_id, dosya_id) = ?
             ORDER BY id ASC`,
            [fileId],
        );
        return rows.map((r) => this.mapRowToMember(r));
    }

    async saveMember(member: ProcurementCommissionMember): Promise<void> {
        await this.runSql(
            `INSERT INTO DATA_TeminKomisyon (
                temin_dosya_id, dosya_id, komisyon_id, personel_id,
                ad_soyad, unvan, gorev, rol, asli_yedek, komisyon_turu, birim_id, birim
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                member.procurementFileId,
                member.procurementFileId,
                member.commissionId || 1,
                member.personnelId,
                member.fullName,
                member.title ?? null,
                member.duty ?? null,
                member.role ?? "Asil",
                member.role ?? "Asil",
                member.commissionType ?? null,
                member.unitId ?? null,
                member.unitName ?? null,
            ],
        );
    }

    async removeMember(memberId: number): Promise<void> {
        await this.runSql(`DELETE FROM DATA_TeminKomisyon WHERE id = ?`, [memberId]);
    }
}
