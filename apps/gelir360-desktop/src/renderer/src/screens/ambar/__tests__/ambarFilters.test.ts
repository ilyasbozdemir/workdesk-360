import { describe, expect, it } from 'vitest'
import type { Ambar, AmbarHareket, AmbarStok, TifKayit } from '../types/ambar.types'
import {
  filterAmbarlar,
  filterHareketler,
  filterStoklar,
  filterTifler,
  toAmbarInput
} from '../utils/ambarFilters'

const makeAmbar = (overrides: Partial<Ambar> = {}): Ambar => ({
  id: 1,
  ambar_adi: 'Merkez Ambar',
  aciklama: 'Ana depo',
  adres: 'Atatürk Cad. No:10',
  semt: 'Çankaya',
  posta_kodu: '06100',
  sehir: 'Ankara',
  telefon: '03121112233',
  faks: '03121112234',
  web_adresi: 'https://test.gov.tr',
  email: 'ambar@test.gov.tr',
  tasinir_kodu: '150.01',
  tasinir_adi: 'Tüketim Malları',
  aktif_mi: 1,
  created_at: '2026-01-01',
  ...overrides
})

const makeStok = (overrides: Partial<AmbarStok> = {}): AmbarStok => ({
  id: 10,
  ambar_id: 1,
  ambar_adi: 'Merkez Ambar',
  tasinir_kodu: '150.01.02',
  kalem_adi: 'A4 Fotokopi Kağıdı',
  olcu_birimi: 'Kutu',
  toplam_miktar: 40,
  birim_fiyat: 100,
  toplam_tutar: 4000,
  ...overrides
})

const makeHareket = (overrides: Partial<AmbarHareket> = {}): AmbarHareket => ({
  id: 100,
  ambar_id: 1,
  ambar_adi: 'Merkez Ambar',
  hareket_turu: 'zimmet',
  kalem_adi: '24 inç Monitör',
  miktar: 2,
  belge_no: 'ZMM-2026-01',
  dosya_no: 'DT-2026-05',
  kisi_veya_birim: 'Ahmet Yılmaz',
  ...overrides
})

const makeTif = (overrides: Partial<TifKayit> = {}): TifKayit => ({
  id: 200,
  temin_dosya_id: 5,
  ambar_id: 1,
  ambar_adi: 'Merkez Ambar',
  fis_no: 'TIF-2026-009',
  dosya_no: '2026/DT-09',
  dosya_adi: 'Kırtasiye Malzemesi Alımı',
  fis_turu: 'giris',
  durum: 'onaylandi',
  ...overrides
})

describe('ambarFilters', () => {
  describe('toAmbarInput', () => {
    it('Ambar nesnesini AmbarInput alanlarına eksiksiz dönüştürür', () => {
      const ambar = makeAmbar()
      expect(toAmbarInput(ambar)).toEqual({
        ambar_adi: 'Merkez Ambar',
        aciklama: 'Ana depo',
        adres: 'Atatürk Cad. No:10',
        semt: 'Çankaya',
        posta_kodu: '06100',
        sehir: 'Ankara',
        telefon: '03121112233',
        faks: '03121112234',
        web_adresi: 'https://test.gov.tr',
        email: 'ambar@test.gov.tr',
        tasinir_kodu: '150.01',
        tasinir_adi: 'Tüketim Malları'
      })
    })

    it('null/undefined alanları boş string olarak normalize eder', () => {
      const raw = {
        ...makeAmbar(),
        adres: undefined as unknown as string,
        email: null as unknown as string,
        tasinir_kodu: undefined as unknown as string
      }
      const result = toAmbarInput(raw)
      expect(result.adres).toBe('')
      expect(result.email).toBe('')
      expect(result.tasinir_kodu).toBe('')
      expect('id' in result).toBe(false)
      expect('aktif_mi' in result).toBe(false)
      expect('created_at' in result).toBe(false)
    })
  })

  describe('filterAmbarlar', () => {
    const data = [
      makeAmbar({ id: 1, ambar_adi: 'Merkez Ambar', sehir: 'Ankara', tasinir_kodu: '150.01' }),
      makeAmbar({
        id: 2,
        ambar_adi: 'Fen İşleri Deposu',
        sehir: 'İzmir',
        adres: 'Sanayi Mah.',
        tasinir_kodu: '255.02',
        tasinir_adi: 'Demirbaşlar'
      }),
      makeAmbar({
        id: 3,
        ambar_adi: undefined as unknown as string,
        sehir: null as unknown as string,
        adres: undefined as unknown as string,
        tasinir_kodu: undefined as unknown as string,
        tasinir_adi: undefined as unknown as string
      })
    ]

    it('boş sorguda tüm listeyi döner', () => {
      expect(filterAmbarlar(data, '')).toHaveLength(3)
    })

    it('boş veri listesinde boş dizi döner', () => {
      expect(filterAmbarlar([], 'merkez')).toEqual([])
    })

    it('ambar_adi, tasinir_kodu, tasinir_adi, sehir ve adres üzerinde küçük harf eşleşir', () => {
      expect(filterAmbarlar(data, 'merkez').map((a) => a.id)).toEqual([1])
      expect(filterAmbarlar(data, '255.02').map((a) => a.id)).toEqual([2])
      expect(filterAmbarlar(data, 'demirbaşlar').map((a) => a.id)).toEqual([2])
      expect(filterAmbarlar(data, 'izmir').map((a) => a.id)).toEqual([2])
      expect(filterAmbarlar(data, 'sanayi').map((a) => a.id)).toEqual([2])
    })

    it('null/undefined alanlarda hata fırlatmaz', () => {
      expect(filterAmbarlar(data, 'bulunamayan')).toEqual([])
    })
  })

  describe('filterStoklar', () => {
    const data = [
      makeStok({ id: 1, kalem_adi: 'Toner', tasinir_kodu: '150.09', ambar_adi: 'Birim A' }),
      makeStok({
        id: 2,
        kalem_adi: undefined as unknown as string,
        tasinir_kodu: undefined,
        ambar_adi: undefined
      })
    ]

    it('boş sorgu ve boş liste sınır durumlarını yönetir', () => {
      expect(filterStoklar(data, '')).toHaveLength(2)
      expect(filterStoklar([], 'toner')).toEqual([])
    })

    it('kalem_adi, tasinir_kodu ve ambar_adi alanlarında filtreler', () => {
      expect(filterStoklar(data, 'toner').map((s) => s.id)).toEqual([1])
      expect(filterStoklar(data, '150.09').map((s) => s.id)).toEqual([1])
      expect(filterStoklar(data, 'birim a').map((s) => s.id)).toEqual([1])
      expect(filterStoklar(data, 'yok')).toEqual([])
    })
  })

  describe('filterHareketler', () => {
    const data = [
      makeHareket({
        id: 1,
        kalem_adi: 'Monitör',
        kisi_veya_birim: 'Mehmet Demir',
        belge_no: 'ZMM-10',
        dosya_no: 'DT-55',
        ambar_adi: 'Depo 1'
      }),
      makeHareket({
        id: 2,
        kalem_adi: undefined as unknown as string,
        kisi_veya_birim: undefined,
        belge_no: undefined,
        dosya_no: undefined,
        ambar_adi: undefined
      })
    ]

    it('boş sorgu ve boş liste sınır durumlarını yönetir', () => {
      expect(filterHareketler(data, '')).toHaveLength(2)
      expect(filterHareketler([], 'zmm')).toEqual([])
    })

    it('tüm arama alanlarında eşleşir ve null/undefined güvenli çalışır', () => {
      expect(filterHareketler(data, 'monitör').map((h) => h.id)).toEqual([1])
      expect(filterHareketler(data, 'mehmet').map((h) => h.id)).toEqual([1])
      expect(filterHareketler(data, 'zmm-10').map((h) => h.id)).toEqual([1])
      expect(filterHareketler(data, 'dt-55').map((h) => h.id)).toEqual([1])
      expect(filterHareketler(data, 'depo 1').map((h) => h.id)).toEqual([1])
      expect(filterHareketler(data, 'bulunamaz')).toEqual([])
    })
  })

  describe('filterTifler', () => {
    const data = [
      makeTif({
        id: 1,
        fis_no: 'TIF-001',
        dosya_no: 'DT-12',
        dosya_adi: 'Temizlik Alımı',
        ambar_adi: 'Ana Depo'
      }),
      makeTif({
        id: 2,
        fis_no: undefined,
        dosya_no: undefined,
        dosya_adi: undefined,
        ambar_adi: undefined
      })
    ]

    it('boş sorgu ve boş liste sınır durumlarını yönetir', () => {
      expect(filterTifler(data, '')).toHaveLength(2)
      expect(filterTifler([], 'tif')).toEqual([])
    })

    it('fis_no, dosya_no, dosya_adi ve ambar_adi alanlarında eşleşir', () => {
      expect(filterTifler(data, 'tif-001').map((t) => t.id)).toEqual([1])
      expect(filterTifler(data, 'dt-12').map((t) => t.id)).toEqual([1])
      expect(filterTifler(data, 'temizlik').map((t) => t.id)).toEqual([1])
      expect(filterTifler(data, 'ana depo').map((t) => t.id)).toEqual([1])
      expect(filterTifler(data, 'olmayan')).toEqual([])
    })
  })
})
