import { beforeEach, describe, expect, it } from 'vitest'
import {
  DEFAULT_SIDEBAR_PERCENT,
  MAX_SIDEBAR_PERCENT,
  MIN_SIDEBAR_PERCENT,
  SIDEBAR_PERCENT_STORAGE_KEY,
  clampSidebarPercent,
  loadStoredSidebarPercent,
  resolveKurumIciValue,
  resolveShellContainerClassName,
  saveStoredSidebarPercent
} from '../index.utils'

describe('DocumentPreviewModalV3Sandbox index.utils', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('clampSidebarPercent değeri [20, 60] aralığına yuvarlayarak sınırlar', () => {
    expect(clampSidebarPercent(5)).toBe(MIN_SIDEBAR_PERCENT)
    expect(clampSidebarPercent(37.6)).toBe(38)
    expect(clampSidebarPercent(95)).toBe(MAX_SIDEBAR_PERCENT)
  })

  it('loadStoredSidebarPercent geçerli, eksik, aralık dışı ve geçersiz değerleri doğru yönetir', () => {
    expect(loadStoredSidebarPercent()).toBe(DEFAULT_SIDEBAR_PERCENT)

    localStorage.setItem(SIDEBAR_PERCENT_STORAGE_KEY, '42')
    expect(loadStoredSidebarPercent()).toBe(42)

    localStorage.setItem(SIDEBAR_PERCENT_STORAGE_KEY, '10')
    expect(loadStoredSidebarPercent()).toBe(DEFAULT_SIDEBAR_PERCENT)

    localStorage.setItem(SIDEBAR_PERCENT_STORAGE_KEY, '90')
    expect(loadStoredSidebarPercent()).toBe(DEFAULT_SIDEBAR_PERCENT)

    localStorage.setItem(SIDEBAR_PERCENT_STORAGE_KEY, 'not-a-number')
    expect(loadStoredSidebarPercent()).toBe(DEFAULT_SIDEBAR_PERCENT)
  })

  it('saveStoredSidebarPercent değeri sıkıştırıp localStorage içine yazar', () => {
    saveStoredSidebarPercent(44.4)
    expect(localStorage.getItem(SIDEBAR_PERCENT_STORAGE_KEY)).toBe('44')

    saveStoredSidebarPercent(100)
    expect(localStorage.getItem(SIDEBAR_PERCENT_STORAGE_KEY)).toBe(String(MAX_SIDEBAR_PERCENT))
  })

  it('resolveShellContainerClassName fullscreen, modal ve inline modları için doğru sınıfları döner', () => {
    expect(resolveShellContainerClassName(true, false)).toContain('fixed inset-0 z-[200]')
    expect(resolveShellContainerClassName(true, true)).toContain('fixed inset-0 z-[200]')
    expect(resolveShellContainerClassName(false, true)).toContain('max-w-[95vw] h-[95vh]')
    expect(resolveShellContainerClassName(false, false)).toContain('absolute inset-0 z-40')
  })

  it('resolveKurumIciValue yalnızca false iken false döner', () => {
    expect(resolveKurumIciValue({ kurumIci: false })).toBe(false)
    expect(resolveKurumIciValue({ kurumIci: true })).toBe(true)
    expect(resolveKurumIciValue({})).toBe(true)
    expect(resolveKurumIciValue(null)).toBe(true)
    expect(resolveKurumIciValue(undefined)).toBe(true)
  })
})
