import { describe, expect, it } from 'vitest'
import {
  IHTIYAC_LISTESI_TEMPLATE_IDS,
  isIhtiyacListesiHbsSupported,
  resolveHbsSablonId
} from '../utils/hbsTemplateSupport'

describe('hbsTemplateSupport', () => {
  it('yalnızca ihtiyac-listesi ve ihtiyac_listesi kimliklerini destekler', () => {
    expect(IHTIYAC_LISTESI_TEMPLATE_IDS).toEqual(['ihtiyac-listesi', 'ihtiyac_listesi'])
    expect(resolveHbsSablonId('ihtiyac-listesi')).toBe('mektup')
    expect(resolveHbsSablonId('ihtiyac_listesi')).toBe('mektup')
    expect(resolveHbsSablonId('  IHTIYAC-LISTESI  ')).toBe('mektup')
    expect(isIhtiyacListesiHbsSupported('ihtiyac-listesi')).toBe(true)
    expect(isIhtiyacListesiHbsSupported('ihtiyac_listesi')).toBe(true)
  })

  it('diğer tüm şablon kimliklerini reddeder (null döner)', () => {
    const unsupported = [
      'mektup',
      'fiyat-mektup',
      'cetvel',
      'onay',
      'ihtiyac-listesi:fiyat-mektup',
      'ihtiyac-listesi/cetvel',
      'ihtiyac-listesi-onay',
      'harcama-talimati',
      'arastirma-mektubu',
      'birim-fiyat-teklif-cetveli',
      '',
      '   '
    ]
    for (const id of unsupported) {
      expect(resolveHbsSablonId(id)).toBeNull()
      expect(isIhtiyacListesiHbsSupported(id)).toBe(false)
    }
    expect(resolveHbsSablonId(undefined)).toBeNull()
  })
})
