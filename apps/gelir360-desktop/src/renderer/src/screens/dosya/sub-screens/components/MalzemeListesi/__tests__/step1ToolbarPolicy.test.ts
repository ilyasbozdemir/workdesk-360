import { describe, expect, it } from 'vitest'
import { evaluateStep1ToolbarPolicy } from '../utils/step1ToolbarPolicy'

describe('evaluateStep1ToolbarPolicy', () => {
  it('kalem sayısı 0 iken düzenle, raporlar ve belge butonlarını gizler; boş durum içe aktarma açar', () => {
    const state = evaluateStep1ToolbarPolicy({
      itemCount: 0,
      selectedCount: 0,
    })

    expect(state.showInlineEditToggle).toBe(false)
    expect(state.showExcelReport).toBe(false)
    expect(state.showLastPrices).toBe(false)
    expect(state.showDeleteSelected).toBe(false)
    expect(state.showMoreActionsMenu).toBe(false)
    expect(state.showEmptyImportActions).toBe(true)
    expect(state.quickDocActions).toEqual([])
    expect(state.workflowGuidance.phase).toBe('empty_needs')
    expect(state.workflowGuidance.canProceedToMarketResearch).toBe(false)
  })

  it('kalem sayısı > 0 iken düzenleme, İhtiyaç Listesi ve Lüzum Müzekkeresi butonlarını aktifleştirir', () => {
    const state = evaluateStep1ToolbarPolicy({
      itemCount: 3,
      selectedCount: 0,
      generatedTemplateKeys: ['ihtiyac-listesi'],
    })

    expect(state.showInlineEditToggle).toBe(true)
    expect(state.showExcelReport).toBe(true)
    expect(state.showLastPrices).toBe(true)
    expect(state.showEmptyImportActions).toBe(false)
    expect(state.showMoreActionsMenu).toBe(true)
    expect(state.quickDocActions.map((a) => a.id)).toEqual([
      'ihtiyac-listesi',
      'luzum-muzekkeresi',
    ])
    expect(state.quickDocActions[0].isGenerated).toBe(true)
    expect(state.quickDocActions[1].isGenerated).toBe(false)
    expect(state.workflowGuidance.phase).toBe('prepare_documents')
    expect(state.workflowGuidance.canProceedToMarketResearch).toBe(false)
    expect(state.workflowGuidance.highlightMarketResearch).toBe(false)
  })

  it('İhtiyaç Listesi ve Lüzum Müzekkeresi üretildiğinde Piyasa Araştırmasına Çık önerisini öne çıkarır', () => {
    const state = evaluateStep1ToolbarPolicy({
      itemCount: 2,
      selectedCount: 0,
      generatedTemplateKeys: ['ihtiyac-listesi', 'luzum-muzekkeresi'],
    })

    expect(state.workflowGuidance.phase).toBe('ready_for_market_research')
    expect(state.workflowGuidance.canProceedToMarketResearch).toBe(true)
    expect(state.workflowGuidance.highlightMarketResearch).toBe(true)
  })

  it('seçili kalem varsa toplu silme butonunu ve bağlı ihtiyaç raporu varsa talep formunu açar', () => {
    const state = evaluateStep1ToolbarPolicy({
      itemCount: 2,
      selectedCount: 1,
      hasLinkedIhtiyacRaporu: true,
    })

    expect(state.showDeleteSelected).toBe(true)
    expect(state.quickDocActions.map((a) => a.id)).toEqual([
      'ihtiyac-listesi',
      'luzum-muzekkeresi',
      'ihtiyac-talep-formu',
    ])
  })

  it('disableDocumentGuidance true iken belge butonlarını üretmez', () => {
    const state = evaluateStep1ToolbarPolicy({
      itemCount: 4,
      selectedCount: 0,
      disableDocumentGuidance: true,
    })

    expect(state.showInlineEditToggle).toBe(true)
    expect(state.quickDocActions).toEqual([])
  })
})
