/**
 * Dosya Bazlı Komisyon Önerisi (Onay / Red) Servisi
 *
 * "Tüm Dosyalara Uygula" çalıştırıldığında:
 * - Komisyonu BOŞ olan dosyalara yeni kadro doğrudan uygulanır.
 * - Komisyonu zaten DOLU olan dosyaların mevcut kayıtlarına dokunulmaz;
 *   bunun yerine DATA_TeminDosyasi.sablon_tercihleri JSON içinde
 *   `pendingCommissionProposal` olarak onay bekleyen öneri kaydedilir.
 */

import { emitAppEvent } from '@renderer/utils/appEvents'
import { getLastDossierCommissions } from './commissionSeedService'
import { syncDossierCommissionSnapshots } from './syncCommissionSnapshots'

export interface NormalizedProposalMember {
  komisyon_id: number
  personel_id: number | null
  ad_soyad: string
  unvan: string | null
  gorev: string
  rol: string
  komisyon_turu: string
  belgede_goster: number
  vekalet_unvani: string | null
  baslangic_tarihi: string | null
  bitis_tarihi: string | null
  belge_kapsami: string
  hedef_belgeler: string
  asli_yedek: string
  imza_turu: string
  birim_id: number | null
  birim: string | null
}

export interface PendingCommissionProposal {
  fisNo: string
  sourceDosyaId: number | null
  sourceDosyaNo: string
  sourceLabel: string
  createdAt: string
  members: NormalizedProposalMember[]
}

export interface ProposeOrApplyOptions {
  sourceDosyaId?: number | null
  customMembers?: any[]
  islemAciklama?: string
}

export interface ProposeOrApplyResult {
  success: boolean
  fisNo?: string
  appliedEmptyCount?: number
  proposedExistingCount?: number
  memberCount?: number
  error?: string
}

function safeParseJsonObject(raw: unknown): Record<string, any> {
  if (!raw) return {}
  if (typeof raw === 'object' && !Array.isArray(raw)) {
    return { ...(raw as Record<string, any>) }
  }
  if (typeof raw !== 'string') return {}
  try {
    const parsed = JSON.parse(raw)
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed
    }
    return {}
  } catch {
    return {}
  }
}

export function parsePendingCommissionProposal(
  rawPrefs: unknown
): PendingCommissionProposal | null {
  const obj = safeParseJsonObject(rawPrefs)
  const proposal = obj.pendingCommissionProposal
  if (
    !proposal ||
    typeof proposal !== 'object' ||
    !Array.isArray(proposal.members) ||
    proposal.members.length === 0
  ) {
    return null
  }
  return proposal as PendingCommissionProposal
}

export function withPendingCommissionProposal(
  rawPrefs: unknown,
  proposal: PendingCommissionProposal | null
): string {
  const obj = safeParseJsonObject(rawPrefs)
  if (proposal) {
    obj.pendingCommissionProposal = proposal
  } else {
    delete obj.pendingCommissionProposal
  }
  return JSON.stringify(obj)
}

function normalizeProposalMembers(rawMembers: any[]): NormalizedProposalMember[] {
  return rawMembers.map((m: any) => {
    const gorev = m.gorev || m.gorev_adi || 'Üye'
    const rol =
      m.rol ||
      (m.asil_mi === 0 || m.asli_yedek === 'Yedek'
        ? 'Yedek Üye'
        : gorev.toLowerCase().includes('başkan') || gorev.toLowerCase().includes('baskan')
          ? 'Başkan'
          : 'Üye')
    const komTuru =
      m.komisyon_turu ||
      m.komisyon_adi ||
      (Number(m.komisyon_id) === 2 ? 'Muayene ve Kabul Komisyonu' : 'Yaklaşık Maliyet Komisyonu')
    const komId =
      m.komisyon_id ||
      (komTuru.toLowerCase().includes('muayene') || komTuru.toLowerCase().includes('kabul') ? 2 : 1)
    const asliYedek = m.asli_yedek || (m.asil_mi === 0 ? 'Yedek' : 'Asil')

    return {
      komisyon_id: komId,
      personel_id: m.personel_id || m.personelId || null,
      ad_soyad: m.ad_soyad || m.personel_ad_soyad || '',
      unvan: m.unvan || m.personel_unvan || null,
      gorev,
      rol,
      komisyon_turu: komTuru,
      belgede_goster: m.belgede_goster !== 0 && m.belgede_goster !== false ? 1 : 0,
      vekalet_unvani: m.vekalet_unvani || null,
      baslangic_tarihi: m.baslangic_tarihi || null,
      bitis_tarihi: m.bitis_tarihi || null,
      belge_kapsami: m.belge_kapsami || 'tumu',
      hedef_belgeler:
        typeof m.hedef_belgeler === 'string'
          ? m.hedef_belgeler
          : JSON.stringify(m.hedef_belgeler || ['*']),
      asli_yedek: asliYedek,
      imza_turu: m.imza_turu || m.imzaTuru || 'İmza',
      birim_id: m.birim_id || null,
      birim: m.birim || null
    }
  })
}

export async function getPendingCommissionProposal(
  dosyaId: number
): Promise<PendingCommissionProposal | null> {
  try {
    const res = await (window as any).electron.ipcRenderer.invoke(
      'db:query',
      'SELECT sablon_tercihleri FROM DATA_TeminDosyasi WHERE id = ? LIMIT 1',
      [dosyaId]
    )
    if (!res?.success || !res.data?.[0]) return null
    return parsePendingCommissionProposal(res.data[0].sablon_tercihleri)
  } catch (err) {
    console.warn('getPendingCommissionProposal error:', err)
    return null
  }
}

export async function proposeOrApplyCommissionToAllDossiers(
  options: ProposeOrApplyOptions = {}
): Promise<ProposeOrApplyResult> {
  try {
    const { sourceDosyaId = null, customMembers, islemAciklama } = options

    let resolvedMembers: any[] = []
    let sourceDosyaNo = 'Kurumsal Şablon'
    let sourceLabel = 'Kurumsal Şablon'

    if (sourceDosyaId) {
      const srcDosyaRes = await (window as any).electron.ipcRenderer.invoke(
        'db:query',
        "SELECT COALESCE(dosya_no, temin_no, '#' || id) as dosya_no FROM DATA_TeminDosyasi WHERE id = ? LIMIT 1",
        [sourceDosyaId]
      )
      sourceDosyaNo = srcDosyaRes?.data?.[0]?.dosya_no || `#${sourceDosyaId}`
      sourceLabel = `${sourceDosyaNo} Dosya Kadrosu`
    }

    if (Array.isArray(customMembers) && customMembers.length > 0) {
      resolvedMembers = customMembers
      if (!sourceDosyaId && islemAciklama) {
        sourceLabel = islemAciklama
      }
    } else if (sourceDosyaId) {
      const srcMembersRes = await (window as any).electron.ipcRenderer.invoke(
        'db:query',
        'SELECT * FROM DATA_TeminKomisyon WHERE temin_dosya_id = ? ORDER BY id ASC',
        [sourceDosyaId]
      )
      if (srcMembersRes?.success && Array.isArray(srcMembersRes.data)) {
        resolvedMembers = srcMembersRes.data
      }
    }

    if (resolvedMembers.length === 0) {
      const lastData = await getLastDossierCommissions(null)
      if (lastData && lastData.members.length > 0) {
        resolvedMembers = lastData.members
        sourceDosyaNo = lastData.dosyaNo
        sourceLabel = `${lastData.dosyaNo} Dosya Kadrosu`
      }
    }

    if (resolvedMembers.length === 0) {
      return {
        success: false,
        error: 'Önerilecek veya uygulanacak komisyon üyesi bulunamadı.'
      }
    }

    const normalizedMembers = normalizeProposalMembers(resolvedMembers)
    const fisNo = `FIS-${Date.now().toString().slice(-6)}`
    const createdAt = new Date().toISOString()

    const dosyalarRes = await (window as any).electron.ipcRenderer.invoke(
      'db:query',
      `SELECT d.id,
              d.sablon_tercihleri,
              (SELECT COUNT(*) FROM DATA_TeminKomisyon tk WHERE tk.temin_dosya_id = d.id) as member_count
       FROM DATA_TeminDosyasi d
       WHERE COALESCE(d.is_deleted, 0) = 0
       ORDER BY d.id DESC`
    )

    const targetDosyalar: Array<{
      id: number
      sablon_tercihleri: string | null
      member_count: number
    }> = dosyalarRes?.success && Array.isArray(dosyalarRes.data) ? dosyalarRes.data : []

    if (targetDosyalar.length === 0) {
      return {
        success: false,
        error: 'İşlem yapılacak aktif temin dosyası bulunamadı.'
      }
    }

    const proposal: PendingCommissionProposal = {
      fisNo,
      sourceDosyaId,
      sourceDosyaNo,
      sourceLabel,
      createdAt,
      members: normalizedMembers
    }

    const snapshotMembers = normalizedMembers.map((m) => ({
      fisNo,
      komisyon_id: m.komisyon_id,
      personelId: m.personel_id,
      personel_id: m.personel_id,
      ad_soyad: m.ad_soyad,
      personel_ad_soyad: m.ad_soyad,
      unvan: m.unvan || '',
      gorev: m.gorev,
      gorev_adi: m.gorev,
      rol: m.rol,
      asil_mi: m.asli_yedek === 'Yedek' ? 0 : 1,
      asli_yedek: m.asli_yedek,
      imza_turu: m.imza_turu,
      imzaTuru: m.imza_turu,
      birim_id: m.birim_id,
      birim: m.birim,
      komisyon_turu: m.komisyon_turu
    }))

    const txStatements: { sql: string; params: any[] }[] = []
    let appliedEmptyCount = 0
    let proposedExistingCount = 0

    for (const d of targetDosyalar) {
      // Kaynak dosyanın kendisine öneri oluşturma
      if (sourceDosyaId && d.id === sourceDosyaId) {
        continue
      }

      if (Number(d.member_count) === 0) {
        // Boş dosya: doğrudan uygula
        for (const m of normalizedMembers) {
          txStatements.push({
            sql: `INSERT INTO DATA_TeminKomisyon
                  (temin_dosya_id, komisyon_id, personel_id, ad_soyad, unvan, gorev, rol, komisyon_turu, belgede_goster, vekalet_unvani, baslangic_tarihi, bitis_tarihi, belge_kapsami, hedef_belgeler, asli_yedek, imza_turu, birim_id, birim, kaynak)
                  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            params: [
              d.id,
              m.komisyon_id,
              m.personel_id,
              m.ad_soyad,
              m.unvan,
              m.gorev,
              m.rol,
              m.komisyon_turu,
              m.belgede_goster,
              m.vekalet_unvani,
              m.baslangic_tarihi,
              m.bitis_tarihi,
              m.belge_kapsami,
              m.hedef_belgeler,
              m.asli_yedek,
              m.imza_turu,
              m.birim_id,
              m.birim,
              `toplu_fis:${fisNo}`
            ]
          })
        }

        const nextPrefs = withPendingCommissionProposal(d.sablon_tercihleri, null)
        txStatements.push({
          sql: 'UPDATE DATA_TeminDosyasi SET komisyon_seed_edildi = 1, sablon_tercihleri = ? WHERE id = ?',
          params: [nextPrefs, d.id]
        })

        txStatements.push({
          sql: `INSERT INTO DATA_TeminKomisyonHistory (temin_dosya_id, komisyon_turu, islem_turu, islem_yapan, snapshot_data) VALUES (?, ?, ?, ?, ?)`,
          params: [
            d.id,
            'Genel Kadro',
            `[${fisNo}] Boş Dosyaya Doğrudan Uygulandı (${sourceLabel})`,
            'Kullanıcı',
            JSON.stringify(snapshotMembers)
          ]
        })

        appliedEmptyCount++
      } else {
        // Dolu dosya: mevcut personeli koru, onay bekleyen öneri bırak
        const nextPrefs = withPendingCommissionProposal(d.sablon_tercihleri, proposal)
        txStatements.push({
          sql: 'UPDATE DATA_TeminDosyasi SET sablon_tercihleri = ? WHERE id = ?',
          params: [nextPrefs, d.id]
        })
        proposedExistingCount++
      }
    }

    if (txStatements.length > 0) {
      const txRes = await (window as any).electron.ipcRenderer.invoke('db:transaction', txStatements)
      if (!txRes?.success) {
        throw new Error(txRes?.error || 'Toplu komisyon önerisi transaction hatası')
      }
    }

    emitAppEvent('commissions:changed', {})

    return {
      success: true,
      fisNo,
      appliedEmptyCount,
      proposedExistingCount,
      memberCount: normalizedMembers.length
    }
  } catch (err: any) {
    console.error('proposeOrApplyCommissionToAllDossiers error:', err)
    return { success: false, error: err.message }
  }
}

export async function acceptPendingCommissionProposal(
  dosyaId: number
): Promise<{ success: boolean; count?: number; fisNo?: string; error?: string }> {
  try {
    const dosyaRes = await (window as any).electron.ipcRenderer.invoke(
      'db:query',
      'SELECT sablon_tercihleri FROM DATA_TeminDosyasi WHERE id = ? LIMIT 1',
      [dosyaId]
    )
    const rawPrefs = dosyaRes?.data?.[0]?.sablon_tercihleri
    const proposal = parsePendingCommissionProposal(rawPrefs)
    if (!proposal) {
      return { success: false, error: 'Bu dosyada onay bekleyen komisyon önerisi bulunamadı.' }
    }

    const existingRes = await (window as any).electron.ipcRenderer.invoke(
      'db:query',
      'SELECT * FROM DATA_TeminKomisyon WHERE temin_dosya_id = ? ORDER BY id ASC',
      [dosyaId]
    )
    const existingRows =
      existingRes?.success && Array.isArray(existingRes.data) ? existingRes.data : []

    const txStatements: { sql: string; params: any[] }[] = []

    // Mevcut kadroyu önce geçmişe yedekle
    if (existingRows.length > 0) {
      txStatements.push({
        sql: `INSERT INTO DATA_TeminKomisyonHistory (temin_dosya_id, komisyon_turu, islem_turu, islem_yapan, snapshot_data) VALUES (?, ?, ?, ?, ?)`,
        params: [
          dosyaId,
          'Genel Kadro',
          `[PRE-${proposal.fisNo}] Öneri Öncesi Kadro Yedeği`,
          'Sistem',
          JSON.stringify(existingRows)
        ]
      })
    }

    txStatements.push({
      sql: 'DELETE FROM DATA_TeminKomisyon WHERE temin_dosya_id = ?',
      params: [dosyaId]
    })

    for (const m of proposal.members) {
      txStatements.push({
        sql: `INSERT INTO DATA_TeminKomisyon
              (temin_dosya_id, komisyon_id, personel_id, ad_soyad, unvan, gorev, rol, komisyon_turu, belgede_goster, vekalet_unvani, baslangic_tarihi, bitis_tarihi, belge_kapsami, hedef_belgeler, asli_yedek, imza_turu, birim_id, birim, kaynak)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        params: [
          dosyaId,
          m.komisyon_id,
          m.personel_id,
          m.ad_soyad,
          m.unvan,
          m.gorev,
          m.rol,
          m.komisyon_turu,
          m.belgede_goster,
          m.vekalet_unvani,
          m.baslangic_tarihi,
          m.bitis_tarihi,
          m.belge_kapsami,
          m.hedef_belgeler,
          m.asli_yedek,
          m.imza_turu,
          m.birim_id,
          m.birim,
          `oneri_kabul:${proposal.fisNo}`
        ]
      })
    }

    const nextPrefs = withPendingCommissionProposal(rawPrefs, null)
    txStatements.push({
      sql: 'UPDATE DATA_TeminDosyasi SET komisyon_seed_edildi = 1, sablon_tercihleri = ? WHERE id = ?',
      params: [nextPrefs, dosyaId]
    })

    txStatements.push({
      sql: `INSERT INTO DATA_TeminKomisyonHistory (temin_dosya_id, komisyon_turu, islem_turu, islem_yapan, snapshot_data) VALUES (?, ?, ?, ?, ?)`,
      params: [
        dosyaId,
        'Genel Kadro',
        `[${proposal.fisNo}] Öneri Kabul Edildi (${proposal.sourceLabel})`,
        'Kullanıcı',
        JSON.stringify(proposal.members)
      ]
    })

    const txRes = await (window as any).electron.ipcRenderer.invoke('db:transaction', txStatements)
    if (!txRes?.success) {
      throw new Error(txRes?.error || 'Öneri kabul transaction hatası')
    }

    await syncDossierCommissionSnapshots(dosyaId)
    emitAppEvent('commissions:changed', { dosyaId })

    return {
      success: true,
      count: proposal.members.length,
      fisNo: proposal.fisNo
    }
  } catch (err: any) {
    console.error('acceptPendingCommissionProposal error:', err)
    return { success: false, error: err.message }
  }
}

export async function rejectPendingCommissionProposal(
  dosyaId: number
): Promise<{ success: boolean; error?: string }> {
  try {
    const dosyaRes = await (window as any).electron.ipcRenderer.invoke(
      'db:query',
      'SELECT sablon_tercihleri FROM DATA_TeminDosyasi WHERE id = ? LIMIT 1',
      [dosyaId]
    )
    const rawPrefs = dosyaRes?.data?.[0]?.sablon_tercihleri
    const nextPrefs = withPendingCommissionProposal(rawPrefs, null)

    const runRes = await (window as any).electron.ipcRenderer.invoke(
      'db:run',
      'UPDATE DATA_TeminDosyasi SET sablon_tercihleri = ? WHERE id = ?',
      [nextPrefs, dosyaId]
    )
    if (!runRes?.success) {
      throw new Error(runRes?.error || 'Öneri reddetme işlemi başarısız.')
    }

    emitAppEvent('commissions:changed', { dosyaId })
    return { success: true }
  } catch (err: any) {
    console.error('rejectPendingCommissionProposal error:', err)
    return { success: false, error: err.message }
  }
}
