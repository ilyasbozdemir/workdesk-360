import {
  HakedisKalem,
  FiyatFarkiParametreleri,
  KesintiParametreleri,
  HakedisBilgileri
} from './types'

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
  const res = await window.electron.ipcRenderer.invoke(
    'db:query',
    `SELECT d.*, f.unvan as yuklenici_adi 
     FROM DATA_TeminDosyasi d 
     LEFT JOIN TANIM_Firma f ON d.firma_id = f.id 
     WHERE d.id = ? LIMIT 1`,
    [activeDosyaId]
  )
  const rows = res?.success ? res.data : []
  if (!rows || rows.length === 0) return null
  const row = rows[0]
  return {
    dosyaId: row.id,
    dosyaNo: row.dosya_no || `2026/DT-${row.id}`,
    isAdi: row.isin_adi || row.konu || undefined,
    yukleniciFirma: row.yuklenici_adi || undefined,
    sozlesmeBedeli:
      Number(row.sozlesme_bedeli) || Number(row.toplam_yaklasik_maliyet) || undefined
  }
}

export async function fetchHakedisDosyaKalemleri(
  activeDosyaId: number
): Promise<HakedisKalem[] | null> {
  if (typeof window === 'undefined' || !window.electron?.ipcRenderer) return null
  const res = await window.electron.ipcRenderer.invoke(
    'db:query',
    `SELECT id, sira_no, kalem_adi, aciklama, birim, miktar 
     FROM DATA_TeminKalem 
     WHERE temin_dosya_id = ? 
     ORDER BY COALESCE(sira_no, id) ASC`,
    [activeDosyaId]
  )
  const items = res?.success ? res.data : []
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
