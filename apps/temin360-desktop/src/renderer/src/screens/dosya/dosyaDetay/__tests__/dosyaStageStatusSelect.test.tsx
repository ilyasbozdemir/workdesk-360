import React from 'react'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { DosyaStageStatusSelect } from '../v2/components/DosyaStageStatusSelect'

const mockInvoke = vi.fn()

function renderWithQueryClient(ui: React.ReactElement) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } }
  })
  return render(<QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>)
}

describe('DosyaStageStatusSelect', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    ;(window as unknown as { electron: unknown }).electron = {
      ipcRenderer: {
        invoke: mockInvoke
      }
    }
    mockInvoke.mockResolvedValue({ success: true })
  })

  it('mevcut Kanban aşamasını doğru etiketle gösterir', () => {
    renderWithQueryClient(
      <DosyaStageStatusSelect dosyaId={42} teminNo="2026/42" currentStageNo={2} />
    )
    expect(screen.getByRole('button', { name: /Teklif Toplanıyor/i })).toBeTruthy()
  })

  it('menüden yeni aşama seçildiğinde veritabanını günceller', async () => {
    const onChanged = vi.fn()
    renderWithQueryClient(
      <DosyaStageStatusSelect
        dosyaId={42}
        teminNo="2026/42"
        currentStageNo={1}
        onChanged={onChanged}
      />
    )

    fireEvent.click(screen.getByRole('button', { name: /Hazırlıkta/i }))
    fireEvent.click(screen.getByRole('option', { name: /Onayda/i }))

    await waitFor(() => {
      expect(mockInvoke).toHaveBeenCalledWith(
        'db:run',
        expect.stringContaining('UPDATE DATA_TeminDosyasi SET durum_asama_id = ?, status = ?'),
        [3, 'devam_ediyor', 42]
      )
    })
    expect(onChanged).toHaveBeenCalledWith(3, 'devam_ediyor')
  })

  it('Tamamlandı seçildiğinde status alanını tamamlandi olarak kaydeder', async () => {
    renderWithQueryClient(
      <DosyaStageStatusSelect dosyaId={7} teminNo="2026/7" currentStageNo={3} />
    )

    fireEvent.click(screen.getByRole('button', { name: /Onayda/i }))
    fireEvent.click(screen.getByRole('option', { name: /Tamamlandı/i }))

    await waitFor(() => {
      expect(mockInvoke).toHaveBeenCalledWith(
        'db:run',
        expect.stringContaining('UPDATE DATA_TeminDosyasi SET durum_asama_id = ?, status = ?'),
        [4, 'tamamlandi', 7]
      )
    })
  })

  it('dosya kilitliyken seçim butonunu devre dışı bırakır', () => {
    renderWithQueryClient(
      <DosyaStageStatusSelect dosyaId={42} currentStageNo={1} disabled />
    )
    const btn = screen.getByRole('button', { name: /Hazırlıkta/i }) as HTMLButtonElement
    expect(btn.disabled).toBe(true)
  })
})
