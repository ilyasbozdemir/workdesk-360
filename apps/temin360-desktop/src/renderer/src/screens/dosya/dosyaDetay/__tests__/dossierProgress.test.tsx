import React from 'react'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import {
  computeStageFromProgress,
  evaluateDossierProgress,
  mergeProgressChecklist,
  parseProgressChecklist
} from '../../../system/takip/components/dossierProgress'
import { DosyaProgressChecklistCard } from '../v2/components/DosyaProgressChecklistCard'

const mockInvoke = vi.fn()

function renderWithQueryClient(ui: React.ReactElement) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } }
  })
  return render(<QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>)
}

const emptyInput = {
  kalemCount: 0,
  hasBirim: false,
  firmaCount: 0,
  hasBidsOrCost: false,
  hasWinner: false,
  hasOrderOrContract: false,
  hasAcceptanceRecord: false,
  hasInvoiceOrPayment: false
}

describe('dossierProgress helpers', () => {
  it('puana göre otomatik aşamayı ve status değerini doğru hesaplar', () => {
    expect(computeStageFromProgress(0)).toEqual({ stageId: 1, status: 'devam_ediyor' })
    expect(computeStageFromProgress(24)).toEqual({ stageId: 1, status: 'devam_ediyor' })
    expect(computeStageFromProgress(25)).toEqual({ stageId: 2, status: 'devam_ediyor' })
    expect(computeStageFromProgress(49)).toEqual({ stageId: 2, status: 'devam_ediyor' })
    expect(computeStageFromProgress(50)).toEqual({ stageId: 3, status: 'devam_ediyor' })
    expect(computeStageFromProgress(99)).toEqual({ stageId: 3, status: 'devam_ediyor' })
    expect(computeStageFromProgress(100)).toEqual({ stageId: 4, status: 'tamamlandi' })
  })

  it('sablon_tercihleri içindeki diğer anahtarları koruyarak merge eder', () => {
    const raw = JSON.stringify({ faturalar: [{ id: 1 }], customFlag: true })
    const merged = mergeProgressChecklist(raw, { kalem_eklendi: true })
    const parsed = JSON.parse(merged)
    expect(parsed.faturalar).toEqual([{ id: 1 }])
    expect(parsed.customFlag).toBe(true)
    expect(parseProgressChecklist(merged)).toEqual({ kalem_eklendi: true })
  })

  it('otomatik tespit ve elle yapılan değişiklikleri birlikte puanlar', () => {
    const result = evaluateDossierProgress(
      { ...emptyInput, kalemCount: 3, hasBirim: true },
      { firma_eklendi: true, teklif_girildi: true }
    )
    expect(result.score).toBe(50)
    expect(result.targetStageId).toBe(3)
    expect(result.targetStatus).toBe('devam_ediyor')
    expect(result.hasManualOverrides).toBe(true)
  })
})

describe('DosyaProgressChecklistCard', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    ;(window as unknown as { electron: unknown }).electron = {
      ipcRenderer: {
        invoke: mockInvoke
      }
    }
    mockInvoke.mockImplementation(async (channel: string) => {
      if (channel === 'db:query') {
        return { success: true, data: [{ sablon_tercihleri: JSON.stringify({ faturalar: [] }) }] }
      }
      return { success: true }
    })
  })

  it('madde tıklandığında puanı artırır ve veritabanında aşamayı otomatik günceller', async () => {
    const onStageSynced = vi.fn()
    renderWithQueryClient(
      <DosyaProgressChecklistCard
        dosyaId={99}
        teminNo="2026/99"
        evaluationInput={{ ...emptyInput, hasBirim: true }}
        onStageSynced={onStageSynced}
      />
    )

    // Başlangıç: birim_atandi (10p) -> Hazırlıkta
    expect(screen.getByText('10 / 100 puan')).toBeTruthy()

    // kalem_eklendi (+15p) -> 25p -> Teklif Toplanıyor (stage 2)
    fireEvent.click(screen.getByRole('button', { name: /İhtiyaç kalemleri girildi/i }))

    await waitFor(() => {
      expect(mockInvoke).toHaveBeenCalledWith(
        'db:run',
        expect.stringContaining('UPDATE DATA_TeminDosyasi SET sablon_tercihleri = ?, durum_asama_id = ?, status = ?'),
        [expect.stringContaining('"kalem_eklendi":true'), 2, 'devam_ediyor', 99]
      )
    })
    expect(onStageSynced).toHaveBeenCalledWith(2, 'devam_ediyor', 25)
  })
})
