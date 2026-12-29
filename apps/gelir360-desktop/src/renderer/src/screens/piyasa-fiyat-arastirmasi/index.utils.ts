import { formatTRY } from '@renderer/utils/formatters'
import { exportCsv } from '../../utils/csvExport'
import { getProcurementClient } from '../../services/procurement/procurementClient'

export interface FiyatArastirmasiItem {
  id: number
  temin_no: string
  konu: string
  birim_adi: string
  yaklasik_maliyet: number
  tur: string
  dosya_acilis_tarihi?: string
  toplam_teklif_sayisi: number
  gecerli_teklif_sayisi: number
  en_dusuk_teklif: number | null
  kazanan_firma: string | null
  kazanan_tutar: number | null
}

export type PfaFilterDurum = 'all' | 'yeterli' | 'eksik' | 'bekliyor'

export interface PfaStatsData {
  totalDosya: number
  yeterliTeklif: number
  eksikTeklif: number
  teklifBekleyen: number
  toplamYaklasikMaliyet: number
  toplamKazananTutar: number
}

export interface PfaAuditRecord {
  id?: number
  tableName?: string
  title?: string
}

export function formatPfaCurrency(val: number): string {
  return formatTRY(val || 0)
}

export function computePfaStats(data: FiyatArastirmasiItem[]): PfaStatsData {
  return {
    totalDosya: data.length,
    yeterliTeklif: data.filter((d) => d.gecerli_teklif_sayisi >= 3).length,
    eksikTeklif: data.filter((d) => d.gecerli_teklif_sayisi > 0 && d.gecerli_teklif_sayisi < 3)
      .length,
    teklifBekleyen: data.filter((d) => d.gecerli_teklif_sayisi === 0).length,
    toplamYaklasikMaliyet: data.reduce((acc, curr) => acc + curr.yaklasik_maliyet, 0),
    toplamKazananTutar: data.reduce((acc, curr) => acc + (curr.kazanan_tutar || 0), 0)
  }
}

export function filterPfaData(
  data: FiyatArastirmasiItem[],
  searchQuery: string,
  filterDurum: PfaFilterDurum
): FiyatArastirmasiItem[] {
  const q = searchQuery.toLowerCase().trim()
  return data.filter((item) => {
    const matchQuery =
      !q ||
      item.temin_no.toLowerCase().includes(q) ||
      item.konu.toLowerCase().includes(q) ||
      item.birim_adi.toLowerCase().includes(q) ||
      (item.kazanan_firma && item.kazanan_firma.toLowerCase().includes(q))

    if (!matchQuery) return false

    if (filterDurum === 'yeterli') return item.gecerli_teklif_sayisi >= 3
    if (filterDurum === 'eksik')
      return item.gecerli_teklif_sayisi > 0 && item.gecerli_teklif_sayisi < 3
    if (filterDurum === 'bekliyor') return item.gecerli_teklif_sayisi === 0
    return true
  })
}

export function exportPfaCsv(filteredData: FiyatArastirmasiItem[]): void {
  if (filteredData.length === 0) return
  const headers = [
    'Temin No',
    'İşin Konusu',
    'Harcama Birimi',
    'Alım Türü',
    'Yaklaşık Maliyet (TL)',
    'Toplam Teklif',
    'Geçerli Teklif',
    'Durum',
    'En Düşük Teklif (TL)',
    'Kazanan Firma',
    'Sözleşme / Fatura Bedeli (TL)'
  ]

  const rows = filteredData.map((d) => [
    `"${d.temin_no}"`,
    `"${d.konu.replace(/"/g, '""')}"`,
    `"${d.birim_adi.replace(/"/g, '""')}"`,
    `"${d.tur}"`,
    d.yaklasik_maliyet.toFixed(2),
    d.toplam_teklif_sayisi,
    d.gecerli_teklif_sayisi,
    d.gecerli_teklif_sayisi >= 3
      ? '3+ Teklif (Yeterli Havuz)'
      : d.gecerli_teklif_sayisi > 0
        ? '1-2 Teklif (Ek Teklif Onerilir)'
        : 'Teklif Kaydi Yok',
    d.en_dusuk_teklif != null ? d.en_dusuk_teklif.toFixed(2) : '0.00',
    `"${(d.kazanan_firma || '-').replace(/"/g, '""')}"`,
    d.kazanan_tutar != null ? d.kazanan_tutar.toFixed(2) : '0.00'
  ])

  exportCsv(
    `Piyasa_Fiyat_Arastirmalari_${new Date().toISOString().slice(0, 10)}.csv`,
    headers,
    rows
  )
}

export async function fetchPfaList(): Promise<FiyatArastirmasiItem[]> {
  if (!window?.electron?.ipcRenderer) return []
  const res = await getProcurementClient().listPfaItems()
  if (!res.success || !Array.isArray(res.data)) return []
  return res.data
}
