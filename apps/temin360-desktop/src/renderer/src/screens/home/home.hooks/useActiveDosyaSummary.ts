import { useState, useEffect, useCallback } from 'react'
import { getProcurementClient } from '../../../services/procurement/procurementClient'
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
      const res = await getProcurementClient().getHomeActiveDosyaSummary(activeDosyaId)

      if (res.success && res.data) {
        const row = res.data
        const formattedKonu =
          row.tekrarNo && row.tekrarNo > 1
            ? `${row.konu || 'Konu Belirtilmedi'} (${row.tekrarNo})`
            : row.konu || 'Konu Belirtilmedi'

        setSummary({
          kurumAdi: institutionName,
          kurumTuru: institutionTypeLabel,
          dosyaNo: row.teminNo || 'No Belirtilmedi',
          konu: formattedKonu,
          tur: row.tur || 'mal',
          birimAdi: row.birimAdi || 'Birim Seçilmedi',
          secilenFirma: row.secilenFirma || 'Henüz Seçilmedi',
          katilanFirmaSayisi: row.katilanFirmaSayisi,
          malzemeSayisi: row.malzemeSayisi,
          yaklasikMaliyet: row.yaklasikMaliyet || 0,
          butceKodu: row.butceKodu || '-',
          ihaleSekli: row.ihaleSekli || '-',
          kdv: row.kdv || '20',
          teklifSozlesmeTuru: row.teklifSozlesmeTuru || '-',
          durumAsamaId: row.durumAsamaId || null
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
