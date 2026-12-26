import { describe, expect, it } from 'vitest'
import type { DocumentPreviewTab } from '../../../../store/globalDocumentPreviewStore'
import {
  PREVIEW_VERSION_OPTIONS,
  resolveHostActiveTab,
  resolveHostEffectiveSource,
  shouldHideBalloonHost
} from '../index.utils'

function createTab(overrides: Partial<DocumentPreviewTab> = {}): DocumentPreviewTab {
  return {
    tabId: 'tab-1',
    documentId: 'ihtiyac-listesi',
    dosyaId: 10,
    ...overrides
  }
}

describe('GlobalDocumentPreviewHost index.utils', () => {
  it('PREVIEW_VERSION_OPTIONS beş önizleme sürümünü içerir', () => {
    expect(PREVIEW_VERSION_OPTIONS.map((o) => o.version)).toEqual([
      'v3',
      'v4',
      'v3-sandbox',
      'v4-sandbox',
      'v5-sandbox'
    ])
  })

  it('shouldHideBalloonHost yalnızca balloon modunda ve görünür sekme yokken true döner', () => {
    expect(shouldHideBalloonHost('balloon', false, 1, true)).toBe(true)
    expect(shouldHideBalloonHost('balloon', true, 0, true)).toBe(true)
    expect(shouldHideBalloonHost('balloon', true, 1, false)).toBe(true)
    expect(shouldHideBalloonHost('balloon', true, 1, true)).toBe(false)
    expect(shouldHideBalloonHost('inline', false, 0, false)).toBe(false)
  })

  it('resolveHostActiveTab activeTabId, urlDocId ve ilk sekme sırasıyla çözer', () => {
    const t1 = createTab({ tabId: 't1', documentId: 'ihtiyac-listesi' })
    const t2 = createTab({ tabId: 't2', documentId: 'harcama-talimati' })
    expect(resolveHostActiveTab([t1, t2], 't2', 'ihtiyac-listesi')).toBe(t2)
    expect(resolveHostActiveTab([t1, t2], 'missing', 'harcama-talimati')).toBe(t2)
    expect(resolveHostActiveTab([t1, t2], null, 'unknown')).toBe(t1)
    expect(resolveHostActiveTab([], null, null)).toBeNull()
  })

  it('resolveHostEffectiveSource sekmeden doğru kaynağı türetir', () => {
    expect(resolveHostEffectiveSource(null)).toBeUndefined()
    expect(
      resolveHostEffectiveSource(createTab({ source: { kind: 'dosya', dosyaId: 5 }, raporId: 9 }))
    ).toEqual({ kind: 'dosya', dosyaId: 5 })
    expect(resolveHostEffectiveSource(createTab({ raporId: 9, dosyaId: 5 }))).toEqual({
      kind: 'ihtiyacRaporu',
      raporId: 9
    })
    expect(resolveHostEffectiveSource(createTab({ dosyaId: 12 }))).toEqual({
      kind: 'dosya',
      dosyaId: 12
    })
    expect(resolveHostEffectiveSource(createTab({ dosyaId: null }))).toBeUndefined()
  })
})
