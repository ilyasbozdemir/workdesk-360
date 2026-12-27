import {
  IPC_PROCUREMENT_CHANNELS,
  type IpcMainLike,
  type MalzemeDossierCompanionRowDto,
  type MalzemeDossierLinkFilterDto,
  type MalzemeDossierSearchRowDto,
  type MalzemeDossierUsageRowDto,
  type MalzemeKalemDto,
  type MalzemeLinkedDossierRowDto
} from '@temin360/direct-procurement-core'
import type { MainSqlExecutor } from '../infrastructure/MainSqlExecutor'

export interface MalzemelerIpcDeps {
  targetIpc: IpcMainLike
  sqlExecutor: MainSqlExecutor
  handleSafeMainQuery: <T>(
    event: unknown,
    channel: string,
    fn: () => Promise<T>
  ) => Promise<any>
}

function buildDossierLinkWhere(item: MalzemeDossierLinkFilterDto): {
  conditions: string[]
  params: unknown[]
} {
  const conditions: string[] = []
  const params: unknown[] = []

  if (item.barkod_id && item.barkod_id.trim()) {
    conditions.push('TRIM(k.barkod_id) = TRIM(?)')
    params.push(item.barkod_id)
  }
  if (item.kalem_adi && item.kalem_adi.trim()) {
    conditions.push('LOWER(TRIM(k.kalem_adi)) = LOWER(TRIM(?))')
    params.push(item.kalem_adi)
  }
  if (item.tasinir_kodu && item.tasinir_kodu.trim()) {
    conditions.push('(k.tasinir_kodu IS NOT NULL AND TRIM(k.tasinir_kodu) = TRIM(?))')
    params.push(item.tasinir_kodu)
  }
  if (item.poz_no && item.poz_no.trim()) {
    conditions.push('(k.poz_no IS NOT NULL AND TRIM(k.poz_no) = TRIM(?))')
    params.push(item.poz_no)
  }

  return { conditions, params }
}

function buildKalemParams(kalem: Partial<MalzemeKalemDto>): unknown[] {
  return [
    kalem.barkod_id,
    kalem.tasinir_kodu || null,
    kalem.okas_kodu || null,
    kalem.kalem_adi,
    kalem.tipi || 'Mal',
    kalem.birim || 'Adet',
    kalem.kategori || null,
    kalem.ozelligi || null,
    kalem.kdv_orani !== undefined ? kalem.kdv_orani : 20,
    kalem.mensei || null,
    kalem.is_personel ? 1 : 0,
    kalem.personel_asgari_fark_oran || 0,
    kalem.poz_no || null,
    kalem.poz_yili || null,
    kalem.poz_tanimi || null,
    kalem.poz_grubu_ref_id || null,
    kalem.olcu_birimi || null,
    kalem.yapi_sinifi || null,
    kalem.hizmet_kodu || null,
    kalem.hizmet_sinifi || null,
    kalem.sure || null,
    kalem.personel_sayisi || null,
    kalem.meslek_kodu || null,
    kalem.fiyat_donemi || null,
    kalem.gorsel_url || null,
    kalem.gorseller || null,
    kalem.aktif_mi !== undefined ? kalem.aktif_mi : 1,
    kalem.notlar || null
  ]
}

export function registerMalzemelerIpc(deps: MalzemelerIpcDeps): void {
  const { targetIpc, sqlExecutor, handleSafeMainQuery } = deps

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.MALZEME_LIST, (event) =>
    handleSafeMainQuery<MalzemeKalemDto[]>(
      event,
      IPC_PROCUREMENT_CHANNELS.MALZEME_LIST,
      async () => {
        return await sqlExecutor.query<MalzemeKalemDto>(
          'SELECT * FROM TANIM_Kalem ORDER BY id DESC'
        )
      }
    )
  )

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.MALZEME_GET, (event, payload: { id?: number }) =>
    handleSafeMainQuery<MalzemeKalemDto | null>(
      event,
      IPC_PROCUREMENT_CHANNELS.MALZEME_GET,
      async () => {
        const id = Number(payload?.id)
        if (!Number.isFinite(id) || id <= 0) return null
        const rows = await sqlExecutor.query<MalzemeKalemDto>(
          'SELECT * FROM TANIM_Kalem WHERE id = ?',
          [id]
        )
        return rows[0] ?? null
      }
    )
  )

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.MALZEME_LIST_POZLAR, (event) =>
    handleSafeMainQuery<MalzemeKalemDto[]>(
      event,
      IPC_PROCUREMENT_CHANNELS.MALZEME_LIST_POZLAR,
      async () => {
        return await sqlExecutor.query<MalzemeKalemDto>(
          `SELECT * FROM TANIM_Kalem
           WHERE tipi = 'Yapım'
              OR (poz_no IS NOT NULL AND poz_no != '')
           ORDER BY id DESC`
        )
      }
    )
  )

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.MALZEME_LIST_LINKED_DOSSIER_ROWS, (event) =>
    handleSafeMainQuery<MalzemeLinkedDossierRowDto[]>(
      event,
      IPC_PROCUREMENT_CHANNELS.MALZEME_LIST_LINKED_DOSSIER_ROWS,
      async () => {
        return await sqlExecutor.query<MalzemeLinkedDossierRowDto>(
          `SELECT DISTINCT
             k.temin_dosya_id,
             k.barkod_id,
             LOWER(TRIM(k.kalem_adi)) as norm_name,
             TRIM(k.tasinir_kodu) as tasinir_kodu,
             TRIM(k.poz_no) as poz_no
           FROM DATA_TeminKalem k
           INNER JOIN DATA_TeminDosyasi d ON d.id = k.temin_dosya_id
           WHERE COALESCE(d.is_deleted, 0) = 0`
        )
      }
    )
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.MALZEME_COUNT_DOSSIER_LINKS,
    (event, filter: MalzemeDossierLinkFilterDto) =>
      handleSafeMainQuery<{ count: number }>(
        event,
        IPC_PROCUREMENT_CHANNELS.MALZEME_COUNT_DOSSIER_LINKS,
        async () => {
          const { conditions, params } = buildDossierLinkWhere(filter ?? {})
          if (conditions.length === 0) return { count: 0 }
          const rows = await sqlExecutor.query<{ sayi: number }>(
            `SELECT COUNT(DISTINCT k.temin_dosya_id) as sayi
             FROM DATA_TeminKalem k
             INNER JOIN DATA_TeminDosyasi d ON d.id = k.temin_dosya_id
             WHERE COALESCE(d.is_deleted, 0) = 0
               AND (${conditions.join(' OR ')})`,
            params
          )
          return { count: rows[0]?.sayi ? Number(rows[0].sayi) : 0 }
        }
      )
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.MALZEME_CHECK_NAME,
    (event, payload: { excludeId?: number }) =>
      handleSafeMainQuery<Array<{ id: number; kalem_adi: string }>>(
        event,
        IPC_PROCUREMENT_CHANNELS.MALZEME_CHECK_NAME,
        async () => {
          const excludeId = Number(payload?.excludeId ?? 0)
          return await sqlExecutor.query<{ id: number; kalem_adi: string }>(
            'SELECT id, kalem_adi FROM TANIM_Kalem WHERE id != ?',
            [Number.isFinite(excludeId) ? excludeId : 0]
          )
        }
      )
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.MALZEME_CHECK_BARKOD,
    (event, payload: { barkodId?: string; excludeId?: number }) =>
      handleSafeMainQuery<{ exists: boolean }>(
        event,
        IPC_PROCUREMENT_CHANNELS.MALZEME_CHECK_BARKOD,
        async () => {
          const trimmed = String(payload?.barkodId ?? '').trim()
          if (!trimmed) return { exists: false }
          const excludeId = Number(payload?.excludeId ?? 0)
          const rows = await sqlExecutor.query<{ id: number }>(
            'SELECT id FROM TANIM_Kalem WHERE barkod_id = ? AND id != ?',
            [trimmed, Number.isFinite(excludeId) ? excludeId : 0]
          )
          return { exists: rows.length > 0 }
        }
      )
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.MALZEME_ADD,
    (event, kalem: Partial<MalzemeKalemDto>) =>
      handleSafeMainQuery<{ changes: number }>(
        event,
        IPC_PROCUREMENT_CHANNELS.MALZEME_ADD,
        async () => {
          const sql = `INSERT INTO TANIM_Kalem (
            barkod_id, tasinir_kodu, okas_kodu, kalem_adi, tipi, birim, kategori, ozelligi,
            kdv_orani, mensei, is_personel, personel_asgari_fark_oran,
            poz_no, poz_yili, poz_tanimi, poz_grubu_ref_id, olcu_birimi, yapi_sinifi,
            hizmet_kodu, hizmet_sinifi, sure, personel_sayisi, meslek_kodu, fiyat_donemi,
            gorsel_url, gorseller, aktif_mi, notlar
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
          await sqlExecutor.transaction([{ sql, params: buildKalemParams(kalem ?? {}) }])
          return { changes: 1 }
        }
      )
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.MALZEME_UPDATE,
    (event, kalem: Partial<MalzemeKalemDto> & { id: number }) =>
      handleSafeMainQuery<{ changes: number }>(
        event,
        IPC_PROCUREMENT_CHANNELS.MALZEME_UPDATE,
        async () => {
          const id = Number(kalem?.id)
          if (!Number.isFinite(id) || id <= 0) {
            throw new Error('Geçersiz malzeme ID.')
          }
          const sql = `UPDATE TANIM_Kalem SET
            barkod_id = ?, tasinir_kodu = ?, okas_kodu = ?, kalem_adi = ?, tipi = ?, birim = ?, kategori = ?, ozelligi = ?,
            kdv_orani = ?, mensei = ?, is_personel = ?, personel_asgari_fark_oran = ?,
            poz_no = ?, poz_yili = ?, poz_tanimi = ?, poz_grubu_ref_id = ?, olcu_birimi = ?, yapi_sinifi = ?,
            hizmet_kodu = ?, hizmet_sinifi = ?, sure = ?, personel_sayisi = ?, meslek_kodu = ?, fiyat_donemi = ?,
            gorsel_url = ?, gorseller = ?, aktif_mi = ?, notlar = ?
          WHERE id = ?`
          await sqlExecutor.transaction([{ sql, params: [...buildKalemParams(kalem), id] }])
          return { changes: 1 }
        }
      )
  )

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.MALZEME_DELETE, (event, payload: { id?: number }) =>
    handleSafeMainQuery<{ deleted: boolean }>(
      event,
      IPC_PROCUREMENT_CHANNELS.MALZEME_DELETE,
      async () => {
        const id = Number(payload?.id)
        if (!Number.isFinite(id) || id <= 0) {
          throw new Error('Geçersiz malzeme ID.')
        }
        const rows = await sqlExecutor.query<{
          barkod_id?: string | null
          kalem_adi?: string | null
          tasinir_kodu?: string | null
          poz_no?: string | null
        }>('SELECT barkod_id, kalem_adi, tasinir_kodu, poz_no FROM TANIM_Kalem WHERE id = ? LIMIT 1', [
          id
        ])
        const row = rows[0] ?? null
        if (row) {
          const { conditions, params } = buildDossierLinkWhere(row)
          if (conditions.length > 0) {
            const countRows = await sqlExecutor.query<{ sayi: number }>(
              `SELECT COUNT(DISTINCT k.temin_dosya_id) as sayi
               FROM DATA_TeminKalem k
               INNER JOIN DATA_TeminDosyasi d ON d.id = k.temin_dosya_id
               WHERE COALESCE(d.is_deleted, 0) = 0
                 AND (${conditions.join(' OR ')})`,
              params
            )
            const linkedCount = countRows[0]?.sayi ? Number(countRows[0].sayi) : 0
            if (linkedCount > 0) {
              throw new Error(
                `"${row.kalem_adi}" kaydı ${linkedCount} doğrudan temin dosyasıyla ilişkili olduğu için silinemez.`
              )
            }
          }
        }
        await sqlExecutor.transaction([
          { sql: 'DELETE FROM TANIM_Kalem WHERE id = ?', params: [id] }
        ])
        return { deleted: true }
      }
    )
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.MALZEME_SEARCH_IN_DOSSIERS,
    (event, payload: { query?: string }) =>
      handleSafeMainQuery<MalzemeDossierSearchRowDto[]>(
        event,
        IPC_PROCUREMENT_CHANNELS.MALZEME_SEARCH_IN_DOSSIERS,
        async () => {
          const q = String(payload?.query ?? '').trim()
          if (q.length < 2) return []
          return await sqlExecutor.query<MalzemeDossierSearchRowDto>(
            `SELECT
               d.id as dosya_id,
               d.temin_no,
               d.konu as dosya_konu,
               COALESCE(NULLIF(d.harcama_birimi, ''), NULLIF(b.ad, ''), 'Harcama Birimi') as harcama_birimi,
               d.temin_tarihi,
               d.dosya_acilis_tarihi,
               d.tur,
               d.status,
               tk.id as temin_kalem_id,
               tk.kalem_adi,
               tk.miktar,
               tk.birim,
               tk.tasinir_kodu,
               tk.poz_no,
               tk.aciklama,
               COALESCE(NULLIF(f.unvan, ''), NULLIF(df.unvan, '')) as kazanan_firma_unvan,
               (
                 SELECT tkt.birim_fiyat
                 FROM DATA_TeminKalemTeklif tkt
                 WHERE tkt.temin_kalem_id = tk.id AND tkt.birim_fiyat > 0
                 ORDER BY tkt.birim_fiyat ASC
                 LIMIT 1
               ) as birim_fiyat
             FROM DATA_TeminKalem tk
             INNER JOIN DATA_TeminDosyasi d ON (tk.temin_dosya_id = d.id OR tk.dosya_id = d.id)
             LEFT JOIN TANIM_Birim b ON d.birim_id = b.id
             LEFT JOIN TANIM_Firma f ON d.firma_id = f.id
             LEFT JOIN DATA_TeminFirma df ON (df.temin_dosya_id = d.id AND (df.firma_id = d.firma_id OR df.id = d.firma_id))
             WHERE (
               LOWER(tk.kalem_adi) LIKE LOWER(?)
               OR (tk.tasinir_kodu IS NOT NULL AND tk.tasinir_kodu LIKE ?)
               OR (tk.poz_no IS NOT NULL AND tk.poz_no LIKE ?)
               OR (tk.aciklama IS NOT NULL AND LOWER(tk.aciklama) LIKE LOWER(?))
               OR (LOWER(d.konu) LIKE LOWER(?))
             )
             ORDER BY COALESCE(d.temin_tarihi, d.dosya_acilis_tarihi, d.created_at) DESC
             LIMIT 60`,
            [`%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`]
          )
        }
      )
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.MALZEME_LIST_DOSSIER_USAGES,
    (event, payload: { kalemAdi?: string; tasinirKodu?: string; pozNo?: string }) =>
      handleSafeMainQuery<MalzemeDossierUsageRowDto[]>(
        event,
        IPC_PROCUREMENT_CHANNELS.MALZEME_LIST_DOSSIER_USAGES,
        async () => {
          const kalemAdi = String(payload?.kalemAdi ?? '').trim()
          const tasinirKodu = String(payload?.tasinirKodu ?? '').trim()
          const pozNo = String(payload?.pozNo ?? '').trim()
          if (!kalemAdi && !tasinirKodu && !pozNo) return []
          return await sqlExecutor.query<MalzemeDossierUsageRowDto>(
            `SELECT
               d.id as dosya_id,
               d.temin_no,
               d.konu,
               COALESCE(NULLIF(d.harcama_birimi, ''), NULLIF(b.ad, ''), 'Harcama Birimi') as harcama_birimi,
               d.temin_tarihi,
               d.dosya_acilis_tarihi,
               d.tur,
               d.status,
               d.ihale_sekli,
               d.firma_id as kazanan_firma_id,
               tk.id as temin_kalem_id,
               tk.kalem_adi as dosya_kalem_adi,
               tk.miktar,
               tk.birim,
               tk.kdv_orani,
               tk.aciklama,
               COALESCE(NULLIF(f.unvan, ''), NULLIF(df.unvan, '')) as kazanan_firma_unvan,
               (
                 SELECT tkt.birim_fiyat
                 FROM DATA_TeminKalemTeklif tkt
                 WHERE tkt.temin_kalem_id = tk.id AND tkt.birim_fiyat > 0
                 ORDER BY tkt.birim_fiyat ASC
                 LIMIT 1
               ) as birim_fiyat
             FROM DATA_TeminKalem tk
             INNER JOIN DATA_TeminDosyasi d ON (tk.temin_dosya_id = d.id OR tk.dosya_id = d.id)
             LEFT JOIN TANIM_Birim b ON d.birim_id = b.id
             LEFT JOIN TANIM_Firma f ON d.firma_id = f.id
             LEFT JOIN DATA_TeminFirma df ON (df.temin_dosya_id = d.id AND (df.firma_id = d.firma_id OR df.id = d.firma_id))
             WHERE (
               (NULLIF(?, '') IS NOT NULL AND LOWER(TRIM(tk.kalem_adi)) = LOWER(TRIM(?)))
               OR (NULLIF(?, '') IS NOT NULL AND tk.tasinir_kodu = ?)
               OR (NULLIF(?, '') IS NOT NULL AND tk.poz_no = ?)
             )
             ORDER BY COALESCE(d.temin_tarihi, d.dosya_acilis_tarihi, d.created_at) DESC`,
            [kalemAdi, kalemAdi, tasinirKodu, tasinirKodu, pozNo, pozNo]
          )
        }
      )
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.MALZEME_LIST_DOSSIER_COMPANIONS,
    (event, payload: { dosyaIds?: number[] }) =>
      handleSafeMainQuery<MalzemeDossierCompanionRowDto[]>(
        event,
        IPC_PROCUREMENT_CHANNELS.MALZEME_LIST_DOSSIER_COMPANIONS,
        async () => {
          const dosyaIds = Array.isArray(payload?.dosyaIds)
            ? payload.dosyaIds.map((id) => Number(id)).filter((id) => Number.isFinite(id) && id > 0)
            : []
          if (dosyaIds.length === 0) return []
          const placeholders = dosyaIds.map(() => '?').join(', ')
          return await sqlExecutor.query<MalzemeDossierCompanionRowDto>(
            `SELECT
               COALESCE(tk.temin_dosya_id, tk.dosya_id) as dosya_id,
               tk.id as temin_kalem_id,
               tk.kalem_adi,
               tk.aciklama,
               tk.miktar,
               tk.birim,
               tk.tasinir_kodu,
               tk.poz_no,
               tk.tipi,
               (
                 SELECT tkt.birim_fiyat
                 FROM DATA_TeminKalemTeklif tkt
                 WHERE tkt.temin_kalem_id = tk.id AND tkt.birim_fiyat > 0
                 ORDER BY tkt.birim_fiyat ASC
                 LIMIT 1
               ) as birim_fiyat
             FROM DATA_TeminKalem tk
             WHERE COALESCE(tk.temin_dosya_id, tk.dosya_id) IN (${placeholders})
             ORDER BY COALESCE(tk.sira_no, tk.id) ASC`,
            dosyaIds
          )
        }
      )
  )
}
