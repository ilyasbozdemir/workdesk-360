import {
  parseResultApprovalAttachmentsFromPrefs,
  resolveDeliveryScheduleFromDossier,
  resolveDirectProcurementContractEligibility
} from '@temin360/direct-procurement-core'
import { FirmaStats, IslemlerData } from '../components/types'
import { fetchCanonicalDossierPricing } from '../../../../../../services/dossier/dossierPriceSyncService'
import { getProcurementClient } from '@renderer/services/procurement/procurementClient'

export interface ResolvedSiparisData {
  kazananFirmaId: number | null
  kazananFirmaUnvan: string
  firmaStats: FirmaStats
  islemlerData: IslemlerData
  sonucOnayEkler: string[]
}

export async function fetchSiparisVeSozlesmeData(
  activeDosyaId: number
): Promise<ResolvedSiparisData | null> {
  const dosyaRes = await getProcurementClient().getDosyaSummaryFields(activeDosyaId)

  if (!dosyaRes.success || !dosyaRes.data) {
    return null
  }

  const dosyaRow = dosyaRes.data
  const sonucOnayEkler = parseResultApprovalAttachmentsFromPrefs(dosyaRow.sablon_tercihleri)
  const { sozlesmeYapilacakMi: effectiveSozlesme } =
    resolveDirectProcurementContractEligibility(dosyaRow)
  const { teslimGunu, teslimTarihi: formattedDate } = resolveDeliveryScheduleFromDossier(dosyaRow)

  const canonical = await fetchCanonicalDossierPricing(activeDosyaId)
  if (!canonical || !canonical.kazananFirma) {
    return null
  }

  const winner = canonical.kazananFirma
  const effectiveFirmaId = Number(winner.master_firma_id) || Number(winner.temin_firma_id)
  const effectiveUnvan = winner.unvan || 'İstekli Firma'
  const effectiveVergiNo = winner.vergi_no || null
  const teklifToplami = canonical.kazananTeklifToplami
  const yasaklilikDurumu = winner.yasaklilik_durumu || null

  const firmaStats: FirmaStats = {
    teklifToplami,
    yaklasikMaliyet: canonical.toplamYaklasikMaliyet || dosyaRow.yaklasik_maliyet || null,
    teslimTarihi: formattedDate || null,
    yasaklilikDurumu,
    vergiNo: effectiveVergiNo,
    teklifSozlesmeTuru: dosyaRow.teklif_sozlesme_turu || 'Mal Alımı',
    sozlesmeYapilacakMi: effectiveSozlesme,
    istekliFirmaSayisi: canonical.firmalar.length,
    isResenWinner: canonical.isResenWinner,
    resenReason: canonical.resenReason
  }

  const islemlerData: IslemlerData = {
    sozlesmeYapilacakMi: Boolean(effectiveSozlesme),
    siparisFormuGerekli: true,
    teslimGunu,
    teslimTarihi: formattedDate || '',
    teklifSozlesmeTuru: dosyaRow.teklif_sozlesme_turu || 'Mal Alımı'
  }

  return {
    kazananFirmaId: effectiveFirmaId,
    kazananFirmaUnvan: effectiveUnvan,
    firmaStats,
    islemlerData,
    sonucOnayEkler
  }
}
