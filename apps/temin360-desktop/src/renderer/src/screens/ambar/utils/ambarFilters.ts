import type { Ambar, AmbarHareket, AmbarInput, AmbarStok, TifKayit } from '../types/ambar.types'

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
  if (!query) return ambarlar
  return ambarlar.filter(
    (a) =>
      a.ambar_adi?.toLowerCase().includes(query) ||
      a.tasinir_kodu?.toLowerCase().includes(query) ||
      a.tasinir_adi?.toLowerCase().includes(query) ||
      a.sehir?.toLowerCase().includes(query) ||
      a.adres?.toLowerCase().includes(query)
  )
}

export const filterStoklar = (stoklar: AmbarStok[], query: string): AmbarStok[] => {
  if (!query) return stoklar
  return stoklar.filter(
    (s) =>
      s.kalem_adi?.toLowerCase().includes(query) ||
      s.tasinir_kodu?.toLowerCase().includes(query) ||
      s.ambar_adi?.toLowerCase().includes(query)
  )
}

export const filterHareketler = (hareketler: AmbarHareket[], query: string): AmbarHareket[] => {
  if (!query) return hareketler
  return hareketler.filter(
    (h) =>
      h.kalem_adi?.toLowerCase().includes(query) ||
      h.kisi_veya_birim?.toLowerCase().includes(query) ||
      h.belge_no?.toLowerCase().includes(query) ||
      h.dosya_no?.toLowerCase().includes(query) ||
      h.ambar_adi?.toLowerCase().includes(query)
  )
}

export const filterTifler = (tifler: TifKayit[], query: string): TifKayit[] => {
  if (!query) return tifler
  return tifler.filter(
    (t) =>
      t.fis_no?.toLowerCase().includes(query) ||
      t.dosya_no?.toLowerCase().includes(query) ||
      t.dosya_adi?.toLowerCase().includes(query) ||
      t.ambar_adi?.toLowerCase().includes(query)
  )
}
