/**
 * @module domain/supplier/firmValidation
 * @description Firma, ilgili kişi, banka hesabı, iletişim notu ve temin firması
 * sözleşmeleri ile saf doğrulama ve kuruş dönüşüm yardımcıları.
 *
 * Güvenlik: TCKN, doğum tarihi ve IBAN gibi kişisel/finansal veriler loglara yazılmaz.
 */

export type FirmaTipi = 'GERCEK' | 'TUZEL'

export type FirmaKisiRolu =
  | 'Yetkili'
  | 'Satış'
  | 'Teknik'
  | 'Muhasebe'
  | 'Satın Alma'
  | 'Diğer'

export const FIRMA_KISI_ROLLERI: readonly FirmaKisiRolu[] = [
  'Yetkili',
  'Satış',
  'Teknik',
  'Muhasebe',
  'Satın Alma',
  'Diğer'
] as const

export type FirmaIletisimTuru =
  | 'Telefon'
  | 'E-posta'
  | 'Toplantı'
  | 'Ziyaret'
  | 'Yazışma'
  | 'Diğer'

export const FIRMA_ILETISIM_TURLERI: readonly FirmaIletisimTuru[] = [
  'Telefon',
  'E-posta',
  'Toplantı',
  'Ziyaret',
  'Yazışma',
  'Diğer'
] as const

export type TeklifDurumu =
  | 'Davet Edildi'
  | 'Teklif Bekleniyor'
  | 'Teklif Verdi'
  | 'Teklif Vermedi'
  | 'Davet Reddedildi'
  | 'Kazandı'
  | 'Elendi'

export const TEKLIF_DURUMLARI: readonly TeklifDurumu[] = [
  'Davet Edildi',
  'Teklif Bekleniyor',
  'Teklif Verdi',
  'Teklif Vermedi',
  'Davet Reddedildi',
  'Kazandı',
  'Elendi'
] as const

export type TeknikUygunluk = 'Uygun' | 'Uygun Değil' | 'Değerlendirilmedi'

export const TEKNIK_UYGUNLUK_SECENEKLERI: readonly TeknikUygunluk[] = [
  'Değerlendirilmedi',
  'Uygun',
  'Uygun Değil'
] as const

export type YasaklilikDurumu = 'Sorgulanmadı' | 'Yasaklı Değil' | 'Yasaklı' | 'Belirsiz'

export const YASAKLILIK_DURUMLARI: readonly YasaklilikDurumu[] = [
  'Sorgulanmadı',
  'Yasaklı Değil',
  'Yasaklı',
  'Belirsiz'
] as const

export interface Firma {
  id: number
  eski_id?: string | null
  firma_kodu?: string | null
  firma_tipi: FirmaTipi
  unvan: string
  /** @deprecated TANIM_FirmaKisi tablosuna taşındı */
  ilgili_adi?: string | null
  uyrugu?: string | null
  istigal_konusu?: string | null
  sirket_turu?: string | null
  mersis_no?: string | null
  ticaret_sicil_no?: string | null
  oda_sicil_no?: string | null
  kep_adresi?: string | null
  imza_yetkilisi?: string | null
  imza_sirkuleri_bitis_tarihi?: string | null
  adres?: string | null
  ilce?: string | null
  posta_kodu?: string | null
  il?: string | null
  telefon?: string | null
  faks?: string | null
  email?: string | null
  web_adresi?: string | null
  /** @deprecated TANIM_FirmaBankaHesabi tablosuna taşındı */
  banka_adi?: string | null
  /** @deprecated TANIM_FirmaBankaHesabi tablosuna taşındı */
  sube_kodu_adi?: string | null
  /** @deprecated TANIM_FirmaBankaHesabi tablosuna taşındı */
  hesap_no?: string | null
  /** @deprecated TANIM_FirmaBankaHesabi tablosuna taşındı */
  iban?: string | null
  e_fatura_mukellefi_mi: number
  tc_kimlik_no?: string | null
  dogum_tarihi?: string | null
  vergi_dairesi?: string | null
  vergi_no?: string | null
  aktif_mi: number
  deneyim_skoru: number
  kalite_skoru: number
  odeme_disiplini: number
  kara_liste: number
  kara_liste_neden?: string | null
  son_iletisim_tarihi?: string | null
  sorumlu_personel_id?: number | null
  created_at?: string | null
  updated_at?: string | null
  // Liste görünümü için JOIN/hesaplanan yardımcı alanlar
  birincil_kisi_adi?: string | null
  birincil_kisi_telefon?: string | null
  varsayilan_iban?: string | null
}

export interface FirmaKisi {
  id: number
  firma_id: number
  ad_soyad: string
  gorev?: string | null
  departman?: string | null
  kisi_rolu: FirmaKisiRolu
  imza_yetkilisi_mi: number
  imza_sirkuleri_bitis_tarihi?: string | null
  birincil_mi: number
  telefon?: string | null
  dahili?: string | null
  cep_telefonu?: string | null
  email?: string | null
  notlar?: string | null
  aktif_mi: number
  created_at?: string | null
  updated_at?: string | null
}

export interface FirmaBankaHesabi {
  id: number
  firma_id: number
  banka_adi: string
  sube_kodu_adi?: string | null
  hesap_no?: string | null
  iban: string
  para_birimi: string
  hesap_sahibi?: string | null
  varsayilan_mi: number
  notlar?: string | null
  aktif_mi: number
  created_at?: string | null
  updated_at?: string | null
}

export interface FirmaIletisimNotu {
  id: number
  firma_id: number
  temin_dosya_id?: number | null
  iletisim_turu: FirmaIletisimTuru
  not_metni: string
  gorusen_kisi?: string | null
  gorusulen_kisi?: string | null
  gorusen_personel_id?: number | null
  iletisim_tarihi?: string | null
  sonraki_adim?: string | null
  sonraki_adim_tarihi?: string | null
  created_at?: string | null
  updated_at?: string | null
}

export interface TeminFirma {
  id: number
  temin_dosya_id: number
  firma_id: number
  ilgili_kisi_id?: number | null
  unvan: string
  ilgili_kisi?: string | null
  telefon?: string | null
  email?: string | null
  teklif_durumu: TeklifDurumu
  teklif_toplami_kurus?: number | null
  para_birimi: string
  kur?: number | null
  teklif_toplami_try_kurus?: number | null
  kdv_dahil_mi: number
  iskonto_orani?: number | null
  davet_tarihi?: string | null
  davet_yontemi?: string | null
  cevap_tarihi?: string | null
  teklif_tarihi?: string | null
  teklif_gecerlilik_tarihi?: string | null
  teklif_belgesi_yolu?: string | null
  teslim_suresi?: string | null
  teknik_uygunluk: TeknikUygunluk
  teknik_uygunluk_notu?: string | null
  siralama?: number | null
  kazanma_nedeni?: string | null
  red_nedeni?: string | null
  notlar?: string | null
  yasaklilik_durumu: YasaklilikDurumu
  yasaklilik_sorgu_tarihi?: string | null
  yasaklilik_sorgulayan_id?: number | null
  yasaklilik_kaynagi?: string | null
  yasaklilik_belgesi?: string | null
  yasaklilik_belge_gecerlilik?: string | null
  aktif_mi: number
  created_at?: string | null
  updated_at?: string | null
  // JOIN / türetilen alanlar
  vergi_no?: string | null
  tc_kimlik_no?: string | null
  firma_tipi?: FirmaTipi | null
  teklif_toplami?: number | null
  teklif_toplami_try?: number | null
}

/**
 * T.C. Kimlik Numarası 11 hane ve resmi algoritma doğrulaması.
 */
export function validateTckn(raw?: string | null): boolean {
  if (!raw) return false
  const tckn = String(raw).trim()
  if (!/^[1-9]\d{10}$/.test(tckn)) return false
  const d = tckn.split('').map(Number)
  const oddSum = d[0] + d[2] + d[4] + d[6] + d[8]
  const evenSum = d[1] + d[3] + d[5] + d[7]
  const d10 = ((oddSum * 7 - evenSum) % 10 + 10) % 10
  if (d10 !== d[9]) return false
  const totalFirst10 = d.slice(0, 10).reduce((a, b) => a + b, 0)
  return totalFirst10 % 10 === d[10]
}

/**
 * Vergi Kimlik Numarası doğrulaması (10 hane sayısal).
 */
export function validateTaxNumber(raw?: string | null): boolean {
  if (!raw) return false
  const vkn = String(raw).trim()
  return /^\d{10}$/.test(vkn)
}

/**
 * IBAN boşluklarını temizler ve büyük harfe çevirir.
 */
export function normalizeIban(raw?: string | null): string {
  if (!raw) return ''
  return String(raw).replace(/\s+/g, '').toUpperCase()
}

/**
 * Yalnızca rakam karakterlerini korur (TCKN, VKN, MERSİS, Posta Kodu vb. girişler için).
 */
export function sanitizeNumericInput(raw?: string | null, maxLength?: number): string {
  if (!raw) return ''
  const digits = String(raw).replace(/\D+/g, '')
  return typeof maxLength === 'number' && maxLength > 0 ? digits.slice(0, maxLength) : digits
}

/**
 * TCMB EFT banka kodları (TR IBAN 5..9. haneler, 0-indeksli slice(4, 9)).
 */
export const TURKISH_BANK_CODES: Readonly<Record<string, string>> = {
  '00010': 'T.C. Ziraat Bankası',
  '00012': 'Türkiye Halk Bankası',
  '00015': 'Türkiye Vakıflar Bankası',
  '00032': 'Türk Ekonomi Bankası (TEB)',
  '00046': 'Akbank',
  '00059': 'Şekerbank',
  '00062': 'Garanti BBVA',
  '00064': 'Türkiye İş Bankası',
  '00067': 'Yapı ve Kredi Bankası',
  '00099': 'ING Bank',
  '00103': 'Fibabanka',
  '00108': 'Turkland Bank',
  '00111': 'QNB Bank',
  '00123': 'HSBC Bank',
  '00124': 'Alternatif Bank',
  '00134': 'DenizBank',
  '00135': 'Anadolubank',
  '00143': 'Aktif Yatırım Bankası',
  '00146': 'Odea Bank',
  '00203': 'Albaraka Türk Katılım Bankası',
  '00205': 'Kuveyt Türk Katılım Bankası',
  '00206': 'Türkiye Finans Katılım Bankası',
  '00209': 'Ziraat Katılım Bankası',
  '00210': 'Vakıf Katılım Bankası',
  '00211': 'Türkiye Emlak Katılım Bankası',
  '00212': 'Hayat Finans Katılım Bankası',
  '00213': 'T.O.M. Katılım Bankası'
}

/**
 * Türkiye IBAN girişini temizler:
 * - Boşlukları kaldırır, büyük harfe çevirir
 * - "TR" önekinden sonra yalnızca rakam (en fazla 24 hane) girilmesine izin verir
 */
export function sanitizeTurkishIbanInput(raw?: string | null): string {
  if (!raw) return ''
  const upper = String(raw).replace(/\s+/g, '').toUpperCase()
  if (upper === '' || upper === 'T') return upper
  if (upper.startsWith('TR')) {
    const digits = upper.slice(2).replace(/\D+/g, '').slice(0, 24)
    return `TR${digits}`
  }
  const digits = upper.replace(/\D+/g, '').slice(0, 24)
  return digits.length > 0 ? `TR${digits}` : 'TR'
}

export interface TurkishIbanValidationResult {
  valid: boolean
  normalized: string
  reason?: string
  bankCode?: string
  bankName?: string
  accountNumber?: string
}

/**
 * Türkiye IBAN doğrulaması (TR + 24 rakam, ISO-7064 mod-97).
 */
export function validateTurkishIban(raw?: string | null): boolean {
  const iban = normalizeIban(raw)
  if (!/^TR\d{24}$/.test(iban)) return false
  const rearranged = iban.slice(4) + iban.slice(0, 4)
  let remainder = 0
  for (let i = 0; i < rearranged.length; i++) {
    const ch = rearranged.charCodeAt(i)
    if (ch >= 48 && ch <= 57) {
      remainder = (remainder * 10 + (ch - 48)) % 97
    } else if (ch >= 65 && ch <= 90) {
      remainder = (remainder * 100 + (ch - 55)) % 97
    } else {
      return false
    }
  }
  return remainder === 1
}

/**
 * Türkiye IBAN doğrulamasını ayrıntılı hata nedeni ve TCMB banka adı ile döndürür.
 */
export function validateTurkishIbanDetailed(raw?: string | null): TurkishIbanValidationResult {
  const normalized = normalizeIban(raw)
  if (!normalized) {
    return { valid: false, normalized, reason: 'IBAN zorunludur.' }
  }
  if (!normalized.startsWith('TR')) {
    return { valid: false, normalized, reason: 'Türkiye IBAN\'ı "TR" ile başlamalıdır.' }
  }
  if (!/^TR\d*$/.test(normalized)) {
    return {
      valid: false,
      normalized,
      reason: 'IBAN "TR" önekinden sonra yalnızca rakam içermelidir.'
    }
  }
  if (normalized.length !== 26) {
    return {
      valid: false,
      normalized,
      reason: `Türkiye IBAN'ı 26 karakter olmalıdır (${normalized.length}/26).`
    }
  }
  if (!validateTurkishIban(normalized)) {
    return {
      valid: false,
      normalized,
      reason: 'IBAN kontrol hanesi (ISO-7064 Mod-97) hatalı — rakamları kontrol edin.'
    }
  }
  const bankCode = normalized.slice(4, 9)
  return {
    valid: true,
    normalized,
    bankCode,
    bankName: TURKISH_BANK_CODES[bankCode],
    accountNumber: normalized.slice(10, 26)
  }
}

/**
 * IBAN'ı 4'lü bloklar halinde biçimlendirir (örn. TR33 0006 1005 ...).
 */
export function formatIban(raw?: string | null): string {
  const clean = normalizeIban(raw)
  return clean.replace(/(.{4})/g, '$1 ').trim()
}

/**
 * IBAN'ı liste görünümü için maskeler (ilk 4 + son 4 görünür).
 */
export function maskIban(raw?: string | null): string {
  const clean = normalizeIban(raw)
  if (clean.length < 10) return clean
  const masked = clean.slice(0, 4) + '*'.repeat(clean.length - 8) + clean.slice(-4)
  return masked.replace(/(.{4})/g, '$1 ').trim()
}

/**
 * Temel e-posta format doğrulaması.
 */
export function validateEmail(raw?: string | null): boolean {
  if (!raw) return false
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(raw).trim())
}

/**
 * TL (ondalık) -> Kuruş (tam sayı) dönüşümü.
 */
export function tlToKurus(tl?: number | null): number | null {
  if (tl === null || tl === undefined) return null
  const num = Number(tl)
  if (!Number.isFinite(num)) return null
  return Math.round(num * 100)
}

/**
 * Kuruş (tam sayı) -> TL (ondalık, 2 basamak) dönüşümü.
 */
export function kurusToTl(kurus?: number | null): number | null {
  if (kurus === null || kurus === undefined) return null
  const num = Number(kurus)
  if (!Number.isFinite(num)) return null
  return Math.round(num) / 100
}

/**
 * Tek kaynak `teklif_durumu` değerinden türetilen durum bayrakları.
 */
export function deriveBidFlags(teklifDurumu?: string | null): {
  davetEdildi: boolean
  teklifVerdi: boolean
  kazandi: boolean
} {
  const d = (teklifDurumu || 'Davet Edildi').trim()
  return {
    davetEdildi: true,
    teklifVerdi: d === 'Teklif Verdi' || d === 'Kazandı' || d === 'Elendi',
    kazandi: d === 'Kazandı'
  }
}

/**
 * İmza sirküleri bitiş tarihinin verilen gün sayısı (varsayılan 30) içinde dolup dolmayacağını kontrol eder.
 */
export function isSignatureCircularExpiringSoon(
  bitisTarihi?: string | null,
  withinDays = 30,
  now: Date = new Date()
): { expired: boolean; expiringSoon: boolean; daysLeft: number | null } {
  if (!bitisTarihi) return { expired: false, expiringSoon: false, daysLeft: null }
  const target = new Date(`${bitisTarihi.slice(0, 10)}T00:00:00`)
  if (Number.isNaN(target.getTime())) return { expired: false, expiringSoon: false, daysLeft: null }
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const diffMs = target.getTime() - today.getTime()
  const daysLeft = Math.ceil(diffMs / (1000 * 60 * 60 * 24))
  return {
    expired: daysLeft < 0,
    expiringSoon: daysLeft >= 0 && daysLeft <= withinDays,
    daysLeft
  }
}

export interface FirmaValidationResult {
  valid: boolean
  errors: string[]
}

/**
 * Firma form/servis doğrulaması:
 * - Unvan her zaman zorunlu
 * - GERCEK kişi için geçerli TCKN zorunlu
 * - TUZEL kişi için 10 hane vergi_no zorunlu
 * - E-posta / KEP doluysa format geçerli olmalı
 */
export function validateSupplierInput(input: {
  firma_tipi?: FirmaTipi | string | null
  unvan?: string | null
  tc_kimlik_no?: string | null
  vergi_no?: string | null
  email?: string | null
  kep_adresi?: string | null
}): FirmaValidationResult {
  const errors: string[] = []
  const tip: FirmaTipi = input.firma_tipi === 'GERCEK' ? 'GERCEK' : 'TUZEL'
  const unvan = (input.unvan || '').trim()
  const tckn = (input.tc_kimlik_no || '').trim()
  const vkn = (input.vergi_no || '').trim()
  const email = (input.email || '').trim()
  const kep = (input.kep_adresi || '').trim()

  if (!unvan) {
    errors.push(tip === 'GERCEK' ? 'Ad Soyad / Unvan zorunludur.' : 'Firma unvanı zorunludur.')
  }

  if (tip === 'GERCEK') {
    if (!tckn) {
      errors.push('Gerçek kişi firmalarda T.C. Kimlik Numarası zorunludur.')
    } else if (!validateTckn(tckn)) {
      errors.push('Geçersiz T.C. Kimlik Numarası.')
    }
    if (vkn && !validateTaxNumber(vkn)) {
      errors.push('Vergi numarası 10 haneli sayısal olmalıdır.')
    }
  } else {
    if (!vkn) {
      errors.push('Tüzel kişi firmalarda 10 haneli Vergi Numarası zorunludur.')
    } else if (!validateTaxNumber(vkn)) {
      errors.push('Vergi numarası 10 haneli sayısal olmalıdır.')
    }
    if (tckn && !validateTckn(tckn)) {
      errors.push('Geçersiz T.C. Kimlik Numarası.')
    }
  }

  if (email && !validateEmail(email)) {
    errors.push('Geçersiz e-posta adresi formatı.')
  }
  if (kep && !validateEmail(kep)) {
    errors.push('Geçersiz KEP adresi formatı.')
  }

  return { valid: errors.length === 0, errors }
}
