// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'

const handlers = new Map<string, (...args: any[]) => any>()

vi.mock('electron', () => ({
  ipcMain: {
    handle: vi.fn((channel: string, fn: (...args: any[]) => any) => {
      handlers.set(channel, fn)
    })
  }
}))

vi.mock('../../ipc/utils/senderGuard', () => ({
  validateIpcSender: vi.fn()
}))

const mockGenerateContent = vi.fn()
const mockTestConnection = vi.fn()

vi.mock('../index', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../index')>()
  return {
    ...actual,
    generateContent: (...args: any[]) => mockGenerateContent(...args),
    testConnection: (...args: any[]) => mockTestConnection(...args)
  }
})

import { redactRowsForExternalAi, sanitizePromptForExternalAi } from '../index'
import { registerAiIpcHandlers } from '../../ipc/ai.ipc'

describe('AI IPC yanıt sözleşmesi ve dış AI veri anonimleştirme', () => {
  beforeEach(() => {
    handlers.clear()
    mockGenerateContent.mockReset()
    mockTestConnection.mockReset()
    registerAiIpcHandlers()
  })

  it('ai:generate generateContent sonucunu çift sarmalamadan doğrudan döndürür', async () => {
    const expected = { success: true, data: 'Anonim analiz tamamlandı.' }
    mockGenerateContent.mockResolvedValueOnce(expected)

    const handler = handlers.get('ai:generate')
    expect(handler).toBeDefined()

    const result = await handler!({} as any, {
      prompt: 'Analiz et',
      enableDatabaseAccess: true
    })

    expect(result).toEqual(expected)
    expect(result.data).toBe('Anonim analiz tamamlandı.')
    expect((result as any).text).toBeUndefined()
  })

  it('ai:generate hata sonucunu doğrudan döndürür', async () => {
    const expected = { success: false, error: 'API anahtarı bulunamadı.' }
    mockGenerateContent.mockResolvedValueOnce(expected)

    const handler = handlers.get('ai:generate')
    const result = await handler!({} as any, { prompt: 'Test' })

    expect(result).toEqual(expected)
  })

  it('redactRowsForExternalAi hassas sütunları ve serbest metindeki kişisel verileri maskeler', () => {
    const rows = [
      {
        id: 42,
        ihale_turu: '22/d',
        toplam_tutar: 150000,
        ad_soyad: 'Ahmet Yılmaz',
        firma_adi: 'ABC Teknoloji Ltd.',
        kurum_adi: 'Örnek İlçe Müdürlüğü',
        tc_kimlik_no: '12345678901',
        iban: 'TR330006100519786457841326',
        not_alani: 'İletişim: 0532 111 22 33, mail: test@kurum.gov.tr',
        sifreli_alan: 'enc:v1:abc123'
      }
    ]

    const [safe] = redactRowsForExternalAi(rows)

    // Analiz için gereken sayısal/kategorik alanlar korunmalı
    expect(safe.id).toBe(42)
    expect(safe.ihale_turu).toBe('22/d')
    expect(safe.toplam_tutar).toBe(150000)

    // Hassas sütunlar maskelenmeli
    expect(safe.ad_soyad).toBe('[GİZLİ VERİ MASKELENDİ]')
    expect(safe.firma_adi).toBe('[GİZLİ VERİ MASKELENDİ]')
    expect(safe.kurum_adi).toBe('[GİZLİ VERİ MASKELENDİ]')
    expect(safe.tc_kimlik_no).toBe('[GİZLİ VERİ MASKELENDİ]')
    expect(safe.iban).toBe('[GİZLİ VERİ MASKELENDİ]')
    expect(safe.sifreli_alan).toBe('[ŞİFRELİ VERİ MASKELENDİ]')

    // Serbest metindeki kişisel veriler redakte edilmeli
    expect(safe.not_alani).not.toContain('0532 111 22 33')
    expect(safe.not_alani).not.toContain('test@kurum.gov.tr')
    expect(safe.not_alani).toContain('[TELEFON_MASKELENDI]')
    expect(safe.not_alani).toContain('[EPOSTA_MASKELENDI]')
  })

  it('sanitizePromptForExternalAi giden kullanıcı mesajındaki hassas verileri maskeler', () => {
    const raw =
      'TC 12345678901, IBAN TR330006100519786457841326, tel 0532 111 22 33, mail kisi@kurum.gov.tr, token enc:v1:secretXYZ'
    const safe = sanitizePromptForExternalAi(raw)

    expect(safe).not.toContain('12345678901')
    expect(safe).not.toContain('TR330006100519786457841326')
    expect(safe).not.toContain('0532 111 22 33')
    expect(safe).not.toContain('kisi@kurum.gov.tr')
    expect(safe).not.toContain('enc:v1:secretXYZ')
    expect(safe).toContain('[KIMLIK_MASKELENDI]')
    expect(safe).toContain('[IBAN_MASKELENDI]')
    expect(safe).toContain('[TELEFON_MASKELENDI]')
    expect(safe).toContain('[EPOSTA_MASKELENDI]')
    expect(safe).toContain('[ŞİFRELİ VERİ MASKELENDİ]')
  })
})
