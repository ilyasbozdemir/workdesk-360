import type { SqlExecutor } from "@worksuite-360/core";
import type {
    DenetimMasasiAttachmentRowDto,
    DenetimMasasiDosyaDetailDto,
    DenetimMasasiDossierRowDto,
    DenetimMasasiInvitedFirmRowDto,
    DenetimMasasiLowCompetitionRowDto,
    DenetimMasasiOverviewDto,
    DenetimMasasiRecurringBidderRowDto,
    DenetimMasasiSnapshotRowDto,
    DenetimMasasiToggleCompletedInputDto,
    DenetimMasasiToggleCompletedResultDto,
    DenetimMasasiTypeBreakdownRowDto,
} from "../../dependency-injection/IpcProcurementBridge";

/**
 * SqliteAuditDeskRepository
 *
 * Denetim masası genel görünümü, dosya detay incelemesi ve tamamlanma durumu
 * yönetimi için tek kaynak SQLite veri erişim katmanı.
 */
export class SqliteAuditDeskRepository {
    constructor(private readonly sqlExecutor: SqlExecutor) {}

    async loadOverview(): Promise<DenetimMasasiOverviewDto> {
        const [countsRows, allDossiersRows, bidderRows, typeRows, competitionRows] =
            await Promise.all([
                this.sqlExecutor.query<{ total?: number | null; completed?: number | null }>(
                    `SELECT
                       COUNT(*) as total,
                       SUM(CASE WHEN durum_asama_id = 5 OR status = 'tamamlandi' THEN 1 ELSE 0 END) as completed
                     FROM DATA_TeminDosyasi WHERE (is_deleted = 0 OR is_deleted IS NULL)`,
                ),
                this.sqlExecutor
                    .query<DenetimMasasiDossierRowDto>(
                        `SELECT
                           d.id,
                           d.temin_no,
                           d.konu,
                           d.tur,
                           d.durum_asama_id,
                           d.status,
                           d.updated_at,
                           COUNT(s.id) AS ready_count
                         FROM DATA_TeminDosyasi d
                         LEFT JOIN DATA_TeminBelgeSnapshot s
                           ON s.dosya_id = d.id AND (s.is_deleted = 0 OR s.is_deleted IS NULL)
                         WHERE (d.is_deleted = 0 OR d.is_deleted IS NULL)
                         GROUP BY d.id
                         ORDER BY d.updated_at DESC, d.id DESC`,
                    )
                    .catch(() => []),
                this.sqlExecutor
                    .query<Record<string, unknown>>(
                        `SELECT
                           tf.firma_id,
                           COALESCE(NULLIF(MAX(f.unvan), ''), NULLIF(MAX(tf.unvan), ''), 'İsimsiz Firma') AS unvan,
                           COALESCE(NULLIF(MAX(f.vergi_no), ''), '') AS vergi_no,
                           COUNT(DISTINCT tf.temin_dosya_id) AS dosya_sayisi,
                           SUM(CASE WHEN tf.teklif_durumu IN ('Teklif Verdi', 'Kazandı', 'Elendi') THEN 1 ELSE 0 END) AS teklif_sayisi,
                           SUM(CASE WHEN tf.teklif_durumu = 'Kazandı' THEN 1 ELSE 0 END) AS kazanma_sayisi,
                           SUM(CASE WHEN COALESCE(tf.yasaklilik_durumu, 'Sorgulanmadı') = 'Sorgulanmadı' THEN 1 ELSE 0 END) AS yasaklilik_eksik_sayisi,
                           ROUND(SUM(CASE WHEN tf.teklif_durumu = 'Kazandı' THEN COALESCE(tf.teklif_toplami_kurus, 0) ELSE 0 END) / 100.0, 2) AS toplam_kazanilan_tutar
                         FROM DATA_TeminFirma tf
                         INNER JOIN DATA_TeminDosyasi d
                           ON d.id = tf.temin_dosya_id AND (d.is_deleted = 0 OR d.is_deleted IS NULL)
                         LEFT JOIN TANIM_Firma f ON tf.firma_id = f.id
                         WHERE COALESCE(tf.aktif_mi, 1) = 1 AND (tf.is_deleted = 0 OR tf.is_deleted IS NULL)
                         GROUP BY COALESCE(tf.firma_id, LOWER(TRIM(tf.unvan)))
                         ORDER BY dosya_sayisi DESC, kazanma_sayisi DESC, toplam_kazanilan_tutar DESC`,
                    )
                    .catch(() => []),
                this.sqlExecutor
                    .query<Record<string, unknown>>(
                        `SELECT
                           COALESCE(NULLIF(LOWER(TRIM(d.tur)), ''), 'mal') AS tur,
                           COUNT(DISTINCT d.id) AS dosya_sayisi,
                           ROUND(SUM(COALESCE(w.kazanan_kurus, 0)) / 100.0, 2) AS toplam_tutar
                         FROM DATA_TeminDosyasi d
                         LEFT JOIN (
                           SELECT temin_dosya_id, SUM(COALESCE(teklif_toplami_kurus, 0)) AS kazanan_kurus
                           FROM DATA_TeminFirma
                           WHERE teklif_durumu = 'Kazandı' AND COALESCE(aktif_mi, 1) = 1
                             AND (is_deleted = 0 OR is_deleted IS NULL)
                           GROUP BY temin_dosya_id
                         ) w ON w.temin_dosya_id = d.id
                         WHERE (d.is_deleted = 0 OR d.is_deleted IS NULL)
                         GROUP BY COALESCE(NULLIF(LOWER(TRIM(d.tur)), ''), 'mal')
                         ORDER BY dosya_sayisi DESC`,
                    )
                    .catch(() => []),
                this.sqlExecutor
                    .query<Record<string, unknown>>(
                        `SELECT
                           d.id,
                           d.temin_no,
                           d.konu,
                           d.status,
                           d.durum_asama_id,
                           COUNT(DISTINCT tf.id) AS istekli_sayisi,
                           SUM(CASE WHEN tf.teklif_durumu IN ('Teklif Verdi', 'Kazandı', 'Elendi') THEN 1 ELSE 0 END) AS teklif_veren_sayisi
                         FROM DATA_TeminDosyasi d
                         LEFT JOIN DATA_TeminFirma tf
                           ON tf.temin_dosya_id = d.id
                           AND COALESCE(tf.aktif_mi, 1) = 1
                           AND (tf.is_deleted = 0 OR tf.is_deleted IS NULL)
                         WHERE (d.is_deleted = 0 OR d.is_deleted IS NULL)
                         GROUP BY d.id
                         HAVING istekli_sayisi < 3
                         ORDER BY istekli_sayisi ASC, d.updated_at DESC`,
                    )
                    .catch(() => []),
            ]);

        const total = Number(countsRows?.[0]?.total || 0);
        const completed = Number(countsRows?.[0]?.completed || 0);

        const allDossiers: DenetimMasasiDossierRowDto[] = Array.isArray(allDossiersRows)
            ? allDossiersRows.map((d) => ({
                  ...d,
                  id: Number(d.id),
                  ready_count: Number(d.ready_count || 0),
              }))
            : [];

        const recurringBidders: DenetimMasasiRecurringBidderRowDto[] = Array.isArray(bidderRows)
            ? bidderRows.map((r) => ({
                  firma_id: (r.firma_id as number | null | undefined) ?? null,
                  unvan: String(r.unvan || "İsimsiz Firma"),
                  vergi_no: String(r.vergi_no || ""),
                  dosya_sayisi: Number(r.dosya_sayisi || 0),
                  teklif_sayisi: Number(r.teklif_sayisi || 0),
                  kazanma_sayisi: Number(r.kazanma_sayisi || 0),
                  yasaklilik_eksik_sayisi: Number(r.yasaklilik_eksik_sayisi || 0),
                  toplam_kazanilan_tutar: Number(r.toplam_kazanilan_tutar || 0),
              }))
            : [];

        const typeBreakdown: DenetimMasasiTypeBreakdownRowDto[] = Array.isArray(typeRows)
            ? typeRows.map((r) => ({
                  tur: String(r.tur || "mal"),
                  dosya_sayisi: Number(r.dosya_sayisi || 0),
                  toplam_tutar: Number(r.toplam_tutar || 0),
              }))
            : [];

        const lowCompetitionDossiers: DenetimMasasiLowCompetitionRowDto[] = Array.isArray(
            competitionRows,
        )
            ? competitionRows.map((r) => ({
                  id: Number(r.id),
                  temin_no: (r.temin_no as string | number | null | undefined) ?? null,
                  konu: (r.konu as string | null | undefined) ?? null,
                  status: (r.status as string | null | undefined) ?? null,
                  durum_asama_id: (r.durum_asama_id as number | null | undefined) ?? null,
                  istekli_sayisi: Number(r.istekli_sayisi || 0),
                  teklif_veren_sayisi: Number(r.teklif_veren_sayisi || 0),
              }))
            : [];

        return {
            dossierStats: { total, completed },
            allDossiers,
            recurringBidders,
            typeBreakdown,
            lowCompetitionDossiers,
        };
    }

    async loadDosyaDetail(dosyaIdRaw: number): Promise<DenetimMasasiDosyaDetailDto> {
        const dosyaId = Number(dosyaIdRaw ?? 0);
        if (!Number.isInteger(dosyaId) || dosyaId <= 0) {
            throw new Error("Geçersiz dosya kimliği.");
        }

        const [dosyaRows, snapshots, attachments, invitedFirms] = await Promise.all([
            this.sqlExecutor.query<Record<string, unknown>>(
                "SELECT * FROM DATA_TeminDosyasi WHERE id = ?",
                [dosyaId],
            ),
            this.sqlExecutor.query<DenetimMasasiSnapshotRowDto>(
                "SELECT id, sablon_kodu, updated_at FROM DATA_TeminBelgeSnapshot WHERE dosya_id = ? AND (is_deleted = 0 OR is_deleted IS NULL)",
                [dosyaId],
            ),
            this.sqlExecutor.query<DenetimMasasiAttachmentRowDto>(
                "SELECT id, belge_adi AS dosya_adi, dosya_yolu, sablon_id, created_at FROM DATA_TeminBelge WHERE temin_dosya_id = ? ORDER BY id DESC",
                [dosyaId],
            ),
            this.sqlExecutor.query<DenetimMasasiInvitedFirmRowDto>(
                `SELECT tf.id, tf.firma_id, tf.unvan, tf.teklif_durumu, tf.teklif_toplami_kurus,
                        COALESCE(NULLIF(tf.ilgili_kisi, ''), NULLIF(f.ilgili_adi, ''), NULLIF(f.imza_yetkilisi, ''), '') AS ilgili_kisi,
                        COALESCE(NULLIF(tf.email, ''), f.email, '') AS email,
                        COALESCE(f.vergi_no, '') AS vergi_no
                 FROM DATA_TeminFirma tf
                 LEFT JOIN TANIM_Firma f ON tf.firma_id = f.id
                 WHERE tf.temin_dosya_id = ?`,
                [dosyaId],
            ),
        ]);

        return {
            activeDosya: dosyaRows?.[0] ?? null,
            snapshots: Array.isArray(snapshots) ? snapshots : [],
            attachments: Array.isArray(attachments) ? attachments : [],
            invitedFirms: Array.isArray(invitedFirms) ? invitedFirms : [],
        };
    }

    async toggleDosyaCompleted(
        input: DenetimMasasiToggleCompletedInputDto,
    ): Promise<DenetimMasasiToggleCompletedResultDto> {
        const dosyaId = Number(input?.dosyaId ?? 0);
        if (!Number.isInteger(dosyaId) || dosyaId <= 0) {
            throw new Error("Geçersiz dosya kimliği.");
        }

        const isDone = Boolean(input?.isDone);
        const durumAsamaId: 4 | 5 = isDone ? 4 : 5;
        const status: "devam_ediyor" | "tamamlandi" = isDone ? "devam_ediyor" : "tamamlandi";
        const updatedAt = new Date().toISOString();

        await this.sqlExecutor.transaction([
            {
                sql: "UPDATE DATA_TeminDosyasi SET durum_asama_id = ?, status = ?, updated_at = ? WHERE id = ?",
                params: [durumAsamaId, status, updatedAt, dosyaId],
            },
        ]);

        return {
            dosyaId,
            durum_asama_id: durumAsamaId,
            status,
            updated_at: updatedAt,
        };
    }
}
