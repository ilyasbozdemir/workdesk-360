import { describe, it, expect } from 'vitest'
import {
  validateTckn,
  validateTaxNumber,
  normalizeIban,
  sanitizeNumericInput,
  sanitizeTurkishIbanInput,
  validateTurkishIban,
  validateTurkishIbanDetailed,
  formatIban,
  maskIban,
  validateEmail,
  validateSupplierInput,
  tlToKurus,
  kurusToTl,
  deriveBidFlags,
  isSignatureCircularExpiringSoon
} from '../../../src/domain/supplier/firmValidation'

describe('firmValidation domain helpers', () => {
  it('validates TCKN using official 11-digit Turkish algorithm', () => {
    expect(validateTckn('10000000146')).toBe(true)
    expect(validateTckn('10000000147')).toBe(false)
    expect(validateTckn('00000000146')).toBe(false)
    expect(validateTckn('1234567890')).toBe(false)
    expect(validateTckn('')).toBe(false)
  })

  it('validates 10-digit Vergi No', () => {
    expect(validateTaxNumber('1234567890')).toBe(true)
    expect(validateTaxNumber('123456789')).toBe(false)
    expect(validateTaxNumber('12345678901')).toBe(false)
    expect(validateTaxNumber('12345abcde')).toBe(false)
  })

  it('normalizes, formats, masks, and mod-97 validates Turkish IBAN', () => {
    expect(normalizeIban('tr33 0006 1005 1978 6457 8413 26')).toBe('TR330006100519786457841326')
    expect(validateTurkishIban('TR33 0006 1005 1978 6457 8413 26')).toBe(true)
    expect(validateTurkishIban('TR33 0006 1005 1978 6457 8413 27')).toBe(false)
    expect(formatIban('TR330006100519786457841326')).toBe('TR33 0006 1005 1978 6457 8413 26')
    expect(maskIban('TR330006100519786457841326')).toBe('TR33 **** **** **** **** **13 26')
  })

  it('sanitizes numeric-only inputs (TCKN/VKN) and Turkish IBAN inputs by stripping letters', () => {
    expect(sanitizeNumericInput('100a000b00146xyz', 11)).toBe('10000000146')
    expect(sanitizeNumericInput('abc123456789099', 10)).toBe('1234567890')
    expect(sanitizeTurkishIbanInput('tr33 0006 abcd 1005')).toBe('TR3300061005')
    expect(sanitizeTurkishIbanInput('330006100519786457841326')).toBe('TR330006100519786457841326')
  })

  it('returns detailed TR IBAN validation with Mod-97 error reason and bank name', () => {
    const ok = validateTurkishIbanDetailed('TR33 0006 1005 1978 6457 8413 26')
    expect(ok.valid).toBe(true)
    expect(ok.bankCode).toBe('00061')
    expect(ok.accountNumber).toBe('0519786457841326')

    const badChecksum = validateTurkishIbanDetailed('TR33 0006 1005 1978 6457 8413 27')
    expect(badChecksum.valid).toBe(false)
    expect(badChecksum.reason).toContain('Mod-97')

    const shortIban = validateTurkishIbanDetailed('TR330006')
    expect(shortIban.valid).toBe(false)
    expect(shortIban.reason).toContain('8/26')
  })

  it('validates email format', () => {
    expect(validateEmail('satis@firma.com.tr')).toBe(true)
    expect(validateEmail('invalid-email')).toBe(false)
  })

  it('enforces GERCEK vs TUZEL firma input rules', () => {
    expect(
      validateSupplierInput({
        firma_tipi: 'GERCEK',
        unvan: 'Ahmet Yılmaz',
        tc_kimlik_no: '10000000146'
      }).valid
    ).toBe(true)

    expect(
      validateSupplierInput({
        firma_tipi: 'GERCEK',
        unvan: 'Ahmet Yılmaz',
        tc_kimlik_no: ''
      }).valid
    ).toBe(false)

    expect(
      validateSupplierInput({
        firma_tipi: 'TUZEL',
        unvan: 'Örnek A.Ş.',
        vergi_no: '1234567890'
      }).valid
    ).toBe(true)

    expect(
      validateSupplierInput({
        firma_tipi: 'TUZEL',
        unvan: 'Örnek A.Ş.',
        vergi_no: ''
      }).valid
    ).toBe(false)
  })

  it('converts TL <-> kuruş without floating point drift', () => {
    expect(tlToKurus(12345.67)).toBe(1234567)
    expect(tlToKurus(19.99)).toBe(1999)
    expect(kurusToTl(1234567)).toBe(12345.67)
    expect(tlToKurus(null)).toBeNull()
    expect(kurusToTl(null)).toBeNull()
  })

  it('derives teklif flags from single source teklif_durumu', () => {
    expect(deriveBidFlags('Davet Edildi')).toEqual({
      davetEdildi: true,
      teklifVerdi: false,
      kazandi: false
    })
    expect(deriveBidFlags('Teklif Verdi')).toEqual({
      davetEdildi: true,
      teklifVerdi: true,
      kazandi: false
    })
    expect(deriveBidFlags('Kazandı')).toEqual({
      davetEdildi: true,
      teklifVerdi: true,
      kazandi: true
    })
    expect(deriveBidFlags('Elendi')).toEqual({
      davetEdildi: true,
      teklifVerdi: true,
      kazandi: false
    })
  })

  it('detects expiring imza sirküleri within 30 days', () => {
    const ref = new Date(2026, 4, 1) // 2026-05-01
    expect(isSignatureCircularExpiringSoon('2026-05-20', 30, ref).expiringSoon).toBe(true)
    expect(isSignatureCircularExpiringSoon('2026-04-20', 30, ref).expired).toBe(true)
    expect(isSignatureCircularExpiringSoon('2026-08-01', 30, ref).expiringSoon).toBe(false)
  })
})
