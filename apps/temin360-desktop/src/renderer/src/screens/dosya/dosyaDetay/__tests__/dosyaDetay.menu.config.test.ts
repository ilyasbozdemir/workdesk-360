import { describe, expect, it } from 'vitest'
import {
  DOSYA_DETAY_TABS,
  getDosyaDetayMenu,
  normalizeAlimTuru
} from '../config/dosyaDetay.menu.config'

describe('dosyaDetay.menu.config (alım türüne göre menü)', () => {
  it('bilinmeyen türü mal alımına düşürür', () => {
    expect(normalizeAlimTuru(undefined)).toBe('mal')
    expect(normalizeAlimTuru('bilinmeyen-tur')).toBe('mal')
  })

  it('yapım işi türünü tanır ve KİK kabul belgelerini ister', () => {
    const vm = getDosyaDetayMenu('yapim_isi')
    expect(vm.alimTuru).toBe('yapim_isi')
    expect(vm.alimTuruLabel).toBe('Yapım İşi / Onarım')
    const kabul = vm.stages.find((s) => s.id === 4)
    expect(kabul?.requiredDocuments).toEqual(
      expect.arrayContaining(['kik048-yapim-gecici-kabul-teklif'])
    )
  })

  it('mal alımında teslim-tesellüm, hizmette kabul tutanağı ister', () => {
    const mal = getDosyaDetayMenu('mal')
    const hizmet = getDosyaDetayMenu('hizmet')
    expect(mal.stages.find((s) => s.id === 4)?.requiredDocuments).toContain('teslim-tesellum')
    expect(hizmet.stages.find((s) => s.id === 4)?.requiredDocuments).toContain(
      'hizmet-isleri-kabul-tutanagi'
    )
    expect(hizmet.stages.find((s) => s.id === 4)?.requiredDocuments).not.toContain(
      'teslim-tesellum'
    )
  })

  it('her tür için 5 aşama ve temel sekmeler döner', () => {
    for (const tur of ['mal', 'hizmet', 'yapim_isi', 'danismanlik']) {
      const vm = getDosyaDetayMenu(tur)
      expect(vm.stages).toHaveLength(5)
      expect(vm.tabs.length).toBe(DOSYA_DETAY_TABS.length)
    }
  })

  it('sekme listesi kaynak ekran eşlemesini korur', () => {
    const vm = getDosyaDetayMenu('mal')
    expect(vm.tabs.find((t) => t.id === 'belgeler')?.source).toBe('ortak')
    expect(vm.tabs.find((t) => t.id === 'yazdirma')?.source).toBe('denetim')
    expect(vm.tabs.find((t) => t.id === 'ozet')?.source).toBe('takip')
  })
})
