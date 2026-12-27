import type { IhtiyacRaporu } from '../../services/ihtiyacRaporuService'

export * from './types'

export type IhtiyacRaporlariScreenView = 'list' | 'editor' | 'detail'
export type IhtiyacRaporlariStatusTab =
  | 'all'
  | 'taslak'
  | 'onaylandi'
  | 'dosyaya_aktarildi'
  | 'iptal'
export type IhtiyacRaporlariBaglantiFilter = 'all' | 'bagli' | 'bagimsiz'

export interface ActiveDosyaInfo {
  id: number
  dosya_no: string
  konu: string
  tur?: string
}

export interface IhtiyacRaporlariStats {
  total: number
  taslak: number
  onayli: number
  bagli: number
}

export function computeIhtiyacRaporlariStats(raporlar: IhtiyacRaporu[]): IhtiyacRaporlariStats {
  return {
    total: raporlar.length,
    taslak: raporlar.filter((r) => r.durum === 'taslak').length,
    onayli: raporlar.filter((r) => r.durum === 'onaylandi').length,
    bagli: raporlar.filter((r) => r.temin_dosya_id || r.durum === 'dosyaya_aktarildi').length
  }
}

export function parseIhtiyacRaporlariUrlParams(): {
  action: string | null
  id: number | null
  dosyaId: number | null
} {
  if (typeof window === 'undefined') return { action: null, id: null, dosyaId: null }
  const hash = window.location.hash || ''
  const hashIdx = hash.indexOf('?')
  const hashParams = hashIdx !== -1 ? new URLSearchParams(hash.substring(hashIdx)) : null
  const searchParams = new URLSearchParams(window.location.search)

  const action = hashParams?.get('action') || searchParams.get('action')
  const idStr = hashParams?.get('id') || searchParams.get('id')
  const id = idStr ? parseInt(idStr, 10) : null
  const dosyaIdParam = hashParams?.get('dosyaId') || searchParams.get('dosyaId')
  const dosyaId = dosyaIdParam ? parseInt(dosyaIdParam, 10) : null

  return { action, id, dosyaId }
}
