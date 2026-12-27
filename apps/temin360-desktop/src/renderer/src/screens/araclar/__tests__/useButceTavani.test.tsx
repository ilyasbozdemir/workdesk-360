// @vitest-environment jsdom
import { act, renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { parseOdenekTutari, useButceTavani } from '../hooks/useButceTavani'

const mockGetBudgetCeilingSummary = vi.fn()
let mockActiveDosyaId: number | null = 2

vi.mock('../../../store/workspaceStore', () => ({
  useWorkspaceStore: () => ({ activeDosyaId: mockActiveDosyaId })
}))

vi.mock('../../../services/procurement/procurementClient', () => ({
  getProcurementClient: () => ({
    getBudgetCeilingSummary: mockGetBudgetCeilingSummary
  })
}))

describe('useButceTavani', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockActiveDosyaId = 2
    ;(window as unknown as { electron?: unknown }).electron = {
      ipcRenderer: {
        invoke: vi.fn()
      }
    }
  })

  it('parseOdenekTutari parses numeric strings safely', () => {
    expect(parseOdenekTutari('10000000')).toBe(10000000)
    expect(parseOdenekTutari('2500000.50 TL')).toBe(2500000.5)
    expect(parseOdenekTutari('')).toBe(0)
    expect(parseOdenekTutari(null)).toBe(0)
    expect(parseOdenekTutari(undefined)).toBe(0)
    expect(parseOdenekTutari('0')).toBe(0)
    expect(parseOdenekTutari('abc')).toBe(0)
    expect(parseOdenekTutari('-500')).toBe(0)
  })

  it('loads budget ceiling summary via direct-procurement-core IPC client', async () => {
    mockGetBudgetCeilingSummary.mockResolvedValue({
      success: true,
      data: [
        {
          id: 1,
          dosya_no: 'DT-2026-001',
          ad: 'Kırtasiye Alımı',
          kullanilabilir_odenek: '2000000',
          toplam_tutar: 150000
        },
        {
          id: 2,
          dosya_no: 'DT-2026-002',
          ad: 'Donanım Alımı',
          kullanilabilir_odenek: '10000000',
          toplam_tutar: 250000
        }
      ]
    })

    const { result } = renderHook(() => useButceTavani())

    await waitFor(() => {
      expect(result.current.dosyaSayisi).toBe(2)
    })

    expect(mockGetBudgetCeilingSummary).toHaveBeenCalledTimes(1)
    expect(result.current.seciliDosyaAdi).toBe('Donanım Alımı')
    expect(result.current.butceYillik).toBe(10000000)
    expect(result.current.butceBuAlim).toBe(250000)
    expect(result.current.butceOncekiHarcama).toBe(150000)
    expect(result.current.kullanilanYuzde).toBeCloseTo(4, 2)
  })

  it('handles empty file list gracefully', async () => {
    mockGetBudgetCeilingSummary.mockResolvedValue({
      success: true,
      data: []
    })

    const { result } = renderHook(() => useButceTavani())

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false)
    })

    expect(result.current.dosyaSayisi).toBe(0)
    expect(result.current.seciliDosyaAdi).toBe('')
  })

  it('allows switching between auto and manual modes and updating values', async () => {
    mockGetBudgetCeilingSummary.mockResolvedValue({
      success: true,
      data: []
    })

    const { result } = renderHook(() => useButceTavani())

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false)
    })

    act(() => {
      result.current.setMode('manual')
      result.current.setButceYillik(1000000)
      result.current.setButceOncekiHarcama(80000)
      result.current.setButceBuAlim(30000)
    })

    expect(result.current.mode).toBe('manual')
    expect(result.current.kullanilanYuzde).toBeCloseTo(11, 2)
    expect(result.current.butceSonuc.uyariSeviyesi).toBe('ASILDI')
  })

  it('handles IPC error without crashing', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    mockGetBudgetCeilingSummary.mockResolvedValue({
      success: false,
      error: { code: 'IPC_ERROR', message: 'Veritabanı kapalı' }
    })

    const { result } = renderHook(() => useButceTavani())

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false)
    })

    expect(warnSpy).toHaveBeenCalled()
    warnSpy.mockRestore()
  })
})
