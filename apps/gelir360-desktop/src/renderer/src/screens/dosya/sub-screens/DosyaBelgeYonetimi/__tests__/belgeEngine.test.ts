import { describe, expect, it } from 'vitest'
import {
  actionableDocs,
  applyPatch,
  chronologyIssues,
  DATA_META,
  downstream,
  evaluateAll,
  levelInfo,
  totalXp,
  unlockedAchievements,
  validateConfig,
  xpOf
} from '../belgeEngine'
import { INITIAL_CTX, INITIAL_SNAPSHOTS } from '../dosyaBelgeAdapter'

describe('DosyaBelgeYonetimi Gated Workflow Engine (belgeSurec.json)', () => {
  it('validates belgeSurec.json configuration without errors or dependency cycles', () => {
    expect(validateConfig()).toEqual([])
    expect(Object.keys(DATA_META).length).toBeGreaterThan(0)
  })

  it('starts with İhtiyaç Listesi locked on empty INITIAL_CTX, unlocks after items+unit patch, and awards XP & achievements on save', () => {
    const initialEvals = evaluateAll(INITIAL_CTX, INITIAL_SNAPSHOTS)
    const initialHero = actionableDocs(initialEvals)[0]

    expect(initialHero).toBeDefined()
    expect(initialHero.node.key).toBe('ihtiyac-listesi')
    expect(initialHero.status).toBe('locked')
    expect(initialHero.hardMissing.map((m) => m.need)).toEqual([
      { kind: 'data', id: 'items', sev: 'hard' }
    ])

    const patched = applyPatch(INITIAL_CTX, {
      kalemSayisi: 3,
      harcamaBirimi: 'Fen İşleri Müdürlüğü'
    })
    const readyEvals = evaluateAll(patched, INITIAL_SNAPSHOTS)
    const readyHero = actionableDocs(readyEvals)[0]

    expect(readyHero.node.key).toBe('ihtiyac-listesi')
    expect(readyHero.status).toBe('available')
    expect(readyHero.hardMissing).toHaveLength(0)
    expect(readyHero.softMissing).toHaveLength(0)

    const afterSaveSnaps = {
      'ihtiyac-listesi': {
        belgeKey: 'ihtiyac-listesi',
        version: 1,
        savedAt: '2026-12-05'
      }
    }
    const postEvals = evaluateAll(patched, afterSaveSnaps)
    const xp = totalXp(postEvals)
    expect(xp).toBe(xpOf('ihtiyac-listesi'))
    expect(xp).toBeGreaterThan(0)
    expect(levelInfo(xp).level).toBe(1)
    expect(unlockedAchievements(postEvals).some((a) => a.id === 'first_doc')).toBe(true)

    const nextHero = actionableDocs(postEvals)[0]
    expect(nextHero.node.key).not.toBe('ihtiyac-listesi')
  })

  it('marks Teslim Tesellüm as forbidden and removes TİF from flow in Hizmet and Yapim types', () => {
    for (const alimTuru of ['Hizmet', 'Yapim'] as const) {
      const evals = evaluateAll({ ...INITIAL_CTX, alimTuru }, INITIAL_SNAPSHOTS)
      const teslim = evals.find((e) => e.node.key === 'teslim-tesellum')
      const tif = evals.find((e) => e.node.key === 'tif')

      expect(teslim).toBeDefined()
      expect(teslim?.status).toBe('forbidden')
      expect(tif).toBeUndefined()
    }
  })

  it('keeps Onay Belgesi and Yaklaşık Maliyet free in order and tracks downstream & chronology', () => {
    const evals = evaluateAll(
      { ...INITIAL_CTX, kalemSayisi: 2, harcamaBirimi: 'Destek', fiyatlarGirildi: true },
      INITIAL_SNAPSHOTS
    )
    const onay = evals.find((e) => e.node.key === 'onay-belgesi')
    const ym = evals.find((e) => e.node.key === 'yaklasik-maliyet')

    expect(onay?.status).toBe('warning')
    expect(ym?.status).toBe('warning')
    expect(downstream('onay-belgesi', 'Mal').length).toBeGreaterThan(0)

    const issues = chronologyIssues({
      'onay-belgesi': { belgeKey: 'onay-belgesi', version: 1, savedAt: '2026-12-10' },
      'pfa-tutanagi': { belgeKey: 'pfa-tutanagi', version: 1, savedAt: '2026-12-08' }
    })
    expect(issues).toEqual([{ earlier: 'onay-belgesi', later: 'pfa-tutanagi' }])
  })
})
