import type { Ambar, AmbarHareket, AmbarInput, AmbarStok, TifKayit } from '../types/ambar.types'

const normalizeText = (value?: string | null): string =>
  (value ?? '').toLocaleLowerCase('tr-TR').replace(/ı/g, 'i').replace(/i\u0307/g, 'i')

export const toAmbarInput = (ambar: Ambar): AmbarInput => ({
  ambar_adi: ambar.ambar_adi || '',
  aciklama: ambar.aciklama || '',
  adres: ambar.adres || '',
  semt: ambar.semt || '',
  posta_kodu: ambar.posta_kodu || '',
  sehir: ambar.sehir || '',
  telefon: ambar.telefon || '',
  faks: ambar.faks || '',
  web_adresi: ambar.web_adresi || '',
  email: ambar.email || '',
  tasinir_kodu: ambar.tasinir_kodu || '',
  tasinir_adi: ambar.tasinir_adi || ''
})

export const filterAmbarlar = (ambarlar: Ambar[], query: string): Ambar[] => {
  const q = normalizeText(query.trim())
  if (!q) return ambarlar
  return ambarlar.filter(
    (a) =>
      normalizeText(a.ambar_adi).includes(q) ||
      normalizeText(a.tasinir_kodu).includes(q) ||
      normalizeText(a.tasinir_adi).includes(q) ||
      normalizeText(a.sehir).includes(q) ||
      normalizeText(a.adres).includes(q)
  )
}

export const filterStoklar = (stoklar: AmbarStok[], query: string): AmbarStok[] => {
  const q = normalizeText(query.trim())
  if (!q) return stoklar
  return stoklar.filter(
    (s) =>
      normalizeText(s.kalem_adi).includes(q) ||
      normalizeText(s.tasinir_kodu).includes(q) ||
      normalizeText(s.ambar_adi).includes(q)
  )
}

export const filterHareketler = (hareketler: AmbarHareket[], query: string): AmbarHareket[] => {
  const q = normalizeText(query.trim())
  if (!q) return hareketler
  return hareketler.filter(
    (h) =>
      normalizeText(h.kalem_adi).includes(q) ||
      normalizeText(h.kisi_veya_birim).includes(q) ||
      normalizeText(h.belge_no).includes(q) ||
      normalizeText(h.dosya_no).includes(q) ||
      normalizeText(h.ambar_adi).includes(q)
  )
}

export const filterTifler = (tifler: TifKayit[], query: string): TifKayit[] => {
  const q = normalizeText(query.trim())
  if (!q) return tifler
  return tifler.filter(
    (t) =>
      normalizeText(t.fis_no).includes(q) ||
      normalizeText(t.dosya_no).includes(q) ||
      normalizeText(t.dosya_adi).includes(q) ||
      normalizeText(t.ambar_adi).includes(q)
  )
}
