import { describe, it, expect, beforeEach, vi } from 'vitest'
import {
  PrinterPreferenceService,
  DEFAULT_LOCAL_PRINTER_SETTINGS
} from '../PrinterPreferenceService'
import { OutputProfileService, BUILT_IN_OUTPUT_PROFILES } from '../OutputProfileService'
import { DocumentPackageService, DEFAULT_PACKAGE_ITEM } from '../DocumentPackageService'

function createStorageMock(): Storage {
  const store = new Map<string, string>()
  return {
    get length() {
      return store.size
    },
    clear: () => store.clear(),
    getItem: (key: string) => (store.has(key) ? store.get(key)! : null),
    key: (index: number) => Array.from(store.keys())[index] ?? null,
    removeItem: (key: string) => {
      store.delete(key)
    },
    setItem: (key: string, value: string) => {
      store.set(key, String(value))
    }
  }
}

describe('PrinterPreferenceService', () => {
  let service: PrinterPreferenceService

  beforeEach(() => {
    vi.stubGlobal('localStorage', createStorageMock())
    vi.stubGlobal('window', {
      dispatchEvent: vi.fn(),
      electron: undefined
    })
    service = new PrinterPreferenceService()
  })

  it('merges preferences with precedence: oneTime > package > docType > global', () => {
    service.saveGlobalDefault({
      deviceName: 'HP-OfficeJet',
      color: false,
      orientation: 'portrait',
      pageSize: 'A4',
      copies: 1
    })

    service.saveDocTypeDefault('yaklasik-maliyet-cetveli', {
      orientation: 'landscape',
      pageSize: 'A3',
      copies: 2
    })

    service.savePackageDocDefault('paket-1', 'yaklasik-maliyet-cetveli', {
      pageSize: 'A4',
      color: true
    })

    const resolvedFromPkg = service.resolveEffectiveSettings(
      'yaklasik-maliyet-cetveli',
      'paket-1'
    )
    expect(resolvedFromPkg.deviceName).toBe('HP-OfficeJet')
    expect(resolvedFromPkg.orientation).toBe('landscape') // from docType
    expect(resolvedFromPkg.pageSize).toBe('A4') // package overrides docType
    expect(resolvedFromPkg.color).toBe(true) // package overrides global
    expect(resolvedFromPkg.copies).toBe(2) // from docType

    const resolvedOneTime = service.resolveEffectiveSettings(
      'yaklasik-maliyet-cetveli',
      'paket-1',
      { copies: 5, color: false }
    )
    expect(resolvedOneTime.copies).toBe(5)
    expect(resolvedOneTime.color).toBe(false)
  })

  it('dispatches print job to IPC and records spooler_submitted or failed state', async () => {
    const invokeMock = vi.fn().mockResolvedValue({ success: true })
    vi.stubGlobal('window', {
      dispatchEvent: vi.fn(),
      electron: { ipcRenderer: { invoke: invokeMock } }
    })

    const okJob = await service.dispatchPrintJob({
      html: '<html><body>Test</body></html>',
      dosyaId: 42,
      templateCode: 'fiyat-arastirma-mektubu',
      belgeAdi: 'Fiyat Araştırma Mektubu',
      alici: 'Örnek Firma Ltd.',
      settings: { ...DEFAULT_LOCAL_PRINTER_SETTINGS, deviceName: 'Canon-LBP', copies: 3 }
    })

    expect(invokeMock).toHaveBeenCalledWith(
      'belge:print-html',
      expect.objectContaining({
        options: expect.objectContaining({
          deviceName: 'Canon-LBP',
          copies: 3
        })
      })
    )
    expect(okJob.durum).toBe('spooler_submitted')
    expect(service.getJobHistory()[0].durum).toBe('spooler_submitted')

    invokeMock.mockResolvedValueOnce({ success: false, error: 'Spooler offline' })
    const failedJob = await service.dispatchPrintJob({
      html: '<html></html>',
      dosyaId: 42,
      templateCode: 'fiyat-arastirma-mektubu',
      belgeAdi: 'Fiyat Araştırma Mektubu',
      alici: 'Örnek Firma Ltd.',
      settings: { ...DEFAULT_LOCAL_PRINTER_SETTINGS, deviceName: 'Canon-LBP', copies: 1 }
    })

    expect(failedJob.durum).toBe('failed')
    expect(failedJob.hataAciklamasi).toBe('Spooler offline')
  })

  it('picks primary, secondary fallback, or OS default printer based on environment', () => {
    const printers = [
      { name: 'Canon-Yedek', displayName: 'Canon Yedek', isDefault: false },
      { name: 'Epson-OS', displayName: 'Epson OS', isDefault: true }
    ]

    // 1. tercih ortamda yoksa 2. tercihe düşer
    expect(
      service.pickAvailablePrinter(printers, {
        deviceName: 'HP-Olmayan',
        fallbackDeviceName: 'Canon-Yedek'
      })
    ).toEqual({ deviceName: 'Canon-Yedek', usedFallback: 'secondary' })

    // 1. tercih de 2. tercih de yoksa OS varsayılanına düşer
    expect(
      service.pickAvailablePrinter(printers, {
        deviceName: 'HP-Olmayan',
        fallbackDeviceName: 'Brother-Olmayan'
      })
    ).toEqual({ deviceName: 'Epson-OS', usedFallback: 'default' })

    // 1. tercih ortamda varsa doğrudan 1. tercih seçilir
    expect(
      service.pickAvailablePrinter(
        [{ name: 'HP-Ana', displayName: 'HP Ana', isDefault: false }, ...printers],
        {
          deviceName: 'HP-Ana',
          fallbackDeviceName: 'Canon-Yedek'
        }
      )
    ).toEqual({ deviceName: 'HP-Ana', usedFallback: 'primary' })
  })
})

describe('OutputProfileService', () => {
  it('hides external footer when kurumIci profile is applied while keeping logos when configured', () => {
    const service = new OutputProfileService()
    const kurumIci = BUILT_IN_OUTPUT_PROFILES.find((p) => p.id === 'kurum-ici')!
    const appliedIci = service.applyOutputProfileToDocumentData({ title: 'Belge' }, kurumIci)

    expect(appliedIci.kurumIci).toBe(true)
    expect(appliedIci.hideFooter).toBe(true)
    expect(appliedIci.hideLogos).toBe(false)
    expect(appliedIci.antetBirimGosterilsin).toBe(true)

    const kurumDisi = BUILT_IN_OUTPUT_PROFILES.find((p) => p.id === 'kurum-disi')!
    const appliedDisi = service.applyOutputProfileToDocumentData({ title: 'Belge' }, kurumDisi)

    expect(appliedDisi.kurumIci).toBe(false)
    expect(appliedDisi.hideFooter).toBe(false)
    expect(appliedDisi.outputProfileId).toBe('kurum-disi')
  })
})

describe('DocumentPackageService', () => {
  let service: DocumentPackageService

  beforeEach(() => {
    vi.stubGlobal('localStorage', createStorageMock())
    vi.stubGlobal('window', {
      dispatchEvent: vi.fn()
    })
    vi.stubGlobal('CustomEvent', class CustomEventMock {
      type: string
      constructor(type: string) {
        this.type = type
      }
    })
    service = new DocumentPackageService()
  })

  it('computes dynamic per_firm document count independently from printCopies', () => {
    const config = {
      ...DEFAULT_PACKAGE_ITEM,
      templateCode: 'fiyat-arastirma-mektubu',
      included: true,
      docQuantityMode: 'per_firm' as const,
      docQuantity: 1,
      printCopies: 2
    }

    expect(service.computeEffectiveDocumentCount(config, 5)).toBe(5)
    expect(service.computeEffectiveDocumentCount({ ...config, included: false }, 5)).toBe(0)
  })

  it('syncs v2 package saves back to dta_document_presets v1 for backward compatibility', () => {
    service.savePackage({
      id: 'custom-pkg',
      name: 'Özel Paket',
      starredDocs: ['luzum-muzekkeresi'],
      items: {
        'luzum-muzekkeresi': {
          ...DEFAULT_PACKAGE_ITEM,
          templateCode: 'luzum-muzekkeresi',
          included: true
        },
        'fiyat-arastirma-mektubu': {
          ...DEFAULT_PACKAGE_ITEM,
          templateCode: 'fiyat-arastirma-mektubu',
          included: false
        }
      }
    })

    const v1Raw = localStorage.getItem('dta_document_presets')
    expect(v1Raw).toBeTruthy()
    const v1Parsed = JSON.parse(v1Raw!)
    const pkg = v1Parsed.find((p: { id: string }) => p.id === 'custom-pkg')
    expect(pkg).toBeDefined()
    expect(pkg.docs).toEqual(['luzum-muzekkeresi'])

    const loaded = service.loadPackages().find((p) => p.id === 'custom-pkg')
    expect(loaded?.starredDocs).toEqual(['luzum-muzekkeresi'])
  })
})
