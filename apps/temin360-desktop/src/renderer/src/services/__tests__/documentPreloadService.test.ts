import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { InstitutionalHeaderProvider } from '@temin360/document-templates'
import { emitAppEvent } from '../../utils/appEvents'
import { documentPreloadService } from '../documentPreloadService'

describe('documentPreloadService (Stage 1: cache isolation, header cache & lifecycle)', () => {
  beforeEach(() => {
    documentPreloadService.destroy()
    documentPreloadService.init()
    documentPreloadService.invalidateCache(undefined, false)
    vi.restoreAllMocks()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('dosya bazlı olayda yalnızca ilgili dosyanın cache kaydını siler ve InstitutionalHeaderProvider.clearCache() çağırmaz', () => {
    const clearHeaderSpy = vi.spyOn(InstitutionalHeaderProvider, 'clearCache')

    documentPreloadService.updateCachedResolvedData('ihtiyac-listesi', 10, { konu: 'Dosya 10' })
    documentPreloadService.updateCachedResolvedData('ihtiyac-listesi', 20, { konu: 'Dosya 20' })

    emitAppEvent('items:changed', { dosyaId: 10 })

    expect(documentPreloadService.getCachedDocument('ihtiyac-listesi', 10)).toBeNull()
    expect(documentPreloadService.getCachedDocument('ihtiyac-listesi', 20)).not.toBeNull()
    expect(clearHeaderSpy).not.toHaveBeenCalled()
  })

  it('kurum/global olaylarda (settings:changed) tüm cache ve InstitutionalHeaderProvider temizlenir', () => {
    const clearHeaderSpy = vi.spyOn(InstitutionalHeaderProvider, 'clearCache')

    documentPreloadService.updateCachedResolvedData('ihtiyac-listesi', 10, { konu: 'Dosya 10' })
    documentPreloadService.updateCachedResolvedData('luzum-muzekkeresi', 20, { konu: 'Dosya 20' })

    emitAppEvent('settings:changed')

    expect(documentPreloadService.getCachedDocument('ihtiyac-listesi', 10)).toBeNull()
    expect(documentPreloadService.getCachedDocument('luzum-muzekkeresi', 20)).toBeNull()
    expect(clearHeaderSpy).toHaveBeenCalledTimes(1)
  })

  it('destroy() abonelikleri sonlandırır ve tekrar init() çift abonelik oluşturmaz', () => {
    const invalidateSpy = vi.spyOn(documentPreloadService, 'invalidateCache')

    // destroy() sonrası event artık invalidateCache tetiklememeli
    documentPreloadService.destroy()
    emitAppEvent('items:changed', { dosyaId: 10 })
    expect(invalidateSpy).not.toHaveBeenCalled()

    // Birden fazla init() çağrısı çift abonelik üretmemeli
    documentPreloadService.init()
    documentPreloadService.init()
    emitAppEvent('items:changed', { dosyaId: 10 })
    expect(invalidateSpy).toHaveBeenCalledTimes(1)
    expect(invalidateSpy).toHaveBeenCalledWith(10, false)
  })
})
