import {
  HakedisKalem,
  FiyatFarkiParametreleri,
  KesintiParametreleri,
  HakedisBilgileri
} from './types'
import { getProcurementClient } from '../../services/procurement/procurementClient'

export * from './types'
export {
  calculateMetrajTotals,
  calculateFiyatFarki,
  calculateKesintilerVeNet
} from './utils/hakedisCalculators'

export type HakedisTabType =
  | 'ozet'
  | 'yesil_defter'
  | 'fiyat_farki'
  | 'kesintiler'
  | 'dizi_pusulasi'

export function createInitialHakedisBilgileri(activeDosyaId?: number | null): HakedisBilgileri {
  return {
    hakedisNo: 1,
    hakedisTarihi: new Date().toISOString().split('T')[0],
    hakedisTuru: 'ara_hakedis',
    dosyaId: activeDosyaId || null,
    dosyaNo: activeDosyaId ? `2026/DT-${activeDosyaId}` : '2026/DT-101',
    isAdi: 'İdari Bina Bakım Onarım ve Donanım Temini',
    yukleniciFirma: 'Marmara Mühendislik ve Taahhüt A.Ş.',
    sozlesmeTarihi: '2026-01-15',
    iseBaslamaTarihi: '2026-01-20',
    isBitimTarihi: '2026-12-31',
    sureUzatimiGun: 0,
    sozlesmeBedeli: 450000,
    oncekiHakedislerToplami: 0
  }
}

export const INITIAL_HAKEDIS_KALEMLER: HakedisKalem[] = [
  {
    id: 'k-1',
    pozNo: '15.120.1001',
    aciklama: 'C 25/30 Basınç Dayanım Sınıfında Hazır Beton Dökülmesi',
    birim: 'm³',
    sozlesmeMiktar: 120,
    birimFiyat: 2400,
    oncekiMetraj: 0,
    buHakedisMetraj: 45
  },
  {
    id: 'k-2',
    pozNo: '15.160.1003',
    aciklama: 'Nervürlü Çelik Hasır ve Bağlantı Elemanları Temini',
    birim: 'kg',
    sozlesmeMiktar: 4500,
    birimFiyat: 28,
    oncekiMetraj: 0,
    buHakedisMetraj: 1500
  },
  {
    id: 'k-3',
    pozNo: '22/d-03',
    aciklama: 'Ağ Altyapısı Cat6 Kablolama ve Sonlandırma Hizmeti',
    birim: 'Metre',
    sozlesmeMiktar: 800,
    birimFiyat: 45,
    oncekiMetraj: 0,
    buHakedisMetraj: 300
  }
]

export const INITIAL_FIYAT_FARKI: FiyatFarkiParametreleri = {
  aktifMi: true,
  temelEndeksI0: 3250.4,
  guncelEndeksIn: 3480.2,
  iscilikKatsayisiA1: 0.3,
  malzemeKatsayisiA2: 0.5,
  akaryakitKatsayisiB1: 0.1,
  makineKatsayisiB2: 0.1
}

export const INITIAL_KESINTILER: KesintiParametreleri = {
  stopajOrani: 0.05,
  damgaVergisiOrani: 0.00948,
  kararPuluOrani: 0.00569,
  kdvOrani: 0.2,
  kdvTevkifatOraniPay: 4,
  kdvTevkifatOraniPayda: 10,
  avansMahsubu: 0,
  cezaVeDigerKesintiler: 0,
  teminatKesintisiOrani: 0
}

export async function fetchHakedisDosyaData(
  activeDosyaId: number
): Promise<Partial<HakedisBilgileri> | null> {
  if (typeof window === 'undefined' || !window.electron?.ipcRenderer) return null
  const client = getProcurementClient()
  const [bundleRes, summaryRes] = await Promise.all([
    client.getDosyaScreenBundle(activeDosyaId),
    client.getKabulDosyaSummary(activeDosyaId)
  ])
  if (!bundleRes?.success) {
    throw new Error(bundleRes?.error?.message || 'Hakediş dosya bilgileri alınamadı.')
  }
  const row = bundleRes.data?.dosya
  if (!row) return null
  const summaryRow = summaryRes?.success ? summaryRes.data : null
  const yukleniciAdi =
    (typeof summaryRow?.unvan === 'string' && summaryRow.unvan) ||
    (typeof row.yuklenici_adi === 'string' && row.yuklenici_adi) ||
    undefined
  const dosyaId = Number(row.id)
  return {
    dosyaId: Number.isFinite(dosyaId) ? dosyaId : activeDosyaId,
    dosyaNo:
      (typeof row.dosya_no === 'string' && row.dosya_no) ||
      `2026/DT-${String(row.id ?? activeDosyaId)}`,
    isAdi:
      (typeof row.isin_adi === 'string' && row.isin_adi) ||
      (typeof row.konu === 'string' && row.konu) ||
      undefined,
    yukleniciFirma: yukleniciAdi,
    sozlesmeBedeli:
      Number(row.sozlesme_bedeli) || Number(row.toplam_yaklasik_maliyet) || undefined
  }
}

export async function fetchHakedisDosyaKalemleri(
  activeDosyaId: number
): Promise<HakedisKalem[] | null> {
  if (typeof window === 'undefined' || !window.electron?.ipcRenderer) return null
  const client = getProcurementClient()
  const res = await client.fetchDossierItemBundle(activeDosyaId)
  if (!res?.success) {
    throw new Error(res?.error?.message || 'Hakediş kalemleri alınamadı.')
  }
  const items = res.data?.items
  if (!items || items.length === 0) return null
  return items.map((it: Record<string, unknown>, idx: number) => ({
    id: 'kalem-' + String(it.id),
    pozNo: `POZ-${idx + 1}`,
    aciklama: String(it.aciklama || it.kalem_adi || 'Kalem ' + (idx + 1)),
    birim: String(it.birim || 'Adet'),
    sozlesmeMiktar: Number(it.miktar) || 1,
    birimFiyat: Number(it.birim_fiyat) || 100,
    oncekiMetraj: 0,
    buHakedisMetraj: Number(it.miktar) || 1
  }))
}
