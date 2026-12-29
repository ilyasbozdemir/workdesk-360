// @vitest-environment jsdom
import { describe, expect, it, beforeEach } from 'vitest'
import { filterAraclarTools, getAraclarTabFromUrl, TOOLS } from '../index.utils'

describe('araclar index.utils', () => {
  beforeEach(() => {
    window.location.hash = ''
    window.history.replaceState({}, '', '/')
  })

  it('returns all tools when search query is empty or whitespace', () => {
    expect(filterAraclarTools('')).toHaveLength(TOOLS.length)
    expect(filterAraclarTools('   ')).toHaveLength(TOOLS.length)
  })

  it('filters tools using Turkish locale case-folding', () => {
    const fiyatResults = filterAraclarTools('FİYAT')
    expect(fiyatResults.some((t) => t.id === 'fiyatFarki')).toBe(true)

    const birimResults = filterAraclarTools('ölçü birimi')
    expect(birimResults.some((t) => t.id === 'birim')).toBe(true)

    const vergiResults = filterAraclarTools('tevkifat')
    expect(vergiResults.some((t) => t.id === 'vergi')).toBe(true)
  })

  it('returns empty array when no tool matches search query', () => {
    expect(filterAraclarTools('bulunamayan-arac-xyz')).toEqual([])
  })

  it('reads tab from hash query string', () => {
    window.location.hash = '#/araclar?tab=butce'
    expect(getAraclarTabFromUrl()).toBe('butce')
  })

  it('reads tab from window.location.search when hash has no tab', () => {
    window.history.replaceState({}, '', '/?tab=usul')
    expect(getAraclarTabFromUrl()).toBe('usul')
  })

  it('falls back to hesap for invalid tab values', () => {
    window.location.hash = '#/araclar?tab=gecersiz'
    expect(getAraclarTabFromUrl()).toBe('hesap')
  })
})
