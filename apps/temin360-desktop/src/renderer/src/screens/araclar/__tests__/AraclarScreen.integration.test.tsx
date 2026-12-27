// @vitest-environment jsdom
import React from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import HesaplamaAraclariScreen from '../index.screen'

const mockGetBudgetCeilingSummary = vi.fn().mockResolvedValue({
  success: true,
  data: []
})

vi.mock('../../../store/workspaceStore', () => ({
  useWorkspaceStore: () => ({ activeDosyaId: null })
}))

vi.mock('../../../services/procurement/procurementClient', () => ({
  getProcurementClient: () => ({
    getBudgetCeilingSummary: mockGetBudgetCeilingSummary
  })
}))

vi.mock('../../../components/modals/HesapAraclariModal', () => ({
  HesapAraclariView: () => <div data-testid="hesap-araclari-view">Hesap Araçları Mock</div>
}))

describe('HesaplamaAraclariScreen integration', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    window.location.hash = '#/araclar'
    window.history.replaceState({}, '', '/')
    ;(window as unknown as { electron?: unknown }).electron = {
      ipcRenderer: {
        invoke: vi.fn()
      }
    }
  })

  it('renders header, sidebar, and default hesap tool', () => {
    render(<HesaplamaAraclariScreen />)

    expect(screen.getByTestId('hesap-araclari-view')).toBeTruthy()
    expect(screen.getAllByText(/Yüzde & Muhasebe/i).length).toBeGreaterThan(0)
  })

  it('filters sidebar tools with Turkish locale search query', () => {
    render(<HesaplamaAraclariScreen />)

    const searchInput = screen.getByRole('textbox')
    fireEvent.change(searchInput, { target: { value: 'BÜTÇE' } })

    expect(screen.getByText(/%10 Bütçe Tavanı/i)).toBeTruthy()
  })

  it('switches to butce tab, updates URL hash, and renders ButceTavaniTab without direct SQL', async () => {
    render(<HesaplamaAraclariScreen />)

    const butceButton = screen.getByRole('button', { name: /%10 Bütçe Tavanı/i })
    fireEvent.click(butceButton)

    expect(window.location.hash).toBe('#/araclar?tab=butce')
    expect(await screen.findByText(/4734 Sayılı Kanun Madde 62\/ı Denetimi/i)).toBeTruthy()
    expect(mockGetBudgetCeilingSummary).toHaveBeenCalled()
  })
})
