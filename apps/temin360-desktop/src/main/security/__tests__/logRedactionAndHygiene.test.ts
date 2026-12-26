// @vitest-environment node
import fs from 'fs'
import os from 'os'
import path from 'path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { cleanupOrphanedTempDirs, redactSensitiveText } from '../logRedaction'

describe('WP-6: Log Redaksiyonu ve Sahipsiz Geçici Dizin Temizliği', () => {
  let tmpRoot: string

  beforeEach(() => {
    tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'temin360-hygiene-test-'))
  })

  afterEach(() => {
    fs.rmSync(tmpRoot, { recursive: true, force: true })
  })

  it('1. redactSensitiveText: TCKN, IBAN, e-posta, telefon, Bearer token ve parola değerlerini maskeler', () => {
    const raw =
      'Authorization: Bearer eyJhbGciOiJIUzI1NiJ9.secret smtpPass=MySmtp123 TCKN=12345678901 IBAN=TR330006100519786457841326 mail=yetkili@kurum.gov.tr tel=0532 111 22 33'
    const safe = redactSensitiveText(raw)

    expect(safe).not.toContain('eyJhbGciOiJIUzI1NiJ9.secret')
    expect(safe).not.toContain('MySmtp123')
    expect(safe).not.toContain('12345678901')
    expect(safe).not.toContain('TR330006100519786457841326')
    expect(safe).not.toContain('yetkili@kurum.gov.tr')
    expect(safe).not.toContain('0532 111 22 33')
    expect(safe).toContain('Bearer [TOKEN_MASKELENDI]')
    expect(safe).toContain('[SIR_MASKELENDI]')
    expect(safe).toContain('[IBAN_MASKELENDI]')
    expect(safe).toContain('[EPOSTA_MASKELENDI]')
    expect(safe).toContain('[TELEFON_MASKELENDI]')
    expect(safe).toContain('[KIMLIK_MASKELENDI]')
  })

  it('2. cleanupOrphanedTempDirs: ölü PID dizinlerini temizler, canlı process.pid dizinine dokunmaz', () => {
    const deadDir = path.join(tmpRoot, '999999_1700000000000_abc')
    const aliveDir = path.join(tmpRoot, `${process.pid}_1700000000000_xyz`)
    fs.mkdirSync(deadDir, { recursive: true })
    fs.mkdirSync(aliveDir, { recursive: true })
    fs.writeFileSync(path.join(deadDir, 'database.sqlite'), 'dummy')
    fs.writeFileSync(path.join(aliveDir, 'database.sqlite'), 'dummy')

    const removed = cleanupOrphanedTempDirs(tmpRoot, process.pid)
    expect(removed).toBe(1)
    expect(fs.existsSync(deadDir)).toBe(false)
    expect(fs.existsSync(aliveDir)).toBe(true)
  })
})
