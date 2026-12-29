import { describe, it, expect } from 'vitest'
import {
  DEFAULT_MONTHLY_CLOSING_RULE_SETTINGS,
  getMonthlyClosingDeadline,
  getCurrentMonthlyClosingInfo,
  isFileFromPriorPeriod,
  normalizeExtraHolidays,
  parseMonthlyClosingRuleSettings
} from '../monthlyClosingRule'

describe('monthlyClosingRule', () => {
  it('ayın 10\'u hafta içine denk gelirse aynı günü döndürür', () => {
    // 2026-12-10 Perşembe
    const res = getMonthlyClosingDeadline(2026, 11)
    expect(res.rawTenthIso).toBe('2026-12-10')
    expect(res.deadlineIso).toBe('2026-12-10')
    expect(res.deadlineTr).toBe('10.12.2026')
    expect(res.wasShifted).toBe(false)
    expect(res.shiftReason).toBeNull()
  })

  it('ayın 10\'u Cumartesiye denk gelirse takip eden Pazartesiye kaydırır', () => {
    // 2026-10-10 Cumartesi -> 2026-10-12 Pazartesi
    const res = getMonthlyClosingDeadline(2026, 9)
    expect(res.rawTenthIso).toBe('2026-10-10')
    expect(res.deadlineIso).toBe('2026-10-12')
    expect(res.deadlineTr).toBe('12.10.2026')
    expect(res.wasShifted).toBe(true)
    expect(res.shiftReason).toBe('Cumartesi')
  })

  it('ayın 10\'u Pazara denk gelirse takip eden Pazartesiye kaydırır', () => {
    // 2026-05-10 Pazar -> 2026-05-11 Pazartesi
    const res = getMonthlyClosingDeadline(2026, 4)
    expect(res.rawTenthIso).toBe('2026-05-10')
    expect(res.deadlineIso).toBe('2026-05-11')
    expect(res.deadlineTr).toBe('11.05.2026')
    expect(res.wasShifted).toBe(true)
    expect(res.shiftReason).toBe('Pazar')
  })

  it('önceki dönem kontrolünü ve kalan gün hesabını doğru yapar', () => {
    const info = getCurrentMonthlyClosingInfo('2026-10-08')
    expect(info.periodKey).toBe('2026-09')
    expect(info.periodLabel).toBe('Eylül 2026')
    expect(info.deadlineIso).toBe('2026-10-12') // 10 Ekim 2026 Cumartesi -> 12 Ekim Pazartesi
    expect(info.daysRemaining).toBe(4)
    expect(info.isOverdue).toBe(false)
    expect(info.isApproaching).toBe(true)

    const overdue = getCurrentMonthlyClosingInfo('2026-10-15')
    expect(overdue.daysRemaining).toBe(-3)
    expect(overdue.isOverdue).toBe(true)
  })

  it('önceki aya ait dosyaları doğru ayırt eder', () => {
    expect(isFileFromPriorPeriod('2026-11-30', '2026-12-05')).toBe(true)
    expect(isFileFromPriorPeriod('2026-12-01', '2026-12-05')).toBe(false)
    expect(isFileFromPriorPeriod('2026-12-04', '2026-12-05')).toBe(false)
  })

  it('özel gün, tatil kaydırma kapalı ve ek resmi tatil ayarlarını uygular', () => {
    // Kaydırma kapalı: 2026-10-10 Cumartesi olarak kalır
    const noShift = getMonthlyClosingDeadline(2026, 9, {
      deadlineDay: 10,
      shiftOnHoliday: false
    })
    expect(noShift.deadlineIso).toBe('2026-10-10')
    expect(noShift.wasShifted).toBe(false)

    // Özel gün 15 (2026-11-15 Pazar -> 2026-11-16 Pazartesi)
    const customDay = getCurrentMonthlyClosingInfo('2026-11-12', {
      deadlineDay: 15,
      shiftOnHoliday: true,
      approachingDays: 5
    })
    expect(customDay.deadlineIso).toBe('2026-11-16')
    expect(customDay.wasShifted).toBe(true)
    expect(customDay.ruleShortLabel).toContain('Her ayın 15. günü')
    expect(customDay.isApproaching).toBe(true)

    // Ek resmi tatil (2026-12-10 Perşembe tatil -> 2026-12-11 Cuma)
    const extraHoliday = getMonthlyClosingDeadline(2026, 11, {
      deadlineDay: 10,
      shiftOnHoliday: true,
      extraHolidays: ['2026-12-10']
    })
    expect(extraHoliday.deadlineIso).toBe('2026-12-11')
    expect(extraHoliday.wasShifted).toBe(true)
    expect(extraHoliday.shiftReason).toBe('Resmi tatil')
  })

  it('ayar JSON değerini güvenli şekilde ayrıştırır ve sınırlandırır', () => {
    expect(parseMonthlyClosingRuleSettings(null)).toEqual(DEFAULT_MONTHLY_CLOSING_RULE_SETTINGS)
    expect(parseMonthlyClosingRuleSettings('{bad-json')).toEqual(
      DEFAULT_MONTHLY_CLOSING_RULE_SETTINGS
    )

    const parsed = parseMonthlyClosingRuleSettings(
      JSON.stringify({
        enabled: false,
        deadlineDay: 45,
        shiftOnHoliday: false,
        approachingDays: -3,
        extraHolidays: ['2026-03-20', 'invalid', '2026-03-20', '2026-05-27']
      })
    )
    expect(parsed).toEqual({
      enabled: false,
      deadlineDay: 28,
      shiftOnHoliday: false,
      approachingDays: 0,
      extraHolidays: ['2026-03-20', '2026-05-27']
    })

    expect(normalizeExtraHolidays('2026-05-27, gecersiz\n2026-03-20; 2026-05-27')).toEqual([
      '2026-03-20',
      '2026-05-27'
    ])
  })
})
