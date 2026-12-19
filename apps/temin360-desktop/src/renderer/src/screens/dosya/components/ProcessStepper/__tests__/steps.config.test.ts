import { describe, expect, it } from 'vitest'
import { APP_ROUTES } from '../../../../../constants/routeConstants'
import {
  STEPS,
  MAL_ALIMI_STEPS,
  findCurrentStepIndex,
  getStepsForAlimTuru,
  isMalAlimiThreeStep
} from '../steps.config'

describe('ProcessStepper steps.config (Mal Alımı 3-adım)', () => {
  it('Mal Alımı için 3 adım döner ve 3. adım birleşik şablonları içerir', () => {
    expect(isMalAlimiThreeStep('mal')).toBe(true)
    expect(isMalAlimiThreeStep('Mal Alımı')).toBe(true)

    const steps = getStepsForAlimTuru('mal')
    expect(steps).toHaveLength(3)
    expect(steps).toEqual(MAL_ALIMI_STEPS)
    expect(steps[2].label).toBe('Yüklenici, Kabul & Ödeme İşlemleri')
    expect(steps[2].route).toBe(APP_ROUTES.SIPARIS_VE_SOZLESME)
    expect(steps[2].docTemplates).toContain('kabul-edilen-teklif')
    expect(steps[2].docTemplates).toContain('muayene-kabul-tutanagi')
  })

  it('Hizmet ve Yapım İşleri için mevcut 4 adımlı yapıyı korur', () => {
    expect(isMalAlimiThreeStep('hizmet')).toBe(false)
    expect(isMalAlimiThreeStep('Hizmet Alımı')).toBe(false)
    expect(isMalAlimiThreeStep('yapim')).toBe(false)
    expect(isMalAlimiThreeStep('Yapım İşleri')).toBe(false)

    expect(getStepsForAlimTuru('hizmet')).toEqual(STEPS)
    expect(getStepsForAlimTuru('yapim')).toEqual(STEPS)
    expect(getStepsForAlimTuru('hizmet')).toHaveLength(4)
  })

  it('/dosya/kabul-ve-odeme route indexini Mal Alımında 3. adıma, diğerlerinde 4. adıma eşler', () => {
    expect(findCurrentStepIndex(APP_ROUTES.KABUL_VE_ODEME, MAL_ALIMI_STEPS)).toBe(2)
    expect(findCurrentStepIndex(APP_ROUTES.KABUL_VE_ODEME, STEPS)).toBe(3)
    expect(findCurrentStepIndex(APP_ROUTES.SIPARIS_VE_SOZLESME, MAL_ALIMI_STEPS)).toBe(2)
  })
})
