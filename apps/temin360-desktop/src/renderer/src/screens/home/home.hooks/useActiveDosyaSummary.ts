import { useState, useEffect, useCallback } from 'react'
import type { ActiveDosyaSummary } from './types'

export function useActiveDosyaSummary(
  activeDosyaId: number | null,
  institutionName: string,
  institutionTypeLabel: string
) {
  const [summary, setSummary] = useState<ActiveDosyaSummary | null>(null)
  const [isLoading, setIsLoading] = useState(false)

  const loadSummary = useCallback(async () => {
    if (!activeDosyaId) {
      setSummary(null)
      return
    }

    setIsLoading(true)
    try {
      const q = `
        SELECT 
          d.temin_no, d.konu, d.tur, d.yaklasik_maliyet, d.butce_kodu, d.ihale_sekli, d.kdv, d.teklif_sozlesme_turu, d.tekrar_no, d.durum_asama_id,
          b.birim_adi,
          f.unvan as firma_unvani
        FROM DATA_TeminDosyasi d
        LEFT JOIN TANIM_Birim b ON d.birim_id = b.id
        LEFT JOIN TANIM_Firma f ON d.firma_id = f.id
        WHERE d.id = ?
      `
      const res = await window.electron.ipcRenderer.invoke('db:query', q, [activeDosyaId])

      if (res.success && res.data.length > 0) {
        const row = res.data[0]

        // Count invited/participating firms in DATA_TeminFirma for this dossier
        const katilanFirmaSayisiRes = await window.electron.ipcRenderer.invoke(
          'db:query',
          'SELECT COUNT(*) as count FROM DATA_TeminFirma WHERE temin_dosya_id = ?',
          [activeDosyaId]
        )
        const katilanFirmaSayisi = katilanFirmaSayisiRes.data?.[0]?.count || 0

        // Count items in DATA_TeminKalem for this dossier
        const malzemeSayisiRes = await window.electron.ipcRenderer.invoke(
          'db:query',
          'SELECT COUNT(*) as count FROM DATA_TeminKalem WHERE temin_dosya_id = ?',
          [activeDosyaId]
        )
        const malzemeSayisi = malzemeSayisiRes.data?.[0]?.count || 0

        const formattedKonu =
          row.tekrar_no && row.tekrar_no > 1
            ? `${row.konu || 'Konu Belirtilmedi'} (${row.tekrar_no})`
            : row.konu || 'Konu Belirtilmedi'

        setSummary({
          kurumAdi: institutionName,
          kurumTuru: institutionTypeLabel,
          dosyaNo: row.temin_no || 'No Belirtilmedi',
          konu: formattedKonu,
          tur: row.tur || 'mal',
          birimAdi: row.birim_adi || 'Birim Seçilmedi',
          secilenFirma: row.firma_unvani || 'Henüz Seçilmedi',
          katilanFirmaSayisi,
          malzemeSayisi,
          yaklasikMaliyet: row.yaklasik_maliyet || 0,
          butceKodu: row.butce_kodu || '-',
          ihaleSekli: row.ihale_sekli || '-',
          kdv: row.kdv || '20',
          teklifSozlesmeTuru: row.teklif_sozlesme_turu || '-',
          durumAsamaId: row.durum_asama_id || null
        })
      } else {
        setSummary(null)
      }
    } catch (e) {
      console.error('Failed to load active dosya summary', e)
    } finally {
      setIsLoading(false)
    }
  }, [activeDosyaId, institutionName, institutionTypeLabel])

  useEffect(() => {
    loadSummary()
  }, [loadSummary])

  return { summary, isLoading, refetch: loadSummary }
}
