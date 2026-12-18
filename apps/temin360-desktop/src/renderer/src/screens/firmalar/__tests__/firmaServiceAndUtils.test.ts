import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  describeFirmaEngelleyiciIliskiler,
  deleteOrDeactivateFirma,
  getFirmaEngelleyiciIliskiSayisi,
  getFirmaIliskiOzeti
} from '../../../services/firma/firmaService'
import {
  formatFirmaKonum,
  getFirmaKimlik,
  getImzaSirkuleriDurumu,
  normalizeSqliteTimestamp
} from '../firmalar.utils'

describe('firmalar.utils', () => {
  it('getImzaSirkuleriDurumu: geçerli, yaklaşan, süresi dolmuş ve boş tarihleri doğru sınıflandırır', () => {
    const today = new Date(2026, 5, 15) // 2026-06-15
    expect(getImzaSirkuleriDurumu(null, today)).toEqual({ durum: 'yok', kalanGun: null })
    expect(getImzaSirkuleriDurumu('gecersiz', today)).toEqual({ durum: 'yok', kalanGun: null })
    expect(getImzaSirkuleriDurumu('2026-06-10', today)).toEqual({
      durum: 'suresi_doldu',
      kalanGun: -5
    })
    expect(getImzaSirkuleriDurumu('2026-06-25', today)).toEqual({
      durum: 'yaklasiyor',
      kalanGun: 10
    })
    expect(getImzaSirkuleriDurumu('2026-12-31', today)).toEqual({
      durum: 'gecerli',
      kalanGun: 199
    })
  })

  it('formatFirmaKonum: boş parçaları atlayarak ilçe/il/posta kodu üretir', () => {
    expect(formatFirmaKonum({ ilce: 'Çankaya', il: 'Ankara', posta_kodu: '06510' })).toBe(
      'Çankaya / Ankara · 06510'
    )
    expect(formatFirmaKonum({ ilce: '', il: 'İstanbul', posta_kodu: null })).toBe('İstanbul')
    expect(formatFirmaKonum({})).toBe('')
  })

  it('getFirmaKimlik: tüzel kişi için VKN, gerçek kişi için TCKN döner', () => {
    expect(getFirmaKimlik({ firma_tipi: 'TUZEL', vergi_no: '1234567890' })).toEqual({
      etiket: 'VKN',
      deger: '1234567890'
    })
    expect(getFirmaKimlik({ firma_tipi: 'GERCEK', tc_kimlik_no: '12345678901' })).toEqual({
      etiket: 'TCKN',
      deger: '12345678901'
    })
  })

  it('normalizeSqliteTimestamp: SQLite UTC biçimini ISO-UTC yapar', () => {
    expect(normalizeSqliteTimestamp('2026-03-10 09:30:00')).toBe('2026-03-10T09:30:00Z')
    expect(normalizeSqliteTimestamp('2026-03-10T09:30:00Z')).toBe('2026-03-10T09:30:00Z')
    expect(normalizeSqliteTimestamp('')).toBeNull()
  })
})

describe('firmaService — ilişki özeti ve veri bütünlüğü korumalı silme', () => {
  const invokeMock = vi.fn()
  const originalElectron = (window as any).electron

  beforeEach(() => {
    invokeMock.mockReset()
    ;(window as any).electron = { ipcRenderer: { invoke: invokeMock } }
  })

  afterEach(() => {
    ;(window as any).electron = originalElectron
  })

  it('getFirmaIliskiOzeti: tüm ilişkili tablo sayılarını toplar ve eksik eski tabloları 0 sayar', async () => {
    invokeMock.mockImplementation(async (_channel: string, sql: string) => {
      if (sql.includes('DATA_TeminFirma')) return { success: true, data: [{ cnt: 3 }] }
      if (sql.includes('DATA_TeminDosyasi')) return { success: true, data: [{ cnt: 1 }] }
      if (sql.includes('DATA_IhaleFirma')) return { success: false, error: 'no such table: DATA_IhaleFirma' }
      if (sql.includes('faturalar')) return { success: true, data: [{ cnt: 2 }] }
      if (sql.includes('TANIM_FirmaKisi')) return { success: true, data: [{ cnt: 4 }] }
      if (sql.includes('TANIM_FirmaBankaHesabi')) return { success: true, data: [{ cnt: 2 }] }
      if (sql.includes('TANIM_FirmaIletisimNotu')) return { success: true, data: [{ cnt: 5 }] }
      return { success: true, data: [{ cnt: 0 }] }
    })

    const ozet = await getFirmaIliskiOzeti(42)
    expect(ozet).toEqual({
      teminTeklifSayisi: 3,
      kazanilanDosyaSayisi: 1,
      ihaleKayitSayisi: 0,
      faturaSayisi: 2,
      kisiSayisi: 4,
      bankaHesabiSayisi: 2,
      iletisimNotuSayisi: 5
    })
    expect(getFirmaEngelleyiciIliskiSayisi(ozet)).toBe(6)
    expect(describeFirmaEngelleyiciIliskiler(ozet)).toEqual([
      '3 temin dosyası teklif/davet kaydı',
      '1 dosyada kazanan firma kaydı',
      '2 fatura kaydı'
    ])
  })

  it('deleteOrDeactivateFirma(id, false): soft delete (aktif_mi = 0) uygular', async () => {
    invokeMock.mockResolvedValue({ success: true })
    await deleteOrDeactivateFirma(10, false)
    expect(invokeMock).toHaveBeenCalledTimes(1)
    expect(invokeMock).toHaveBeenCalledWith(
      'db:run',
      'UPDATE TANIM_Firma SET aktif_mi = 0 WHERE id = ?',
      [10]
    )
  })

  it('deleteOrDeactivateFirma(id, true): tek atomik IPC (db:hard-delete-firma) çağırır ve engelleyici hatayı iletir', async () => {
    invokeMock.mockResolvedValueOnce({
      success: false,
      code: 'LINKED_RECORDS',
      error: 'Bu firma ilişkili kayıtlara sahip olduğu için kalıcı olarak silinemez (2 fatura kaydı).'
    })

    await expect(deleteOrDeactivateFirma(15, true)).rejects.toThrow(/2 fatura kaydı/)
    expect(invokeMock).toHaveBeenCalledTimes(1)
    expect(invokeMock).toHaveBeenCalledWith('db:hard-delete-firma', 15)
  })

  it('deleteOrDeactivateFirma(id, true): atomik IPC başarılı döndüğünde çözümlenir', async () => {
    invokeMock.mockResolvedValueOnce({ success: true, changes: 1 })

    await deleteOrDeactivateFirma(20, true)
    expect(invokeMock).toHaveBeenCalledTimes(1)
    expect(invokeMock).toHaveBeenCalledWith('db:hard-delete-firma', 20)
  })
})
