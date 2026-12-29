// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { isSmtpRequiredForPassword, SMTP_REQUIRED_SETTING_KEY } from '../passwordPolicy'

describe('isSmtpRequiredForPassword', () => {
  it('ayar yoksa güvenli varsayılan: SMTP zorunlu', () => {
    expect(isSmtpRequiredForPassword(undefined)).toBe(true)
    expect(isSmtpRequiredForPassword(null)).toBe(true)
    expect(isSmtpRequiredForPassword('')).toBe(true)
  })

  it("yalnızca açıkça 'false' değeri zorunluluğu kaldırır", () => {
    expect(isSmtpRequiredForPassword('false')).toBe(false)
    expect(isSmtpRequiredForPassword(' FALSE ')).toBe(false)
  })

  it("'true' ve diğer değerler zorunluluğu korur", () => {
    expect(isSmtpRequiredForPassword('true')).toBe(true)
    expect(isSmtpRequiredForPassword('0')).toBe(true)
  })

  it('ayar anahtarı sabittir', () => {
    expect(SMTP_REQUIRED_SETTING_KEY).toBe('requireSmtpForPassword')
  })
})
