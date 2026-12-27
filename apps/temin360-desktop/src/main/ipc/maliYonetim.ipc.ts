import {
  IPC_PROCUREMENT_CHANNELS,
  type IpcMainLike,
  type MaliYonetimButceOdenekRow,
  type MaliYonetimDosyaFaturaBundleDto,
  type MaliYonetimDosyaFaturaRow,
  type MaliYonetimDosyaLockToggleInputDto,
  type MaliYonetimFaturaDeleteInputDto,
  type MaliYonetimFaturaDurumInputDto,
  type MaliYonetimFaturaSaveInputDto,
  type MaliYonetimFaturaSaveResultDto,
  type MaliYonetimKazananFirmaRow,
  type MaliYonetimMutationResult,
  type MaliYonetimOverviewBundleDto,
  type MaliYonetimOverviewDosyaRow,
  type MaliYonetimSnapshotRow,
  type MaliYonetimSozlesmeToggleInputDto
} from '@temin360/direct-procurement-core'
import type { MainSqlExecutor } from '../infrastructure/MainSqlExecutor'

export interface MaliYonetimIpcDeps {
  targetIpc: IpcMainLike
  sqlExecutor: MainSqlExecutor
  handleSafeMainQuery: <T>(
    event: unknown,
    channel: string,
    fn: () => Promise<T>
  ) => Promise<any>
}

function normalizeInvoiceNo(value?: unknown): string {
  return String(value ?? '').trim().toLowerCase()
}

function parsePrefsObject(raw: unknown): Record<string, any> {
  if (raw === null || raw === undefined || raw === '') return {}
  if (typeof raw === 'string') {
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('sablon_tercihleri geçerli bir JSON nesnesi değil.')
    }
    return { ...(parsed as Record<string, any>) }
  }
  if (typeof raw === 'object' && !Array.isArray(raw)) {
    return { ...(raw as Record<string, any>) }
  }
  throw new Error('sablon_tercihleri beklenmeyen bir veri tipinde.')
}

function resolveTopLevelFaturaSummary(faturalar: Record<string, any>[]): {
  faturaNo: string
  faturaTarihi: string
} {
  const first = faturalar.find((f) => normalizeInvoiceNo(f?.faturaNo).length > 0)
  if (!first) return { faturaNo: '', faturaTarihi: '' }
  return {
    faturaNo: String(first.faturaNo ?? '').trim(),
    faturaTarihi: String(first.faturaTarihi ?? '')
  }
}

function reconcileSaveInvoice(
  existingPrefs: Record<string, any>,
  invoice: Record<string, any>,
  prevInvoice?: Record<string, any> | null
): { ok: true; nextPrefs: Record<string, any> } | { ok: false; error: string } {
  const existingInvoices: Record<string, any>[] = Array.isArray(existingPrefs.faturalar)
    ? [...existingPrefs.faturalar]
    : []

  const trimmedNo = String(invoice.faturaNo ?? '').trim()
  const normNo = normalizeInvoiceNo(trimmedNo)
  const targetId = prevInvoice?.id ?? invoice.id

  const isDuplicate = existingInvoices.some(
    (item) => normalizeInvoiceNo(item?.faturaNo) === normNo && String(item?.id) !== String(targetId)
  )
  if (isDuplicate) {
    return {
      ok: false,
      error: `Hata: "${trimmedNo}" numaralı fatura bu dosyada zaten kayıtlıdır.`
    }
  }

  const existingIdx = existingInvoices.findIndex((item) => String(item?.id) === String(targetId))
  const currentRecord = existingIdx !== -1 ? existingInvoices[existingIdx] : prevInvoice || undefined

  const savedInvoice: Record<string, any> = {
    ...invoice,
    id: currentRecord?.id ?? invoice.id,
    faturaNo: trimmedNo,
    kaynak: currentRecord?.kaynak ?? invoice.kaynak ?? 'mali_giris',
    tutanakId: currentRecord?.tutanakId ?? invoice.tutanakId
  }

  if (existingIdx !== -1) {
    existingInvoices[existingIdx] = savedInvoice
  } else {
    existingInvoices.push(savedInvoice)
  }

  const currentTutanaklar: Record<string, any>[] = Array.isArray(existingPrefs.kabulTutanaklari)
    ? [...existingPrefs.kabulTutanaklari]
    : []

  const oldNormNo = normalizeInvoiceNo(currentRecord?.faturaNo)
  let tutIdx = -1

  if (savedInvoice.tutanakId) {
    tutIdx = currentTutanaklar.findIndex((t) => String(t?.id) === String(savedInvoice.tutanakId))
  }
  if (tutIdx === -1) {
    tutIdx = currentTutanaklar.findIndex(
      (t) =>
        t?.faturaId !== undefined &&
        t?.faturaId !== null &&
        String(t.faturaId) === String(savedInvoice.id)
    )
  }
  if (tutIdx === -1 && oldNormNo) {
    tutIdx = currentTutanaklar.findIndex((t) => normalizeInvoiceNo(t?.faturaNo) === oldNormNo)
  }
  if (tutIdx === -1 && normNo) {
    tutIdx = currentTutanaklar.findIndex((t) => normalizeInvoiceNo(t?.faturaNo) === normNo)
  }

  const ts = Date.now()
  if (tutIdx !== -1) {
    const existingTut = currentTutanaklar[tutIdx]
    const updatedTut: Record<string, any> = {
      ...existingTut,
      tutanakNo: String(savedInvoice.tutanakNo ?? '').trim() || existingTut.tutanakNo,
      tutanakTarihi: savedInvoice.tutanakTarihi || existingTut.tutanakTarihi || savedInvoice.faturaTarihi,
      faturaId: savedInvoice.id,
      faturaNo: savedInvoice.faturaNo,
      faturaTarihi: savedInvoice.faturaTarihi || existingTut.faturaTarihi,
      irsaliyeNo: String(savedInvoice.irsaliyeNo ?? '').trim() || existingTut.irsaliyeNo,
      teslimYeri: String(savedInvoice.teslimYeri ?? '').trim() || existingTut.teslimYeri,
      durum: savedInvoice.durum === 'iptal' ? 'red' : 'kabul',
      tutar: Number(savedInvoice.firmaTutar) || existingTut.tutar
    }
    currentTutanaklar[tutIdx] = updatedTut
    savedInvoice.tutanakId = updatedTut.id
    savedInvoice.tutanakNo = updatedTut.tutanakNo || savedInvoice.tutanakNo
  } else {
    const newTutId = `tut_${ts}`
    const newTutNo = String(savedInvoice.tutanakNo ?? '').trim() || `KT-${new Date(ts).getFullYear()}-001`
    const newTut: Record<string, any> = {
      id: newTutId,
      tutanakNo: newTutNo,
      tutanakTarihi: savedInvoice.tutanakTarihi || savedInvoice.faturaTarihi,
      faturaId: savedInvoice.id,
      faturaNo: savedInvoice.faturaNo,
      faturaTarihi: savedInvoice.faturaTarihi,
      irsaliyeNo: String(savedInvoice.irsaliyeNo ?? '').trim() || undefined,
      teslimYeri: String(savedInvoice.teslimYeri ?? '').trim() || undefined,
      durum: savedInvoice.durum === 'iptal' ? 'red' : 'kabul',
      tutar: Number(savedInvoice.firmaTutar) || 0,
      notlar:
        String(savedInvoice.aciklama ?? '').trim() ||
        `${savedInvoice.faturaNo} faturasına ait muayene kabul kaydı.`,
      created_at: new Date(ts).toISOString()
    }
    currentTutanaklar.push(newTut)
    savedInvoice.tutanakId = newTutId
    savedInvoice.tutanakNo = newTutNo
  }

  const finalInvIdx = existingInvoices.findIndex((item) => String(item?.id) === String(savedInvoice.id))
  if (finalInvIdx !== -1) {
    existingInvoices[finalInvIdx] = savedInvoice
  }

  const silinenListe: string[] = Array.isArray(existingPrefs.silinenFaturaNolari)
    ? existingPrefs.silinenFaturaNolari
        .map((x: unknown) => normalizeInvoiceNo(x))
        .filter(Boolean)
    : []
  const nextSilinen = new Set(silinenListe)
  if (normNo) nextSilinen.delete(normNo)
  if (oldNormNo && oldNormNo !== normNo) {
    nextSilinen.add(oldNormNo)
  }

  const summary = resolveTopLevelFaturaSummary(existingInvoices)
  const nextPrefs: Record<string, any> = {
    ...existingPrefs,
    faturalar: existingInvoices,
    kabulTutanaklari: currentTutanaklar,
    silinenFaturaNolari: Array.from(nextSilinen)
  }
  if (summary.faturaNo) {
    nextPrefs.faturaNo = summary.faturaNo
    nextPrefs.faturaTarihi = summary.faturaTarihi || undefined
  } else {
    delete nextPrefs.faturaNo
    delete nextPrefs.faturaTarihi
  }

  return { ok: true, nextPrefs }
}

function assertValidDosyaId(raw: unknown): number {
  const id = Number(raw || 0)
  if (!Number.isInteger(id) || id <= 0) {
    throw new Error('Geçersiz dosya kimliği.')
  }
  return id
}

export function registerMaliYonetimIpc(deps: MaliYonetimIpcDeps): void {
  const { targetIpc, sqlExecutor, handleSafeMainQuery } = deps

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.MALI_YONETIM_LOAD_OVERVIEW, (event) =>
    handleSafeMainQuery<MaliYonetimOverviewBundleDto>(
      event,
      IPC_PROCUREMENT_CHANNELS.MALI_YONETIM_LOAD_OVERVIEW,
      async () => {
        const dosyalar = await sqlExecutor.query<MaliYonetimOverviewDosyaRow>(
          `SELECT
             d.id,
             COALESCE(NULLIF(TRIM(d.temin_no), ''), 'DT-' || d.id) as temin_no,
             COALESCE(NULLIF(TRIM(d.konu), ''), NULLIF(TRIM(d.isin_aciklamasi), ''), 'Doğrudan Temin Dosyası') as konu,
             COALESCE(d.yaklasik_maliyet, 0) as yaklasik_maliyet,
             COALESCE(d.net_odenen, 0) as net_odenen,
             COALESCE(NULLIF(TRIM(d.butce_kodu), ''), NULLIF(TRIM(d.ekonomik_kod), ''), '') as odenek_kalemi,
             '46.06.01.05' as kurumsal_kod,
             COALESCE(NULLIF(TRIM(d.fonksiyonel_kod), ''), '01.3.1.00') as fonksiyonel_kod,
             COALESCE(NULLIF(TRIM(d.finansman_kodu), ''), '5') as finansman_kodu,
             COALESCE(NULLIF(TRIM(d.birim), ''), NULLIF(TRIM(d.harcama_birimi), ''), 'Destek Hizmetleri') as birim,
             COALESCE(d.status, 'taslak') as status,
             COALESCE(d.durum_asama_id, 1) as durum_asama_id,
             COALESCE(d.sozlesme_yapilacak_mi, 0) as sozlesme_yapilacak_mi,
             COALESCE(d.tur, 'mal') as tur,
             COALESCE(d.butce_yili, 2026) as butce_yili,
             COALESCE(d.temin_tarihi, d.dosya_acilis_tarihi, date('now')) as tarih
           FROM DATA_TeminDosyasi d
           WHERE (d.is_deleted = 0 OR d.is_deleted IS NULL)
           ORDER BY d.id DESC`
        )

        let snapshots: MaliYonetimSnapshotRow[] = []
        try {
          snapshots = await sqlExecutor.query<MaliYonetimSnapshotRow>(
            `SELECT dosya_id, sablon_kodu, veri_json
             FROM DATA_TeminBelgeSnapshot
             WHERE (is_deleted = 0 OR is_deleted IS NULL)`
          )
        } catch {
          snapshots = []
        }

        let tanimOdenekler: MaliYonetimButceOdenekRow[] = []
        try {
          tanimOdenekler = await sqlExecutor.query<MaliYonetimButceOdenekRow>(
            `SELECT
               id,
               birim_adi,
               kurumsal_kod,
               butce_kodu,
               butce_kalemi,
               butce_turu,
               butce_yili,
               COALESCE(yillik_odenek, 0) as yillik_odenek,
               aciklama
             FROM TANIM_ButceOdenek
             ORDER BY butce_kodu ASC`
          )
        } catch {
          tanimOdenekler = []
        }

        let kazananFirmalar: MaliYonetimKazananFirmaRow[] = []
        try {
          kazananFirmalar = await sqlExecutor.query<MaliYonetimKazananFirmaRow>(
            `SELECT
               tf.temin_dosya_id as dosya_id,
               tf.unvan,
               f.vergi_no
             FROM DATA_TeminFirma tf
             LEFT JOIN TANIM_Firma f ON f.id = tf.firma_id
             WHERE tf.teklif_durumu = 'Kazandı' AND COALESCE(tf.aktif_mi, 1) = 1`
          )
        } catch {
          kazananFirmalar = []
        }

        return { dosyalar, snapshots, tanimOdenekler, kazananFirmalar }
      }
    )
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.MALI_YONETIM_LIST_DOSYA_FATURALAR,
    (event, payload?: { limit?: number }) =>
      handleSafeMainQuery<MaliYonetimDosyaFaturaBundleDto>(
        event,
        IPC_PROCUREMENT_CHANNELS.MALI_YONETIM_LIST_DOSYA_FATURALAR,
        async () => {
          const rawLimit = Number(payload?.limit ?? 300)
          const safeLimit = Number.isFinite(rawLimit)
            ? Math.max(1, Math.min(1000, Math.floor(rawLimit)))
            : 300

          const dosyalar = await sqlExecutor.query<MaliYonetimDosyaFaturaRow>(
            `SELECT
               d.id,
               d.temin_no,
               d.konu,
               d.tur,
               d.yaklasik_maliyet,
               d.net_odenen,
               d.kdv,
               d.kesinti_damga,
               d.kesinti_karar_pulu,
               d.kesinti_kdv_tevkifat,
               COALESCE(d.sozlesme_yapilacak_mi, 0) AS sozlesme_yapilacak_mi,
               d.kayit_kaynagi,
               d.kaynak_kayit_id,
               d.is_locked,
               d.lock_reason,
               d.butce_kodu,
               d.ekonomik_kod,
               d.harcama_birimi,
               d.durum_asama_id,
               d.status,
               d.created_at,
               d.temin_tarihi,
               d.dosya_acilis_tarihi,
               d.sablon_tercihleri,
               f.unvan   AS tanim_unvan,
               f.vergi_no AS tanim_vkn,
               COALESCE(
                 (SELECT bh.iban FROM TANIM_FirmaBankaHesabi bh WHERE bh.firma_id = f.id AND bh.varsayilan_mi = 1 AND bh.aktif_mi = 1 LIMIT 1),
                 f.iban,
                 f.hesap_no
               ) AS tanim_iban,
               tf.unvan  AS dosya_firma_unvan,
               tf_f.vergi_no AS dosya_firma_vkn,
               CASE WHEN tf.teklif_toplami_kurus IS NOT NULL THEN ROUND(tf.teklif_toplami_kurus / 100.0, 2) ELSE NULL END AS kazanan_teklif_toplami,
               (SELECT tf2.unvan FROM DATA_TeminFirma tf2 WHERE tf2.temin_dosya_id = d.id AND COALESCE(tf2.teklif_toplami_kurus, 0) > 0 ORDER BY tf2.teklif_toplami_kurus ASC, tf2.id ASC LIMIT 1) AS en_dusuk_firma_unvan,
               (SELECT f3.vergi_no FROM DATA_TeminFirma tf2 LEFT JOIN TANIM_Firma f3 ON f3.id = tf2.firma_id WHERE tf2.temin_dosya_id = d.id AND COALESCE(tf2.teklif_toplami_kurus, 0) > 0 ORDER BY tf2.teklif_toplami_kurus ASC, tf2.id ASC LIMIT 1) AS en_dusuk_firma_vkn,
               (SELECT ROUND(MIN(tf2.teklif_toplami_kurus) / 100.0, 2) FROM DATA_TeminFirma tf2 WHERE tf2.temin_dosya_id = d.id AND COALESCE(tf2.teklif_toplami_kurus, 0) > 0) AS en_dusuk_teklif_toplami,
               b.ad      AS birim_adi
             FROM DATA_TeminDosyasi d
             LEFT JOIN TANIM_Firma f ON d.firma_id = f.id
             LEFT JOIN DATA_TeminFirma tf ON tf.temin_dosya_id = d.id AND tf.teklif_durumu = 'Kazandı' AND COALESCE(tf.aktif_mi, 1) = 1
             LEFT JOIN TANIM_Firma tf_f ON tf_f.id = tf.firma_id
             LEFT JOIN TANIM_Birim b ON d.birim_id = b.id
             WHERE (d.is_deleted = 0 OR d.is_deleted IS NULL)
             ORDER BY d.id DESC
             LIMIT ?`,
            [safeLimit]
          )

          let snapshots: MaliYonetimSnapshotRow[] = []
          try {
            snapshots = await sqlExecutor.query<MaliYonetimSnapshotRow>(
              `SELECT dosya_id, sablon_kodu, veri_json
               FROM DATA_TeminBelgeSnapshot
               WHERE (is_deleted = 0 OR is_deleted IS NULL)
                 AND (
                   sablon_kodu LIKE '%kabul%' OR
                   sablon_kodu LIKE '%fatura%' OR
                   sablon_kodu LIKE '%hakedis%' OR
                   sablon_kodu LIKE '%odeme%'
                 )`
            )
          } catch {
            snapshots = []
          }

          return { dosyalar, snapshots }
        }
      )
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.MALI_YONETIM_SAVE_FATURA,
    (event, input: MaliYonetimFaturaSaveInputDto) =>
      handleSafeMainQuery<MaliYonetimFaturaSaveResultDto>(
        event,
        IPC_PROCUREMENT_CHANNELS.MALI_YONETIM_SAVE_FATURA,
        async () => {
          const dosyaId = assertValidDosyaId(input?.dosyaId)
          if (!input?.invoice || typeof input.invoice !== 'object') {
            throw new Error('Geçersiz fatura verisi.')
          }

          const rows = await sqlExecutor.query<{ sablon_tercihleri?: string | null }>(
            'SELECT sablon_tercihleri FROM DATA_TeminDosyasi WHERE id = ?',
            [dosyaId]
          )
          if (!rows.length) {
            throw new Error('Dosya bulunamadı.')
          }

          const existingPrefs = parsePrefsObject(rows[0]?.sablon_tercihleri)
          const reconciled = reconcileSaveInvoice(existingPrefs, input.invoice, input.prevInvoice)
          if (!reconciled.ok) {
            return { saved: false, duplicateError: reconciled.error }
          }

          await sqlExecutor.transaction([
            {
              sql: `UPDATE DATA_TeminDosyasi SET sablon_tercihleri = ?, updated_at = datetime('now') WHERE id = ?`,
              params: [JSON.stringify(reconciled.nextPrefs), dosyaId]
            }
          ])

          return { saved: true }
        }
      )
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.MALI_YONETIM_TOGGLE_FATURA_DURUM,
    (event, input: MaliYonetimFaturaDurumInputDto) =>
      handleSafeMainQuery<MaliYonetimMutationResult>(
        event,
        IPC_PROCUREMENT_CHANNELS.MALI_YONETIM_TOGGLE_FATURA_DURUM,
        async () => {
          const dosyaId = assertValidDosyaId(input?.dosyaId)
          const yeniDurum = input?.yeniDurum === 'odendi' ? 'odendi' : 'beklemede'

          const rows = await sqlExecutor.query<{ sablon_tercihleri?: string | null }>(
            'SELECT sablon_tercihleri FROM DATA_TeminDosyasi WHERE id = ?',
            [dosyaId]
          )
          let prefs: Record<string, any> = {}
          try {
            prefs = parsePrefsObject(rows[0]?.sablon_tercihleri)
          } catch {
            prefs = {}
          }

          const existingInvoices: Record<string, any>[] = Array.isArray(prefs.faturalar)
            ? [...prefs.faturalar]
            : []

          const targetId = input?.faturaId !== undefined ? String(input.faturaId) : ''
          const targetNo = String(input?.faturaNo ?? '')
          const idx = existingInvoices.findIndex(
            (item) =>
              (targetId && String(item?.id) === targetId) ||
              (targetNo && String(item?.faturaNo) === targetNo)
          )
          if (idx !== -1) {
            existingInvoices[idx] = { ...existingInvoices[idx], durum: yeniDurum }
          } else if (input?.fallbackFatura) {
            existingInvoices.push({ ...input.fallbackFatura, durum: yeniDurum })
          }

          prefs.faturalar = existingInvoices

          await sqlExecutor.transaction([
            {
              sql: `UPDATE DATA_TeminDosyasi SET sablon_tercihleri = ?, updated_at = datetime('now') WHERE id = ?`,
              params: [JSON.stringify(prefs), dosyaId]
            }
          ])

          return { updated: true }
        }
      )
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.MALI_YONETIM_DELETE_FATURA,
    (event, input: MaliYonetimFaturaDeleteInputDto) =>
      handleSafeMainQuery<MaliYonetimMutationResult>(
        event,
        IPC_PROCUREMENT_CHANNELS.MALI_YONETIM_DELETE_FATURA,
        async () => {
          const dosyaId = assertValidDosyaId(input?.dosyaId)

          const rows = await sqlExecutor.query<{ sablon_tercihleri?: string | null }>(
            'SELECT sablon_tercihleri FROM DATA_TeminDosyasi WHERE id = ?',
            [dosyaId]
          )
          let prefs: Record<string, any> = {}
          try {
            prefs = parsePrefsObject(rows[0]?.sablon_tercihleri)
          } catch {
            prefs = {}
          }

          const delNorm = normalizeInvoiceNo(input?.faturaNo)
          const delId = input?.faturaId !== undefined ? String(input.faturaId) : ''

          if (Array.isArray(prefs.faturalar)) {
            prefs.faturalar = prefs.faturalar.filter((item: any) => {
              const itemNo = normalizeInvoiceNo(item?.faturaNo ?? item?.fatura_no)
              const idMatch = delId && String(item?.id) === delId
              return !idMatch && (!delNorm || itemNo !== delNorm)
            })
          }
          if (delNorm && Array.isArray(prefs.kabulTutanaklari)) {
            prefs.kabulTutanaklari = prefs.kabulTutanaklari.filter(
              (t: any) => !t?.faturaNo || normalizeInvoiceNo(t.faturaNo) !== delNorm
            )
          }
          if (delNorm && typeof prefs.faturaNo === 'string' && normalizeInvoiceNo(prefs.faturaNo) === delNorm) {
            delete prefs.faturaNo
            delete prefs.faturaTarihi
          }
          if (delNorm) {
            const silinen = new Set<string>(
              (Array.isArray(prefs.silinenFaturaNolari) ? prefs.silinenFaturaNolari : [])
                .map((x: unknown) => normalizeInvoiceNo(x))
                .filter(Boolean)
            )
            silinen.add(delNorm)
            prefs.silinenFaturaNolari = Array.from(silinen)
          }

          await sqlExecutor.transaction([
            {
              sql: `UPDATE DATA_TeminDosyasi SET sablon_tercihleri = ?, updated_at = datetime('now') WHERE id = ?`,
              params: [JSON.stringify(prefs), dosyaId]
            }
          ])

          return { updated: true }
        }
      )
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.MALI_YONETIM_TOGGLE_SOZLESME,
    (event, input: MaliYonetimSozlesmeToggleInputDto) =>
      handleSafeMainQuery<MaliYonetimMutationResult>(
        event,
        IPC_PROCUREMENT_CHANNELS.MALI_YONETIM_TOGGLE_SOZLESME,
        async () => {
          const dosyaId = assertValidDosyaId(input?.dosyaId)
          await sqlExecutor.transaction([
            {
              sql: `UPDATE DATA_TeminDosyasi SET sozlesme_yapilacak_mi = ?, updated_at = datetime('now') WHERE id = ?`,
              params: [input?.sozlesmeYapilacakMi ? 1 : 0, dosyaId]
            }
          ])
          return { updated: true }
        }
      )
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.MALI_YONETIM_TOGGLE_DOSYA_LOCK,
    (event, input: MaliYonetimDosyaLockToggleInputDto) =>
      handleSafeMainQuery<MaliYonetimMutationResult>(
        event,
        IPC_PROCUREMENT_CHANNELS.MALI_YONETIM_TOGGLE_DOSYA_LOCK,
        async () => {
          const dosyaId = assertValidDosyaId(input?.dosyaId)
          const unlock = Boolean(input?.unlock)

          if (unlock) {
            await sqlExecutor.transaction([
              {
                sql: `UPDATE DATA_TeminDosyasi SET is_locked = 0, lock_reason = NULL, updated_at = datetime('now') WHERE id = ?`,
                params: [dosyaId]
              }
            ])
            return { updated: true }
          }

          const rows = await sqlExecutor.query<{ sablon_tercihleri?: string | null }>(
            'SELECT sablon_tercihleri FROM DATA_TeminDosyasi WHERE id = ?',
            [dosyaId]
          )
          let prefs: Record<string, any> = {}
          try {
            prefs = parsePrefsObject(rows[0]?.sablon_tercihleri)
          } catch {
            prefs = {}
          }

          const faturalar = Array.isArray(input?.faturalar) ? input.faturalar : []
          const toplamBrut = faturalar.reduce((sum, f) => sum + (Number(f?.firmaTutar) || 0), 0)
          const toplamNet = faturalar.reduce(
            (sum, f) => sum + (Number(f?.netOdenecek ?? f?.firmaTutar) || 0),
            0
          )
          prefs.faturaKilitSnapshot = {
            lockedAt: new Date().toISOString(),
            lockedByRole: input?.lockedByRole ?? 'mali_hizmetler',
            faturaSayisi: faturalar.length,
            toplamBrut,
            toplamNet,
            faturalar
          }

          const lockReason = `Mali Hizmetler Snapshot Kilidi (${new Date().toLocaleDateString('tr-TR')})`

          await sqlExecutor.transaction([
            {
              sql: `UPDATE DATA_TeminDosyasi SET is_locked = 1, lock_reason = ?, sablon_tercihleri = ?, updated_at = datetime('now') WHERE id = ?`,
              params: [lockReason, JSON.stringify(prefs), dosyaId]
            }
          ])

          return { updated: true }
        }
      )
  )
}
