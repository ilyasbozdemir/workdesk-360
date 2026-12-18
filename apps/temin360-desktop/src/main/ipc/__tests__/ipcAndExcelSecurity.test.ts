// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { assertAllowedExcelTable, sanitizeExcelCellValue } from '../db/tableExcelHandlers'
import { validateIpcSender } from '../utils/senderGuard'

describe('WP-5: Excel Allowlist, Formül Sanitizasyonu ve IPC Gönderici Doğrulaması', () => {
  it('1. assertAllowedExcelTable: izinli tanımlama tablolarını kabul eder, settings ve SQL enjeksiyonunu reddeder', () => {
    expect(assertAllowedExcelTable('TANIM_Firma')).toBe('TANIM_Firma')
    expect(assertAllowedExcelTable('TANIM_Personel')).toBe('TANIM_Personel')
    expect(assertAllowedExcelTable('TANIM_Kalem')).toBe('TANIM_Kalem')

    expect(() => assertAllowedExcelTable('settings')).toThrow(/yetkisiz|geçersiz/i)
    expect(() => assertAllowedExcelTable('sys_audit_logs')).toThrow(/yetkisiz|geçersiz/i)
    expect(() => assertAllowedExcelTable('TANIM_Firma; DROP TABLE settings; --')).toThrow()
    expect(() => assertAllowedExcelTable('')).toThrow()
  })

  it('2. sanitizeExcelCellValue: formül enjeksiyonu karakterlerini (=, +, -, @) tek tırnakla neutralize eder', () => {
    expect(sanitizeExcelCellValue("=CMD|'/C calc'!A0")).toBe("'=CMD|'/C calc'!A0")
    expect(sanitizeExcelCellValue('+1+1')).toBe("'+1+1")
    expect(sanitizeExcelCellValue('-2+3')).toBe("'-2+3")
    expect(sanitizeExcelCellValue('@SUM(A1:A2)')).toBe("'@SUM(A1:A2)")
    expect(sanitizeExcelCellValue('Normal Firma Ltd. Şti.')).toBe('Normal Firma Ltd. Şti.')
    expect(sanitizeExcelCellValue(12345)).toBe(12345)
  })

  it('3. validateIpcSender: boş URL ve dış kaynakları (fail-closed) reddeder, file:// ve localhost kabul eder', () => {
    expect(() =>
      validateIpcSender(
        { sender: { getURL: () => 'file:///app/index.html' }, senderFrame: { url: 'file:///app/index.html' } } as any,
        'test:channel'
      )
    ).not.toThrow()

    expect(() =>
      validateIpcSender(
        { sender: { getURL: () => 'http://localhost:5173' }, senderFrame: { url: 'http://localhost:5173' } } as any,
        'test:channel'
      )
    ).not.toThrow()

    // Boş URL -> fail-closed
    expect(() =>
      validateIpcSender(
        { sender: { getURL: () => '' }, senderFrame: { url: '' } } as any,
        'test:channel'
      )
    ).toThrow(/Boş gönderici URL/i)

    // Harici URL -> reddedilir
    expect(() =>
      validateIpcSender(
        { sender: { getURL: () => 'https://evil.example/' }, senderFrame: { url: 'https://evil.example/' } } as any,
        'test:channel'
      )
    ).toThrow(/Yetkisiz gönderici URL/i)
  })
})
