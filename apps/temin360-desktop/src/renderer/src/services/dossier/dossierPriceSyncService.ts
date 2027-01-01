import Decimal from 'decimal.js'
import {
  PRICING_BASIS_LOWEST,
  PRICING_BASIS_AVERAGE,
  PRICING_BASIS_MEDIAN,
  evaluateDossierPricing,
  evaluateWinnerDecision,
  normalizePricingBasis,
  type CanonicalPricingBasis,
  type PricingValidationIssue
} from '@temin360/direct-procurement-core'
import { type WinnerSyncDbExecutor } from './winnerSyncService'
import { recordDiagnosticEvent } from './dossierDiagnosticsService'
import { calculateInvoiceFinancials } from '../../screens/mali-yonetim/utils/invoiceFinancials'

export const HESAPLAMA_ESASI_ORTALAMA = PRICING_BASIS_AVERAGE
export const HESAPLAMA_ESASI_EN_DUSUK = PRICING_BASIS_LOWEST
export const HESAPLAMA_ESASI_MEDYAN = PRICING_BASIS_MEDIAN

export type CanonicalHesaplamaEsasi = CanonicalPricingBasis

/**
 * Dosya hesaplama esasını kanonik formata
 * ('Ortalama fiyat esasına göre' | 'En Düşük fiyat esasına göre' | 'Medyan fiyat esasına göre') dönüştürür.
 * Tek yetkili kaynak: @temin360/direct-procurement-core#normalizePricingBasis.
 */
export function normalizeHesaplamaEsasi(val: unknown): CanonicalHesaplamaEsasi {
  return normalizePricingBasis(val)
}

export interface SqlExecutor extends WinnerSyncDbExecutor {
  run: (sql: string, params?: any[]) => Promise<{ success: boolean; error?: string }>
}

export interface CanonicalKalemItem {
  id: number
  temin_dosya_id: number
  sira_no: number
  kalem_adi: string
  malzeme_adi: string
  aciklama: string
  ozelligi: string
  birim: string
  birimi: string
  olcu_birimi: string
  miktar: number
  kdv_orani: number
  tasinir_kodu?: string
  okas_kodu?: string
  poz_no?: string
  tipi?: string
  /** Muayene & Kabul ve Sipariş için esas alınan birim fiyat (Kazanan firma teklifi, yoksa yaklaşık birim fiyat) */
  birim_fiyat: number
  /** Kazanan firmanın bu kaleme verdiği KDV hariç birim fiyat */
  kazanan_birim_fiyat: number
  /** Kazanan firmanın bu kalem için KDV hariç toplam tutarı (miktar * kazanan_birim_fiyat) */
  kazanan_kalem_toplam: number
  /** Piyasa fiyat araştırması yaklaşık birim maliyeti */
  yaklasik_maliyet_birim: number
  /** Piyasa fiyat araştırması yaklaşık toplam maliyeti (miktar * yaklasik_maliyet_birim) */
  yaklasik_maliyet_toplam: number
  /** Kalem KDV tutarı */
  kdv_tutari: number
  /** Kalem KDV dahil toplam tutarı */
  kdv_dahil_toplam: number
  /** Firma bazlı birim fiyat haritası (temin_firma_id -> birim_fiyat) */
  firma_fiyatlari: Record<number, number>
}

export interface CanonicalFirmaItem {
  id: number
  temin_firma_id: number
  firma_id: number | null
  master_firma_id: number | null
  unvan: string
  vergi_no: string
  telefon: string
  email: string
  yetkili: string
  yasaklilik_durumu: string | null
  kazandi_mi: number
  teklif_verdi_mi: number
  teklif_durumu: string
  /** KDV Hariç Hesaplanan / Geçerli Teklif Toplamı */
  teklif_toplami: number
  toplam_teklif_tutari: number
  calculated_teklif: number
  /** KDV Dahil Teklif Toplamı */
  kdv_dahil_teklif_toplami: number
  /** Bu firmanın kalem bazlı teklif sayısı */
  kalem_teklif_sayisi: number
  /** Para birimi ve kur bilgileri (opsiyonel, geriye dönük uyumlu) */
  para_birimi?: string
  kur?: number
  has_valid_exchange_rate?: boolean
  teklif_toplami_try?: number
}

export interface CanonicalTeklifRow {
  id?: number
  temin_dosya_id: number
  temin_kalem_id: number
  temin_firma_id: number
  birim_fiyat: number
  miktar: number
  toplam_tutar: number
  kalem_adi: string
  firma_unvan: string
}

export interface CanonicalDossierPricingResult {
  dosyaId: number
  dosya?: any
  isDogrudanTemin: boolean
  hesaplamaEsasi: string
  kdvOrani: number
  toplamYaklasikMaliyet: number
  kazananFirma: CanonicalFirmaItem | null
  kazananTeklifToplami: number | null
  kazananKdvTutari: number | null
  kazananKdvDahilToplam: number | null
  isResenWinner: boolean
  resenReason: string
  /** Eşit teklif veren diğer firmaların temin_firma_id listesi (varsa) */
  tiedFirmaIds?: number[]
  hasTie?: boolean
  /** Core fiyatlandırma doğrulama uyarı ve hataları */
  validationIssues?: PricingValidationIssue[]
  kalemler: CanonicalKalemItem[]
  firmalar: CanonicalFirmaItem[]
  teklifler: CanonicalTeklifRow[]
  bidsMap: Record<string, number>
}

function getDefaultExecutor(): SqlExecutor {
  return {
    query: async (sql: string, params: any[] = []) => {
      if (typeof window === 'undefined' || !window.electron?.ipcRenderer) {
        return { success: false, error: 'IPC Renderer mevcut değil' }
      }
      return window.electron.ipcRenderer.invoke('db:query', sql, params)
    },
    run: async (sql: string, params: any[] = []) => {
      if (typeof window === 'undefined' || !window.electron?.ipcRenderer) {
        return { success: false, error: 'IPC Renderer mevcut değil' }
      }
      return window.electron.ipcRenderer.invoke('db:run', sql, params)
    },
    transaction: async (queries: Array<{ sql: string; params?: any[] }>) => {
      if (typeof window === 'undefined' || !window.electron?.ipcRenderer) {
        return { success: false, error: 'IPC Renderer mevcut değil' }
      }
      return window.electron.ipcRenderer.invoke('db:transaction', queries)
    }
  }
}

/**
 * Dosyanın Doğrudan Temin (4734 Md. 22) mi yoksa İhale (Md. 19, 20, 21 veya 2886) mi olduğunu belirler.
 * Doğrudan Temin dosyalarında ihale komisyonu kararı, ihale karar pulu ve ihale sözleşmesi adımları çalıştırılmaz.
 */
export function isDogrudanTeminDosyasi(dosya: any): boolean {
  if (!dosya) return true
  const rawUsul = String(
    dosya.temin_usulu ||
      dosya.ihale_usulu ||
      dosya.ihale_sekli ||
      dosya.tedarik_sekli ||
      dosya.alim_usulu ||
      dosya.usul ||
      ''
  )
    .toLowerCase()
    .trim()

  if (!rawUsul) return true

  // 4734 Md. 22 (22/a, 22/b, 22/c, 22/d vb.) veya Doğrudan Temin ibaresi varsa kesinlikle Doğrudan Temin'dir
  if (
    rawUsul.includes('22') ||
    rawUsul.includes('doğrudan') ||
    rawUsul.includes('dogrudan') ||
    rawUsul === 'dt'
  ) {
    return true
  }

  // Açık İhale (19), Belli İstekliler (20), Pazarlık (21) veya 2886 Devlet İhale ise İhale dosyasıdır
  if (
    rawUsul.includes('19') ||
    rawUsul.includes('20') ||
    rawUsul.includes('21') ||
    rawUsul.includes('2886') ||
    rawUsul.includes('açık ihale') ||
    rawUsul.includes('acik ihale') ||
    rawUsul.includes('pazarlık') ||
    rawUsul.includes('pazarlik') ||
    rawUsul.includes('belli istekli')
  ) {
    return false
  }

  return true
}

/**
 * Dosyadaki tüm kalemler ve birim fiyat teklifleri üzerinden firma teklif toplamlarını
 * ve dosyanın yaklaşık maliyetini yeniden hesaplayıp veritabanına yazar.
 */
async function syncDossierBidTotals(params: {
  dosyaId: number
  executor: SqlExecutor
  onlyFirmaId?: number
  overrideBid?: { kalemId: number; teminFirmaId: number; birimFiyat: number }
}): Promise<{ firmaToplam: number; yaklasikMaliyet: number }> {
  const { dosyaId, executor, onlyFirmaId, overrideBid } = params

  const [itemsRes, bidsRes, firmsRes, dosyaRes] = await Promise.all([
    executor.query(
      'SELECT id, miktar FROM DATA_TeminKalem WHERE temin_dosya_id = ? ORDER BY id ASC',
      [dosyaId]
    ),
    executor.query(
      'SELECT id, temin_kalem_id, temin_firma_id, birim_fiyat FROM DATA_TeminKalemTeklif WHERE temin_dosya_id = ? ORDER BY id ASC',
      [dosyaId]
    ),
    executor.query(
      'SELECT id, para_birimi, kur FROM DATA_TeminFirma WHERE temin_dosya_id = ? AND COALESCE(aktif_mi, 1) != 0 ORDER BY id ASC',
      [dosyaId]
    ),
    executor.query(
      'SELECT hesaplama_esasi, yaklasik_maliyet_hesaplamasi FROM DATA_TeminDosyasi WHERE id = ?',
      [dosyaId]
    )
  ])

  const items = itemsRes.success && Array.isArray(itemsRes.data) ? itemsRes.data : []
  const rawBids = bidsRes.success && Array.isArray(bidsRes.data) ? bidsRes.data : []
  const firms = firmsRes.success && Array.isArray(firmsRes.data) ? firmsRes.data : []
  const hesaplamaEsasi = normalizeHesaplamaEsasi(
    dosyaRes.success && dosyaRes.data?.[0]
      ? dosyaRes.data[0].hesaplama_esasi || dosyaRes.data[0].yaklasik_maliyet_hesaplamasi
      : null
  )

  const latestBidsRecord: Record<string, number> = {}
  for (const b of rawBids) {
    latestBidsRecord[`${b.temin_kalem_id}_${b.temin_firma_id}`] = Number(b.birim_fiyat) || 0
  }
  if (overrideBid) {
    latestBidsRecord[`${overrideBid.kalemId}_${overrideBid.teminFirmaId}`] = overrideBid.birimFiyat
  }

  // Merkezi Kanonik Domain Fiyatlandırma Motoru (P0/P1 tek otorite)
  const pricingEval = evaluateDossierPricing({
    items,
    firms,
    bids: latestBidsRecord,
    hesaplamaEsasi
  })

  let targetFirmaToplam = 0

  for (let i = 0; i < firms.length; i++) {
    const f = firms[i]
    const evFirm = pricingEval.firms[i]
    const fTot = evFirm ? evFirm.calculatedTotal : 0
    const fTotKurusVal = evFirm ? evFirm.calculatedTotalKurus : 0
    const fTotTryKurusVal =
      evFirm && evFirm.hasValidExchangeRate && evFirm.calculatedTotalTryKurus > 0
        ? evFirm.calculatedTotalTryKurus
        : null

    if (onlyFirmaId === undefined || f.id === onlyFirmaId) {
      if (f.id === onlyFirmaId) {
        targetFirmaToplam = fTot
      }
      const fTotKurus = fTot > 0 ? fTotKurusVal : null
      const fTotTryKurus = fTotKurus !== null ? fTotTryKurusVal : null
      await executor.run(
        `UPDATE DATA_TeminFirma
         SET teklif_toplami_kurus = ?,
             teklif_toplami_try_kurus = ?,
             teklif_durumu = CASE
               WHEN teklif_durumu = 'Kazandı' THEN 'Kazandı'
               WHEN ? > 0 THEN 'Teklif Verdi'
               ELSE 'Davet Edildi'
             END
         WHERE id = ?`,
        [fTotKurus, fTotTryKurus, fTot, f.id]
      )
    }
  }

  const yaklasikMaliyet = pricingEval.approximateCost.computedTotal

  if (yaklasikMaliyet > 0 || onlyFirmaId === undefined) {
    await executor.run(
      'UPDATE DATA_TeminDosyasi SET yaklasik_maliyet = ? WHERE id = ?',
      [yaklasikMaliyet, dosyaId]
    )
  }

  return { firmaToplam: targetFirmaToplam, yaklasikMaliyet }
}

/**
 * Malzeme miktarı veya kalem listesi değiştiğinde mevcut birim teklifler üzerinden
 * tüm firmaların teklif toplamlarını ve yaklaşık maliyeti otomatik yeniden hesaplar.
 */
export async function recalculateDossierTotals(params: {
  dosyaId: number
  executor?: SqlExecutor
}): Promise<{ success: boolean; yaklasikMaliyet: number; error?: string }> {
  const { dosyaId, executor = getDefaultExecutor() } = params
  try {
    const { yaklasikMaliyet } = await syncDossierBidTotals({ dosyaId, executor })
    return { success: true, yaklasikMaliyet }
  } catch (err: any) {
    return { success: false, yaklasikMaliyet: 0, error: err?.message || String(err) }
  }
}

/**
 * Tekil bir firmanın veya tüm tablonun girilmiş birim fiyat tekliflerini temizler,
 * firma teklif toplamlarını ve yaklaşık maliyeti senkronize günceller.
 */
export async function clearDossierBidPrices(params: {
  dosyaId: number
  teminFirmaId?: number
  executor?: SqlExecutor
}): Promise<{ success: boolean; yaklasikMaliyet: number; error?: string }> {
  const { dosyaId, teminFirmaId, executor = getDefaultExecutor() } = params
  try {
    if (teminFirmaId !== undefined) {
      await executor.run(
        `DELETE FROM DATA_TeminKalemTeklif
         WHERE temin_dosya_id = ? AND temin_firma_id = ?`,
        [dosyaId, teminFirmaId]
      )
      await executor.run(
        `UPDATE DATA_TeminFirma
         SET teklif_toplami_kurus = NULL,
             teklif_toplami_try_kurus = NULL,
             teklif_durumu = 'Davet Edildi'
         WHERE id = ? AND temin_dosya_id = ?`,
        [teminFirmaId, dosyaId]
      )
      const { yaklasikMaliyet } = await syncDossierBidTotals({ dosyaId, executor })
      return { success: true, yaklasikMaliyet }
    }

    await executor.run(
      'DELETE FROM DATA_TeminKalemTeklif WHERE temin_dosya_id = ?',
      [dosyaId]
    )
    await executor.run(
      `UPDATE DATA_TeminFirma
       SET teklif_toplami_kurus = NULL,
           teklif_toplami_try_kurus = NULL,
           teklif_durumu = 'Davet Edildi'
       WHERE temin_dosya_id = ?`,
      [dosyaId]
    )
    await executor.run(
      'UPDATE DATA_TeminDosyasi SET yaklasik_maliyet = 0 WHERE id = ?',
      [dosyaId]
    )
    return { success: true, yaklasikMaliyet: 0 }
  } catch (err: any) {
    return { success: false, yaklasikMaliyet: 0, error: err?.message || String(err) }
  }
}

/**
 * Fiyat araştırmasında girilen birim teklif fiyatını tekil ve atomik olarak kaydeder.
 * DATA_TeminKalemTeklif tablosunda (temin_kalem_id, temin_firma_id) çifti için mükerrer satır oluşmasını engeller,
 * firmanın teklif toplamını ve dosyanın yaklaşık maliyetini senkronize günceller.
 */
export async function upsertKalemBidPrice(params: {
  dosyaId: number
  kalemId: number
  teminFirmaId: number
  birimFiyat: number
  executor?: SqlExecutor
}): Promise<{
  success: boolean
  firmaToplam: number
  yaklasikMaliyet: number
  error?: string
}> {
  const { dosyaId, kalemId, teminFirmaId, birimFiyat, executor = getDefaultExecutor() } = params
  const cleanPrice = Number.isFinite(Number(birimFiyat)) && Number(birimFiyat) >= 0 ? Number(birimFiyat) : 0

  try {
    const bidFlag = cleanPrice > 0 ? 1 : 0
    const keyWhere = `temin_dosya_id = ? AND temin_kalem_id = ? AND temin_firma_id = ?`
    const keyParams = [dosyaId, kalemId, teminFirmaId]

    const runQueries = async (
      queries: Array<{ sql: string; params?: any[] }>
    ): Promise<{ ok: boolean; error: string }> => {
      if (typeof executor.transaction === 'function') {
        try {
          const txRes: any = await executor.transaction(queries)
          if (txRes && typeof txRes === 'object' && txRes.success === false) {
            return { ok: false, error: txRes.error || 'Transaction failed' }
          }
          return { ok: true, error: '' }
        } catch (txErr: any) {
          return { ok: false, error: txErr?.message || String(txErr) }
        }
      }
      for (const q of queries) {
        const r: any = await executor.run(q.sql, q.params)
        if (r && typeof r === 'object' && r.success === false) {
          return { ok: false, error: r.error || 'SQL execution failed' }
        }
      }
      return { ok: true, error: '' }
    }

    // 1. Tekil UPSERT: (temin_dosya_id, temin_kalem_id, temin_firma_id) benzersiz indeksi
    //    üzerinden tek atomik ifadeyle güncelle. Eski satırı silip yeniden ekleme yapılmaz;
    //    böylece INSERT başarısız olsa bile önceki geçerli fiyat korunur.
    const upsertSql = `INSERT INTO DATA_TeminKalemTeklif (
         temin_dosya_id, dosya_id, temin_kalem_id, temin_firma_id, birim_fiyat, kdv_tutari, teklif_verildi_mi
       ) VALUES (?, ?, ?, ?, ?, 0, ?)
       ON CONFLICT(temin_dosya_id, temin_kalem_id, temin_firma_id)
       DO UPDATE SET
         birim_fiyat = excluded.birim_fiyat,
         dosya_id = excluded.dosya_id,
         teklif_verildi_mi = excluded.teklif_verildi_mi`

    let writeRes = await runQueries([
      {
        sql: upsertSql,
        params: [dosyaId, dosyaId, kalemId, teminFirmaId, cleanPrice, bidFlag]
      }
    ])

    if (!writeRes.ok) {
      // Eski şema (.temin) uyumluluğu: ON CONFLICT indeksi veya yeni sütunlar yoksa
      // önce UPDATE (mevcut fiyat korunur), kayıt yoksa INSERT ile ilerle.
      const fullFallback = [
        {
          sql: `UPDATE DATA_TeminKalemTeklif
                SET birim_fiyat = ?, teklif_verildi_mi = ?
                WHERE ${keyWhere}`,
          params: [cleanPrice, bidFlag, ...keyParams]
        },
        {
          sql: `INSERT INTO DATA_TeminKalemTeklif (
                  temin_dosya_id, dosya_id, temin_kalem_id, temin_firma_id, birim_fiyat, kdv_tutari, teklif_verildi_mi
                )
                SELECT ?, ?, ?, ?, ?, 0, ?
                WHERE NOT EXISTS (
                  SELECT 1 FROM DATA_TeminKalemTeklif WHERE ${keyWhere}
                )`,
          params: [dosyaId, dosyaId, kalemId, teminFirmaId, cleanPrice, bidFlag, ...keyParams]
        }
      ]
      writeRes = await runQueries(fullFallback)

      if (!writeRes.ok) {
        const minimalFallback = [
          {
            sql: `UPDATE DATA_TeminKalemTeklif
                  SET birim_fiyat = ?
                  WHERE ${keyWhere}`,
            params: [cleanPrice, ...keyParams]
          },
          {
            sql: `INSERT INTO DATA_TeminKalemTeklif (
                    temin_dosya_id, temin_kalem_id, temin_firma_id, birim_fiyat
                  )
                  SELECT ?, ?, ?, ?
                  WHERE NOT EXISTS (
                    SELECT 1 FROM DATA_TeminKalemTeklif WHERE ${keyWhere}
                  )`,
            params: [dosyaId, kalemId, teminFirmaId, cleanPrice, ...keyParams]
          }
        ]
        writeRes = await runQueries(minimalFallback)
      }

      if (writeRes.ok) {
        recordDiagnosticEvent({
          dosyaId,
          ekran: 'piyasa',
          seviye: 'ONARILDI',
          baslik: 'Teklif fiyatı eski şema uyumluluk moduyla kaydedildi',
          detay:
            'DATA_TeminKalemTeklif tablosunda eksik sütun/indeks nedeniyle güvenli UPDATE-INSERT yedeği kullanıldı.'
        })
      }
    }

    if (!writeRes.ok) {
      recordDiagnosticEvent({
        dosyaId,
        ekran: 'piyasa',
        seviye: 'HATA',
        baslik: 'Teklif fiyatı veritabanına kaydedilemedi',
        detay: writeRes.error
      })
      return { success: false, firmaToplam: 0, yaklasikMaliyet: 0, error: writeRes.error }
    }

    // 2. Güncel tüm kalemleri ve teklifleri çekerek firma toplamını ve yaklaşık maliyeti hesapla
    const { firmaToplam, yaklasikMaliyet } = await syncDossierBidTotals({
      dosyaId,
      executor,
      onlyFirmaId: teminFirmaId,
      overrideBid: { kalemId, teminFirmaId, birimFiyat: cleanPrice }
    })

    return {
      success: true,
      firmaToplam,
      yaklasikMaliyet
    }
  } catch (err: any) {
    return {
      success: false,
      firmaToplam: 0,
      yaklasikMaliyet: 0,
      error: err?.message || String(err)
    }
  }
}

/**
 * İlgili dosyanın ihtiyaç kalemlerini, firma tekliflerini, kazanan firma birim fiyatlarını ve
 * yaklaşık maliyetlerini tek ve güvenilir kaynaktan (DATA_TeminKalemTeklif + DATA_TeminFirma + DATA_TeminKalem)
 * derler. Tüm ekranlar (Piyasa Fiyat Araştırması, Sipariş, Muayene ve Kabul, Dosya Künyesi ve Dosya Detay)
 * bu fonksiyonu kullanarak %100 aynı fiyatları gösterir.
 */
export async function fetchCanonicalDossierPricing(
  dosyaId: number,
  executor: SqlExecutor = getDefaultExecutor()
): Promise<CanonicalDossierPricingResult> {
  const emptyResult: CanonicalDossierPricingResult = {
    dosyaId: Number(dosyaId) || 0,
    dosya: null,
    isDogrudanTemin: true,
    hesaplamaEsasi: 'Ortalama fiyat esasına göre',
    kdvOrani: 20,
    toplamYaklasikMaliyet: 0,
    kazananFirma: null,
    kazananTeklifToplami: null,
    kazananKdvTutari: null,
    kazananKdvDahilToplam: null,
    isResenWinner: false,
    resenReason: '',
    kalemler: [],
    firmalar: [],
    teklifler: [],
    bidsMap: {}
  }

  if (!dosyaId || Number.isNaN(Number(dosyaId))) return emptyResult

  const [dosyaRes, itemsRes, firmsRes, bidsRes] = await Promise.all([
    executor.query('SELECT * FROM DATA_TeminDosyasi WHERE id = ?', [dosyaId]),
    executor.query(
      'SELECT * FROM DATA_TeminKalem WHERE temin_dosya_id = ? ORDER BY COALESCE(sira_no, id) ASC, id ASC',
      [dosyaId]
    ),
    executor.query(
      `SELECT
         df.*,
         df.id as temin_firma_id,
         df.firma_id as master_firma_id,
         CASE WHEN df.teklif_durumu = 'Kazandı' THEN 1 ELSE 0 END as kazandi_mi,
         CASE WHEN df.teklif_durumu = 'Kazandı' THEN 1 ELSE 0 END as kazanan_mi,
         CASE WHEN df.teklif_durumu IN ('Teklif Verdi', 'Kazandı', 'Elendi') THEN 1 ELSE 0 END as teklif_verdi_mi,
         CASE WHEN df.teklif_toplami_kurus IS NOT NULL THEN ROUND(df.teklif_toplami_kurus / 100.0, 2) ELSE 0 END as teklif_toplami,
         COALESCE(NULLIF(TRIM(df.unvan), ''), NULLIF(TRIM(f.unvan), ''), 'İstekli Firma') as resolved_unvan,
         COALESCE(NULLIF(TRIM(f.vergi_no), ''), '') as resolved_vergi_no,
         COALESCE(NULLIF(TRIM(df.telefon), ''), NULLIF(TRIM(fk.cep_telefonu), ''), NULLIF(TRIM(fk.telefon), ''), NULLIF(TRIM(f.telefon), ''), '') as resolved_telefon,
         COALESCE(NULLIF(TRIM(df.email), ''), NULLIF(TRIM(fk.email), ''), NULLIF(TRIM(f.email), ''), '') as resolved_email,
         COALESCE(NULLIF(TRIM(fk.ad_soyad), ''), NULLIF(TRIM(df.ilgili_kisi), ''), NULLIF(TRIM(f.ilgili_adi), ''), '') as resolved_yetkili
       FROM DATA_TeminFirma df
       LEFT JOIN TANIM_Firma f ON df.firma_id = f.id
       LEFT JOIN TANIM_FirmaKisi fk ON df.ilgili_kisi_id = fk.id
       WHERE df.temin_dosya_id = ?
         AND (COALESCE(df.aktif_mi, 1) = 1 OR df.aktif_mi = '1' OR df.aktif_mi = 'true')
       ORDER BY df.id ASC`,
      [dosyaId]
    ),
    executor.query(
      `SELECT id, temin_dosya_id, temin_kalem_id, temin_firma_id, birim_fiyat, kdv_tutari, teklif_verildi_mi
       FROM DATA_TeminKalemTeklif
       WHERE temin_dosya_id = ?
       ORDER BY id ASC`,
      [dosyaId]
    )
  ])

  if (!dosyaRes.success || !dosyaRes.data || dosyaRes.data.length === 0) {
    return emptyResult
  }

  const dosya = dosyaRes.data[0]
  const isDogrudanTemin = isDogrudanTeminDosyasi(dosya)
  const hesaplamaEsasi = normalizeHesaplamaEsasi(
    dosya.hesaplama_esasi || dosya.yaklasik_maliyet_hesaplamasi
  )
  const dosyaKdv = Number.isFinite(Number(dosya.kdv)) && Number(dosya.kdv) >= 0 ? Number(dosya.kdv) : 20

  const rawItems = itemsRes.success && Array.isArray(itemsRes.data) ? itemsRes.data : []
  const rawFirms = firmsRes.success && Array.isArray(firmsRes.data) ? firmsRes.data : []
  const rawBids = bidsRes.success && Array.isArray(bidsRes.data) ? bidsRes.data : []

  // Mükerrer firma satırlarını filtrele
  const seenFirmKeys = new Set<string>()
  const uniqueRawFirms = rawFirms.filter((f: any) => {
    const key = f.id ? `id_${f.id}` : f.firma_id ? `fid_${f.firma_id}` : `unvan_${f.resolved_unvan}`
    if (seenFirmKeys.has(key)) return false
    seenFirmKeys.add(key)
    return true
  })

  // Mükerrer DATA_TeminKalemTeklif kayıtlarını en son girilen (MAX(id)) değere göre tekilleştir
  const sortedBids = [...rawBids].sort((a: any, b: any) => (Number(a.id) || 0) - (Number(b.id) || 0))
  const bidsMap: Record<string, number> = {}
  const dedupedBidRowsMap = new Map<string, any>()
  for (const b of sortedBids) {
    const kId = Number(b.temin_kalem_id)
    const fId = Number(b.temin_firma_id)
    if (!kId || !fId) continue
    const key = `${kId}_${fId}`
    const price = Number(b.birim_fiyat) || 0
    bidsMap[key] = price
    dedupedBidRowsMap.set(key, {
      ...b,
      temin_kalem_id: kId,
      temin_firma_id: fId,
      birim_fiyat: price
    })
  }

  // Merkezi Kanonik Domain Fiyatlandırma Motoru (P0/P1 tek otorite)
  const pricingEval = evaluateDossierPricing({
    items: rawItems.map((k: any) => ({ id: Number(k.id), miktar: k.miktar })),
    firms: uniqueRawFirms.map((f: any) => {
      const tfId = Number(f.temin_firma_id || f.id)
      return {
        id: tfId,
        firma_id: f.master_firma_id || f.firma_id ? Number(f.master_firma_id || f.firma_id) : null,
        master_firma_id: f.master_firma_id || f.firma_id ? Number(f.master_firma_id || f.firma_id) : null,
        unvan: f.resolved_unvan || f.unvan || 'İstekli Firma',
        vergi_no: f.resolved_vergi_no || f.vergi_no || '',
        teklif_toplami_kurus: f.teklif_toplami_kurus,
        teklif_toplami_try_kurus: f.teklif_toplami_try_kurus,
        teklif_toplami: f.teklif_toplami,
        para_birimi: f.para_birimi,
        kur: f.kur,
        teklif_durumu: f.teklif_durumu,
        kazandi_mi: Number(f.kazandi_mi || f.kazanan_mi) === 1 ? 1 : 0
      }
    }),
    bids: bidsMap,
    hesaplamaEsasi
  })

  // Firma bazlı özetleri Core değerlendirmesinden derle
  const firmalar: CanonicalFirmaItem[] = uniqueRawFirms.map((f: any, idx: number) => {
    const tfId = Number(f.temin_firma_id || f.id)
    const evFirm = pricingEval.firms[idx]
    const effectiveTotal = evFirm ? evFirm.effectiveTotal : 0
    const effectiveTotalTry = evFirm ? evFirm.effectiveTotalTry : 0
    const kalemTeklifSayisi = evFirm ? evFirm.quotedItemCount : 0
    const kdvDahil = new Decimal(effectiveTotal)
      .times(new Decimal(100 + dosyaKdv).div(100))
      .toDecimalPlaces(2)
      .toNumber()

    return {
      id: tfId,
      temin_firma_id: tfId,
      firma_id: f.master_firma_id || f.firma_id ? Number(f.master_firma_id || f.firma_id) : null,
      master_firma_id: f.master_firma_id || f.firma_id ? Number(f.master_firma_id || f.firma_id) : null,
      unvan: f.resolved_unvan || f.unvan || 'İstekli Firma',
      vergi_no: f.resolved_vergi_no || f.vergi_no || '',
      telefon: f.resolved_telefon || f.telefon || '',
      email: f.resolved_email || f.email || '',
      yetkili: f.resolved_yetkili || f.yetkili || f.ilgili_kisi || '',
      yasaklilik_durumu: f.yasaklilik_durumu || null,
      kazandi_mi: Number(f.kazandi_mi || f.kazanan_mi) === 1 ? 1 : 0,
      teklif_verdi_mi: effectiveTotal > 0 || Number(f.teklif_verdi_mi) === 1 ? 1 : 0,
      teklif_durumu:
        effectiveTotal > 0
          ? 'Teklif Verildi'
          : f.teklif_durumu || 'Davet Edildi',
      teklif_toplami: effectiveTotal,
      toplam_teklif_tutari: effectiveTotal,
      calculated_teklif: effectiveTotal,
      kdv_dahil_teklif_toplami: kdvDahil,
      kalem_teklif_sayisi: kalemTeklifSayisi,
      para_birimi: evFirm?.currency,
      kur: evFirm?.exchangeRate,
      has_valid_exchange_rate: evFirm?.hasValidExchangeRate,
      teklif_toplami_try: effectiveTotalTry
    }
  })

  // Kazanan firmayı Core evaluateWinnerDecision ile belirle (salt okunur — DB yazma YOK)
  const snapshotHints: Array<{ firmaId?: number | string | null; unvan?: string | null }> = []
  const hasExplicitWinner =
    Boolean(dosya.firma_id && firmalar.some((f) => f.master_firma_id === Number(dosya.firma_id) || f.temin_firma_id === Number(dosya.firma_id))) ||
    firmalar.some((f) => f.kazandi_mi === 1)

  if (!hasExplicitWinner && firmalar.length > 0) {
    try {
      const snapRes = await executor.query(
        `SELECT sablon_kodu, veri_json 
         FROM DATA_TeminBelgeSnapshot 
         WHERE dosya_id = ? AND (is_deleted = 0 OR is_deleted IS NULL)
         ORDER BY updated_at DESC`,
        [dosyaId]
      )
      if (snapRes?.success && Array.isArray(snapRes.data)) {
        for (const s of snapRes.data) {
          if (!s.veri_json) continue
          try {
            const parsed = typeof s.veri_json === 'string' ? JSON.parse(s.veri_json) : s.veri_json
            const targetFirmaId = parsed.kazananFirmaId || parsed.yukleniciFirmaId || parsed.firma_id || parsed.firmaId
            const targetUnvan = parsed.kazananFirmaUnvan || parsed.yukleniciFirma || parsed.kazananFirma || parsed.firmaAdi
            if (targetFirmaId || targetUnvan) {
              snapshotHints.push({ firmaId: targetFirmaId, unvan: targetUnvan })
            }
          } catch {
            // ignore parse error
          }
        }
      }
    } catch {
      // ignore snapshot read errors
    }
  }

  const winnerDecision = evaluateWinnerDecision({
    evaluatedFirms: pricingEval.firms,
    dosyaFirmaId: dosya.firma_id ? Number(dosya.firma_id) : null,
    snapshotHints
  })

  let kazananFirma: CanonicalFirmaItem | null = winnerDecision.winner
    ? firmalar.find((f) => f.temin_firma_id === winnerDecision.winner!.firmaId) || null
    : null
  if (kazananFirma) {
    kazananFirma.kazandi_mi = 1
  }
  const isResenWinner = winnerDecision.isResen
  const resenReason = winnerDecision.reason
  const tiedFirmaIds = winnerDecision.tiedFirmaIds
  const hasTie = winnerDecision.hasTie

  const isLowestBasis =
    hesaplamaEsasi.toLowerCase().includes('en düşük') ||
    hesaplamaEsasi.toLowerCase().includes('en dusuk')

  const totalQuantityAllItems = rawItems.reduce((acc: number, it: any) => acc + (Number(it.miktar) || 1), 0)
  const storedDosyaYm = Number(dosya.yaklasik_maliyet) || 0

  // Kalemleri ve kalem fiyatlarını hesapla
  let computedYmSumDec = new Decimal(0)
  let computedWinnerSumDec = new Decimal(0)
  let computedWinnerKdvDec = new Decimal(0)

  const kalemler: CanonicalKalemItem[] = rawItems.map((k: any, idx: number) => {
    const kId = Number(k.id)
    const evItem = pricingEval.items[idx]
    const miktar = evItem ? evItem.miktar : 0
    const kdvOrani =
      k.kdv_orani !== undefined && k.kdv_orani !== null && Number.isFinite(Number(k.kdv_orani))
        ? Number(k.kdv_orani)
        : dosyaKdv

    const firmaFiyatlari: Record<number, number> = {}
    for (const f of firmalar) {
      const p = bidsMap[`${kId}_${f.temin_firma_id}`] || 0
      if (p > 0) {
        firmaFiyatlari[f.temin_firma_id] = p
      }
    }

    const lowestBid = evItem?.lowestUnitPrice ?? 0

    // Kazanan firmanın bu kaleme verdiği birim fiyat
    let winnerUnitBid =
      kazananFirma && bidsMap[`${kId}_${kazananFirma.temin_firma_id}`] > 0
        ? bidsMap[`${kId}_${kazananFirma.temin_firma_id}`]
        : 0

    // Eğer kalem bazlı teklif satırı girilmemiş ancak kazanan firmanın toplam teklifi veya dosyanın yaklaşık maliyeti mevcutsa:
    const itemStoredPrice = Number(
      k.birim_fiyat || k.tahmini_birim_fiyat || k.yaklasik_maliyet_birim || 0
    )

    let ymBirim = evItem?.selectedUnitPrice ?? 0
    let ymToplam = evItem?.selectedLineTotal ?? 0
    if (ymBirim <= 0) {
      if (itemStoredPrice > 0) {
        ymBirim = itemStoredPrice
      } else if (rawItems.length === 1 && storedDosyaYm > 0 && miktar > 0) {
        ymBirim = new Decimal(storedDosyaYm).div(miktar).toDecimalPlaces(2).toNumber()
      } else if (totalQuantityAllItems > 0 && storedDosyaYm > 0) {
        ymBirim = new Decimal(storedDosyaYm).div(totalQuantityAllItems).toDecimalPlaces(2).toNumber()
      }
      ymToplam = new Decimal(miktar).times(ymBirim).toDecimalPlaces(2).toNumber()
    }

    if (winnerUnitBid <= 0) {
      if (lowestBid > 0) {
        winnerUnitBid = lowestBid
      } else if (
        rawItems.length === 1 &&
        kazananFirma &&
        kazananFirma.teklif_toplami > 0 &&
        miktar > 0
      ) {
        winnerUnitBid = new Decimal(kazananFirma.teklif_toplami)
          .div(miktar)
          .toDecimalPlaces(2)
          .toNumber()
      } else {
        winnerUnitBid = ymBirim
      }
    }
    const kazananKalemToplam = new Decimal(miktar)
      .times(winnerUnitBid)
      .toDecimalPlaces(2)
      .toNumber()
    const kdvTutari = new Decimal(kazananKalemToplam)
      .times(kdvOrani)
      .div(100)
      .toDecimalPlaces(2)
      .toNumber()
    const kdvDahilToplam = new Decimal(kazananKalemToplam)
      .plus(kdvTutari)
      .toDecimalPlaces(2)
      .toNumber()

    computedYmSumDec = computedYmSumDec.plus(ymToplam)
    computedWinnerSumDec = computedWinnerSumDec.plus(kazananKalemToplam)
    computedWinnerKdvDec = computedWinnerKdvDec.plus(kdvTutari)

    const kalemAdi = k.kalem_adi || k.malzeme_adi || `Kalem #${idx + 1}`
    const aciklama = k.aciklama || k.ozelligi || k.poz_tanimi || ''
    const birim = k.birim || k.olcu_birimi || 'Adet'

    return {
      ...k,
      id: kId,
      temin_dosya_id: dosyaId,
      sira_no: k.sira_no || idx + 1,
      kalem_adi: kalemAdi,
      malzeme_adi: kalemAdi,
      aciklama,
      ozelligi: aciklama,
      birim,
      birimi: birim,
      olcu_birimi: k.olcu_birimi || birim,
      miktar,
      kdv_orani: kdvOrani,
      birim_fiyat: winnerUnitBid,
      kazanan_birim_fiyat: winnerUnitBid,
      kazanan_kalem_toplam: kazananKalemToplam,
      yaklasik_maliyet_birim: ymBirim,
      yaklasik_maliyet_toplam: ymToplam,
      kdv_tutari: kdvTutari,
      kdv_dahil_toplam: kdvDahilToplam,
      firma_fiyatlari: firmaFiyatlari
    }
  })

  // Teklif satırlarını zenginleştir
  const itemMap = new Map<number, CanonicalKalemItem>()
  kalemler.forEach((k) => itemMap.set(k.id, k))
  const firmMap = new Map<number, CanonicalFirmaItem>()
  firmalar.forEach((f) => firmMap.set(f.temin_firma_id, f))

  const teklifler: CanonicalTeklifRow[] = []
  for (const row of dedupedBidRowsMap.values()) {
    const price = Number(row.birim_fiyat) || 0
    if (price <= 0) continue
    const kItem = itemMap.get(row.temin_kalem_id)
    const fItem = firmMap.get(row.temin_firma_id)
    if (!kItem || !fItem) continue
    const miktar = kItem.miktar || 1
    teklifler.push({
      id: row.id,
      temin_dosya_id: dosyaId,
      temin_kalem_id: row.temin_kalem_id,
      temin_firma_id: row.temin_firma_id,
      birim_fiyat: price,
      miktar,
      toplam_tutar: new Decimal(miktar).times(price).toDecimalPlaces(2).toNumber(),
      kalem_adi: kItem.kalem_adi,
      firma_unvan: fItem.unvan
    })
  }

  const computedWinnerTotal = computedWinnerSumDec.toDecimalPlaces(2).toNumber()
  const kazananEvFirm = kazananFirma
    ? pricingEval.firms.find((ef) => ef.firmaId === kazananFirma!.temin_firma_id)
    : undefined
  const kazananTeklifToplami =
    kazananEvFirm && kazananEvFirm.hasValidExchangeRate && kazananEvFirm.effectiveTotalTry > 0
      ? kazananEvFirm.effectiveTotalTry
      : kazananFirma && kazananFirma.teklif_toplami > 0
        ? kazananFirma.teklif_toplami
        : computedWinnerTotal > 0
          ? computedWinnerTotal
          : storedDosyaYm > 0 && kazananFirma
            ? storedDosyaYm
            : null

  const computedYmTotal = computedYmSumDec.toDecimalPlaces(2).toNumber()
  const toplamYaklasikMaliyet =
    pricingEval.approximateCost.computedTotal > 0
      ? pricingEval.approximateCost.computedTotal
      : isLowestBasis && kazananTeklifToplami !== null && kazananTeklifToplami > 0
        ? kazananTeklifToplami
        : computedYmTotal > 0
          ? computedYmTotal
          : storedDosyaYm

  // P1: fetchCanonicalDossierPricing %100 salt okunurdur; DB'ye gizli UPDATE yapılmaz.

  const kazananKdvTutari =
    kazananTeklifToplami !== null
      ? computedWinnerKdvDec.toNumber() > 0
        ? computedWinnerKdvDec.toDecimalPlaces(2).toNumber()
        : new Decimal(kazananTeklifToplami).times(dosyaKdv).div(100).toDecimalPlaces(2).toNumber()
      : null

  const kazananKdvDahilToplam =
    kazananTeklifToplami !== null && kazananKdvTutari !== null
      ? new Decimal(kazananTeklifToplami).plus(kazananKdvTutari).toDecimalPlaces(2).toNumber()
      : null

  if (kazananFirma && kazananTeklifToplami && kazananFirma.teklif_toplami <= 0) {
    kazananFirma.teklif_toplami = kazananTeklifToplami
    kazananFirma.toplam_teklif_tutari = kazananTeklifToplami
    kazananFirma.calculated_teklif = kazananTeklifToplami
    kazananFirma.kdv_dahil_teklif_toplami = kazananKdvDahilToplam || kazananTeklifToplami
  }

  return {
    dosyaId,
    dosya,
    isDogrudanTemin,
    hesaplamaEsasi,
    kdvOrani: dosyaKdv,
    toplamYaklasikMaliyet,
    kazananFirma,
    kazananTeklifToplami,
    kazananKdvTutari,
    kazananKdvDahilToplam,
    isResenWinner,
    resenReason,
    tiedFirmaIds,
    hasTie,
    validationIssues: pricingEval.validationIssues,
    kalemler,
    firmalar,
    teklifler,
    bidsMap
  }
}

/**
 * Doğrudan Temin Fatura / Ödeme Emri yasal kesinti hesaplayıcısı (488 S.K. ‰ 9,48 Damga Vergisi & KDV Tevkifatı; İhale Karar Pulu uygulanmaz).
 */
export function calculateDogrudanTeminInvoiceFinancials(
  brutTutar: number,
  kdvOrani: number,
  tevkifatOrani: string = 'Yok',
  kararPuluUygula: boolean = false,
  damgaVergisiUygula: boolean = true
) {
  const res = calculateInvoiceFinancials(
    brutTutar,
    kdvOrani,
    tevkifatOrani,
    kararPuluUygula,
    damgaVergisiUygula,
    false
  )

  return {
    matrah: res.matrah,
    kdvTutari: res.kdvTutari,
    tevkifatTutari: res.tevkifatTutari,
    damgaVergisi: res.damgaVergisi,
    kararPulu: res.kararPulu,
    toplamKesinti: res.toplamKesinti,
    netOdenecek: res.netOdenecek
  }
}
