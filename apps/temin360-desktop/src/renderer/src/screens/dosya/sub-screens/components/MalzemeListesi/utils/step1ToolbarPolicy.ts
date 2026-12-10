export interface Step1QuickDocAction {
  id: 'ihtiyac-listesi' | 'luzum-muzekkeresi' | 'ihtiyac-talep-formu'
  label: string
  sablonKey: string
  /** Belgenin daha önce snapshot/çıktı kaydı oluşturulmuş mu */
  isGenerated: boolean
}

export type Step1WorkflowPhase =
  | 'empty_needs'
  | 'prepare_documents'
  | 'ready_for_market_research'

export interface Step1WorkflowGuidance {
  phase: Step1WorkflowPhase
  title: string
  description: string
  /** Kalem > 0 ise 2. aşamaya geçiş butonu aktifleşir */
  canProceedToMarketResearch: boolean
  /** İhtiyaç Listesi ve Lüzum Müzekkeresi üretilmişse birincil öneri olarak öne çıkarılır */
  highlightMarketResearch: boolean
}

export interface Step1ToolbarPolicyInput {
  itemCount: number
  selectedCount: number
  hasLinkedIhtiyacRaporu?: boolean
  disableDocumentGuidance?: boolean
  generatedTemplateKeys?: string[]
}

export interface Step1ToolbarState {
  /** Kalem sayısı 0'dan büyükse satır içi düzenleme anahtarı gösterilir */
  showInlineEditToggle: boolean
  /** Kalem varsa Excel raporu ve son alım fiyatları anlamlıdır */
  showExcelReport: boolean
  showLastPrices: boolean
  /** Yalnızca seçim yapıldığında toplu silme gösterilir */
  showDeleteSelected: boolean
  /** Kalem yokken Excel içe aktarma / şablon indirme öne çıkarılır */
  showEmptyImportActions: boolean
  /** Duruma göre ekrana gelen birincil belge butonları (İhtiyaç Listesi, Lüzum Müzekkeresi vb.) */
  quickDocActions: Step1QuickDocAction[]
  /** Ek tablo/belge işlemleri popover'ı yalnızca kalem > 0 iken gösterilir */
  showMoreActionsMenu: boolean
  /** Durum bazlı akıllı sonraki adım rehberi */
  workflowGuidance: Step1WorkflowGuidance
}

function isTemplateGenerated(generatedKeys: Set<string>, targetKey: string): boolean {
  if (generatedKeys.has(targetKey)) return true
  const compact = targetKey.replace(/-/g, '')
  for (const key of generatedKeys) {
    if (key === targetKey || key.replace(/-/g, '') === compact) {
      return true
    }
  }
  return false
}

/**
 * 1. Aşama (Hazırlık ve İhtiyaç Tespiti) araç çubuğu görünürlük ve aktivasyon algoritması.
 * - Kalem yoksa (`itemCount === 0`): düzenleme, rapor ve belge butonları gizlenir; yalnızca ekleme / bağlama / içe aktarma kalır.
 * - Kalem varsa (`itemCount > 0`): düzenleme aktifleşir; İhtiyaç Listesi ve Lüzum Müzekkeresi durum bazlı buton olarak sunulur.
 * - İhtiyaç Listesi ve Lüzum Müzekkeresi hazır olduğunda "Piyasa Araştırmasına Çık" aksiyonu öne çıkarılır.
 */
export function evaluateStep1ToolbarPolicy(
  input: Step1ToolbarPolicyInput,
): Step1ToolbarState {
  const hasItems = input.itemCount > 0
  const hasSelection = input.selectedCount > 0
  const guidanceEnabled = !input.disableDocumentGuidance
  const generatedSet = new Set(
    (input.generatedTemplateKeys ?? []).map((k) => String(k).toLowerCase().trim()),
  )

  const hasIhtiyacListesi = isTemplateGenerated(generatedSet, 'ihtiyac-listesi')
  const hasLuzumMuzekkeresi = isTemplateGenerated(generatedSet, 'luzum-muzekkeresi')

  const quickDocActions: Step1QuickDocAction[] = []
  if (hasItems && guidanceEnabled) {
    quickDocActions.push({
      id: 'ihtiyac-listesi',
      label: 'İhtiyaç Listesi',
      sablonKey: 'ihtiyac-listesi',
      isGenerated: hasIhtiyacListesi,
    })
    quickDocActions.push({
      id: 'luzum-muzekkeresi',
      label: 'Lüzum Müzekkeresi',
      sablonKey: 'luzum-muzekkeresi',
      isGenerated: hasLuzumMuzekkeresi,
    })
    if (input.hasLinkedIhtiyacRaporu) {
      quickDocActions.push({
        id: 'ihtiyac-talep-formu',
        label: 'İhtiyaç Talep Formu',
        sablonKey: 'ihtiyac-talep-formu',
        isGenerated: isTemplateGenerated(generatedSet, 'ihtiyac-talep-formu'),
      })
    }
  }

  let workflowGuidance: Step1WorkflowGuidance
  if (!hasItems) {
    workflowGuidance = {
      phase: 'empty_needs',
      title: 'İhtiyaç Kalemi Ekleyin',
      description:
        'Süreci başlatmak için kalem ekleyin, Excel’den içe aktarın veya İhtiyaç Raporu bağlayın.',
      canProceedToMarketResearch: false,
      highlightMarketResearch: false,
    }
  } else if (hasIhtiyacListesi && hasLuzumMuzekkeresi) {
    workflowGuidance = {
      phase: 'ready_for_market_research',
      title: 'Evraklar Hazır (Olur’a Gitti) — Piyasa Araştırmasına Geçilebilir',
      description:
        'İhtiyaç Listesi ve Lüzum Müzekkeresi çıkarıldı. Artık Piyasa Araştırmasına geçebilirsiniz.',
      canProceedToMarketResearch: true,
      highlightMarketResearch: true,
    }
  } else {
    workflowGuidance = {
      phase: 'prepare_documents',
      title: 'İhtiyaç Listesi ve Lüzum Müzekkeresini Çıkartın',
      description:
        'Kalemler hazır. Piyasa Araştırmasına geçebilmek için önce İhtiyaç Listesi ve Lüzum Müzekkeresini oluşturun.',
      canProceedToMarketResearch: false,
      highlightMarketResearch: false,
    }
  }

  return {
    showInlineEditToggle: hasItems,
    showExcelReport: hasItems,
    showLastPrices: hasItems,
    showDeleteSelected: hasItems && hasSelection,
    showEmptyImportActions: !hasItems,
    quickDocActions,
    showMoreActionsMenu: hasItems,
    workflowGuidance,
  }
}
