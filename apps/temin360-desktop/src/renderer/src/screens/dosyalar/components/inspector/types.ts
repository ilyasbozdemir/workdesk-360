export type TabType = 'genel' | 'kunye' | 'kalemler' | 'firmalar' | 'komisyon' | 'rawjson'

export interface DosyaInspectorSubData {
  kalemler: any[]
  firmalar: any[]
  teklifler: any[]
  komisyon: any[]
  sablonVeri: any[]
  kabulTutanaklari?: any[]
  faturalar?: any[]
  aktiviteler?: any[]
  kazananFirma?: any | null
}

export const turLabelMap: Record<string, string> = {
  mal: 'Mal Alımı',
  hizmet: 'Hizmet Alımı',
  yapim_isi: 'Yapım İşi',
  danismanlik: 'Danışmanlık',
  hakedis: 'Hakediş Dosyası'
}

export const statusLabelMap: Record<string, string> = {
  devam_ediyor: 'Devam Ediyor',
  tamamlandi: 'Tamamlandı',
  iptal: 'İptal Edildi'
}

import { formatDate } from '@renderer/utils/formatters'
export { formatDate }
