export type DuplexMode = 'simplex' | 'longEdge' | 'shortEdge'
export type PaperSize = 'A4' | 'A3' | 'Letter'
export type PageOrientation = 'portrait' | 'landscape'
export type PrintJobStatus = 'pending' | 'spooler_submitted' | 'failed'

export interface PrinterCapabilities {
  supportsColor: boolean | null
  supportsDuplex: boolean | null
  supportedPaperSizes: string[]
  isVirtual: boolean
}

export interface OSPrinterInfo {
  name: string
  displayName: string
  description?: string
  status?: number
  isDefault?: boolean
  options?: Record<string, string>
  capabilities?: PrinterCapabilities
}

export interface LocalPrinterSettings {
  deviceName?: string
  fallbackDeviceName?: string
  color: boolean
  orientation: PageOrientation
  pageSize: PaperSize
  duplexMode: DuplexMode
  copies: number
  fitToPage: boolean
  scaleFactor: number
  pageRanges?: string
  printBackground: boolean
  silent: boolean
  tray?: string
  quality?: string
}

export interface PrintProfile {
  id: string
  name: string
  description: string
  settings: Omit<LocalPrinterSettings, 'deviceName'>
  isBuiltIn?: boolean
}

export interface PrintJobRecord {
  jobId: string
  dosyaId: number | null
  templateCode: string
  belgeAdi: string
  alici: string
  yazici: string
  nusha: number
  ayarlar: LocalPrinterSettings
  islemZamani: string
  durum: PrintJobStatus
  hataAciklamasi?: string
  reprintCount: number
}

interface LocalDevicePrinterStorage {
  globalDefault: LocalPrinterSettings
  docTypeDefaults: Record<string, Partial<LocalPrinterSettings>>
  packageDocDefaults: Record<string, Partial<LocalPrinterSettings>>
  profiles: PrintProfile[]
  jobHistory: PrintJobRecord[]
  forceCopyLoopPrinters?: Record<string, boolean>
}

const STORAGE_KEY = 'temin_device_printer_prefs_v2'

export const DEFAULT_LOCAL_PRINTER_SETTINGS: LocalPrinterSettings = {
  color: false,
  orientation: 'portrait',
  pageSize: 'A4',
  duplexMode: 'simplex',
  copies: 1,
  fitToPage: true,
  scaleFactor: 100,
  printBackground: true,
  silent: true
}

export const BUILT_IN_PRINT_PROFILES: PrintProfile[] = [
  {
    id: 'normal-a4-sb',
    name: 'Normal A4 Siyah-Beyaz',
    description: 'Standart kurum içi yazışmalar ve mektuplar için A4 dikey siyah-beyaz',
    isBuiltIn: true,
    settings: {
      ...DEFAULT_LOCAL_PRINTER_SETTINGS,
      color: false,
      orientation: 'portrait',
      pageSize: 'A4'
    }
  },
  {
    id: 'a4-renkli',
    name: 'A4 Renkli',
    description: 'Logo ve renkli mühür/kaşe içeren belgeler için A4 dikey renkli',
    isBuiltIn: true,
    settings: {
      ...DEFAULT_LOCAL_PRINTER_SETTINGS,
      color: true,
      orientation: 'portrait',
      pageSize: 'A4'
    }
  },
  {
    id: 'a3-yatay-cetvel',
    name: 'A3 Yatay Cetvel',
    description: 'Geniş teklif ve fiyat karşılaştırma cetvelleri için A3 yatay',
    isBuiltIn: true,
    settings: {
      ...DEFAULT_LOCAL_PRINTER_SETTINGS,
      color: false,
      orientation: 'landscape',
      pageSize: 'A3'
    }
  },
  {
    id: 'kurum-ici-yazdirma',
    name: 'Kurum İçi Yazdırma',
    description: 'Çift taraflı, A4 dikey, siyah-beyaz ekonomik yazdırma',
    isBuiltIn: true,
    settings: {
      ...DEFAULT_LOCAL_PRINTER_SETTINGS,
      color: false,
      orientation: 'portrait',
      pageSize: 'A4',
      duplexMode: 'longEdge'
    }
  },
  {
    id: 'dis-yazisma-yazdirma',
    name: 'Dış Yazışma Yazdırma',
    description: 'Tek taraflı, A4 dikey, renkli antet/logo uyumlu yazdırma',
    isBuiltIn: true,
    settings: {
      ...DEFAULT_LOCAL_PRINTER_SETTINGS,
      color: true,
      orientation: 'portrait',
      pageSize: 'A4',
      duplexMode: 'simplex'
    }
  }
]

function readStorage(): LocalDevicePrinterStorage {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null
    if (raw) {
      const parsed = JSON.parse(raw)
      return {
        globalDefault: { ...DEFAULT_LOCAL_PRINTER_SETTINGS, ...(parsed.globalDefault || {}) },
        docTypeDefaults: parsed.docTypeDefaults || {},
        packageDocDefaults: parsed.packageDocDefaults || {},
        profiles:
          Array.isArray(parsed.profiles) && parsed.profiles.length > 0
            ? parsed.profiles
            : [...BUILT_IN_PRINT_PROFILES],
        jobHistory: Array.isArray(parsed.jobHistory) ? parsed.jobHistory : [],
        forceCopyLoopPrinters: parsed.forceCopyLoopPrinters || {}
      }
    }
  } catch {
    // ignore
  }
  return {
    globalDefault: { ...DEFAULT_LOCAL_PRINTER_SETTINGS },
    docTypeDefaults: {
      'fiyat-arastirma-mektubu': { pageSize: 'A4', orientation: 'portrait', color: false },
      'arastirma-mektubu': { pageSize: 'A4', orientation: 'portrait', color: false },
      'piyasa-fiyat-arastirma-tutanagi': { pageSize: 'A4', orientation: 'landscape', color: false },
      'yaklasik-maliyet-cetveli': { pageSize: 'A4', orientation: 'landscape', color: false }
    },
    packageDocDefaults: {},
    profiles: [...BUILT_IN_PRINT_PROFILES],
    jobHistory: []
  }
}

function writeStorage(state: LocalDevicePrinterStorage): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    }
  } catch {
    // ignore
  }
}

/**
 * Bilgisayar ve kullanıcı bazlı yerel yazıcı tercihlerini yönetir.
 * Kurumsal profillerden ve `.temin` dosya verisinden tamamen izoledir.
 */
export class PrinterPreferenceService {
  getState(): LocalDevicePrinterStorage {
    return readStorage()
  }

  getGlobalDefault(): LocalPrinterSettings {
    return readStorage().globalDefault
  }

  saveGlobalDefault(patch: Partial<LocalPrinterSettings>): LocalPrinterSettings {
    const state = readStorage()
    state.globalDefault = { ...state.globalDefault, ...patch }
    writeStorage(state)
    return state.globalDefault
  }

  saveDocTypeDefault(templateCode: string, patch: Partial<LocalPrinterSettings>): void {
    const state = readStorage()
    state.docTypeDefaults[templateCode] = {
      ...(state.docTypeDefaults[templateCode] || {}),
      ...patch
    }
    writeStorage(state)
  }

  savePackageDocDefault(
    presetId: string,
    templateCode: string,
    patch: Partial<LocalPrinterSettings>
  ): void {
    const state = readStorage()
    const key = `${presetId}:${templateCode}`
    state.packageDocDefaults[key] = {
      ...(state.packageDocDefaults[key] || {}),
      ...patch
    }
    writeStorage(state)
  }

  resolveEffectiveSettings(
    templateCode: string,
    presetId?: string | null,
    oneTimeOverride?: Partial<LocalPrinterSettings>
  ): LocalPrinterSettings {
    const state = readStorage()
    const pkgKey = presetId ? `${presetId}:${templateCode}` : ''
    return {
      ...DEFAULT_LOCAL_PRINTER_SETTINGS,
      ...state.globalDefault,
      ...(state.docTypeDefaults[templateCode] || {}),
      ...(pkgKey ? state.packageDocDefaults[pkgKey] || {} : {}),
      ...(oneTimeOverride || {})
    }
  }

  getProfiles(): PrintProfile[] {
    return readStorage().profiles
  }

  saveProfile(profile: PrintProfile): PrintProfile[] {
    const state = readStorage()
    const idx = state.profiles.findIndex((p) => p.id === profile.id)
    if (idx >= 0) {
      state.profiles[idx] = profile
    } else {
      state.profiles.push(profile)
    }
    writeStorage(state)
    return state.profiles
  }

  getForceCopyLoop(deviceName?: string): boolean {
    if (!deviceName) return false
    const map = readStorage().forceCopyLoopPrinters || {}
    return Boolean(map[deviceName])
  }

  setForceCopyLoop(deviceName: string, enabled: boolean): void {
    if (!deviceName) return
    const state = readStorage()
    const nextMap = { ...(state.forceCopyLoopPrinters || {}) }
    if (enabled) {
      nextMap[deviceName] = true
    } else {
      delete nextMap[deviceName]
    }
    state.forceCopyLoopPrinters = nextMap
    writeStorage(state)
  }

  getJobHistory(): PrintJobRecord[] {
    return readStorage().jobHistory
  }

  recordJob(job: PrintJobRecord): PrintJobRecord[] {
    const state = readStorage()
    state.jobHistory = [job, ...state.jobHistory].slice(0, 200)
    writeStorage(state)
    return state.jobHistory
  }

  updateJobStatus(
    jobId: string,
    durum: PrintJobStatus,
    hataAciklamasi?: string,
    incrementReprint = false
  ): PrintJobRecord[] {
    const state = readStorage()
    state.jobHistory = state.jobHistory.map((j) =>
      j.jobId === jobId
        ? {
            ...j,
            durum,
            hataAciklamasi,
            islemZamani: new Date().toISOString(),
            reprintCount: incrementReprint ? j.reprintCount + 1 : j.reprintCount
          }
        : j
    )
    writeStorage(state)
    return state.jobHistory
  }

  async listOSPrinters(): Promise<OSPrinterInfo[]> {
    const ipc = (window as any).electron?.ipcRenderer
    if (!ipc) return []
    const res = await ipc.invoke('app:get-printers')
    return res?.success && Array.isArray(res.printers) ? res.printers : []
  }

  /**
   * Ortamdaki mevcut yazıcılara göre 1. tercih -> 2. tercih -> OS varsayılanı
   * sırasıyla kullanılabilir yazıcıyı seçer.
   */
  pickAvailablePrinter(
    printers: readonly OSPrinterInfo[],
    settings: Pick<LocalPrinterSettings, 'deviceName' | 'fallbackDeviceName'>
  ): { deviceName?: string; usedFallback: 'primary' | 'secondary' | 'default' } {
    if (printers.length === 0) {
      return {
        deviceName: settings.deviceName || settings.fallbackDeviceName || undefined,
        usedFallback: settings.deviceName
          ? 'primary'
          : settings.fallbackDeviceName
            ? 'secondary'
            : 'default'
      }
    }
    if (
      settings.deviceName &&
      printers.some((p) => p.name === settings.deviceName)
    ) {
      return { deviceName: settings.deviceName, usedFallback: 'primary' }
    }
    if (
      settings.fallbackDeviceName &&
      printers.some((p) => p.name === settings.fallbackDeviceName)
    ) {
      return { deviceName: settings.fallbackDeviceName, usedFallback: 'secondary' }
    }
    const osDefault = printers.find((p) => p.isDefault)
    return { deviceName: osDefault?.name, usedFallback: 'default' }
  }

  async dispatchPrintJob(params: {
    html: string
    dosyaId: number | null
    templateCode: string
    belgeAdi: string
    alici: string
    settings: LocalPrinterSettings
    availablePrinters?: readonly OSPrinterInfo[]
    reprintOfJobId?: string
  }): Promise<PrintJobRecord> {
    const ipc = (window as any).electron?.ipcRenderer
    const jobId = `job_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`
    const isReprint = Boolean(params.reprintOfJobId)

    const printers =
      params.availablePrinters !== undefined
        ? params.availablePrinters
        : params.settings.fallbackDeviceName
          ? await this.listOSPrinters().catch(() => [])
          : []
    const picked = this.pickAvailablePrinter(printers, params.settings)
    const resolvedDeviceName = picked.deviceName
    const fallbackLabel =
      picked.usedFallback === 'secondary'
        ? `${resolvedDeviceName} (2. Tercih)`
        : resolvedDeviceName || 'Sistem Varsayılanı'

    const initialJob: PrintJobRecord = {
      jobId,
      dosyaId: params.dosyaId,
      templateCode: params.templateCode,
      belgeAdi: params.belgeAdi,
      alici: params.alici,
      yazici: fallbackLabel,
      nusha: Math.max(1, params.settings.copies || 1),
      ayarlar: { ...params.settings, deviceName: resolvedDeviceName },
      islemZamani: new Date().toISOString(),
      durum: 'pending',
      reprintCount: isReprint ? 1 : 0
    }
    this.recordJob(initialJob)

    if (!ipc) {
      this.updateJobStatus(jobId, 'failed', 'Electron IPC bağlantısı bulunamadı')
      return { ...initialJob, durum: 'failed', hataAciklamasi: 'Electron IPC bağlantısı bulunamadı' }
    }

    try {
      const res = await ipc.invoke('belge:print-html', {
        html: params.html,
        options: {
          silent: params.settings.silent,
          deviceName: resolvedDeviceName,
          copies: Math.max(1, params.settings.copies || 1),
          color: params.settings.color,
          orientation: params.settings.orientation,
          pageSize: params.settings.pageSize,
          duplexMode: params.settings.duplexMode,
          scaleFactor: params.settings.fitToPage ? undefined : params.settings.scaleFactor,
          pageRanges: params.settings.pageRanges || undefined,
          printBackground: params.settings.printBackground
        }
      })

      if (res?.success) {
        this.updateJobStatus(jobId, 'spooler_submitted')
        return { ...initialJob, durum: 'spooler_submitted' }
      }
      const errMsg = res?.error || 'Yazdırma spooler hatası'
      this.updateJobStatus(jobId, 'failed', errMsg)
      return { ...initialJob, durum: 'failed', hataAciklamasi: errMsg }
    } catch (err: any) {
      const errMsg = err?.message || String(err)
      this.updateJobStatus(jobId, 'failed', errMsg)
      return { ...initialJob, durum: 'failed', hataAciklamasi: errMsg }
    }
  }
}

export const printerPreferenceService = new PrinterPreferenceService()
