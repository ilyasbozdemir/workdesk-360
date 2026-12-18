import {
    AppError,
    failure,
    NotFoundError,
    type Result,
    type SqlExecutor,
    type SqlStatement,
    success,
} from "@worksuite-360/core";
import {
    RequirementItem,
    RequirementReport,
    type RequirementStatus,
} from "../../../domain/requirement/Requirement";
import type { IRequirementRepository } from "../../../application/contracts/IRequirementRepository";
import type { CreateEntity, UpdateEntity } from "@worksuite-360/core";

interface RowIhtiyacRaporu {
    id: number;
    rapor_no: string;
    baslik: string;
    gerekce?: string | null;
    birim_id?: number | null;
    birim_adi?: string | null;
    talep_eden_personel_id?: number | null;
    talep_eden_personel?: string | null;
    talep_eden_unvan?: string | null;
    tahmini_butce?: number | null;
    durum?: string | null;
    temin_dosya_id?: number | null;
    tarih?: string | null;
    onay_tarihi?: string | null;
    notlar?: string | null;
}

interface RowIhtiyacRaporuKalem {
    id: number;
    rapor_id: number;
    sira_no?: number | null;
    kalem_adi: string;
    tipi?: string | null;
    birim?: string | null;
    miktar: number;
    kdv_orani?: number | null;
    tasinir_kodu?: string | null;
    okas_kodu?: string | null;
    poz_no?: string | null;
    aciklama?: string | null;
    tahmini_birim_fiyat?: number | null;
}

export class SqliteRequirementRepository implements IRequirementRepository {
    constructor(private readonly db: SqlExecutor) {}

    private async runSql(sql: string, params: readonly unknown[] = []): Promise<void> {
        if (this.db.execute) {
            await this.db.execute(sql, params);
        } else {
            await this.db.query(sql, params);
        }
    }

    private async runStatements(statements: readonly SqlStatement[]): Promise<void> {
        if (statements.length === 0) return;
        if (this.db.transaction) {
            await this.db.transaction(statements);
            return;
        }
        for (const stmt of statements) {
            await this.runSql(stmt.sql, stmt.params ?? []);
        }
    }

    private mapItemRow(row: RowIhtiyacRaporuKalem): RequirementItem {
        return new RequirementItem({
            id: row.id,
            reportId: row.rapor_id,
            sequenceNumber: row.sira_no ?? 1,
            itemName: row.kalem_adi,
            itemType: row.tipi ?? "Mal",
            unit: row.birim ?? "Adet",
            quantity: Number(row.miktar ?? 1),
            vatRate: row.kdv_orani !== null && row.kdv_orani !== undefined ? Number(row.kdv_orani) : 20,
            movableCode: row.tasinir_kodu ?? null,
            okasCode: row.okas_kodu ?? null,
            positionNumber: row.poz_no ?? null,
            description: row.aciklama ?? null,
            estimatedUnitPrice:
                row.tahmini_birim_fiyat !== null && row.tahmini_birim_fiyat !== undefined
                    ? Number(row.tahmini_birim_fiyat)
                    : 0,
        });
    }

    private async fetchItemsMap(reportIds: number[]): Promise<Map<number, RequirementItem[]>> {
        const grouped = new Map<number, RequirementItem[]>();
        if (reportIds.length === 0) return grouped;

        const placeholders = reportIds.map(() => "?").join(", ");
        const itemRows = await this.db.query<RowIhtiyacRaporuKalem>(
            `SELECT * FROM DATA_IhtiyacRaporuKalem WHERE rapor_id IN (${placeholders}) ORDER BY sira_no ASC, id ASC`,
            reportIds,
        );
        for (const row of itemRows) {
            const list = grouped.get(row.rapor_id) ?? [];
            list.push(this.mapItemRow(row));
            grouped.set(row.rapor_id, list);
        }
        return grouped;
    }

    private mapRowToEntity(
        row: RowIhtiyacRaporu,
        items: RequirementItem[] = [],
    ): RequirementReport {
        return new RequirementReport({
            id: row.id,
            reportNumber: row.rapor_no,
            title: row.baslik,
            justification: row.gerekce ?? null,
            unitId: row.birim_id ?? null,
            unitName: row.birim_adi ?? null,
            requestingPersonnelId: row.talep_eden_personel_id ?? null,
            requestingPersonnelName: row.talep_eden_personel ?? null,
            requestingPersonnelTitle: row.talep_eden_unvan ?? null,
            status: (row.durum as RequirementStatus) ?? "taslak",
            procurementFileId: row.temin_dosya_id ?? null,
            reportDate: row.tarih ? new Date(row.tarih) : undefined,
            approvalDate: row.onay_tarihi ? new Date(row.onay_tarihi) : null,
            estimatedBudget: row.tahmini_butce ?? 0,
            notes: row.notlar ?? null,
            items,
        });
    }

    private buildItemInsertStatement(
        reportId: number,
        item: RequirementItem,
        index: number,
    ): SqlStatement {
        return {
            sql: `INSERT INTO DATA_IhtiyacRaporuKalem (
                    rapor_id, sira_no, kalem_adi, tipi, birim, miktar,
                    kdv_orani, tasinir_kodu, okas_kodu, poz_no, aciklama, tahmini_birim_fiyat
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            params: [
                reportId,
                item.sequenceNumber ?? index + 1,
                item.itemName,
                item.itemType ?? "Mal",
                item.unit ?? "Adet",
                item.quantity,
                item.vatRate ?? 20,
                item.movableCode ?? null,
                item.okasCode ?? null,
                item.positionNumber ?? null,
                item.description ?? null,
                item.estimatedUnitPrice ?? 0,
            ],
        };
    }

    async getById(id: number): Promise<Result<RequirementReport, AppError>> {
        try {
            const rows = await this.db.query<RowIhtiyacRaporu>(
                `SELECT * FROM DATA_IhtiyacRaporu WHERE id = ?`,
                [id],
            );
            if (!rows.length) {
                return failure(new NotFoundError({ resource: "RequirementReport", resourceId: String(id) }));
            }
            const itemsMap = await this.fetchItemsMap([id]);
            return success(this.mapRowToEntity(rows[0]!, itemsMap.get(id) ?? []));
        } catch (error) {
            return failure(
                error instanceof AppError ? error : new AppError({
                    code: "DB_ERROR",
                    message: error instanceof Error ? error.message : String(error),
                }),
            );
        }
    }

    async getAll(): Promise<Result<RequirementReport[], AppError>> {
        try {
            const rows = await this.db.query<RowIhtiyacRaporu>(
                `SELECT * FROM DATA_IhtiyacRaporu ORDER BY id DESC`,
            );
            const itemsMap = await this.fetchItemsMap(rows.map((r) => r.id));
            return success(rows.map((r) => this.mapRowToEntity(r, itemsMap.get(r.id) ?? [])));
        } catch (error) {
            return failure(
                error instanceof AppError ? error : new AppError({
                    code: "DB_ERROR",
                    message: error instanceof Error ? error.message : String(error),
                }),
            );
        }
    }

    async exists(id: number): Promise<Result<boolean, AppError>> {
        try {
            const rows = await this.db.query<{ count: number }>(
                `SELECT COUNT(*) as count FROM DATA_IhtiyacRaporu WHERE id = ?`,
                [id],
            );
            return success((rows[0]?.count ?? 0) > 0);
        } catch (error) {
            return failure(
                error instanceof AppError ? error : new AppError({
                    code: "DB_ERROR",
                    message: error instanceof Error ? error.message : String(error),
                }),
            );
        }
    }

    async create(
        data: CreateEntity<RequirementReport, number>,
    ): Promise<Result<RequirementReport, AppError>> {
        try {
            const approvalDateIso =
                data.approvalDate instanceof Date
                    ? data.approvalDate.toISOString().slice(0, 10)
                    : null;
            await this.runSql(
                `INSERT INTO DATA_IhtiyacRaporu (
                    rapor_no, baslik, gerekce, birim_id, birim_adi,
                    talep_eden_personel_id, talep_eden_personel,
                    tahmini_butce, durum, temin_dosya_id, onay_tarihi
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                [
                    data.reportNumber,
                    data.title,
                    data.justification ?? null,
                    data.unitId ?? null,
                    data.unitName ?? null,
                    data.requestingPersonnelId ?? null,
                    data.requestingPersonnelName ?? null,
                    data.estimatedBudget ?? 0,
                    data.status ?? "taslak",
                    data.procurementFileId ?? null,
                    approvalDateIso,
                ],
            );
            const [lastRow] = await this.db.query<{ id: number }>("SELECT last_insert_rowid() as id");
            const insertedId = lastRow?.id ?? Date.now();
            const items = Array.isArray((data as { items?: readonly RequirementItem[] }).items)
                ? (data as { items?: readonly RequirementItem[] }).items!
                : [];
            if (items.length > 0) {
                const stmts = items.map((item, idx) =>
                    this.buildItemInsertStatement(insertedId, item, idx),
                );
                await this.runStatements(stmts);
            }
            return this.getById(insertedId);
        } catch (error) {
            return failure(
                error instanceof AppError ? error : new AppError({
                    code: "DB_INSERT_ERROR",
                    message: error instanceof Error ? error.message : String(error),
                }),
            );
        }
    }

    async update(
        id: number,
        data: UpdateEntity<RequirementReport>,
    ): Promise<Result<RequirementReport, AppError>> {
        try {
            const payload = data as Partial<RequirementReport> & {
                items?: readonly RequirementItem[];
                status?: RequirementStatus;
                approvalDate?: Date | null;
                procurementFileId?: number | null;
                unitId?: number | null;
                unitName?: string | null;
                requestingPersonnelId?: number | null;
                requestingPersonnelName?: string | null;
            };
            const approvalDateIso =
                payload.approvalDate instanceof Date
                    ? payload.approvalDate.toISOString().slice(0, 10)
                    : null;

            const stmts: SqlStatement[] = [
                {
                    sql: `UPDATE DATA_IhtiyacRaporu SET
                            baslik = COALESCE(?, baslik),
                            gerekce = COALESCE(?, gerekce),
                            birim_id = COALESCE(?, birim_id),
                            birim_adi = COALESCE(?, birim_adi),
                            talep_eden_personel_id = COALESCE(?, talep_eden_personel_id),
                            talep_eden_personel = COALESCE(?, talep_eden_personel),
                            tahmini_butce = COALESCE(?, tahmini_butce),
                            durum = COALESCE(?, durum),
                            temin_dosya_id = COALESCE(?, temin_dosya_id),
                            onay_tarihi = COALESCE(?, onay_tarihi),
                            updated_at = CURRENT_TIMESTAMP
                          WHERE id = ?`,
                    params: [
                        payload.title ?? null,
                        payload.justification ?? null,
                        payload.unitId ?? null,
                        payload.unitName ?? null,
                        payload.requestingPersonnelId ?? null,
                        payload.requestingPersonnelName ?? null,
                        payload.estimatedBudget ?? null,
                        payload.status ?? null,
                        payload.procurementFileId ?? null,
                        approvalDateIso,
                        id,
                    ],
                },
            ];

            if (Array.isArray(payload.items)) {
                stmts.push({
                    sql: `DELETE FROM DATA_IhtiyacRaporuKalem WHERE rapor_id = ?`,
                    params: [id],
                });
                for (let idx = 0; idx < payload.items.length; idx++) {
                    stmts.push(
                        this.buildItemInsertStatement(id, payload.items[idx]!, idx),
                    );
                }
            }

            await this.runStatements(stmts);
            return this.getById(id);
        } catch (error) {
            return failure(
                error instanceof AppError ? error : new AppError({
                    code: "DB_UPDATE_ERROR",
                    message: error instanceof Error ? error.message : String(error),
                }),
            );
        }
    }

    async delete(id: number): Promise<Result<void, AppError>> {
        try {
            await this.runSql(`DELETE FROM DATA_IhtiyacRaporu WHERE id = ?`, [id]);
            return success(undefined);
        } catch (error) {
            return failure(
                error instanceof AppError ? error : new AppError({
                    code: "DB_DELETE_ERROR",
                    message: error instanceof Error ? error.message : String(error),
                }),
            );
        }
    }

    async findByReportNumber(reportNumber: string): Promise<RequirementReport | null> {
        const rows = await this.db.query<RowIhtiyacRaporu>(
            `SELECT * FROM DATA_IhtiyacRaporu WHERE rapor_no = ? LIMIT 1`,
            [reportNumber],
        );
        if (!rows[0]) return null;
        const itemsMap = await this.fetchItemsMap([rows[0].id]);
        return this.mapRowToEntity(rows[0], itemsMap.get(rows[0].id) ?? []);
    }

    async findByUnitId(unitId: number): Promise<RequirementReport[]> {
        const rows = await this.db.query<RowIhtiyacRaporu>(
            `SELECT * FROM DATA_IhtiyacRaporu WHERE birim_id = ? ORDER BY id DESC`,
            [unitId],
        );
        const itemsMap = await this.fetchItemsMap(rows.map((r) => r.id));
        return rows.map((r) => this.mapRowToEntity(r, itemsMap.get(r.id) ?? []));
    }
}
