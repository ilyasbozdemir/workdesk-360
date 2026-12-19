// firmalar utilities — saf (yan etkisiz) yardımcılar; UI ve testler tarafından paylaşılır.

export type ImzaSirkuleriDurumu = 'yok' | 'gecerli' | 'yaklasiyor' | 'suresi_doldu'

/** Bitişe bu kadar gün veya daha az kaldıysa "yaklaşıyor" uyarısı gösterilir. */
export const IMZA_SIRKULERI_UYARI_GUN = 30

/**
 * İmza sirküleri bitiş tarihinin (ISO YYYY-MM-DD) bugüne göre durumunu hesaplar.
 * Geçersiz / boş tarihlerde 'yok' döner.
 */
export function getImzaSirkuleriDurumu(
  bitisTarihi: string | null | undefined,
  today: Date = new Date()
): { durum: ImzaSirkuleriDurumu; kalanGun: number | null } {
  if (!bitisTarihi || !String(bitisTarihi).trim()) return { durum: 'yok', kalanGun: null }
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(bitisTarihi).trim())
  if (!match) return { durum: 'yok', kalanGun: null }
  const bitis = Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
  const bugun = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate())
  const kalanGun = Math.round((bitis - bugun) / 86_400_000)
  if (kalanGun < 0) return { durum: 'suresi_doldu', kalanGun }
  if (kalanGun <= IMZA_SIRKULERI_UYARI_GUN) return { durum: 'yaklasiyor', kalanGun }
  return { durum: 'gecerli', kalanGun }
}

/** İlçe / İl / Posta kodu satırını boş parçaları atlayarak birleştirir. */
export function formatFirmaKonum(firma: {
  ilce?: string | null
  il?: string | null
  posta_kodu?: string | null
}): string {
  const ilceIl = [firma.ilce, firma.il].filter((p) => p && String(p).trim()).join(' / ')
  return [ilceIl, firma.posta_kodu && String(firma.posta_kodu).trim()]
    .filter(Boolean)
    .join(' · ')
}

/**
 * SQLite CURRENT_TIMESTAMP değerleri ("YYYY-MM-DD HH:MM:SS") UTC'dir ancak saat dilimi
 * taşımaz; doğru yerel saat gösterimi için ISO-UTC biçimine çevrilir.
 */
export function normalizeSqliteTimestamp(val: string | null | undefined): string | null {
  if (!val || !String(val).trim()) return null
  const s = String(val).trim()
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}(:\d{2})?$/.test(s)) return `${s.replace(' ', 'T')}Z`
  return s
}

/** Firma tipine göre resmî kimlik numarasını (VKN veya TCKN) etiketiyle döndürür. */
export function getFirmaKimlik(firma: {
  firma_tipi?: string | null
  vergi_no?: string | null
  tc_kimlik_no?: string | null
}): { etiket: 'VKN' | 'TCKN'; deger: string | null } {
  if (firma.firma_tipi === 'GERCEK') {
    return { etiket: 'TCKN', deger: firma.tc_kimlik_no || firma.vergi_no || null }
  }
  return { etiket: 'VKN', deger: firma.vergi_no || null }
}
