import React from 'react'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import BelgelerimScreen from '../index.screen'
import { kutuphaneService } from '../services/kutuphaneService'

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

vi.mock('../components/BelgeEditorModal', () => ({
  BelgeEditorModal: () => null
}))
vi.mock('../components/YerTutucuYonetimiModal', () => ({
  YerTutucuYonetimiModal: () => null
}))
vi.mock('../components/PaketIceAktarModal', () => ({
  PaketIceAktarModal: () => null
}))

describe('BelgelerimScreen', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(kutuphaneService.listGruplar).mockResolvedValue([
      { id: 1, ad: 'İhale Sözleşmeleri', renk: 'blue' } as any
    ])
  })

  it('renders empty state when no belgeler exist', async () => {
    vi.mocked(kutuphaneService.listBelgeler).mockResolvedValue([])
    render(<BelgelerimScreen />)

    await waitFor(() => {
      expect(screen.getByText('Henüz Belge Eklenmedi')).toBeTruthy()
    })
    expect(screen.getByText('Örnek Belge Yükle')).toBeTruthy()
  })

  it('renders folders, tags, and belgeler list and switches to trash view', async () => {
    vi.mocked(kutuphaneService.listBelgeler).mockResolvedValue([
      {
        id: 1,
        ad: 'Çerçeve Anlaşma',
        etiketler: JSON.stringify(['ihale']),
        favori_mi: false,
        arsiv_mi: false,
        aktif_surum_no: 1
      } as any
    ])

    render(<BelgelerimScreen />)

    await waitFor(() => {
      expect(screen.getByText('Çerçeve Anlaşma')).toBeTruthy()
    })
    expect(screen.getByText('İhale Sözleşmeleri')).toBeTruthy()
    expect(screen.getAllByText('#ihale').length).toBeGreaterThanOrEqual(1)

    fireEvent.click(screen.getByText('Çöp Kutusu (30 Gün)'))
    await waitFor(() => {
      expect(screen.getByText('30 Günü Dolanları Temizle')).toBeTruthy()
    })
  })
})
