export interface HakedisKalem {
  id: string
  pozNo: string
  aciklama: string
  birim: string
  sozlesmeMiktar: number
  birimFiyat: number
  oncekiMetraj: number
  buHakedisMetraj: number
}

export type FiyatFarkiModu =
  | 'standart'
  | '2024_artirimli_b100'
  | '2024_toki_b115'
  | '2024_hukumsuz_ek15'

export const HAKEDIS_2024_MEVZUAT = {
  /** 50 Seri No.lu KDV Genel Uygulama Tebliği (01.03.2024): VUK md. 232 fatura düzenleme sınırı */
  KDV_TEVKIFAT_ALT_SINIRI: 6900,
  /** 68 Seri No.lu Damga Vergisi Genel Tebliği: 2024 yılı azami damga vergisi üst sınırı */
  DAMGA_VERGISI_UST_SINIRI: 17006516.3,
  /** 4735 s.K. Geçici Md. 7: Standart / Artırımlı / TOKİ B katsayıları */
  B_KATSAYISI_STANDART: 0.9,
  B_KATSAYISI_2024_ARTIRIMLI: 1.0,
  B_KATSAYISI_2024_TOKI: 1.15,
  /** Fiyat farkı hükmü olmayan sözleşmelerde Yİ-ÜFE değişiminin %15'ine kadar */
  HUKUMSUZ_EK_ORAN: 0.15
} as const

export interface FiyatFarkiParametreleri {
  aktifMi: boolean
  temelEndeksI0: number // İhale ayı Yİ-ÜFE
  guncelEndeksIn: number // Hakediş ayı Yİ-ÜFE
  iscilikKatsayisiA1: number // a1
  malzemeKatsayisiA2: number // a2
  akaryakitKatsayisiB1: number // b1
  makineKatsayisiB2: number // b2
  /** 2024 (4735 s.K. Geçici Md. 7) fiyat farkı modu */
  mod?: FiyatFarkiModu
  /** İhale/sözleşme B katsayısı (uygulanmazsa undefined -> 1.0 kabul edilir) */
  bKatsayisi?: number
}

export interface KesintiParametreleri {
  stopajOrani: number // %5 (0.05)
  damgaVergisiOrani: number // ‰ 9.48 (0.00948)
  kararPuluOrani: number // ‰ 5.69 (0.00569)
  kdvOrani: number // %20 (0.20)
  kdvTevkifatOraniPay: number // 5 (5/10)
  kdvTevkifatOraniPayda: number // 10
  avansMahsubu: number
  cezaVeDigerKesintiler: number
  teminatKesintisiOrani: number // %6 nakit teminat kesintisi varsa
  /** 2024 (50 Seri No.lu KDV Tebliği): KDV dahil tutar bu sınırın altındaysa tevkifat uygulanmaz */
  tevkifatAltSiniri?: number
  /** 2024 (68 Seri No.lu Damga Vergisi Tebliği): kâğıt başına üst sınır */
  damgaVergisiUstSiniri?: number
}

export interface HakedisBilgileri {
  hakedisNo: number
  hakedisTarihi: string
  hakedisTuru: 'ara_hakedis' | 'kesin_hakedis'
  dosyaId?: string | number | null
  dosyaNo: string
  isAdi: string
  yukleniciFirma: string
  sozlesmeTarihi: string
  iseBaslamaTarihi: string
  isBitimTarihi: string
  sureUzatimiGun: number
  sozlesmeBedeli: number
  oncekiHakedislerToplami: number
}

