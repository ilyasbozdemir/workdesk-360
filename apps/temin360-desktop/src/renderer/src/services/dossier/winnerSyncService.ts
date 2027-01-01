/**
 * winnerSyncService.ts
 * 
 * WorkDesk 360 / Temin 360 — P1 Tek Hesaplama Otoritesi
 * Kazanan Firma Senkronizasyonu ve Veri Bütünlüğü Servisi
 *
 * Sorumluluklar:
 * 1. Kazanan firma seçimini ve seçim iptalini tek bir atomik db:transaction içinde yürütmek.
 * 2. TANIM_Firma.id (Master Firma) ile DATA_TeminFirma.id (Dosya Satır Kimliği) ayrımını kesin korumak.
 * 3. kazandi_mi (esas bayrak) ve kazanan_mi (geriye dönük uyumluluk bayrağı) sütunlarını senkronize tutmak.
 * 4. Seçilen DATA_TeminFirma.id değerinin ilgili dosyaya ait olduğunu doğrulamak.
 * 5. Eski dosyalardaki çelişkili veya çift kazanan kayıtlarını salt okunur olarak denetlemek.
 * 6. Re'sen kazanan belirlemede SQL SUM yerine @temin360/direct-procurement-core
 *    `evaluateDossierPricing` + `evaluateWinnerDecision` motorunu kullanmak.
 */
import {
  evaluateDossierPricing,
  evaluateWinnerDecision,
  type WinnerSnapshotHint
} from '@temin360/direct-procurement-core'

export interface WinnerSyncDbExecutor {
  query: (
    sql: string,
    params?: any[]
  ) => Promise<{ success: boolean; data?: any[]; error?: string }>
  transaction: (
    queries: { sql: string; params?: any[] }[]
  ) => Promise<{ success: boolean; changes?: number; error?: string }>
}

const defaultIpcExecutor: WinnerSyncDbExecutor = {
  query: async (sql, params) => {
    return window.electron.ipcRenderer.invoke('db:query', sql, params)
  },
  transaction: async (queries) => {
    return window.electron.ipcRenderer.invoke('db:transaction', queries)
  }
}

export interface SetWinnerParams {
  activeDosyaId: number
  /**
   * DATA_TeminFirma.id (Dosyadaki satır birincil anahtarı)
   * Kazanan firma seçimi kaldırılıyorsa null verilir.
   */
  teminFirmaId?: number | null
  /**
   * İsteğe bağlı TANIM_Firma.id (Master firma kimliği)
   */
  masterFirmaId?: number | null
}

export interface SetWinnerResult {
  success: boolean
  masterFirmaId: number | null
  teminFirmaId: number | null
  error?: string
}

/**
 * Bir temin dosyasının kazanan firmasını atomik olarak belirler veya kaldırır.
 */
export async function executeSetWinnerTransaction(
  params: SetWinnerParams,
  executor: WinnerSyncDbExecutor = defaultIpcExecutor
): Promise<SetWinnerResult> {
  const { activeDosyaId, teminFirmaId, masterFirmaId } = params

  if (!activeDosyaId || activeDosyaId <= 0) {
    return {
      success: false,
      masterFirmaId: null,
      teminFirmaId: null,
      error: 'Geçersiz temin dosyası kimliği (dosyaId).'
    }
  }

  const targetId = teminFirmaId ?? masterFirmaId ?? null

  // Kazanan firma seçimi kaldırılıyorsa
  if (targetId === null || targetId <= 0) {
    const queries: { sql: string; params: any[] }[] = [
      {
        sql: 'UPDATE DATA_TeminDosyasi SET firma_id = NULL WHERE id = ?',
        params: [activeDosyaId]
      },
      {
        sql: `UPDATE DATA_TeminFirma
              SET teklif_durumu = CASE
                WHEN COALESCE(teklif_toplami_kurus, 0) > 0 THEN 'Teklif Verdi'
                ELSE 'Davet Edildi'
              END
              WHERE temin_dosya_id = ? AND teklif_durumu = 'Kazandı'`,
        params: [activeDosyaId]
      }
    ]

    try {
      const txRes = await executor.transaction(queries)
      if (!txRes?.success) {
        return {
          success: false,
          masterFirmaId: null,
          teminFirmaId: null,
          error: txRes?.error || 'Seçim kaldırma işleminde transaction hatası oluştu.'
        }
      }

      return {
        success: true,
        masterFirmaId: null,
        teminFirmaId: null
      }
    } catch (err) {
      return {
        success: false,
        masterFirmaId: null,
        teminFirmaId: null,
        error: err instanceof Error ? err.message : String(err)
      }
    }
  }

  // 1. Dosyadaki DATA_TeminFirma kaydını güvenli şekilde doğrula
  // Önce satır PK'sı (id = targetId) olarak kontrol et
  let resolvedTeminFirmaId: number | null = null
  let resolvedMasterFirmaId: number | null = null

  const rowCheck = await executor.query(
    `SELECT id, firma_id 
     FROM DATA_TeminFirma 
     WHERE id = ? AND temin_dosya_id = ?`,
    [targetId, activeDosyaId]
  )

  if (rowCheck?.success && Array.isArray(rowCheck.data) && rowCheck.data.length > 0) {
    const row = rowCheck.data[0]
    resolvedTeminFirmaId = Number(row.id)
    resolvedMasterFirmaId = row.firma_id ? Number(row.firma_id) : resolvedTeminFirmaId
  } else {
    // Satır PK eşleşmediyse, master firma kimliği (firma_id = targetId) olarak kontrol et
    const masterCheck = await executor.query(
      `SELECT id, firma_id 
       FROM DATA_TeminFirma 
       WHERE firma_id = ? AND temin_dosya_id = ?`,
      [targetId, activeDosyaId]
    )

    if (masterCheck?.success && Array.isArray(masterCheck.data) && masterCheck.data.length > 0) {
      const row = masterCheck.data[0]
      resolvedTeminFirmaId = Number(row.id)
      resolvedMasterFirmaId = row.firma_id ? Number(row.firma_id) : resolvedTeminFirmaId
    }
  }

  if (resolvedTeminFirmaId === null) {
    return {
      success: false,
      masterFirmaId: null,
      teminFirmaId: null,
      error: `Seçilen firma (#${targetId}) bu temin dosyasına (#${activeDosyaId}) ait değil veya bulunamadı.`
    }
  }

  // 2. Atomik db:transaction güncellemesi (tek kaynak teklif_durumu + ux_teminfirma_tek_kazanan)
  const queries: { sql: string; params: any[] }[] = [
    {
      sql: 'UPDATE DATA_TeminDosyasi SET firma_id = ? WHERE id = ?',
      params: [resolvedMasterFirmaId, activeDosyaId]
    },
    {
      sql: `UPDATE DATA_TeminFirma
            SET teklif_durumu = 'Elendi'
            WHERE temin_dosya_id = ? AND id != ? AND teklif_durumu = 'Kazandı'`,
      params: [activeDosyaId, resolvedTeminFirmaId]
    },
    {
      sql: `UPDATE DATA_TeminFirma
            SET teklif_durumu = 'Kazandı'
            WHERE id = ? AND temin_dosya_id = ?`,
      params: [resolvedTeminFirmaId, activeDosyaId]
    }
  ]

  try {
    const txRes = await executor.transaction(queries)
    if (!txRes?.success) {
      return {
        success: false,
        masterFirmaId: null,
        teminFirmaId: null,
        error: txRes?.error || 'Veritabanı transaction hatası (Geri alındı/Rollback).'
      }
    }

    return {
      success: true,
      masterFirmaId: resolvedMasterFirmaId,
      teminFirmaId: resolvedTeminFirmaId
    }
  } catch (err) {
    return {
      success: false,
      masterFirmaId: null,
      teminFirmaId: null,
      error: err instanceof Error ? err.message : String(err)
    }
  }
}

export type WinnerIssueType = 'NONE' | 'DOUBLE_WINNER' | 'CONFLICTING_FLAGS'

export interface WinnerAmbiguityReport {
  isAmbiguous: boolean
  issueType: WinnerIssueType
  kazandiCount: number
  kazananCount: number
  details?: string
}

/**
 * Bir dosyadaki firmaların kazanan bayraklarını salt okunur olarak inceler.
 * Veritabanını asla değiştirmez (No Side-Effect).
 */
export function inspectWinnerIntegrity(
  firms: { id: number; temin_dosya_id?: number; kazandi_mi?: number | string | null; kazanan_mi?: number | string | null }[]
): WinnerAmbiguityReport {
  let kazandiCount = 0
  let kazananCount = 0
  let bothCount = 0
  let onlyKazandiId: number | null = null
  let onlyKazananId: number | null = null

  for (const f of firms) {
    const k1 = Number(f.kazandi_mi) === 1
    const k2 = Number(f.kazanan_mi) === 1

    if (k1) kazandiCount++
    if (k2) kazananCount++

    if (k1 && k2) {
      bothCount++
    } else if (k1 && !k2) {
      onlyKazandiId = f.id
    } else if (!k1 && k2) {
      onlyKazananId = f.id
    }
  }

  if (kazandiCount > 1 || kazananCount > 1 || bothCount > 1) {
    return {
      isAmbiguous: true,
      issueType: 'DOUBLE_WINNER',
      kazandiCount,
      kazananCount,
      details: `Dosyada birden fazla firma kazanan işaretlenmiş (kazandi_mi: ${kazandiCount}, kazanan_mi: ${kazananCount}).`
    }
  }

  if (onlyKazandiId !== null && onlyKazananId !== null && onlyKazandiId !== onlyKazananId) {
    return {
      isAmbiguous: true,
      issueType: 'CONFLICTING_FLAGS',
      kazandiCount,
      kazananCount,
      details: `Farklı firmalarda kazandi_mi (#${onlyKazandiId}) ve kazanan_mi (#${onlyKazananId}) çelişkisi var.`
    }
  }

  return {
    isAmbiguous: false,
    issueType: 'NONE',
    kazandiCount,
    kazananCount
  }
}

export interface ResenWinnerResolution {
  winner: {
    temin_firma_id: number
    master_firma_id: number | null
    unvan: string
    vergi_no: string | null
    calculated_teklif: number
    yasaklilik_durumu: string | null
    kazandi_mi: number
  } | null
  reason: 'EXPLICIT' | 'SNAPSHOT_PROTECTED' | 'LOWEST_BID' | 'SINGLE_FIRM' | 'NONE'
  isResen: boolean
  tiedFirmaIds?: number[]
  hasTie?: boolean
}

/**
 * Re'sen (Otomatik / Ex Officio) Kazanan Firma Çözümleme ve Koruma Servisi
 *
 * Sıralı Öncelik Kuralları:
 * 1. Explicit: DATA_TeminDosyasi.firma_id veya DATA_TeminFirma.kazandi_mi ile kullanıcı tarafından seçilen firma varsa KORUNUR (isResen: false).
 * 2. Snapshot & Islak Belge Koruması: DATA_TeminBelgeSnapshot içinde imzalı/kaydedilmiş tutanaklarda (piyasa araştırma, onay, sipariş, kabul) geçen firma varsa KORUNUR.
 * 3. En Düşük Teklif (Lowest Bid): Firmalara girilen teklifler varsa, en düşük geçerli teklifi veren istekli re'sen kazanan seçilir.
 * 4. Tek İstekli (Single Firm): Henüz teklif girilmemiş olsa bile dosyada tek bir istekli firma varsa re'sen kazanan seçilir.
 * 5. autoPersist=true olduğunda tespit edilen kazanan atomik olarak veritabanına yazılır (executeSetWinnerTransaction).
 */
export async function resolveResenWinner(
  activeDosyaId: number,
  executor: WinnerSyncDbExecutor = defaultIpcExecutor,
  autoPersist = true
): Promise<ResenWinnerResolution> {
  if (!activeDosyaId || activeDosyaId <= 0) {
    return { winner: null, reason: 'NONE', isResen: false }
  }

  // 1. Dosya bilgilerini çek
  const dosyaRes = await executor.query(
    `SELECT d.id, d.firma_id, d.sablon_tercihleri FROM DATA_TeminDosyasi d WHERE d.id = ?`,
    [activeDosyaId]
  )
  if (!dosyaRes?.success || !dosyaRes.data || dosyaRes.data.length === 0) {
    return { winner: null, reason: 'NONE', isResen: false }
  }
  const dosyaRow = dosyaRes.data[0]

  // 2. Dosyaya bağlı aktif firmaları çek (para_birimi ve kur dahil)
  const firmsRes = await executor.query(
    `SELECT 
       df.id as temin_firma_id,
       df.firma_id as master_firma_id,
       COALESCE(NULLIF(df.unvan, ''), NULLIF(f.unvan, ''), 'İstekli Firma') as unvan,
       f.vergi_no as vergi_no,
       df.yasaklilik_durumu,
       df.teklif_durumu,
       df.para_birimi,
       df.kur,
       CASE WHEN df.teklif_durumu = 'Kazandı' THEN 1 ELSE 0 END as kazandi_mi,
       CASE WHEN df.teklif_durumu = 'Kazandı' THEN 1 ELSE 0 END as kazanan_mi,
       df.teklif_toplami_kurus,
       df.teklif_toplami_try_kurus,
       CASE WHEN df.teklif_toplami_kurus IS NOT NULL THEN ROUND(df.teklif_toplami_kurus / 100.0, 2) ELSE 0 END as teklif_toplami
     FROM DATA_TeminFirma df
     LEFT JOIN TANIM_Firma f ON df.firma_id = f.id
     WHERE df.temin_dosya_id = ? 
       AND (COALESCE(df.aktif_mi, 1) = 1 OR df.aktif_mi = '1' OR df.aktif_mi = 'true')
     ORDER BY df.id ASC`,
    [activeDosyaId]
  )

  const firms = firmsRes?.success && Array.isArray(firmsRes.data) ? firmsRes.data : []
  if (firms.length === 0) {
    return { winner: null, reason: 'NONE', isResen: false, tiedFirmaIds: [], hasTie: false }
  }

  // 3. Ham kalem ve teklif satırlarını çek (SQL SUM / FLOAT çarpma YOK — Core motor değerlendirir)
  const [itemsRes, bidsRes] = await Promise.all([
    executor.query(
      `SELECT id, miktar FROM DATA_TeminKalem WHERE temin_dosya_id = ? ORDER BY id ASC`,
      [activeDosyaId]
    ),
    executor.query(
      `SELECT id, temin_kalem_id, temin_firma_id, birim_fiyat
       FROM DATA_TeminKalemTeklif
       WHERE temin_dosya_id = ?
       ORDER BY id ASC`,
      [activeDosyaId]
    )
  ])

  const items = itemsRes?.success && Array.isArray(itemsRes.data) ? itemsRes.data : []
  const rawBids = bidsRes?.success && Array.isArray(bidsRes.data) ? bidsRes.data : []
  const sortedBids = [...rawBids].sort((a: any, b: any) => (Number(a.id) || 0) - (Number(b.id) || 0))
  const bidsMap: Record<string, number> = {}
  for (const b of sortedBids) {
    const kId = Number(b.temin_kalem_id)
    const fId = Number(b.temin_firma_id)
    if (kId && fId) {
      bidsMap[`${kId}_${fId}`] = Number(b.birim_fiyat) || 0
    }
  }

  const pricingEval = evaluateDossierPricing({
    items,
    firms: firms.map((f: any) => ({
      id: Number(f.temin_firma_id),
      firma_id: f.master_firma_id ? Number(f.master_firma_id) : null,
      unvan: f.unvan,
      vergi_no: f.vergi_no,
      teklif_toplami_kurus: f.teklif_toplami_kurus,
      teklif_toplami_try_kurus: f.teklif_toplami_try_kurus,
      teklif_toplami: f.teklif_toplami,
      para_birimi: f.para_birimi,
      kur: f.kur,
      teklif_durumu: f.teklif_durumu,
      kazandi_mi: Number(f.kazandi_mi) === 1 || Number(f.kazanan_mi) === 1 ? 1 : 0
    })),
    bids: bidsMap
  })

  // Snapshot ipuçlarını topla
  const snapshotHints: WinnerSnapshotHint[] = []
  try {
    const snapRes = await executor.query(
      `SELECT sablon_kodu, veri_json 
       FROM DATA_TeminBelgeSnapshot 
       WHERE dosya_id = ? AND (is_deleted = 0 OR is_deleted IS NULL)
       ORDER BY updated_at DESC`,
      [activeDosyaId]
    )
    if (snapRes?.success && Array.isArray(snapRes.data) && snapRes.data.length > 0) {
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
  } catch (err) {
    console.warn('Snapshot integrity check error:', err)
  }

  const decision = evaluateWinnerDecision({
    evaluatedFirms: pricingEval.firms,
    dosyaFirmaId: dosyaRow.firma_id ? Number(dosyaRow.firma_id) : null,
    snapshotHints
  })

  if (!decision.winner) {
    return { winner: null, reason: 'NONE', isResen: false, tiedFirmaIds: [], hasTie: false }
  }

  const rawWinner = firms.find((f: any) => Number(f.temin_firma_id) === decision.winner!.firmaId)
  if (autoPersist && decision.isResen) {
    await executeSetWinnerTransaction(
      {
        activeDosyaId,
        teminFirmaId: decision.winner.firmaId,
        masterFirmaId: decision.winner.masterFirmaId
      },
      executor
    )
  }

  return {
    winner: {
      temin_firma_id: decision.winner.firmaId,
      master_firma_id: decision.winner.masterFirmaId,
      unvan: rawWinner?.unvan ?? decision.winner.unvan,
      vergi_no: rawWinner?.vergi_no ?? (decision.winner.vergiNo || null),
      calculated_teklif: decision.winner.effectiveTotalTry,
      yasaklilik_durumu: rawWinner?.yasaklilik_durumu ?? null,
      kazandi_mi: 1
    },
    reason: decision.reason,
    isResen: decision.isResen,
    tiedFirmaIds: decision.tiedFirmaIds,
    hasTie: decision.hasTie
  }
}
