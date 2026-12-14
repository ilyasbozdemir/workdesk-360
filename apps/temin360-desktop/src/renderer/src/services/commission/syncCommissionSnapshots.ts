import {
  KOMISYON_GOREVLERI,
  findMemberByCommissionRole,
} from '@temin360/document-templates'

function extractCleanMember(member: Record<string, any> | undefined): {
  name: string
  unvan: string
} | null {
  if (!member) return null
  const name = String(member.resolved_ad_soyad || member.ad_soyad || '')
    .split('(')[0]
    .trim()
  if (!name) return null
  const unvan = String(member.resolved_unvan || member.unvan || '').trim()
  return { name, unvan }
}

/**
 * Dosyanın komisyon kadrosu (`DATA_TeminKomisyon`) güncellendiğinde,
 * `DATA_TeminBelgeSnapshot` içindeki kayıtlı belge JSON'larını (`veri_json`)
 * anında güncel komisyon görevlileriyle senkronize eder.
 */
export async function syncDossierCommissionSnapshots(dosyaId: number): Promise<void> {
  if (!dosyaId) return
  const ipc = (window as any).electron?.ipcRenderer
  if (!ipc) return

  try {
    const komRes = await ipc.invoke(
      'db:query',
      `SELECT tk.*,
              COALESCE(NULLIF(tk.ad_soyad, ''), NULLIF(p.ad_soyad, ''), '') as resolved_ad_soyad,
              COALESCE(NULLIF(p.unvan, ''), NULLIF(tk.unvan, ''), '') as resolved_unvan
       FROM DATA_TeminKomisyon tk
       LEFT JOIN TANIM_Personel p ON (
         (tk.personel_id IS NOT NULL AND tk.personel_id > 0 AND tk.personel_id = p.id)
         OR
         ((tk.personel_id IS NULL OR tk.personel_id = 0) AND LOWER(TRIM(tk.ad_soyad)) = LOWER(TRIM(p.ad_soyad)))
       )
       WHERE tk.temin_dosya_id = ?
       ORDER BY tk.id ASC`,
      [dosyaId]
    )
    const komRows: Record<string, any>[] = komRes?.success && Array.isArray(komRes.data) ? komRes.data : []
    if (komRows.length === 0) return

    const muhasebe = extractCleanMember(
      findMemberByCommissionRole(komRows, KOMISYON_GOREVLERI.MUHASEBE_YETKILISI, 'maliyet')
    )
    const gerceklestirme = extractCleanMember(
      findMemberByCommissionRole(komRows, KOMISYON_GOREVLERI.GERCEKLESTIRME_GOREVLISI, 'maliyet')
    )
    const harcama = extractCleanMember(
      findMemberByCommissionRole(komRows, KOMISYON_GOREVLERI.HARCAMA_YETKILISI, 'maliyet')
    )

    if (!muhasebe && !gerceklestirme && !harcama) return

    const snapRes = await ipc.invoke(
      'db:query',
      'SELECT id, veri_json FROM DATA_TeminBelgeSnapshot WHERE dosya_id = ? AND (is_deleted = 0 OR is_deleted IS NULL)',
      [dosyaId]
    )
    const snapshots: Array<{ id: number; veri_json: string }> =
      snapRes?.success && Array.isArray(snapRes.data) ? snapRes.data : []

    for (const snap of snapshots) {
      if (!snap?.veri_json) continue
      let parsed: Record<string, any>
      try {
        parsed = JSON.parse(snap.veri_json)
      } catch {
        continue
      }
      if (!parsed || typeof parsed !== 'object') continue
      // Kilitli / onaylı snapshot kayıtlarına otomatik senkronizasyon uygulanmaz
      if (parsed.snapshot?.locked === true) continue

      let changed = false
      const applyField = (key: string, val: string | undefined) => {
        if (val && parsed[key] !== val) {
          parsed[key] = val
          changed = true
        }
      }

      if (muhasebe) {
        applyField('muhasebeYetkilisiAdi', muhasebe.name)
        applyField('muhasebeYetkilisi', muhasebe.name)
        applyField('mutemetAdi', muhasebe.name)
        applyField('muhasebeYetkilisiUnvan', muhasebe.unvan)
        applyField('mutemetUnvan', muhasebe.unvan)
      }
      if (gerceklestirme) {
        applyField('gerceklestirmeGorevlisiAdi', gerceklestirme.name)
        applyField('gerceklestirmeGorevlisiUnvan', gerceklestirme.unvan)
        applyField('gerceklestirmeGorevlisiUnvani', gerceklestirme.unvan)
      }
      if (harcama) {
        applyField('harcamaYetkilisiAdi', harcama.name)
        applyField('onaylayanPersonelAdi', harcama.name)
        applyField('harcamaYetkilisiUnvan', harcama.unvan)
        applyField('harcamaYetkilisiUnvani', harcama.unvan)
        applyField('onaylayanPersonelUnvan', harcama.unvan)
      }

      if (changed) {
        await ipc.invoke(
          'db:run',
          'UPDATE DATA_TeminBelgeSnapshot SET veri_json = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
          [JSON.stringify(parsed), snap.id]
        )
      }
    }
  } catch (err) {
    console.warn('[syncDossierCommissionSnapshots] Snapshot senkronizasyonu sırasında hata:', err)
  }
}
