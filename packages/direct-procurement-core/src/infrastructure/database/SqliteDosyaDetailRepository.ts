import type {
    AmbarOptionDto,
    CiktiMerkeziStatusDto,
    DosyaBelgeAdapterDataDto,
    DosyaCatalogForSyncDto,
    DosyaDetailMutationResultDto,
    DosyaDetailSummaryFieldsDto,
    DosyaDetailUpdateFieldsInputDto,
    DosyaGuardFirmDto,
    DosyaOverviewSummaryDto,
    DosyaTeklifMektubuDataDto,
    EvrakAkisiContextDto,
    EvrakAkisiDossierOptionDto,
    EvrakAkisiResolvedDossierDto,
    ExcelExportBundleDto,
    InsertSignedDocInputDto,
    MarkDocsSignedBulkInputDto,
    SyncKalemFromCatalogInputDto,
    UpsertKanbanBelgeInputDto,
} from "../../application/dto/dosya-detail/DosyaDetailDtos";
import type { SqlExecutor } from "@worksuite-360/core";

const ALLOWED_DOSYA_UPDATE_FIELDS = new Set([
    "yaklasik_maliyet",
    "starred_docs",
    "is_locked",
    "lock_reason",
    "onay_personel_id",
    "hazirlayan_personel_id",
    "talep_eden_personel_id",
    "sunan_personel_id",
    "irtibat_yetkilisi_id",
    "odenek_tertibi",
    "butce_tertibi",
    "kullanilabilir_odenek",
    "butce_yili",
    "odenek_kalemi",
    "butce_gerekce",
]);

function assertPositiveId(rawId: unknown, label = "dosya"): number {
    const id = Number(rawId);
    if (!Number.isInteger(id) || id <= 0) {
        throw new Error(`Geçersiz ${label} kimliği.`);
    }
    return id;
}

/**
 * SqliteDosyaDetailRepository
 *
 * `dosya` detay ekranları, evrak akışı, çıktı merkezi, kanban,
 * imzalı belgeler ve katalog senkronizasyonu için tek kaynak SQLite
 * veri erişim katmanı.
 */
export class SqliteDosyaDetailRepository {
    constructor(private readonly sqlExecutor: SqlExecutor) {}

    async getSummaryFields(
        dosyaIdRaw: number,
    ): Promise<DosyaDetailSummaryFieldsDto | null> {
        const dosyaId = assertPositiveId(dosyaIdRaw);
        const rows = await this.sqlExecutor.query<DosyaDetailSummaryFieldsDto>(
            `SELECT id, konu, temin_no, starred_docs, is_locked, lock_reason,
                    firma_id, yaklasik_maliyet, teslim_tarihi, teslim_gun,
                    teklif_sozlesme_turu, sozlesme_yapilacak_mi, sablon_tercihleri,
                    ihale_usulu, ihale_sekli, tedarik_sekli, tur,
                    odenek_tertibi, butce_tertibi, kullanilabilir_odenek,
                    butce_yili, odenek_kalemi, butce_gerekce
             FROM DATA_TeminDosyasi
             WHERE id = ?
             LIMIT 1`,
            [dosyaId],
        );
        return rows[0] ?? null;
    }

    async updateFields(
        input: DosyaDetailUpdateFieldsInputDto,
    ): Promise<DosyaDetailMutationResultDto> {
        const dosyaId = assertPositiveId(input?.dosyaId);
        const entries = Object.entries(input?.fields ?? {}).filter(([key]) =>
            ALLOWED_DOSYA_UPDATE_FIELDS.has(key),
        );
        if (entries.length === 0) {
            return { changes: 0 };
        }
        const setClauses = entries.map(([key]) => `${key} = ?`);
        const params = entries.map(([, val]) => val);
        if (input?.touchUpdatedAt) {
            setClauses.push("updated_at = CURRENT_TIMESTAMP");
        }
        params.push(dosyaId);
        await this.sqlExecutor.transaction([
            {
                sql: `UPDATE DATA_TeminDosyasi SET ${setClauses.join(", ")} WHERE id = ?`,
                params,
            },
        ]);
        return { changes: 1 };
    }

    async listGuardFirms(dosyaIdRaw: number): Promise<DosyaGuardFirmDto[]> {
        const dosyaId = assertPositiveId(dosyaIdRaw);
        return await this.sqlExecutor.query<DosyaGuardFirmDto>(
            `SELECT df.id, df.firma_id,
                    COALESCE(NULLIF(df.unvan, ''), NULLIF(f.unvan, ''), 'İstekli Firma') as unvan,
                    CASE WHEN df.teklif_toplami_kurus IS NOT NULL THEN ROUND(df.teklif_toplami_kurus / 100.0, 2) ELSE NULL END as teklif_toplami
             FROM DATA_TeminFirma df
             LEFT JOIN TANIM_Firma f ON df.firma_id = f.id
             WHERE df.temin_dosya_id = ?
               AND (COALESCE(df.aktif_mi, 1) = 1 OR df.aktif_mi = '1')
             ORDER BY df.id ASC`,
            [dosyaId],
        );
    }

    async listAmbarOptions(): Promise<AmbarOptionDto[]> {
        return await this.sqlExecutor.query<AmbarOptionDto>(
            "SELECT id, ambar_adi, tasinir_kodu FROM TANIM_Ambar WHERE aktif_mi = 1 ORDER BY ambar_adi ASC",
        );
    }

    async getReadySnapshotCount(dosyaIdRaw?: number | null): Promise<number> {
        if (dosyaIdRaw !== undefined && dosyaIdRaw !== null) {
            const dosyaId = assertPositiveId(dosyaIdRaw);
            const rows = await this.sqlExecutor.query<{ cnt?: number }>(
                "SELECT COUNT(*) AS cnt FROM DATA_TeminBelgeSnapshot WHERE dosya_id = ? AND COALESCE(is_deleted, 0) = 0",
                [dosyaId],
            );
            return Number(rows[0]?.cnt ?? 0) || 0;
        }
        const rows = await this.sqlExecutor.query<{ total?: number }>(
            "SELECT COUNT(*) AS total FROM DATA_TeminBelgeSnapshot WHERE COALESCE(is_deleted, 0) = 0",
        );
        return Number(rows[0]?.total ?? 0) || 0;
    }

    async listOverviewSummaries(): Promise<DosyaOverviewSummaryDto[]> {
        return await this.sqlExecutor.query<DosyaOverviewSummaryDto>(
            `SELECT id, temin_no, konu, status, durum_asama_id, dosya_kapali_mi, tarih, updated_at
             FROM DATA_TeminDosyasi
             WHERE COALESCE(is_deleted, 0) = 0
             ORDER BY id DESC
             LIMIT 200`,
        );
    }

    async listAttachments(
        dosyaIdRaw: number,
    ): Promise<Record<string, unknown>[]> {
        const dosyaId = assertPositiveId(dosyaIdRaw);
        return await this.sqlExecutor.query<Record<string, unknown>>(
            `SELECT id, belge_adi, sablon_kodu, dosya_yolu, veri_json, durum, created_at
             FROM DATA_TeminBelge
             WHERE temin_dosya_id = ? AND dosya_yolu IS NOT NULL AND dosya_yolu != ''
             ORDER BY id ASC`,
            [dosyaId],
        );
    }

    async listSignedDocs(
        dosyaIdRaw: number,
    ): Promise<Record<string, unknown>[]> {
        const dosyaId = assertPositiveId(dosyaIdRaw);
        return await this.sqlExecutor.query<Record<string, unknown>>(
            `SELECT id, dosya_id, temin_dosya_id, belge_adi, is_signed, imzali_dosya_yolu, dosya_yolu, belge_tarihi, veri_json, created_at
             FROM DATA_TeminBelge
             WHERE (temin_dosya_id = ? OR dosya_id = ?)
             ORDER BY id DESC`,
            [dosyaId, dosyaId],
        );
    }

    async updateSignedDocJson(
        docIdRaw: number,
        veriJson: string,
    ): Promise<DosyaDetailMutationResultDto> {
        const docId = assertPositiveId(docIdRaw, "belge");
        await this.sqlExecutor.transaction([
            {
                sql: "UPDATE DATA_TeminBelge SET veri_json = ? WHERE id = ?",
                params: [String(veriJson ?? "{}"), docId],
            },
        ]);
        return { changes: 1 };
    }

    async deleteSignedDoc(
        docIdRaw: number,
    ): Promise<DosyaDetailMutationResultDto> {
        const docId = assertPositiveId(docIdRaw, "belge");
        await this.sqlExecutor.transaction([
            {
                sql: "DELETE FROM DATA_TeminBelge WHERE id = ?",
                params: [docId],
            },
        ]);
        return { changes: 1 };
    }

    async recordCalculationRevision(
        dosyaIdRaw: number,
        baslik: string,
        snapshotJson: string,
    ): Promise<{ version: number }> {
        const dosyaId = assertPositiveId(dosyaIdRaw);
        const revRows = await this.sqlExecutor.query<{ maxVer?: number }>(
            `SELECT COALESCE(MAX(versiyon), 0) as maxVer
             FROM DATA_DosyaRevizyon
             WHERE temin_dosya_id = ? AND belge_kodu = 'piyasa-hesaplama-esasi-snapshot'`,
            [dosyaId],
        );
        const nextVer = (Number(revRows[0]?.maxVer ?? 0) || 0) + 1;
        await this.sqlExecutor.transaction([
            {
                sql: `INSERT INTO DATA_DosyaRevizyon (temin_dosya_id, modul_adi, surec_kodu, belge_kodu, versiyon, baslik, veri_json, olusturan)
                      VALUES (?, 'piyasa_fiyat_arastirmasi', 'hesaplama_esasi', 'piyasa-hesaplama-esasi-snapshot', ?, ?, ?, 'SYSTEM')`,
                params: [
                    dosyaId,
                    nextVer,
                    String(baslik ?? ""),
                    String(snapshotJson ?? "{}"),
                ],
            },
        ]);
        return { version: nextVer };
    }

    async getBelgeAdapterData(
        dosyaIdRaw: number,
        birimIdRaw?: number | null,
    ): Promise<DosyaBelgeAdapterDataDto> {
        const dosyaId = assertPositiveId(dosyaIdRaw);
        const [komisyonRows, snapshotRows] = await Promise.all([
            this.sqlExecutor.query<Record<string, unknown>>(
                `SELECT * FROM DATA_TeminKomisyon
                 WHERE temin_dosya_id = ? AND (belgede_goster = 1 OR belgede_goster IS NULL)
                 ORDER BY id ASC`,
                [dosyaId],
            ),
            this.sqlExecutor.query<Record<string, unknown>>(
                `SELECT s.sablon_kodu, s.updated_at, s.created_at, t.dosya_adi AS sablon_dosya_adi
                 FROM DATA_TeminBelgeSnapshot s
                 LEFT JOIN TANIM_Sablon t ON s.sablon_id = t.id
                 WHERE s.dosya_id = ? AND (s.is_deleted = 0 OR s.is_deleted IS NULL)
                 ORDER BY s.updated_at DESC, s.id DESC`,
                [dosyaId],
            ),
        ]);
        let birimAdi: string | null = null;
        const birimId = Number(birimIdRaw || 0);
        if (birimId > 0) {
            const birimRows = await this.sqlExecutor.query<{
                birim_adi?: string | null;
            }>(
                "SELECT COALESCE(NULLIF(birim_adi, ''), ad) AS birim_adi FROM TANIM_Birim WHERE id = ? LIMIT 1",
                [birimId],
            );
            birimAdi = birimRows[0]?.birim_adi?.trim() || null;
        }
        return { komisyonRows, snapshotRows, birimAdi };
    }

    async getTeklifMektubuData(
        dosyaIdRaw: number,
    ): Promise<DosyaTeklifMektubuDataDto> {
        const dosyaId = assertPositiveId(dosyaIdRaw);
        const [dosyaRows, items, firms] = await Promise.all([
            this.sqlExecutor.query<Record<string, unknown>>(
                "SELECT * FROM DATA_TeminDosyasi WHERE id = ? LIMIT 1",
                [dosyaId],
            ),
            this.sqlExecutor.query<Record<string, unknown>>(
                "SELECT * FROM DATA_TeminKalem WHERE temin_dosya_id = ? ORDER BY sira_no ASC, id ASC",
                [dosyaId],
            ),
            this.sqlExecutor.query<Record<string, unknown>>(
                `SELECT df.*, f.firma_kodu, f.adres, f.telefon, f.email, f.il, f.ilce
                 FROM DATA_TeminFirma df
                 LEFT JOIN TANIM_Firma f ON df.firma_id = f.id
                 WHERE df.temin_dosya_id = ?
                 ORDER BY df.id ASC`,
                [dosyaId],
            ),
        ]);
        return {
            dosya: dosyaRows[0] ?? null,
            items,
            firms,
        };
    }

    async listCatalogForSync(): Promise<DosyaCatalogForSyncDto> {
        const libData = await this.sqlExecutor.query<Record<string, unknown>>(
            "SELECT * FROM TANIM_Kalem WHERE aktif_mi = 1",
        );
        let pozData: Record<string, unknown>[] = [];
        try {
            pozData = await this.sqlExecutor.query<Record<string, unknown>>(
                "SELECT * FROM TANIM_Poz WHERE aktif_mi = 1",
            );
        } catch {
            // TANIM_Poz tablosu yoksa devam et
        }
        return { libData, pozData };
    }

    async syncKalemFromCatalog(
        input: SyncKalemFromCatalogInputDto,
    ): Promise<DosyaDetailMutationResultDto> {
        const dosyaId = assertPositiveId(input?.dosyaId);
        const teminKalemId = assertPositiveId(input?.teminKalemId, "kalem");
        const yeni = input?.yeni ?? {};
        await this.sqlExecutor.transaction([
            {
                sql: `UPDATE DATA_TeminKalem SET
                  kalem_adi = COALESCE(?, kalem_adi),
                  birim = COALESCE(?, birim),
                  tasinir_kodu = ?,
                  okas_kodu = ?,
                  kdv_orani = COALESCE(?, kdv_orani),
                  tipi = COALESCE(?, tipi),
                  aciklama = COALESCE(?, aciklama),
                  poz_no = COALESCE(?, poz_no),
                  poz_tanimi = COALESCE(?, poz_tanimi),
                  updated_at = CURRENT_TIMESTAMP
                 WHERE id = ? AND temin_dosya_id = ?`,
                params: [
                    yeni.kalem_adi ?? null,
                    yeni.birim ?? null,
                    yeni.tasinir_kodu || null,
                    yeni.okas_kodu || null,
                    yeni.kdv_orani ?? null,
                    yeni.tipi ?? null,
                    yeni.aciklama || null,
                    yeni.poz_no || null,
                    yeni.poz_tanimi || null,
                    teminKalemId,
                    dosyaId,
                ],
            },
        ]);
        return { changes: 1 };
    }

    async listEvrakAkisiDossiers(): Promise<EvrakAkisiDossierOptionDto[]> {
        return await this.sqlExecutor.query<EvrakAkisiDossierOptionDto>(
            "SELECT id, temin_no, konu FROM DATA_TeminDosyasi ORDER BY id DESC",
        );
    }

    async resolveEvrakAkisiDossier(
        rawId?: string | number | null,
    ): Promise<EvrakAkisiResolvedDossierDto> {
        if (rawId !== undefined && rawId !== null && String(rawId).trim() !== "") {
            const numId = Number(rawId);
            const strId = String(rawId);
            const directRows = await this.sqlExecutor.query<
                Record<string, unknown>
            >(
                "SELECT * FROM DATA_TeminDosyasi WHERE id = ? OR id = ? LIMIT 1",
                [!isNaN(numId) ? numId : 0, strId],
            );
            if (directRows[0]) {
                return { dossier: directRows[0], resolvedByFallback: false };
            }
            const altRows = await this.sqlExecutor.query<
                Record<string, unknown>
            >(
                "SELECT * FROM DATA_TeminDosyasi WHERE temin_no = ? OR kaynak_kayit_id = ? OR temin_no LIKE ? LIMIT 1",
                [strId, !isNaN(numId) ? numId : 0, `%${strId}%`],
            );
            if (altRows[0]) {
                return { dossier: altRows[0], resolvedByFallback: true };
            }
        }
        const latestRows = await this.sqlExecutor.query<Record<string, unknown>>(
            "SELECT * FROM DATA_TeminDosyasi ORDER BY id DESC LIMIT 1",
        );
        return { dossier: latestRows[0] ?? null, resolvedByFallback: true };
    }

    async getEvrakAkisiContext(
        dosyaIdRaw: number,
    ): Promise<EvrakAkisiContextDto> {
        const dosyaId = assertPositiveId(dosyaIdRaw);
        const [winnerRows, snapshots, signedDocs, yasaklilikDocs] =
            await Promise.all([
                this.sqlExecutor.query<Record<string, unknown>>(
                    `SELECT df.unvan, f.vergi_no FROM DATA_TeminFirma df
                     LEFT JOIN TANIM_Firma f ON f.id = df.firma_id
                     WHERE df.temin_dosya_id = ? AND df.teklif_durumu = 'Kazandı' AND COALESCE(df.aktif_mi, 1) = 1
                     ORDER BY df.id DESC LIMIT 1`,
                    [dosyaId],
                ),
                this.sqlExecutor.query<Record<string, unknown>>(
                    `SELECT id, sablon_kodu, updated_at, created_at
                     FROM DATA_TeminBelgeSnapshot
                     WHERE dosya_id = ? AND (is_deleted = 0 OR is_deleted IS NULL)`,
                    [dosyaId],
                ),
                this.sqlExecutor.query<Record<string, unknown>>(
                    `SELECT id, dosya_id, temin_dosya_id, belge_adi, is_signed, imzali_dosya_yolu, dosya_yolu, belge_tarihi, durum, veri_json, created_at
                     FROM DATA_TeminBelge
                     WHERE (temin_dosya_id = ? OR dosya_id = ?)
                       AND COALESCE(is_signed, 0) = 1
                       AND imzali_dosya_yolu IS NOT NULL
                       AND TRIM(imzali_dosya_yolu) != ''
                     ORDER BY id ASC`,
                    [dosyaId, dosyaId],
                ),
                this.sqlExecutor.query<Record<string, unknown>>(
                    `SELECT id, unvan, yasaklilik_belgesi
                     FROM DATA_TeminFirma
                     WHERE temin_dosya_id = ? AND yasaklilik_belgesi IS NOT NULL AND yasaklilik_belgesi != ''`,
                    [dosyaId],
                ),
            ]);
        let winnerFirm = winnerRows[0] ?? null;
        if (!winnerFirm) {
            const fallbackRows = await this.sqlExecutor.query<
                Record<string, unknown>
            >(
                `SELECT df.unvan, f.vergi_no FROM DATA_TeminFirma df
                 LEFT JOIN TANIM_Firma f ON f.id = df.firma_id
                 WHERE df.temin_dosya_id = ? AND COALESCE(df.aktif_mi, 1) = 1
                 ORDER BY df.id ASC LIMIT 1`,
                [dosyaId],
            );
            winnerFirm = fallbackRows[0] ?? null;
        }
        return { winnerFirm, snapshots, signedDocs, yasaklilikDocs };
    }

    async insertSignedDoc(
        input: InsertSignedDocInputDto,
    ): Promise<DosyaDetailMutationResultDto> {
        const dosyaId = assertPositiveId(input?.dosyaId);
        await this.sqlExecutor.transaction([
            {
                sql: `INSERT INTO DATA_TeminBelge (temin_dosya_id, dosya_id, belge_adi, is_signed, imzali_dosya_yolu, belge_tarihi, veri_json)
                      VALUES (?, ?, ?, 1, ?, ?, ?)`,
                params: [
                    dosyaId,
                    dosyaId,
                    String(input?.belgeAdi ?? ""),
                    String(input?.imzaliDosyaYolu ?? ""),
                    String(input?.belgeTarihi ?? ""),
                    String(input?.veriJson ?? "{}"),
                ],
            },
        ]);
        return { changes: 1 };
    }

    async getCiktiMerkeziStatus(
        dosyaIdRaw: number,
    ): Promise<CiktiMerkeziStatusDto> {
        const dosyaId = assertPositiveId(dosyaIdRaw);
        const [snapshots, belgeler] = await Promise.all([
            this.sqlExecutor.query<Record<string, unknown>>(
                "SELECT sablon_kodu, sablon_id, veri_json FROM DATA_TeminBelgeSnapshot WHERE dosya_id = ? AND (is_deleted = 0 OR is_deleted IS NULL)",
                [dosyaId],
            ),
            this.sqlExecutor.query<Record<string, unknown>>(
                "SELECT id, temin_dosya_id, dosya_id, belge_adi, sablon_id, dosya_yolu, is_signed, imzali_dosya_yolu, belge_tarihi, durum, bekleme_nedeni, created_at FROM DATA_TeminBelge WHERE temin_dosya_id = ? ORDER BY id ASC",
                [dosyaId],
            ),
        ]);
        return { snapshots, belgeler };
    }

    async getExcelExportBundle(
        dosyaIdRaw: number,
    ): Promise<ExcelExportBundleDto> {
        const dosyaId = assertPositiveId(dosyaIdRaw);
        const [kalemler, firmalar, teklifler, komisyon, kurumRows] =
            await Promise.all([
                this.sqlExecutor.query<Record<string, unknown>>(
                    "SELECT * FROM DATA_TeminKalem WHERE temin_dosya_id = ?",
                    [dosyaId],
                ),
                this.sqlExecutor.query<Record<string, unknown>>(
                    `SELECT f.*, tf.durum as teklif_durumu, tf.toplam_teklif
                     FROM DATA_TeminFirma tf
                     JOIN TANIM_Firma f ON tf.firma_id = f.id
                     WHERE tf.temin_dosya_id = ?`,
                    [dosyaId],
                ),
                this.sqlExecutor.query<Record<string, unknown>>(
                    "SELECT * FROM DATA_TeminKalemTeklif WHERE temin_dosya_id = ?",
                    [dosyaId],
                ),
                this.sqlExecutor.query<Record<string, unknown>>(
                    "SELECT * FROM DATA_TeminKomisyon WHERE temin_dosya_id = ?",
                    [dosyaId],
                ),
                this.sqlExecutor.query<Record<string, unknown>>(
                    "SELECT * FROM TANIM_Kurum LIMIT 1",
                ),
            ]);
        return {
            kalemler,
            firmalar,
            teklifler,
            komisyon,
            kurum: kurumRows[0] ?? null,
        };
    }

    async upsertKanbanBelge(
        input: UpsertKanbanBelgeInputDto,
    ): Promise<DosyaDetailMutationResultDto> {
        const dosyaId = assertPositiveId(input?.dosyaId);
        if (input?.dbId && Number(input.dbId) > 0) {
            const dbId = assertPositiveId(input.dbId, "belge");
            if (input.onlyReason) {
                await this.sqlExecutor.transaction([
                    {
                        sql: "UPDATE DATA_TeminBelge SET bekleme_nedeni = ? WHERE id = ?",
                        params: [input.beklemeNedeni ?? null, dbId],
                    },
                ]);
            } else {
                await this.sqlExecutor.transaction([
                    {
                        sql: "UPDATE DATA_TeminBelge SET durum = ?, bekleme_nedeni = ? WHERE id = ?",
                        params: [
                            input.durum ?? null,
                            input.beklemeNedeni ?? null,
                            dbId,
                        ],
                    },
                ]);
            }
        } else {
            await this.sqlExecutor.transaction([
                {
                    sql: "INSERT INTO DATA_TeminBelge (temin_dosya_id, dosya_id, belge_adi, sablon_id, durum, bekleme_nedeni, created_at) VALUES (?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)",
                    params: [
                        dosyaId,
                        dosyaId,
                        String(input?.belgeAdi ?? ""),
                        input?.sablonId ?? null,
                        input?.durum ?? null,
                        input?.beklemeNedeni ?? null,
                    ],
                },
            ]);
        }
        return { changes: 1 };
    }

    async markDocsSignedBulk(
        input: MarkDocsSignedBulkInputDto,
    ): Promise<DosyaDetailMutationResultDto> {
        const dosyaId = assertPositiveId(input?.dosyaId);
        const existing = await this.sqlExecutor.query<{ id: number }>(
            "SELECT id FROM DATA_TeminBelge WHERE temin_dosya_id = ?",
            [dosyaId],
        );
        if (existing.length > 0) {
            await this.sqlExecutor.transaction([
                {
                    sql: "UPDATE DATA_TeminBelge SET is_signed = 1, imzali_dosya_yolu = ?, belge_tarihi = ? WHERE temin_dosya_id = ?",
                    params: [
                        String(input?.fileName ?? ""),
                        String(input?.currentDate ?? ""),
                        dosyaId,
                    ],
                },
            ]);
        } else {
            const defaultDocs = [
                "Onay Belgesi",
                "Piyasa Fiyat Araştırması Tutanağı",
                "Yaklaşık Maliyet Hesap Cetveli",
            ];
            await this.sqlExecutor.transaction(
                defaultDocs.map((docName) => ({
                    sql: "INSERT INTO DATA_TeminBelge (temin_dosya_id, belge_adi, is_signed, imzali_dosya_yolu, belge_tarihi) VALUES (?, ?, 1, ?, ?)",
                    params: [
                        dosyaId,
                        docName,
                        String(input?.fileName ?? ""),
                        String(input?.currentDate ?? ""),
                    ],
                })),
            );
        }
        return { changes: 1 };
    }

    // --- Wave 3: Malzeme Tablosu, Piyasa Fiyat, Dosya Screen Data ---

    async deleteKalemWithBids(
        kalemIdRaw: number,
        dosyaIdRaw?: number | null,
    ): Promise<DosyaDetailMutationResultDto> {
        const kalemId = assertPositiveId(kalemIdRaw, "kalem");
        const stmts: { sql: string; params: unknown[] }[] = [];
        if (dosyaIdRaw && Number(dosyaIdRaw) > 0) {
            const dosyaId = assertPositiveId(dosyaIdRaw);
            stmts.push({
                sql: "DELETE FROM DATA_TeminKalemTeklif WHERE temin_kalem_id = ? AND temin_dosya_id = ?",
                params: [kalemId, dosyaId],
            });
            stmts.push({
                sql: "DELETE FROM DATA_TeminKalem WHERE id = ? AND temin_dosya_id = ?",
                params: [kalemId, dosyaId],
            });
        } else {
            stmts.push({
                sql: "DELETE FROM DATA_TeminKalem WHERE id = ?",
                params: [kalemId],
            });
        }
        await this.sqlExecutor.transaction(stmts);
        return { changes: 1 };
    }

    async insertTeminKalem(input: {
        dosyaId: number;
        tasinirKodu?: string | null;
        okasKodu?: string | null;
        kalemAdi: string;
        tipi?: string | null;
        birim?: string | null;
        miktar?: number | null;
        kdvOrani?: number | null;
        aciklama?: string | null;
    }): Promise<DosyaDetailMutationResultDto> {
        const dosyaId = assertPositiveId(input?.dosyaId);
        await this.sqlExecutor.transaction([
            {
                sql: `INSERT INTO DATA_TeminKalem
                      (temin_dosya_id, tasinir_kodu, okas_kodu, kalem_adi, tipi, birim, miktar, kdv_orani, aciklama)
                      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                params: [
                    dosyaId,
                    input.tasinirKodu ?? null,
                    input.okasKodu ?? null,
                    input.kalemAdi,
                    input.tipi ?? "Mal",
                    input.birim ?? "Adet",
                    Number(input.miktar ?? 1),
                    Number(input.kdvOrani ?? 20),
                    input.aciklama ?? null,
                ],
            },
        ]);
        return { changes: 1 };
    }

    async listLibraryKalemKeys(): Promise<
        { tasinir_kodu: string | null; okas_kodu: string | null; kalem_adi: string }[]
    > {
        return await this.sqlExecutor.query(
            "SELECT tasinir_kodu, okas_kodu, kalem_adi FROM TANIM_Kalem",
        );
    }

    async insertLibraryKalem(input: {
        barkodId?: string | null;
        tasinirKodu?: string | null;
        okasKodu?: string | null;
        kalemAdi: string;
        tipi?: string | null;
        birim?: string | null;
        kdvOrani?: number | null;
    }): Promise<DosyaDetailMutationResultDto> {
        await this.sqlExecutor.transaction([
            {
                sql: `INSERT INTO TANIM_Kalem (barkod_id, tasinir_kodu, okas_kodu, kalem_adi, tipi, birim, kdv_orani, aktif_mi)
                      VALUES (?, ?, ?, ?, ?, ?, ?, 1)`,
                params: [
                    input.barkodId ?? null,
                    input.tasinirKodu ?? null,
                    input.okasKodu ?? null,
                    input.kalemAdi,
                    input.tipi ?? "Mal",
                    input.birim ?? "Adet",
                    Number(input.kdvOrani ?? 20),
                ],
            },
        ]);
        return { changes: 1 };
    }

    async listKomisyonWithSablons(): Promise<{
        komisyonlar: Record<string, unknown>[];
        sablonlar: Record<string, unknown>[];
    }> {
        const [komisyonlar, sablonlar] = await Promise.all([
            this.sqlExecutor.query<Record<string, unknown>>(
                "SELECT id, ad FROM TANIM_Komisyon WHERE aktif_mi = 1 ORDER BY id ASC",
            ),
            this.sqlExecutor.query<Record<string, unknown>>(
                `SELECT ks.komisyon_id, s.id, s.ad, s.aciklama, s.icerik, s.dosya_adi, s.route_path, s.test_verisi, s.kategori
                 FROM TANIM_Komisyon_Sablon ks
                 JOIN TANIM_Sablon s ON ks.sablon_id = s.id
                 WHERE s.aktif_mi = 1`,
            ),
        ]);
        return { komisyonlar, sablonlar };
    }

    async getMalzemeExcelExportBundle(dosyaIdRaw: number): Promise<{
        firmalar: Record<string, unknown>[];
        teklifler: Record<string, unknown>[];
        komisyon: Record<string, unknown>[];
        kurum: Record<string, unknown> | null;
    }> {
        const dosyaId = assertPositiveId(dosyaIdRaw);
        const [firmalar, teklifler, komisyon, kurumRows] = await Promise.all([
            this.sqlExecutor.query<Record<string, unknown>>(
                `SELECT f.*, tf.id as temin_firma_id,
                        CASE WHEN tf.teklif_durumu = 'Kazandı' THEN 1 ELSE 0 END as kazandi_mi,
                        ROUND(COALESCE(tf.teklif_toplami_kurus, 0) / 100.0, 2) as teklif_toplami
                 FROM DATA_TeminFirma tf
                 JOIN TANIM_Firma f ON tf.firma_id = f.id
                 WHERE tf.temin_dosya_id = ?`,
                [dosyaId],
            ),
            this.sqlExecutor.query<Record<string, unknown>>(
                "SELECT * FROM DATA_TeminKalemTeklif WHERE temin_dosya_id = ?",
                [dosyaId],
            ),
            this.sqlExecutor.query<Record<string, unknown>>(
                "SELECT * FROM DATA_TeminKomisyon WHERE temin_dosya_id = ?",
                [dosyaId],
            ),
            this.sqlExecutor.query<Record<string, unknown>>(
                "SELECT * FROM TANIM_Kurum LIMIT 1",
            ),
        ]);
        return { firmalar, teklifler, komisyon, kurum: kurumRows[0] ?? null };
    }

    async getDosyaScreenBundle(dosyaIdRaw: number): Promise<{
        dosya: Record<string, unknown> | null;
        birimAdi: string;
        kalemler: Record<string, unknown>[];
        firmalar: Record<string, unknown>[];
    }> {
        const dosyaId = assertPositiveId(dosyaIdRaw);
        const [dosyaRows, kalemler, firmalar] = await Promise.all([
            this.sqlExecutor.query<Record<string, unknown>>(
                "SELECT * FROM DATA_TeminDosyasi WHERE id = ?",
                [dosyaId],
            ),
            this.sqlExecutor.query<Record<string, unknown>>(
                "SELECT * FROM DATA_TeminKalem WHERE temin_dosya_id = ? ORDER BY id ASC",
                [dosyaId],
            ),
            this.sqlExecutor.query<Record<string, unknown>>(
                `SELECT df.*, f.unvan
                 FROM DATA_TeminFirma df
                 JOIN TANIM_Firma f ON df.firma_id = f.id
                 WHERE df.temin_dosya_id = ?`,
                [dosyaId],
            ),
        ]);
        const dosya = dosyaRows[0] ?? null;
        let birimAdi = "";
        if (dosya?.birim_id) {
            const bRows = await this.sqlExecutor.query<{ birim_adi?: string }>(
                "SELECT birim_adi FROM TANIM_Birim WHERE id = ?",
                [dosya.birim_id],
            );
            birimAdi = bRows[0]?.birim_adi ?? "";
        }
        return { dosya, birimAdi, kalemler, firmalar };
    }

    async getDatabaseTableCounts(): Promise<Record<string, number>> {
        const ALLOWED_TABLES = [
            "DATA_TeminDosyasi",
            "TANIM_Birim",
            "TANIM_Personel",
            "TANIM_Mevzuat",
            "TANIM_Firma",
            "TANIM_Kalem",
            "settings",
        ];
        const counts: Record<string, number> = {};
        for (const table of ALLOWED_TABLES) {
            try {
                const rows = await this.sqlExecutor.query<{ row_count?: number }>(
                    `SELECT COUNT(*) as row_count FROM ${table}`,
                );
                counts[table] = Number(rows[0]?.row_count ?? 0) || 0;
            } catch {
                counts[table] = 0;
            }
        }
        return counts;
    }

    async getPiyasaFiyatLoadBundle(dosyaIdRaw: number): Promise<{
        items: Record<string, unknown>[];
        bids: Record<string, unknown>[];
        dosya: Record<string, unknown> | null;
        savedDocuments: Record<string, unknown>[];
    }> {
        const dosyaId = assertPositiveId(dosyaIdRaw);
        const [items, bids, dosyaRows, savedDocuments] = await Promise.all([
            this.sqlExecutor.query<Record<string, unknown>>(
                "SELECT id, sira_no, kalem_adi, miktar, birim FROM DATA_TeminKalem WHERE temin_dosya_id = ? ORDER BY COALESCE(sira_no, id) ASC, id ASC",
                [dosyaId],
            ),
            this.sqlExecutor.query<Record<string, unknown>>(
                "SELECT id, temin_kalem_id, temin_firma_id, birim_fiyat FROM DATA_TeminKalemTeklif WHERE (temin_dosya_id = ? OR dosya_id = ?) ORDER BY id ASC",
                [dosyaId, dosyaId],
            ),
            this.sqlExecutor.query<Record<string, unknown>>(
                "SELECT dosya_acilis_tarihi, temin_no, evrak_sayisi, hesaplama_esasi, yaklasik_maliyet_hesaplamasi, komisyon_takdiri, temin_tarihi, firma_id, piyasa_fiyat_onay_durumu, piyasa_fiyat_onay_tarihi, maliyet_cetveli_tarihi FROM DATA_TeminDosyasi WHERE id = ?",
                [dosyaId],
            ),
            this.sqlExecutor.query<Record<string, unknown>>(
                "SELECT * FROM DATA_TeminBelge WHERE temin_dosya_id = ? AND belge_adi IN ('Yaklaşık Maliyet Cetveli', 'Piyasa Fiyat Araştırma Tutanağı')",
                [dosyaId],
            ),
        ]);
        return { items, bids, dosya: dosyaRows[0] ?? null, savedDocuments };
    }

    async listPiyasaKomisyon(
        dosyaIdRaw: number,
    ): Promise<Record<string, unknown>[]> {
        const dosyaId = assertPositiveId(dosyaIdRaw);
        return await this.sqlExecutor.query<Record<string, unknown>>(
            `SELECT tk.*,
                    COALESCE(NULLIF(tk.ad_soyad, ''), NULLIF(p.ad_soyad, ''), '') as adSoyad,
                    COALESCE(NULLIF(tk.unvan, ''), NULLIF(p.unvan, ''), '') as unvan,
                    COALESCE(NULLIF(tk.gorev, ''), NULLIF(k.ad, ''), 'Üye') as gorevi
             FROM DATA_TeminKomisyon tk
             LEFT JOIN TANIM_Personel p ON tk.personel_id = p.id
             LEFT JOIN TANIM_Komisyon k ON tk.komisyon_id = k.id
             WHERE tk.temin_dosya_id = ?`,
            [dosyaId],
        );
    }

    async upsertPiyasaDocument(input: {
        dosyaId: number;
        docName: string;
        docDate?: string | null;
        veriJson: string;
    }): Promise<Record<string, unknown>[]> {
        const dosyaId = assertPositiveId(input?.dosyaId);
        const existing = await this.sqlExecutor.query<{ id: number }>(
            "SELECT id FROM DATA_TeminBelge WHERE temin_dosya_id = ? AND belge_adi = ? ORDER BY id DESC LIMIT 1",
            [dosyaId, input.docName],
        );
        if (existing[0]?.id) {
            await this.sqlExecutor.transaction([
                {
                    sql: "UPDATE DATA_TeminBelge SET belge_tarihi = ?, veri_json = ? WHERE id = ?",
                    params: [input.docDate || null, input.veriJson, existing[0].id],
                },
            ]);
        } else {
            await this.sqlExecutor.transaction([
                {
                    sql: "INSERT INTO DATA_TeminBelge (temin_dosya_id, belge_adi, belge_tarihi, dosya_yolu, veri_json) VALUES (?, ?, ?, ?, ?)",
                    params: [dosyaId, input.docName, input.docDate || null, "", input.veriJson],
                },
            ]);
        }
        return await this.sqlExecutor.query<Record<string, unknown>>(
            "SELECT * FROM DATA_TeminBelge WHERE temin_dosya_id = ? AND belge_adi IN ('Yaklaşık Maliyet Cetveli', 'Piyasa Fiyat Araştırma Tutanağı')",
            [dosyaId],
        );
    }

    async updatePiyasaDocumentDate(input: {
        dosyaId: number;
        docId: number;
        newDate?: string | null;
    }): Promise<Record<string, unknown>[]> {
        const dosyaId = assertPositiveId(input?.dosyaId);
        const docId = assertPositiveId(input?.docId, "belge");
        await this.sqlExecutor.transaction([
            {
                sql: "UPDATE DATA_TeminBelge SET belge_tarihi = ? WHERE id = ?",
                params: [input.newDate || null, docId],
            },
        ]);
        return await this.sqlExecutor.query<Record<string, unknown>>(
            "SELECT * FROM DATA_TeminBelge WHERE temin_dosya_id = ? AND belge_adi IN ('Yaklaşık Maliyet Cetveli', 'Piyasa Fiyat Araştırma Tutanağı')",
            [dosyaId],
        );
    }

    async deletePiyasaDocument(input: {
        dosyaId: number;
        docId: number;
    }): Promise<Record<string, unknown>[]> {
        const dosyaId = assertPositiveId(input?.dosyaId);
        const docId = assertPositiveId(input?.docId, "belge");
        await this.sqlExecutor.transaction([
            {
                sql: "DELETE FROM DATA_TeminBelge WHERE id = ?",
                params: [docId],
            },
        ]);
        return await this.sqlExecutor.query<Record<string, unknown>>(
            "SELECT * FROM DATA_TeminBelge WHERE temin_dosya_id = ? AND belge_adi IN ('Yaklaşık Maliyet Cetveli', 'Piyasa Fiyat Araştırma Tutanağı')",
            [dosyaId],
        );
    }

    // --- Wave 4: Komisyon Atama, Kabul ve Ödeme, Fatura ve İrsaliye ---

    async getKomisyonAtamaBundle(dosyaIdRaw?: number | null): Promise<{
        kurum: Record<string, unknown> | null;
        personeller: Record<string, unknown>[];
        gorevler: string[];
        dosyaYontem: Record<string, unknown> | null;
        komisyonRows: Record<string, unknown>[];
    }> {
        const [kurumRows, personeller, gorevRows] = await Promise.all([
            this.sqlExecutor.query<Record<string, unknown>>(
                "SELECT kurum_adi, makam_adi, kurum_tipi, alt_kurum_tipi FROM TANIM_Kurum LIMIT 1",
            ),
            this.sqlExecutor.query<Record<string, unknown>>(
                "SELECT id, ad_soyad, unvan, birim, birim_id FROM TANIM_Personel WHERE COALESCE(aktif_mi, 1) = 1 ORDER BY ad_soyad ASC",
            ),
            this.sqlExecutor.query<{ ad: string }>(
                "SELECT ad FROM TANIM_KomisyonGorevi WHERE COALESCE(aktif_mi, 1) = 1 ORDER BY id ASC",
            ),
        ]);
        let dosyaYontem: Record<string, unknown> | null = null;
        let komisyonRows: Record<string, unknown>[] = [];
        if (dosyaIdRaw && Number(dosyaIdRaw) > 0) {
            const dosyaId = assertPositiveId(dosyaIdRaw);
            const [dRows, kRows] = await Promise.all([
                this.sqlExecutor.query<Record<string, unknown>>(
                    "SELECT ihale_sekli, ihale_tipi FROM DATA_TeminDosyasi WHERE id = ? LIMIT 1",
                    [dosyaId],
                ),
                this.sqlExecutor.query<Record<string, unknown>>(
                    "SELECT * FROM DATA_TeminKomisyon WHERE temin_dosya_id = ? ORDER BY id ASC",
                    [dosyaId],
                ),
            ]);
            dosyaYontem = dRows[0] ?? null;
            komisyonRows = kRows;
        }
        return {
            kurum: kurumRows[0] ?? null,
            personeller,
            gorevler: gorevRows.map((g) => g.ad),
            dosyaYontem,
            komisyonRows,
        };
    }

    async listGlobalKomisyonMembers(
        isMaliyet: boolean,
    ): Promise<Record<string, unknown>[]> {
        const findRows = await this.sqlExecutor.query<{ id: number }>(
            isMaliyet
                ? `SELECT id FROM TANIM_Komisyon
                   WHERE LOWER(TRIM(ad)) LIKE '%yaklaşık%' OR LOWER(TRIM(ad)) LIKE '%fiyat%' OR id = 1
                   ORDER BY CASE WHEN id = 1 THEN 0 ELSE 1 END, id ASC LIMIT 1`
                : `SELECT id FROM TANIM_Komisyon
                   WHERE LOWER(TRIM(ad)) LIKE '%muayene%' OR LOWER(TRIM(ad)) LIKE '%kabul%' OR id = 2
                   ORDER BY CASE WHEN id = 2 THEN 0 ELSE 1 END, id ASC LIMIT 1`,
        );
        const komId = findRows[0]?.id ?? (isMaliyet ? 1 : 2);
        return await this.sqlExecutor.query<Record<string, unknown>>(
            `SELECT u.*, p.ad_soyad, p.unvan, g.ad as gorev_adi
             FROM TANIM_KomisyonUye u
             JOIN TANIM_Personel p ON u.personel_id = p.id
             LEFT JOIN TANIM_KomisyonGorevi g ON u.gorev_id = g.id
             WHERE u.komisyon_id = ?
             ORDER BY u.id ASC`,
            [komId],
        );
    }

    async updateDosyaPersonnelPref(input: {
        dosyaId: number;
        field: "onay_personel_id" | "sunan_personel_id";
        personelId: number;
        sablonTercihleri: string;
    }): Promise<DosyaDetailMutationResultDto> {
        const dosyaId = assertPositiveId(input?.dosyaId);
        const col =
            input.field === "onay_personel_id"
                ? "onay_personel_id"
                : "sunan_personel_id";
        await this.sqlExecutor.transaction([
            {
                sql: `UPDATE DATA_TeminDosyasi SET ${col} = ?, sablon_tercihleri = ? WHERE id = ?`,
                params: [input.personelId, input.sablonTercihleri, dosyaId],
            },
        ]);
        return { changes: 1 };
    }

    async recordKomisyonHistory(input: {
        dosyaId: number;
        komisyonTuru: string;
        islemTuru: string;
        snapshotData: string;
    }): Promise<DosyaDetailMutationResultDto> {
        const dosyaId = assertPositiveId(input?.dosyaId);
        await this.sqlExecutor.transaction([
            {
                sql: "INSERT INTO DATA_TeminKomisyonHistory (temin_dosya_id, komisyon_turu, islem_turu, snapshot_data) VALUES (?, ?, ?, ?)",
                params: [
                    dosyaId,
                    input.komisyonTuru,
                    input.islemTuru,
                    input.snapshotData,
                ],
            },
        ]);
        return { changes: 1 };
    }

    async syncGlobalKomisyonMembers(input: {
        isMaliyet: boolean;
        rows: {
            personelId: number;
            gorev: string;
            asliYedek?: string;
            imzaTuru?: string;
            birimId?: number | null;
            birim?: string | null;
        }[];
    }): Promise<{ targetKomId: number }> {
        const findRows = await this.sqlExecutor.query<{ id: number }>(
            input.isMaliyet
                ? `SELECT id FROM TANIM_Komisyon
                   WHERE LOWER(TRIM(ad)) LIKE '%yaklaşık%' OR LOWER(TRIM(ad)) LIKE '%fiyat%' OR id = 1
                   ORDER BY CASE WHEN id = 1 THEN 0 ELSE 1 END, id ASC LIMIT 1`
                : `SELECT id FROM TANIM_Komisyon
                   WHERE LOWER(TRIM(ad)) LIKE '%muayene%' OR LOWER(TRIM(ad)) LIKE '%kabul%' OR id = 2
                   ORDER BY CASE WHEN id = 2 THEN 0 ELSE 1 END, id ASC LIMIT 1`,
        );
        const targetKomId = findRows[0]?.id ?? (input.isMaliyet ? 1 : 2);
        const existingGorevler = await this.sqlExecutor.query<{
            id: number;
            ad: string;
        }>("SELECT id, ad FROM TANIM_KomisyonGorevi");

        await this.sqlExecutor.transaction([
            {
                sql: "DELETE FROM TANIM_KomisyonUye WHERE komisyon_id = ?",
                params: [targetKomId],
            },
        ]);

        for (const row of input.rows) {
            if (!row.personelId) continue;
            const gorevTrim = (row.gorev || "").trim();
            let gorevId = existingGorevler.find(
                (g) => g.ad.trim().toLowerCase() === gorevTrim.toLowerCase(),
            )?.id;
            if (!gorevId && gorevTrim) {
                await this.sqlExecutor.transaction([
                    {
                        sql: "INSERT INTO TANIM_KomisyonGorevi (ad) VALUES (?)",
                        params: [gorevTrim],
                    },
                ]);
                const newRows = await this.sqlExecutor.query<{ id: number }>(
                    "SELECT id FROM TANIM_KomisyonGorevi WHERE LOWER(TRIM(ad)) = LOWER(TRIM(?)) ORDER BY id DESC LIMIT 1",
                    [gorevTrim],
                );
                if (newRows[0]?.id) {
                    gorevId = newRows[0].id;
                    existingGorevler.push({ id: gorevId, ad: gorevTrim });
                }
            }
            const isAsil =
                row.asliYedek === "Yedek" ||
                gorevTrim.toLowerCase().includes("yedek")
                    ? 0
                    : 1;
            if (gorevId) {
                await this.sqlExecutor.transaction([
                    {
                        sql: "INSERT INTO TANIM_KomisyonUye (komisyon_id, personel_id, gorev_id, asil_mi, imza_turu, birim_id, birim) VALUES (?, ?, ?, ?, ?, ?, ?)",
                        params: [
                            targetKomId,
                            row.personelId,
                            gorevId,
                            isAsil,
                            row.imzaTuru || "İmza",
                            row.birimId ?? null,
                            row.birim ?? null,
                        ],
                    },
                ]);
            }
        }
        return { targetKomId };
    }

    async getDosyaKomisyonCount(dosyaIdRaw: number): Promise<number> {
        const dosyaId = assertPositiveId(dosyaIdRaw);
        const rows = await this.sqlExecutor.query<{ cnt?: number }>(
            "SELECT COUNT(*) as cnt FROM DATA_TeminKomisyon WHERE temin_dosya_id = ?",
            [dosyaId],
        );
        return Number(rows[0]?.cnt ?? 0) || 0;
    }

    async markKomisyonSeeded(
        dosyaIdRaw: number,
    ): Promise<DosyaDetailMutationResultDto> {
        const dosyaId = assertPositiveId(dosyaIdRaw);
        await this.sqlExecutor.transaction([
            {
                sql: "UPDATE DATA_TeminDosyasi SET komisyon_seed_edildi = 1 WHERE id = ?",
                params: [dosyaId],
            },
        ]);
        return { changes: 1 };
    }

    async listDosyaKomisyonRaw(
        dosyaIdRaw: number,
    ): Promise<Record<string, unknown>[]> {
        const dosyaId = assertPositiveId(dosyaIdRaw);
        return await this.sqlExecutor.query<Record<string, unknown>>(
            "SELECT * FROM DATA_TeminKomisyon WHERE temin_dosya_id = ? ORDER BY id ASC",
            [dosyaId],
        );
    }

    async updateSablonTercihleriRaw(
        dosyaIdRaw: number,
        sablonTercihleri: string,
    ): Promise<DosyaDetailMutationResultDto> {
        const dosyaId = assertPositiveId(dosyaIdRaw);
        await this.sqlExecutor.transaction([
            {
                sql: "UPDATE DATA_TeminDosyasi SET sablon_tercihleri = ? WHERE id = ?",
                params: [sablonTercihleri, dosyaId],
            },
        ]);
        return { changes: 1 };
    }

    async listKabulKomisyonMembers(
        dosyaIdRaw: number,
    ): Promise<Record<string, unknown>[]> {
        const dosyaId = assertPositiveId(dosyaIdRaw);
        return await this.sqlExecutor.query<Record<string, unknown>>(
            `SELECT tk.id, tk.komisyon_id, tk.personel_id,
                    COALESCE(NULLIF(tk.ad_soyad, ''), NULLIF(p.ad_soyad, ''), '') as ad_soyad,
                    CASE
                      WHEN tk.unvan IS NOT NULL
                       AND LOWER(TRIM(tk.unvan)) NOT IN (
                         'komisyon başkanı', 'komisyon baskani', 'başkan', 'baskan',
                         'üye', 'uye', 'yedek üye', 'yedek uye', 'komisyon üyesi', 'komisyon uyesi',
                         'fiyat araştırma görevlisi', 'fiyat arastirma gorevlisi',
                         'muayene kabul başkanı', 'muayene kabul baskani',
                         'muayene ve kabul komisyon başkanı', 'muayene ve kabul komisyon baskani',
                         'muayene komisyon başkanı', 'muayene komisyon baskani',
                         'asil üye', 'asil uye'
                       )
                      THEN tk.unvan
                      ELSE COALESCE(NULLIF(p.unvan, ''), NULLIF(tk.unvan, ''), '')
                    END as unvan,
                    tk.gorev, tk.komisyon_turu, tk.belge_kapsami, tk.hedef_belgeler,
                    COALESCE(NULLIF(k.tur, ''), tk.komisyon_turu) as tur,
                    k.ad as komisyon_adi,
                    COALESCE(tk.rol, 'Asil') as asli_yedek
             FROM DATA_TeminKomisyon tk
             LEFT JOIN TANIM_Komisyon k ON tk.komisyon_id = k.id
             LEFT JOIN TANIM_Personel p ON (
               (tk.personel_id IS NOT NULL AND tk.personel_id > 0 AND tk.personel_id = p.id)
               OR
               ((tk.personel_id IS NULL OR tk.personel_id = 0) AND LOWER(TRIM(tk.ad_soyad)) = LOWER(TRIM(p.ad_soyad)))
             )
             WHERE tk.temin_dosya_id = ?
             ORDER BY (CASE WHEN LOWER(COALESCE(tk.gorev, '')) LIKE '%başkan%' OR LOWER(COALESCE(tk.gorev, '')) LIKE '%baskan%' THEN 0 ELSE 1 END) ASC, tk.id ASC`,
            [dosyaId],
        );
    }

    async getKabulDosyaSummary(
        dosyaIdRaw: number,
    ): Promise<Record<string, unknown> | null> {
        const dosyaId = assertPositiveId(dosyaIdRaw);
        const rows = await this.sqlExecutor.query<Record<string, unknown>>(
            `SELECT d.firma_id, f.unvan, f.vergi_no,
                    d.yaklasik_maliyet, d.yaklasik_maliyet_kdv_dahil_mi, d.teslim_tarihi,
                    d.fiyat_farki_dayanagi, COALESCE(NULLIF(d.tur, ''), 'mal') as alim_turu,
                    d.dosya_acilis_tarihi, d.temin_tarihi, d.tarih,
                    d.ihtiyac_yeri, d.sablon_tercihleri
             FROM DATA_TeminDosyasi d
             LEFT JOIN TANIM_Firma f ON d.firma_id = f.id
             WHERE d.id = ?`,
            [dosyaId],
        );
        return rows[0] ?? null;
    }

    async listFaturaBelgeleri(
        dosyaIdRaw: number,
    ): Promise<Record<string, unknown>[]> {
        const dosyaId = assertPositiveId(dosyaIdRaw);
        return await this.sqlExecutor.query<Record<string, unknown>>(
            `SELECT id, temin_dosya_id, belge_adi, sablon_kodu, dosya_yolu, belge_tarihi, durum, veri_json, is_signed, created_at
             FROM DATA_TeminBelge
             WHERE temin_dosya_id = ?
             ORDER BY id DESC`,
            [dosyaId],
        );
    }

    async insertFaturaBelge(input: {
        dosyaId: number;
        belgeAdi: string;
        sablonKodu?: string | null;
        dosyaYolu: string;
        belgeTarihi?: string | null;
        durum?: string | null;
        veriJson: string;
        isSigned?: number;
    }): Promise<DosyaDetailMutationResultDto> {
        const dosyaId = assertPositiveId(input?.dosyaId);
        await this.sqlExecutor.transaction([
            {
                sql: `INSERT INTO DATA_TeminBelge (
                        temin_dosya_id, dosya_id, belge_adi, sablon_kodu, dosya_yolu,
                        belge_tarihi, durum, veri_json, is_signed
                      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                params: [
                    dosyaId,
                    dosyaId,
                    input.belgeAdi,
                    input.sablonKodu ?? null,
                    input.dosyaYolu,
                    input.belgeTarihi ?? null,
                    input.durum ?? "tamamlandi",
                    input.veriJson,
                    Number(input.isSigned ?? 0),
                ],
            },
        ]);
        return { changes: 1 };
    }

    async updateFaturaBelge(input: {
        docId: number;
        veriJson: string;
        belgeTarihi?: string | null;
        updateDate?: boolean;
    }): Promise<DosyaDetailMutationResultDto> {
        const docId = assertPositiveId(input?.docId, "belge");
        await this.sqlExecutor.transaction([
            input.updateDate
                ? {
                      sql: "UPDATE DATA_TeminBelge SET veri_json = ?, belge_tarihi = ? WHERE id = ?",
                      params: [input.veriJson, input.belgeTarihi ?? null, docId],
                  }
                : {
                      sql: "UPDATE DATA_TeminBelge SET veri_json = ? WHERE id = ?",
                      params: [input.veriJson, docId],
                  },
        ]);
        return { changes: 1 };
    }
}
