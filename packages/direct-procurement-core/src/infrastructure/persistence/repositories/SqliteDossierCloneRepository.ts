import {
    AppError,
    failure,
    NotFoundError,
    type Result,
    type SqlExecutor,
    type SqlStatement,
    success,
} from "@worksuite-360/core";
import type {
    CloneDossierCommand,
    DossierCounts,
    IDossierCloneRepository,
} from "../../../application/contracts/IDossierCloneRepository";
import {
    buildCleanClonePayload,
    type CloneDossierSource,
    type CloneDossierResult,
    extractMaxTeminSeq,
    resolveCloneTargetYear,
} from "../../../application/usecases/CloneDossier";

export class SqliteDossierCloneRepository implements IDossierCloneRepository {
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

    async calculateNextTeminNo(
        targetYear: number,
        existingFiles: readonly CloneDossierSource[] = [],
    ): Promise<string> {
        let maxSeq = extractMaxTeminSeq(existingFiles, targetYear, 0);
        const rows = await this.db.query<{ temin_no?: string | null; butce_yili?: number | null }>(
            `SELECT temin_no, butce_yili FROM DATA_TeminDosyasi`,
        );
        maxSeq = extractMaxTeminSeq(rows, targetYear, maxSeq);
        return `${targetYear}/${maxSeq + 1}`;
    }

    async getDossierCounts(dosyaId: number): Promise<DossierCounts> {
        if (!dosyaId) {
            return { itemCount: 0, firmCount: 0, commissionCount: 0 };
        }
        const [itemRows, firmRows, commRows] = await Promise.all([
            this.db.query<{ cnt: number }>(
                `SELECT COUNT(*) as cnt FROM DATA_TeminKalem WHERE temin_dosya_id = ?`,
                [dosyaId],
            ),
            this.db.query<{ cnt: number }>(
                `SELECT COUNT(*) as cnt FROM DATA_TeminFirma WHERE temin_dosya_id = ?`,
                [dosyaId],
            ),
            this.db.query<{ cnt: number }>(
                `SELECT COUNT(*) as cnt FROM DATA_TeminKomisyon WHERE temin_dosya_id = ?`,
                [dosyaId],
            ),
        ]);

        return {
            itemCount: Number(itemRows[0]?.cnt ?? 0),
            firmCount: Number(firmRows[0]?.cnt ?? 0),
            commissionCount: Number(commRows[0]?.cnt ?? 0),
        };
    }

    private buildChildStatements(
        targetDosyaExpr: string,
        fixedDosyaId: number | null,
        shouldCloneItems: boolean,
        oldItems: readonly Record<string, any>[],
        shouldCloneFirms: boolean,
        oldFirms: readonly Record<string, any>[],
        shouldCloneCommissions: boolean,
        oldCommissions: readonly Record<string, any>[],
    ): SqlStatement[] {
        const childStatements: SqlStatement[] = [];
        const withTargetParam = (restParams: unknown[]): unknown[] =>
            fixedDosyaId !== null ? [fixedDosyaId, ...restParams] : restParams;

        if (shouldCloneItems) {
            for (const it of oldItems) {
                childStatements.push({
                    sql: `INSERT INTO DATA_TeminKalem
                          (temin_dosya_id, kalem_adi, aciklama, birim, miktar, tasinir_kodu, okas_kodu, kdv_orani, tipi)
                          VALUES (${targetDosyaExpr}, ?, ?, ?, ?, ?, ?, ?, ?)`,
                    params: withTargetParam([
                        it.kalem_adi || it.malzeme_adi || "",
                        it.aciklama || "",
                        it.birim || "Adet",
                        it.miktar || 1,
                        it.tasinir_kodu || "",
                        it.okas_kodu || "",
                        it.kdv_orani ?? 20,
                        it.tipi || "Mal",
                    ]),
                });
            }
        }

        if (shouldCloneFirms) {
            for (const f of oldFirms) {
                childStatements.push({
                    sql: `INSERT INTO DATA_TeminFirma
                          (temin_dosya_id, firma_id, ilgili_kisi_id, unvan, ilgili_kisi, telefon, email, teklif_toplami_kurus, teklif_durumu, aktif_mi)
                          VALUES (${targetDosyaExpr}, ?, ?, ?, ?, ?, ?, NULL, 'Davet Edildi', 1)`,
                    params: withTargetParam([
                        f.firma_id,
                        f.ilgili_kisi_id || null,
                        f.unvan,
                        f.ilgili_kisi || f.yetkili_ad_soyad || null,
                        f.telefon || null,
                        f.email || null,
                    ]),
                });
            }
        }

        if (shouldCloneCommissions) {
            for (const c of oldCommissions) {
                childStatements.push({
                    sql: `INSERT INTO DATA_TeminKomisyon
                          (temin_dosya_id, komisyon_id, personel_id, ad_soyad, unvan, gorev, rol, komisyon_turu, belgede_goster, vekalet_unvani, baslangic_tarihi, bitis_tarihi, belge_kapsami, hedef_belgeler, asli_yedek, kaynak)
                          VALUES (${targetDosyaExpr}, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'klon')`,
                    params: withTargetParam([
                        c.komisyon_id || null,
                        c.personel_id || null,
                        c.ad_soyad || "",
                        c.unvan || "",
                        c.gorev || c.gorevi || "Üye",
                        c.rol || "Üye",
                        c.komisyon_turu || "",
                        c.belgede_goster ?? 1,
                        c.vekalet_unvani || null,
                        c.baslangic_tarihi || null,
                        c.bitis_tarihi || null,
                        c.belge_kapsami || "tumu",
                        c.hedef_belgeler || '["*"]',
                        c.asli_yedek || (c.asil_mi === 0 ? "Yedek" : "Asil"),
                    ]),
                });
            }
        }

        return childStatements;
    }

    private async resolveCommittedParentId(
        txResult: unknown,
        columns: readonly string[],
        payload: Record<string, unknown>,
    ): Promise<number> {
        if (Array.isArray(txResult) && txResult[0] && typeof txResult[0] === "object") {
            const rawRowId = (txResult[0] as { lastInsertRowid?: number | bigint }).lastInsertRowid;
            if (rawRowId !== undefined && rawRowId !== null) {
                const parsed = Number(rawRowId);
                if (parsed > 0) return parsed;
            }
        }

        const hasTeminNo = columns.includes("temin_no") && typeof payload.temin_no === "string";
        const hasCreatedAt = columns.includes("created_at") && typeof payload.created_at === "string";

        if (hasTeminNo && hasCreatedAt) {
            const rows = await this.db.query<{ id: number }>(
                `SELECT id FROM DATA_TeminDosyasi WHERE temin_no = ? AND created_at = ? ORDER BY id DESC LIMIT 1`,
                [payload.temin_no, payload.created_at],
            );
            if (rows[0]?.id) return Number(rows[0].id);
        }
        if (hasTeminNo) {
            const rows = await this.db.query<{ id: number }>(
                `SELECT id FROM DATA_TeminDosyasi WHERE temin_no = ? ORDER BY id DESC LIMIT 1`,
                [payload.temin_no],
            );
            if (rows[0]?.id) return Number(rows[0].id);
        }

        const rows = await this.db.query<{ id: number }>(
            `SELECT id FROM DATA_TeminDosyasi ORDER BY id DESC LIMIT 1`,
        );
        return Number(rows[0]?.id ?? 0);
    }

    async cloneDossier(
        command: CloneDossierCommand,
    ): Promise<Result<CloneDossierResult, AppError>> {
        try {
            const dbSourceRows = await this.db.query<CloneDossierSource>(
                `SELECT * FROM DATA_TeminDosyasi WHERE id = ? LIMIT 1`,
                [command.sourceDossierId],
            );
            const sourceRow = dbSourceRows[0] ?? command.sourceOverride;
            if (!sourceRow) {
                return failure(
                    new NotFoundError({
                        resource: "DATA_TeminDosyasi",
                        resourceId: String(command.sourceDossierId),
                        message: `Klonlanacak dosya bulunamadı: #${command.sourceDossierId}`,
                    }),
                );
            }

            const mergedSource: CloneDossierSource = command.sourceOverride
                ? { ...sourceRow, ...command.sourceOverride, id: command.sourceDossierId }
                : sourceRow;

            const options = command.options;
            const targetYear = resolveCloneTargetYear(options);
            const finalTeminNo =
                options?.temin_no?.trim() ||
                (await this.calculateNextTeminNo(targetYear, command.existingFiles ?? []));

            const shouldCloneItems = options?.cloneItems !== false;
            const shouldCloneFirms = options?.cloneFirms !== false;
            const shouldCloneCommissions = options?.cloneCommissions === true;

            const [oldItems, oldFirms, oldCommissions] = await Promise.all([
                shouldCloneItems
                    ? this.db.query<Record<string, any>>(
                          `SELECT * FROM DATA_TeminKalem WHERE temin_dosya_id = ? ORDER BY id ASC`,
                          [command.sourceDossierId],
                      )
                    : Promise.resolve([]),
                shouldCloneFirms
                    ? this.db.query<Record<string, any>>(
                          `SELECT * FROM DATA_TeminFirma WHERE temin_dosya_id = ?`,
                          [command.sourceDossierId],
                      )
                    : Promise.resolve([]),
                shouldCloneCommissions
                    ? this.db.query<Record<string, any>>(
                          `SELECT * FROM DATA_TeminKomisyon WHERE temin_dosya_id = ?`,
                          [command.sourceDossierId],
                      )
                    : Promise.resolve([]),
            ]);

            const payload = buildCleanClonePayload(mergedSource, finalTeminNo, options);
            const tableInfo = await this.db.query<{ name: string }>(
                `PRAGMA table_info(DATA_TeminDosyasi)`,
            );
            const validCols =
                tableInfo.length > 0
                    ? new Set(tableInfo.map((c) => c.name))
                    : null;
            const columns = validCols
                ? Object.keys(payload).filter((k) => validCols.has(k))
                : Object.keys(payload);
            const placeholders = columns.map(() => "?").join(", ");
            const values = columns.map((k) => payload[k]);

            const parentInsertStmt: SqlStatement = {
                sql: `INSERT INTO DATA_TeminDosyasi (${columns.join(", ")}) VALUES (${placeholders})`,
                params: values,
            };

            let newId = 0;

            if (typeof this.db.transaction === "function") {
                const atomicChildStatements = this.buildChildStatements(
                    `(SELECT MAX(id) FROM DATA_TeminDosyasi)`,
                    null,
                    shouldCloneItems,
                    oldItems,
                    shouldCloneFirms,
                    oldFirms,
                    shouldCloneCommissions,
                    oldCommissions,
                );
                const txResult = await this.db.transaction([
                    parentInsertStmt,
                    ...atomicChildStatements,
                ]);
                newId = await this.resolveCommittedParentId(txResult, columns, payload);
                if (!newId) {
                    return failure(
                        new AppError({
                            code: "DOSSIER_CLONE_INSERT_ERROR",
                            message: "Klonlanan dosya kaydı veritabanına eklenemedi.",
                        }),
                    );
                }
            } else {
                await this.runSql(parentInsertStmt.sql, parentInsertStmt.params);
                const lastRows = await this.db.query<{ id: number }>(
                    `SELECT last_insert_rowid() as id`,
                );
                newId = Number(lastRows[0]?.id ?? 0);
                if (!newId) {
                    return failure(
                        new AppError({
                            code: "DOSSIER_CLONE_INSERT_ERROR",
                            message: "Klonlanan dosya kaydı veritabanına eklenemedi.",
                        }),
                    );
                }

                const fallbackChildStatements = this.buildChildStatements(
                    "?",
                    newId,
                    shouldCloneItems,
                    oldItems,
                    shouldCloneFirms,
                    oldFirms,
                    shouldCloneCommissions,
                    oldCommissions,
                );
                try {
                    await this.runStatements(fallbackChildStatements);
                } catch (childErr) {
                    // Transaction desteği olmayan test adaptörlerinde yetim başlık satırını temizle
                    try {
                        await this.runSql(`DELETE FROM DATA_TeminDosyasi WHERE id = ?`, [newId]);
                    } catch {}
                    throw childErr;
                }
            }

            return success({
                success: true,
                newId,
                nextTeminNo: finalTeminNo,
                clonedItemCount: shouldCloneItems ? oldItems.length : 0,
                clonedFirmCount: shouldCloneFirms ? oldFirms.length : 0,
                clonedCommissionCount: shouldCloneCommissions ? oldCommissions.length : 0,
            });
        } catch (error) {
            return failure(
                error instanceof AppError
                    ? error
                    : new AppError({
                          code: "DOSSIER_CLONE_ERROR",
                          message: error instanceof Error ? error.message : String(error),
                      }),
            );
        }
    }
}
