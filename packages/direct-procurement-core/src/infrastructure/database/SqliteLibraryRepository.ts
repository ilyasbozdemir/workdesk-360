import type { SqlExecutor } from "@worksuite-360/core";

export interface KutuphaneGrupInput {
    id?: number;
    parent_id?: number | null;
    ad: string;
    renk?: string;
    ikon?: string;
    sira?: number;
}

export interface KutuphaneBelgeFilter {
    grup_id?: number | null;
    cop_kutusu?: boolean;
    arsiv_mi?: boolean;
    favori_mi?: boolean;
    q?: string;
}

export interface KutuphaneBelgeCreateInput {
    grup_id?: number | null;
    ad: string;
    etiketler?: unknown[];
    icerik_html?: string;
    kosullar_json?: string | unknown[];
}

export interface KutuphaneRevisionInput {
    belge_id: number;
    etiket?: string;
    not?: string;
    icerik_html?: string;
    kosullar_json?: string | unknown[];
}

export interface KutuphaneBelgeMetaInput {
    id: number;
    ad?: string;
    grup_id?: number | null;
    etiketler?: string | unknown[];
    arsiv_mi?: boolean;
    favori_mi?: boolean;
    aktif_surum_id?: number;
}

export interface KutuphaneYerTutucuFilter {
    kapsam?: string;
    kapsam_id?: number | null;
}

export interface KutuphaneYerTutucuInput {
    id?: number;
    kapsam?: string;
    kapsam_id?: number | null;
    anahtar?: string;
    etiket?: string;
    tip?: string;
    varsayilan?: string | null;
    secenekler_json?: string | null;
    kaynak?: string;
    sira?: number;
}

export interface KutuphaneRenameKeyInput {
    yerTutucuId?: number;
    eskiAnahtar: string;
    yeniAnahtar: string;
    belgeIds?: number[];
}

export interface KutuphaneDosyayaBaglaInput {
    dosyaId: number;
    belgeId: number;
    surumNo?: string | number;
    baslik?: string;
    dondurulmusHtml?: string;
    doldurulanDegerler?: Record<string, unknown>;
    olusturan?: string;
}

export interface KutuphaneSablonaYayinlaInput {
    belgeId: number;
    surumNo?: string | number;
    ad: string;
    compileEdilmisMustacheHtml?: string;
    kategori?: string;
}

/**
 * SqliteLibraryRepository
 *
 * Belgelerim kütüphanesi (`DATA_KutuphaneGrup`, `DATA_KutuphaneBelge`,
 * `DATA_KutuphaneBelgeSurum`, `DATA_KutuphaneYerTutucu`), dosya ek belgeleri
 * (`DATA_DosyaRevizyon`) ve şablona yayınlama (`TANIM_Sablon`) için
 * tek kaynak SQLite veri erişim katmanı.
 */
export class SqliteLibraryRepository {
    constructor(
        private readonly sqlExecutor: SqlExecutor & {
            run?: (
                sql: string,
                params?: unknown[],
            ) => Promise<{ changes?: number; lastInsertRowid?: number | bigint }>;
        },
    ) {}

    private async execRun(
        sql: string,
        params: unknown[] = [],
    ): Promise<{ changes: number; lastInsertRowid: number }> {
        if (typeof this.sqlExecutor.run === "function") {
            const res = await this.sqlExecutor.run(sql, params);
            return {
                changes: Number(res?.changes ?? 0),
                lastInsertRowid: Number(res?.lastInsertRowid ?? 0),
            };
        }
        await this.sqlExecutor.transaction([{ sql, params }]);
        const [last] = await this.sqlExecutor.query<{ id: number }>(
            "SELECT last_insert_rowid() as id",
        );
        return { changes: 1, lastInsertRowid: Number(last?.id ?? 0) };
    }

    // -------------------------------------------------------------
    // 1. GRUP / KLASÖR
    // -------------------------------------------------------------
    async listGroups(): Promise<Record<string, unknown>[]> {
        return this.sqlExecutor.query<Record<string, unknown>>(
            "SELECT * FROM DATA_KutuphaneGrup ORDER BY sira ASC, ad ASC",
        );
    }

    async saveGroup(payload: KutuphaneGrupInput): Promise<number> {
        const { id, parent_id, ad, renk, ikon, sira } = payload;
        if (id) {
            await this.sqlExecutor.transaction([
                {
                    sql: `UPDATE DATA_KutuphaneGrup
                          SET parent_id = ?, ad = ?, renk = ?, ikon = ?, sira = ?
                          WHERE id = ?`,
                    params: [parent_id || null, ad, renk || "blue", ikon || "Folder", sira || 0, id],
                },
            ]);
            return id;
        }
        const info = await this.execRun(
            `INSERT INTO DATA_KutuphaneGrup (parent_id, ad, renk, ikon, sira)
             VALUES (?, ?, ?, ?, ?)`,
            [parent_id || null, ad, renk || "blue", ikon || "Folder", sira || 0],
        );
        return info.lastInsertRowid;
    }

    async deleteGroup(id: number): Promise<void> {
        await this.sqlExecutor.transaction([
            { sql: "DELETE FROM DATA_KutuphaneGrup WHERE id = ?", params: [id] },
        ]);
    }

    // -------------------------------------------------------------
    // 2. BELGE VE SÜRÜM
    // -------------------------------------------------------------
    async listDocuments(filters: KutuphaneBelgeFilter = {}): Promise<Record<string, unknown>[]> {
        const { grup_id, cop_kutusu, arsiv_mi, favori_mi, q } = filters;

        let query = `
          SELECT b.*,
                 s.surum_no as aktif_surum_no,
                 s.etiket as aktif_surum_etiket,
                 s.icerik_html as aktif_icerik_html,
                 s.created_at as son_guncelleme_at
          FROM DATA_KutuphaneBelge b
          LEFT JOIN DATA_KutuphaneBelgeSurum s ON b.aktif_surum_id = s.id
          WHERE 1=1
        `;
        const params: unknown[] = [];

        if (cop_kutusu) {
            query += " AND b.silindi_at IS NOT NULL";
        } else {
            query += " AND b.silindi_at IS NULL";
            if (grup_id !== undefined && grup_id !== null) {
                query += " AND b.grup_id = ?";
                params.push(grup_id);
            }
            if (arsiv_mi !== undefined) {
                query += " AND b.arsiv_mi = ?";
                params.push(arsiv_mi ? 1 : 0);
            }
            if (favori_mi !== undefined) {
                query += " AND b.favori_mi = ?";
                params.push(favori_mi ? 1 : 0);
            }
        }

        if (q && String(q).trim() !== "") {
            query += " AND (b.ad LIKE ? OR s.icerik_html LIKE ?)";
            const searchPattern = `%${String(q).trim()}%`;
            params.push(searchPattern, searchPattern);
        }

        query += " ORDER BY b.id DESC";
        return this.sqlExecutor.query<Record<string, unknown>>(query, params);
    }

    async getDocument(
        belgeId: number,
    ): Promise<{ belge: Record<string, unknown>; surumler: Record<string, unknown>[] } | null> {
        const rows = await this.sqlExecutor.query<Record<string, unknown>>(
            "SELECT * FROM DATA_KutuphaneBelge WHERE id = ?",
            [belgeId],
        );
        if (!rows.length) return null;
        const surumler = await this.sqlExecutor.query<Record<string, unknown>>(
            "SELECT * FROM DATA_KutuphaneBelgeSurum WHERE belge_id = ? ORDER BY surum_no DESC",
            [belgeId],
        );
        return { belge: rows[0], surumler };
    }

    async createDocument(
        payload: KutuphaneBelgeCreateInput,
    ): Promise<{ belgeId: number; surumId: number }> {
        const { grup_id, ad, etiketler = [], icerik_html = "", kosullar_json = "[]" } = payload;
        const kosullarStr =
            typeof kosullar_json === "string" ? kosullar_json : JSON.stringify(kosullar_json);

        const belgeRes = await this.execRun(
            `INSERT INTO DATA_KutuphaneBelge (grup_id, ad, etiketler, arsiv_mi, favori_mi)
             VALUES (?, ?, ?, 0, 0)`,
            [grup_id || null, ad, JSON.stringify(etiketler)],
        );
        const belgeId = belgeRes.lastInsertRowid;

        const surumRes = await this.execRun(
            `INSERT INTO DATA_KutuphaneBelgeSurum (belge_id, surum_no, etiket, "not", icerik_html, kosullar_json)
             VALUES (?, 1, 'v1.0', 'İlk Sürüm', ?, ?)`,
            [belgeId, icerik_html, kosullarStr],
        );
        const surumId = surumRes.lastInsertRowid;

        await this.sqlExecutor.transaction([
            {
                sql: "UPDATE DATA_KutuphaneBelge SET aktif_surum_id = ? WHERE id = ?",
                params: [surumId, belgeId],
            },
        ]);

        return { belgeId, surumId };
    }

    async saveRevision(
        payload: KutuphaneRevisionInput,
    ): Promise<{ belgeId: number; surumId: number; surumNo: number }> {
        const { belge_id, etiket, not, icerik_html = "", kosullar_json = "[]" } = payload;
        const lastRows = await this.sqlExecutor.query<{ max_no?: number }>(
            "SELECT COALESCE(MAX(surum_no), 0) as max_no FROM DATA_KutuphaneBelgeSurum WHERE belge_id = ?",
            [belge_id],
        );
        const nextSurumNo = Number(lastRows[0]?.max_no || 0) + 1;
        const kosullarStr =
            typeof kosullar_json === "string" ? kosullar_json : JSON.stringify(kosullar_json);

        const surumRes = await this.execRun(
            `INSERT INTO DATA_KutuphaneBelgeSurum (belge_id, surum_no, etiket, "not", icerik_html, kosullar_json)
             VALUES (?, ?, ?, ?, ?, ?)`,
            [
                belge_id,
                nextSurumNo,
                etiket || `v${nextSurumNo}.0`,
                not || "Düzenleme",
                icerik_html,
                kosullarStr,
            ],
        );
        const newSurumId = surumRes.lastInsertRowid;

        await this.sqlExecutor.transaction([
            {
                sql: "UPDATE DATA_KutuphaneBelge SET aktif_surum_id = ? WHERE id = ?",
                params: [newSurumId, belge_id],
            },
        ]);

        return { belgeId: belge_id, surumId: newSurumId, surumNo: nextSurumNo };
    }

    async updateMeta(payload: KutuphaneBelgeMetaInput): Promise<void> {
        const { id, ad, grup_id, etiketler, arsiv_mi, favori_mi, aktif_surum_id } = payload;
        const updates: string[] = [];
        const params: unknown[] = [];

        if (ad !== undefined) {
            updates.push("ad = ?");
            params.push(ad);
        }
        if (grup_id !== undefined) {
            updates.push("grup_id = ?");
            params.push(grup_id || null);
        }
        if (etiketler !== undefined) {
            updates.push("etiketler = ?");
            params.push(typeof etiketler === "string" ? etiketler : JSON.stringify(etiketler));
        }
        if (arsiv_mi !== undefined) {
            updates.push("arsiv_mi = ?");
            params.push(arsiv_mi ? 1 : 0);
        }
        if (favori_mi !== undefined) {
            updates.push("favori_mi = ?");
            params.push(favori_mi ? 1 : 0);
        }
        if (aktif_surum_id !== undefined) {
            updates.push("aktif_surum_id = ?");
            params.push(aktif_surum_id);
        }

        if (updates.length > 0) {
            params.push(id);
            await this.sqlExecutor.transaction([
                {
                    sql: `UPDATE DATA_KutuphaneBelge SET ${updates.join(", ")} WHERE id = ?`,
                    params,
                },
            ]);
        }
    }

    async trashDocument(id: number): Promise<void> {
        await this.sqlExecutor.transaction([
            {
                sql: "UPDATE DATA_KutuphaneBelge SET silindi_at = CURRENT_TIMESTAMP WHERE id = ?",
                params: [id],
            },
        ]);
    }

    async restoreDocument(id: number): Promise<void> {
        await this.sqlExecutor.transaction([
            { sql: "UPDATE DATA_KutuphaneBelge SET silindi_at = NULL WHERE id = ?", params: [id] },
        ]);
    }

    async permanentDeleteDocument(id: number): Promise<void> {
        await this.sqlExecutor.transaction([
            { sql: "DELETE FROM DATA_KutuphaneBelge WHERE id = ?", params: [id] },
        ]);
    }

    async purgeExpiredDocuments(): Promise<number> {
        const res = await this.execRun(
            "DELETE FROM DATA_KutuphaneBelge WHERE silindi_at IS NOT NULL AND silindi_at <= datetime('now', '-30 days')",
        );
        return res.changes;
    }

    // -------------------------------------------------------------
    // 3. YER TUTUCULAR
    // -------------------------------------------------------------
    async listPlaceholders(
        filters: KutuphaneYerTutucuFilter = {},
    ): Promise<Record<string, unknown>[]> {
        const { kapsam, kapsam_id } = filters;
        let query = "SELECT * FROM DATA_KutuphaneYerTutucu WHERE 1=1";
        const params: unknown[] = [];

        if (kapsam) {
            query += " AND kapsam = ?";
            params.push(kapsam);
        }
        if (kapsam_id !== undefined) {
            if (kapsam_id === null) {
                query += " AND kapsam_id IS NULL";
            } else {
                query += " AND kapsam_id = ?";
                params.push(kapsam_id);
            }
        }
        query += " ORDER BY sira ASC, etiket ASC";
        return this.sqlExecutor.query<Record<string, unknown>>(query, params);
    }

    async savePlaceholder(payload: KutuphaneYerTutucuInput): Promise<number> {
        const {
            id,
            kapsam,
            kapsam_id,
            anahtar,
            etiket,
            tip,
            varsayilan,
            secenekler_json,
            kaynak,
            sira,
        } = payload;

        if (id) {
            await this.sqlExecutor.transaction([
                {
                    sql: `UPDATE DATA_KutuphaneYerTutucu
                          SET etiket = ?, tip = ?, varsayilan = ?, secenekler_json = ?, kaynak = ?, sira = ?
                          WHERE id = ?`,
                    params: [
                        etiket,
                        tip || "metin",
                        varsayilan || null,
                        secenekler_json || null,
                        kaynak || "elle",
                        sira || 0,
                        id,
                    ],
                },
            ]);
            return id;
        }

        const res = await this.execRun(
            `INSERT INTO DATA_KutuphaneYerTutucu
             (kapsam, kapsam_id, anahtar, etiket, tip, varsayilan, secenekler_json, kaynak, sira)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                kapsam || "genel",
                kapsam_id || null,
                anahtar,
                etiket,
                tip || "metin",
                varsayilan || null,
                secenekler_json || null,
                kaynak || "elle",
                sira || 0,
            ],
        );
        return res.lastInsertRowid;
    }

    async deletePlaceholder(id: number): Promise<void> {
        await this.sqlExecutor.transaction([
            { sql: "DELETE FROM DATA_KutuphaneYerTutucu WHERE id = ?", params: [id] },
        ]);
    }

    async findPlaceholderUsages(anahtar: string): Promise<Record<string, unknown>[]> {
        const searchTarget = `data-ph="${anahtar}"`;
        const searchTargetSingle = `data-ph='${anahtar}'`;
        return this.sqlExecutor.query<Record<string, unknown>>(
            `SELECT DISTINCT b.id, b.ad, s.surum_no
             FROM DATA_KutuphaneBelge b
             JOIN DATA_KutuphaneBelgeSurum s ON b.aktif_surum_id = s.id
             WHERE b.silindi_at IS NULL
               AND (s.icerik_html LIKE ? OR s.icerik_html LIKE ?)`,
            [`%${searchTarget}%`, `%${searchTargetSingle}%`],
        );
    }

    async renamePlaceholderKey(payload: KutuphaneRenameKeyInput): Promise<void> {
        const { yerTutucuId, eskiAnahtar, yeniAnahtar, belgeIds = [] } = payload;

        if (yerTutucuId) {
            await this.sqlExecutor.transaction([
                {
                    sql: "UPDATE DATA_KutuphaneYerTutucu SET anahtar = ? WHERE id = ?",
                    params: [yeniAnahtar, yerTutucuId],
                },
            ]);
        } else {
            await this.sqlExecutor.transaction([
                {
                    sql: "UPDATE DATA_KutuphaneYerTutucu SET anahtar = ? WHERE anahtar = ?",
                    params: [yeniAnahtar, eskiAnahtar],
                },
            ]);
        }

        const regex = new RegExp(`data-ph=["']${eskiAnahtar}["']`, "g");
        for (const bId of belgeIds) {
            const rows = await this.sqlExecutor.query<{
                id: number;
                icerik_html?: string;
                surum_no?: number;
                kosullar_json?: string;
            }>(
                `SELECT b.id, s.icerik_html, s.surum_no, s.kosullar_json
                 FROM DATA_KutuphaneBelge b
                 JOIN DATA_KutuphaneBelgeSurum s ON b.aktif_surum_id = s.id
                 WHERE b.id = ?`,
                [bId],
            );
            const belge = rows[0];
            if (belge && belge.icerik_html) {
                const updatedHtml = belge.icerik_html.replace(regex, `data-ph="${yeniAnahtar}"`);
                if (updatedHtml !== belge.icerik_html) {
                    const nextNo = Number(belge.surum_no || 1) + 1;
                    const sRes = await this.execRun(
                        `INSERT INTO DATA_KutuphaneBelgeSurum (belge_id, surum_no, etiket, "not", icerik_html, kosullar_json)
                         VALUES (?, ?, ?, ?, ?, ?)`,
                        [
                            bId,
                            nextNo,
                            `v${nextNo}.0`,
                            `Yer tutucu anahtarı güncellendi (${eskiAnahtar} -> ${yeniAnahtar})`,
                            updatedHtml,
                            belge.kosullar_json || "[]",
                        ],
                    );
                    await this.sqlExecutor.transaction([
                        {
                            sql: "UPDATE DATA_KutuphaneBelge SET aktif_surum_id = ? WHERE id = ?",
                            params: [sRes.lastInsertRowid, bId],
                        },
                    ]);
                }
            }
        }
    }

    // -------------------------------------------------------------
    // 4. DOSYA ENTEGRASYONU & ŞABLONA YAYINLAMA
    // -------------------------------------------------------------
    async attachToDossier(payload: KutuphaneDosyayaBaglaInput): Promise<number> {
        const {
            dosyaId,
            belgeId,
            surumNo,
            baslik,
            dondurulmusHtml,
            doldurulanDegerler = {},
            olusturan = "Sistem Kullanıcısı",
        } = payload;

        if (!dosyaId || !belgeId) {
            throw new Error("dosyaId ve belgeId zorunludur");
        }

        const belgeKodu = `kutuphane_belge_${belgeId}`;
        const versiyon = `v${surumNo || "1.0"}`;

        const res = await this.execRun(
            `INSERT INTO DATA_DosyaRevizyon
             (temin_dosya_id, modul_adi, surec_kodu, belge_kodu, versiyon, baslik, icerik_html, veri_json, olusturan)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                dosyaId,
                "KUTUPHANE_BELGELERIM",
                "EK_BELGE",
                belgeKodu,
                versiyon,
                baslik || "Kütüphane Belgesi",
                dondurulmusHtml || "",
                JSON.stringify({
                    belge_id: belgeId,
                    surum_no: surumNo,
                    pinned: true,
                    degerler: doldurulanDegerler,
                    kesinlestirildi_at: new Date().toISOString(),
                }),
                olusturan,
            ],
        );
        return res.lastInsertRowid;
    }

    async listDossierAttachments(dosyaId: number): Promise<Record<string, unknown>[]> {
        return this.sqlExecutor.query<Record<string, unknown>>(
            `SELECT r.*, b.ad as belge_ad, b.grup_id
             FROM DATA_DosyaRevizyon r
             LEFT JOIN DATA_KutuphaneBelge b ON r.belge_kodu = ('kutuphane_belge_' || b.id)
             WHERE r.temin_dosya_id = ? AND r.modul_adi = 'KUTUPHANE_BELGELERIM'
             ORDER BY r.created_at DESC`,
            [dosyaId],
        );
    }

    async publishToTemplate(payload: KutuphaneSablonaYayinlaInput): Promise<number> {
        const {
            belgeId,
            surumNo,
            ad,
            compileEdilmisMustacheHtml,
            kategori = "Belgelerim",
        } = payload;

        if (!belgeId || !ad) {
            throw new Error("belgeId ve ad zorunludur");
        }

        const dosyaAdi = `kutuphane_belge_${belgeId}.html`;
        const aciklama = `Belgelerim eklentisinden derlendi (Sürüm v${surumNo || "1.0"})`;

        const existing = await this.sqlExecutor.query<{ id: number }>(
            "SELECT id FROM TANIM_Sablon WHERE dosya_adi = ?",
            [dosyaAdi],
        );

        if (existing.length > 0) {
            await this.sqlExecutor.transaction([
                {
                    sql: `UPDATE TANIM_Sablon
                          SET ad = ?, icerik = ?, aciklama = ?, kategori = ?, aktif_mi = 1, updated_at = CURRENT_TIMESTAMP
                          WHERE id = ?`,
                    params: [ad, compileEdilmisMustacheHtml || "", aciklama, kategori, existing[0].id],
                },
            ]);
            return existing[0].id;
        }

        const res = await this.execRun(
            `INSERT INTO TANIM_Sablon
             (ad, dosya_adi, dosya_turu, icerik, aciklama, aktif_mi, kategori, route_path)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                ad,
                dosyaAdi,
                "html",
                compileEdilmisMustacheHtml || "",
                aciklama,
                1,
                kategori,
                "/kutuphane-belgelerim",
            ],
        );
        return res.lastInsertRowid;
    }
}
