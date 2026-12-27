import { renderHook, act, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { dialogs } from '../../../components/ui/alertDialogContext'
import { kutuphaneService, type KutuphaneBelge } from '../services/kutuphaneService'
import { useBelgelerimScreen } from '../index.hooks'

vi.mock('../services/kutuphaneService', () => ({
  kutuphaneService: {
    listGruplar: vi.fn(),
    listBelgeler: vi.fn(),
    createBelge: vi.fn(),
    saveGrup: vi.fn(),
    deleteGrup: vi.fn(),
    trashBelge: vi.fn(),
    restoreBelge: vi.fn(),
    permanentDeleteBelge: vi.fn(),
    purgeExpired: vi.fn(),
    updateMeta: vi.fn()
  }
}))

const SAMPLE_BELGELER: KutuphaneBelge[] = [
  {
    id: 1,
    grup_id: null,
    ad: 'Hizmet Sözleşmesi',
    etiketler: JSON.stringify(['sözleşme', 'hizmet']),
    favori_mi: 1,
    arsiv_mi: 0,
    aktif_surum_id: 1,
    aktif_surum_no: 2,
    silindi_at: null,
    created_at: '2026-01-01T00:00:00Z'
  },
  {
    id: 2,
    grup_id: null,
    ad: 'İhtiyaç Tutanağı',
    etiketler: JSON.stringify(['tutanak']),
    favori_mi: 0,
    arsiv_mi: 0,
    aktif_surum_id: 2,
    aktif_surum_no: 1,
    silindi_at: null,
    created_at: '2026-01-02T00:00:00Z'
  }
]

describe('useBelgelerimScreen', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(kutuphaneService.listGruplar).mockResolvedValue([
      { id: 10, ad: 'Sözleşmeler', renk: 'blue' } as any
    ])
    vi.mocked(kutuphaneService.listBelgeler).mockResolvedValue(SAMPLE_BELGELER)
  })

  it('loads gruplar and belgeler and filters by tag', async () => {
    const { result } = renderHook(() => useBelgelerimScreen())

    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.gruplar).toHaveLength(1)
    expect(result.current.filteredBelgeler).toHaveLength(2)
    expect(result.current.availableTags).toEqual(['sözleşme', 'hizmet', 'tutanak'])

    act(() => {
      result.current.setSelectedTag('tutanak')
    })

    expect(result.current.filteredBelgeler).toHaveLength(1)
    expect(result.current.filteredBelgeler[0].ad).toBe('İhtiyaç Tutanağı')
  })

  it('uses dialogs.confirm before trashing a belge and respects cancel/confirm', async () => {
    const confirmSpy = vi.spyOn(dialogs, 'confirm')
    const { result } = renderHook(() => useBelgelerimScreen())
    await waitFor(() => expect(result.current.loading).toBe(false))

    confirmSpy.mockResolvedValueOnce(false)
    await act(async () => {
      await result.current.handleTrashBelge(1)
    })
    expect(kutuphaneService.trashBelge).not.toHaveBeenCalled()

    confirmSpy.mockResolvedValueOnce(true)
    await act(async () => {
      await result.current.handleTrashBelge(1)
    })
    expect(kutuphaneService.trashBelge).toHaveBeenCalledWith(1)
  })

  it('shows dialogs.alert with purged count on handlePurgeExpired', async () => {
    vi.spyOn(dialogs, 'confirm').mockResolvedValueOnce(true)
    const alertSpy = vi.spyOn(dialogs, 'alert').mockResolvedValueOnce(undefined)
    vi.mocked(kutuphaneService.purgeExpired).mockResolvedValueOnce(3)

    const { result } = renderHook(() => useBelgelerimScreen())
    await waitFor(() => expect(result.current.loading).toBe(false))

    await act(async () => {
      await result.current.handlePurgeExpired()
    })

    expect(kutuphaneService.purgeExpired).toHaveBeenCalledTimes(1)
    expect(alertSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        message: '3 adet süresi dolan belge temizlendi.',
        variant: 'success'
      })
    )
  })
})
