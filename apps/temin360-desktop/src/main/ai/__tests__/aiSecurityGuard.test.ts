// @vitest-environment node
import { describe, expect, it, vi, beforeEach } from 'vitest'

const mockGenerateContent = vi.fn()
const mockGetSetting = vi.fn()
const mockDbPrepare = vi.fn()

vi.mock('@google/genai', () => ({
  GoogleGenAI: class {
    models = {
      generateContent: mockGenerateContent
    }
  }
}))

vi.mock('../../utils/settingsHelper', () => ({
  getSetting: (...args: unknown[]) => mockGetSetting(...args)
}))

vi.mock('../../database/workspace', () => ({
  workspaceManager: {
    getDatabaseSchema: () => 'CREATE TABLE DATA_TeminDosyasi (id INTEGER, konu TEXT);',
    getDb: () => ({
      prepare: mockDbPrepare
    })
  }
}))

import {
  generateContent,
  redactRowsForExternalAi,
  validateAiSqlQuery
} from '../index'

describe('WP-1: AI SQL & PII Güvenlik Koruması', () => {
  beforeEach(() => {
    mockGenerateContent.mockReset()
    mockGetSetting.mockReset()
    mockDbPrepare.mockReset()
  })

  it('1. consentAccepted verilmeden harici AI sağlayıcısını çağırmadan reddeder', async () => {
    mockGetSetting.mockReturnValue('')
    const res = await generateContent({ prompt: 'Test prompt' })
    expect(res.success).toBe(false)
    expect(res.error).toMatch(/gizlilik.*onayı/i)
    expect(mockGenerateContent).not.toHaveBeenCalled()
  })

  it('2. enableDatabaseAccess=false iken LLM <SQL> döndürse bile DB sorgusu çalıştırılmaz', async () => {
    mockGetSetting.mockImplementation((key: string) => {
      if (key === 'ai_provider') return 'gemini'
      if (key === 'ai_gemini_api_key') return 'fake-test-key'
      return ''
    })
    mockGenerateContent.mockResolvedValueOnce({
      text: '<SQL>SELECT id, konu FROM DATA_TeminDosyasi LIMIT 5</SQL>'
    })

    const res = await generateContent({
      prompt: 'Normal metin üret',
      enableDatabaseAccess: false,
      consentAccepted: true
    })

    expect(res.success).toBe(true)
    expect(mockDbPrepare).not.toHaveBeenCalled()
    expect(mockGenerateContent).toHaveBeenCalledTimes(1)
  })

  it('3. validateAiSqlQuery: izinli olmayan hassas tabloları (settings, TANIM_Firma, TANIM_Personel, faturalar, sys_audit_logs) reddeder', () => {
    expect(() => validateAiSqlQuery('SELECT id, konu FROM DATA_TeminDosyasi LIMIT 10')).not.toThrow()
    expect(() => validateAiSqlQuery('SELECT * FROM settings')).toThrow()
    expect(() => validateAiSqlQuery('SELECT * FROM TANIM_Firma LIMIT 5')).toThrow()
    expect(() => validateAiSqlQuery('SELECT * FROM TANIM_Personel LIMIT 5')).toThrow()
    expect(() => validateAiSqlQuery('SELECT * FROM faturalar LIMIT 5')).toThrow()
    expect(() => validateAiSqlQuery('SELECT * FROM sys_audit_logs LIMIT 5')).toThrow()
    expect(() => validateAiSqlQuery('SELECT * FROM sqlite_master')).toThrow()
    expect(() =>
      validateAiSqlQuery('SELECT d.id FROM DATA_TeminDosyasi d JOIN TANIM_Firma f ON d.firma_id = f.id')
    ).toThrow()
  })

  it('4. redactRowsForExternalAi: kolon adı + SQL alias atlatmasına karşı değer deseni redaksiyonu uygular', () => {
    const redacted = redactRowsForExternalAi([
      {
        konu: 'Kırtasiye alımı',
        unvan: 'Örnek Ticaret Ltd.',
        yaklasik_maliyet: 125000,
        // SQL alias atlatma denemesi (kolon adı masum: x, y, z, w)
        x: '12345678901',
        y: 'TR33 0006 1005 1978 6457 8413 26',
        z: 'yetkili@kurum.gov.tr',
        w: '0532 111 22 33'
      }
    ])

    expect(redacted[0].konu).toBe('Kırtasiye alımı')
    expect(redacted[0].unvan).toBe('[GİZLİ VERİ MASKELENDİ]')
    expect(redacted[0].yaklasik_maliyet).toBe('[GİZLİ VERİ MASKELENDİ]')
    expect(redacted[0].x).toBe('[KIMLIK MASKELENDİ]')
    expect(redacted[0].y).toBe('[IBAN MASKELENDİ]')
    expect(redacted[0].z).toBe('[EPOSTA MASKELENDİ]')
    expect(redacted[0].w).toBe('[TELEFON MASKELENDİ]')
  })
})
