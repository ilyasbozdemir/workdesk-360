export interface CorporateOutputProfile {
  id: string
  name: string
  description: string
  kurumIci: boolean
  showLogos: boolean
  antetBirimGosterilsin: boolean
  showKurumInfo: boolean
  showContactInfo: boolean
  showFooter: boolean
  showSignatures: boolean
  showPageNumbers: boolean
  headerLayout: 'standart' | 'kompakt' | 'resmi_dis'
  isBuiltIn?: boolean
}

export interface OutputProfileConfigState {
  profiles: CorporateOutputProfile[]
  templateDefaults: Record<string, string>
}

const SETTINGS_KEY = 'kurumsal_cikti_profilleri_v1'

export const BUILT_IN_OUTPUT_PROFILES: CorporateOutputProfile[] = [
  {
    id: 'kurum-ici',
    name: 'Kurum İçi',
    description: 'Birim içi onay ve tutanaklar; dış iletişim alt bilgisi (footer) basılmaz.',
    kurumIci: true,
    showLogos: true,
    antetBirimGosterilsin: true,
    showKurumInfo: true,
    showContactInfo: false,
    showFooter: false,
    showSignatures: true,
    showPageNumbers: true,
    headerLayout: 'standart',
    isBuiltIn: true
  },
  {
    id: 'kurum-disi',
    name: 'Kurum Dışı',
    description: 'Resmî dış yazışmalar; kurum iletişim, adres, e-posta ve footer basılır.',
    kurumIci: false,
    showLogos: true,
    antetBirimGosterilsin: true,
    showKurumInfo: true,
    showContactInfo: true,
    showFooter: true,
    showSignatures: true,
    showPageNumbers: true,
    headerLayout: 'resmi_dis',
    isBuiltIn: true
  },
  {
    id: 'firma-yazismasi',
    name: 'Firma Yazışması',
    description: 'İstekli firmalara gönderilen teklif isteme ve sipariş yazışmaları.',
    kurumIci: false,
    showLogos: true,
    antetBirimGosterilsin: true,
    showKurumInfo: true,
    showContactInfo: true,
    showFooter: true,
    showSignatures: true,
    showPageNumbers: false,
    headerLayout: 'resmi_dis',
    isBuiltIn: true
  },
  {
    id: 'ust-makam',
    name: 'Üst Makama Sunulacak Belge',
    description: 'Başkanlık / İhale Yetkilisi onayına sunulan resmî olur ve arz belgeleri.',
    kurumIci: true,
    showLogos: true,
    antetBirimGosterilsin: false,
    showKurumInfo: true,
    showContactInfo: false,
    showFooter: false,
    showSignatures: true,
    showPageNumbers: true,
    headerLayout: 'standart',
    isBuiltIn: true
  },
  {
    id: 'ozel-profil',
    name: 'Özel Çıktı Profili',
    description: 'Logo, antet ve sayfa düzeni özelleştirilebilen şablon profili.',
    kurumIci: true,
    showLogos: true,
    antetBirimGosterilsin: true,
    showKurumInfo: true,
    showContactInfo: false,
    showFooter: false,
    showSignatures: true,
    showPageNumbers: true,
    headerLayout: 'kompakt',
    isBuiltIn: false
  }
]

const DEFAULT_STATE: OutputProfileConfigState = {
  profiles: [...BUILT_IN_OUTPUT_PROFILES],
  templateDefaults: {
    'fiyat-arastirma-mektubu': 'firma-yazismasi',
    'arastirma-mektubu': 'firma-yazismasi',
    'kabul-edilen-teklif': 'firma-yazismasi',
    'sozlesmeye-davet': 'firma-yazismasi',
    'dogrudan-temin-onay-belgesi': 'ust-makam',
    'luzum-muzekkeresi': 'kurum-ici',
    'ihtiyac-listesi': 'kurum-ici',
    'muayene-kabul-tutanagi': 'kurum-ici'
  }
}

/**
 * Kurumsal Çıktı Profillerini yönetir.
 * Yerel yazıcı tercihlerinden tamamen ayrı, kurum geneli ayarlarda saklanır.
 */
export class OutputProfileService {
  private cache: OutputProfileConfigState | null = null

  async load(): Promise<OutputProfileConfigState> {
    const ipc = (window as any).electron?.ipcRenderer
    if (!ipc) {
      this.cache = { ...DEFAULT_STATE }
      return this.cache
    }
    try {
      const res = await ipc.invoke('db:get-settings')
      const raw = res?.success ? res.data?.[SETTINGS_KEY] : null
      if (raw) {
        const parsed = JSON.parse(raw)
        this.cache = {
          profiles:
            Array.isArray(parsed.profiles) && parsed.profiles.length > 0
              ? parsed.profiles
              : [...BUILT_IN_OUTPUT_PROFILES],
          templateDefaults: {
            ...DEFAULT_STATE.templateDefaults,
            ...(parsed.templateDefaults || {})
          }
        }
        return this.cache
      }
    } catch {
      // ignore
    }
    this.cache = { ...DEFAULT_STATE }
    return this.cache
  }

  async save(state: OutputProfileConfigState): Promise<void> {
    this.cache = state
    const ipc = (window as any).electron?.ipcRenderer
    if (!ipc) return
    await ipc.invoke('db:save-settings', {
      [SETTINGS_KEY]: JSON.stringify(state)
    })
  }

  resolveProfileForTemplate(
    templateCode: string,
    overrideProfileId?: string | null,
    stateOverride?: OutputProfileConfigState
  ): CorporateOutputProfile {
    const state = stateOverride || this.cache || DEFAULT_STATE
    const targetId = overrideProfileId || state.templateDefaults[templateCode] || 'kurum-ici'
    return state.profiles.find((p) => p.id === targetId) || state.profiles[0] || BUILT_IN_OUTPUT_PROFILES[0]
  }

  /**
   * Mevcut DocumentEngine / DocumentLayout sözleşmesini bozmadan çıktı profili alanlarını uygular.
   */
  applyOutputProfileToDocumentData<T extends Record<string, any>>(
    data: T,
    profile: CorporateOutputProfile
  ): T & Record<string, any> {
    return {
      ...data,
      kurumIci: profile.kurumIci,
      hideLogos: !profile.showLogos,
      showLogoLeft: profile.showLogos,
      showLogoRight: profile.showLogos,
      antetBirimGosterilsin: profile.antetBirimGosterilsin,
      hideHeader: !profile.showKurumInfo,
      hideFooter: !profile.showFooter || profile.kurumIci,
      outputProfileId: profile.id,
      outputProfileName: profile.name
    }
  }
}

export const outputProfileService = new OutputProfileService()
