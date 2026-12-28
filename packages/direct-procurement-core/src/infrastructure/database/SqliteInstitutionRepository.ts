import type { SqlExecutor } from "@worksuite-360/core";
import type {
    KurumButceOdenekDto,
    KurumDto,
    KurumKodSozluguDto,
    KurumMutationResult,
    KurumSaveInputDto,
} from "../../dependency-injection/IpcProcurementBridge";

const VALID_KURUM_COLUMNS = [
    "kurum_adi",
    "kurum_anteti",
    "makam_adi",
    "ust_kurum_adi",
    "logo_sol",
    "logo_sag",
    "logo_kurum",
    "limit_tipi",
    "finansman_kodu",
    "kurum_tipi",
    "alt_kurum_tipi",
    "alt_kurum_ozel_tanim",
    "alt_kurum_bizim",
    "alt_kurum_bulunma",
    "alt_kurum_sizin",
    "alt_kurum_onun",
    "alt_kurum_onlarin",
    "ebutce_kodu",
    "say2000i_kodu",
    "fonksiyonel_kod",
    "muhasebe_birim_kodu",
    "muhasebe_birim_adi",
    "harcama_birim_kodu",
    "harcama_birim_adi",
    "dtvt_kodu",
    "detsis_kodu",
    "konu_ortalama_siniri",
    "adres",
    "ilce",
    "posta_kodu",
    "il",
    "telefon",
    "faks",
    "eposta",
    "kep_adresi",
    "web_sitesi",
    "kurum_baskani",
    "baskan_unvani",
    "harcama_yetkilisi",
    "sunulacak_makam_secimi",
    "sunulacak_kurum_adi",
    "makam_adi_custom",
    "is_active",
    "is_deleted",
] as const;

const VALID_KURUM_COLUMN_SET = new Set<string>(VALID_KURUM_COLUMNS);

/**
 * SqliteInstitutionRepository
 *
 * `TANIM_Kurum`, `TANIM_ButceOdenek` ve `TANIM_KodSozlugu` için
 * tek kaynak SQLite veri erişim katmanı.
 */
export class SqliteInstitutionRepository {
    constructor(private readonly sqlExecutor: SqlExecutor) {}

    async get(params?: { id?: number }): Promise<KurumDto | null> {
        const targetId = Number(params?.id || 0);
        if (targetId > 0) {
            const rows = await this.sqlExecutor.query<KurumDto>(
                "SELECT * FROM TANIM_Kurum WHERE id = ? LIMIT 1",
                [targetId],
            );
            if (rows.length > 0) return rows[0];
        }

        const fallback = await this.sqlExecutor.query<KurumDto>(
            "SELECT * FROM TANIM_Kurum ORDER BY id ASC LIMIT 1",
        );
        return fallback[0] ?? null;
    }

    async list(): Promise<KurumDto[]> {
        try {
            return await this.sqlExecutor.query<KurumDto>(
                "SELECT * FROM TANIM_Kurum WHERE is_deleted = 0 OR is_deleted IS NULL ORDER BY id ASC",
            );
        } catch {
            return await this.sqlExecutor.query<KurumDto>("SELECT * FROM TANIM_Kurum ORDER BY id ASC");
        }
    }

    async save(params: KurumSaveInputDto): Promise<KurumMutationResult> {
        const idToUpdate = Number(params?.id || 1);
        if (!Number.isInteger(idToUpdate) || idToUpdate <= 0) {
            throw new Error("Geçersiz kurum kimliği.");
        }
        const data = params?.data ?? {};
        const keys = Object.keys(data).filter((k) => k !== "id" && VALID_KURUM_COLUMN_SET.has(k));
        const values = keys.map((k) => (data as Record<string, unknown>)[k] ?? "");

        const existing = await this.sqlExecutor.query<{ id: number }>(
            "SELECT id FROM TANIM_Kurum WHERE id = ? LIMIT 1",
            [idToUpdate],
        );

        if (existing.length > 0) {
            if (keys.length === 0) return { id: idToUpdate };
            const setClause = keys.map((k) => `${k} = ?`).join(", ");
            try {
                await this.sqlExecutor.transaction([
                    {
                        sql: `UPDATE TANIM_Kurum SET ${setClause}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
                        params: [...values, idToUpdate],
                    },
                ]);
            } catch (err) {
                const msg = err instanceof Error ? err.message : String(err);
                if (msg.includes("updated_at")) {
                    await this.sqlExecutor.transaction([
                        {
                            sql: `UPDATE TANIM_Kurum SET ${setClause} WHERE id = ?`,
                            params: [...values, idToUpdate],
                        },
                    ]);
                } else {
                    throw err;
                }
            }
        } else {
            const insertCols = ["id", ...keys];
            const placeholders = insertCols.map(() => "?").join(", ");
            await this.sqlExecutor.transaction([
                {
                    sql: `INSERT INTO TANIM_Kurum (${insertCols.join(", ")}) VALUES (${placeholders})`,
                    params: [idToUpdate, ...values],
                },
            ]);
        }

        return { id: idToUpdate };
    }

    async create(input: Partial<KurumDto>): Promise<KurumMutationResult> {
        const payload: Record<string, unknown> = {
            kurum_adi: input?.kurum_adi || "Yeni Kurum Profili",
            makam_adi: input?.makam_adi || "",
            sunulacak_makam_secimi: input?.sunulacak_makam_secimi || "makam",
            sunulacak_kurum_adi: input?.sunulacak_kurum_adi || "",
            makam_adi_custom: input?.makam_adi_custom || "",
            ust_kurum_adi: input?.ust_kurum_adi || "",
            kurum_anteti: input?.kurum_anteti || '[""]',
            limit_tipi: input?.limit_tipi || "diger",
            finansman_kodu: input?.finansman_kodu || "5",
            kurum_tipi: input?.kurum_tipi || "",
            alt_kurum_tipi: input?.alt_kurum_tipi || "belediye",
            detsis_kodu: input?.detsis_kodu || "",
            ebutce_kodu: input?.ebutce_kodu || "",
            say2000i_kodu: input?.say2000i_kodu || "",
            telefon: input?.telefon || "",
            eposta: input?.eposta || "",
            adres: input?.adres || "",
            kurum_baskani: input?.kurum_baskani || "",
            baskan_unvani: input?.baskan_unvani || "",
            harcama_yetkilisi: input?.harcama_yetkilisi || "",
            logo_kurum: input?.logo_kurum || "",
            logo_sol: input?.logo_sol || "",
            logo_sag: input?.logo_sag || "",
            is_active: 1,
            is_deleted: 0,
        };

        const keys = Object.keys(payload);
        const placeholders = keys.map(() => "?").join(", ");
        const values = keys.map((k) => payload[k]);

        await this.sqlExecutor.transaction([
            {
                sql: `INSERT INTO TANIM_Kurum (${keys.join(", ")}) VALUES (${placeholders})`,
                params: values,
            },
        ]);

        const rows = await this.sqlExecutor.query<{ id: number }>(
            "SELECT id FROM TANIM_Kurum WHERE kurum_adi = ? ORDER BY id DESC LIMIT 1",
            [payload.kurum_adi],
        );
        return { id: Number(rows[0]?.id ?? 0) };
    }

    async delete(params: {
        id: number;
        activeKurumId?: number | null;
    }): Promise<{ deleted: boolean }> {
        const id = Number(params?.id || 0);
        if (!Number.isInteger(id) || id <= 0) {
            throw new Error("Geçersiz kurum kimliği.");
        }
        if (params?.activeKurumId && id === Number(params.activeKurumId)) {
            throw new Error(
                "Aktif olan kurum profili silinemez. Lütfen önce başka bir profile geçiş yapın.",
            );
        }

        const countRows = await this.sqlExecutor.query<{ total: number }>(
            "SELECT COUNT(*) as total FROM TANIM_Kurum WHERE is_deleted = 0 OR is_deleted IS NULL",
        );
        if (Number(countRows[0]?.total ?? 0) <= 1) {
            throw new Error("Sistemde en az bir kurum profili kalmalıdır.");
        }

        try {
            await this.sqlExecutor.transaction([
                {
                    sql: "UPDATE TANIM_Kurum SET is_deleted = 1, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
                    params: [id],
                },
            ]);
        } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            if (msg.includes("updated_at")) {
                await this.sqlExecutor.transaction([
                    {
                        sql: "UPDATE TANIM_Kurum SET is_deleted = 1 WHERE id = ?",
                        params: [id],
                    },
                ]);
            } else {
                throw err;
            }
        }

        return { deleted: true };
    }

    async listButceOdenek(params?: { butceYili?: number }): Promise<KurumButceOdenekDto[]> {
        const year = Number(params?.butceYili || 0) || new Date().getFullYear();
        return await this.sqlExecutor.query<KurumButceOdenekDto>(
            "SELECT * FROM TANIM_ButceOdenek WHERE butce_yili = ? ORDER BY butce_kodu ASC",
            [year],
        );
    }

    async deleteButceOdenek(params: { id: number }): Promise<{ deleted: boolean }> {
        const id = Number(params?.id || 0);
        if (!Number.isInteger(id) || id <= 0) {
            throw new Error("Geçersiz bütçe ödenek kimliği.");
        }
        await this.sqlExecutor.transaction([
            {
                sql: "DELETE FROM TANIM_ButceOdenek WHERE id = ?",
                params: [id],
            },
        ]);
        return { deleted: true };
    }

    async listKodSozlugu(): Promise<KurumKodSozluguDto[]> {
        return await this.sqlExecutor.query<KurumKodSozluguDto>(
            "SELECT * FROM TANIM_KodSozlugu WHERE aktif_mi = 1",
        );
    }
}
