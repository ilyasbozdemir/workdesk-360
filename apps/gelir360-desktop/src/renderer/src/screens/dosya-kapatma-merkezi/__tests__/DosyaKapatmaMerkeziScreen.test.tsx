import React from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import DosyaKapatmaMerkeziScreen from '../index.screen'

const mockClient = {
  listClosingDossiers: vi.fn(),
  setClosingDossierLock: vi.fn(),
  closeClosingDossier: vi.fn(),
  updateClosingDossierEkap: vi.fn(),
  normalizeClosingTeminNos: vi.fn()
}

vi.mock('../../../services/procurement/procurementClient', () => ({
  getProcurementClient: () => mockClient
}))

vi.mock('@tanstack/react-router', () => ({
  useNavigate: () => vi.fn()
}))

vi.mock('../../../store/workspaceStore', () => ({
  useWorkspaceStore: () => ({
    setActiveDosyaId: vi.fn()
  })
}))

vi.mock('../../../store/printQueueStore', () => ({
  usePrintQueueStore: (selector: any) => selector({ items: [] })
}))

describe('DosyaKapatmaMerkeziScreen', () => {
  const sampleRows = [
    {
      id: 1,
      temin_no: '2026/001',
      konu: 'Kırtasiye Malzemesi Alımı',
      tur: 'mal',
      yaklasik_maliyet: 50000,
      status: 'devam_ediyor',
      is_locked: 0,
      dosya_kapali_mi: 0,
      ekap_no: '',
      is_ekap_sent: 0,
      ready_count: 2
    },
    {
      id: 2,
      temin_no: '2026/002',
      konu: 'Araç Bakım Hizmeti',
      tur: 'hizmet',
      yaklasik_maliyet: 80000,
      status: 'kapandi',
      is_locked: 1,
      dosya_kapali_mi: 1,
      ekap_no: '2026/DT-200',
      is_ekap_sent: 1,
      ready_count: 3
    }
  ]

  beforeEach(() => {
    vi.clearAllMocks()
    window.localStorage.clear()
    mockClient.listClosingDossiers.mockResolvedValue({ success: true, data: sampleRows })
    mockClient.closeClosingDossier.mockResolvedValue({ success: true, data: { updated: true } })
    mockClient.setClosingDossierLock.mockResolvedValue({ success: true, data: { updated: true } })
    mockClient.updateClosingDossierEkap.mockResolvedValue({ success: true, data: { updated: true } })
    mockClient.normalizeClosingTeminNos.mockResolvedValue({ success: true, data: { updatedCount: 2 } })
  })

  it('loads dossiers through procurement client and filters by tab and search', async () => {
    render(<DosyaKapatmaMerkeziScreen />)

    await waitFor(() => {
      expect(screen.getByText('2026/001')).toBeTruthy()
      expect(screen.getByText('2026/002')).toBeTruthy()
    })

    expect(mockClient.listClosingDossiers).toHaveBeenCalledTimes(1)

    fireEvent.click(screen.getByRole('button', { name: /Kilitli \/ Kapalı/i }))
    expect(screen.queryByText('2026/001')).toBeNull()
    expect(screen.getByText('2026/002')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: /Tümü/i }))
    fireEvent.change(screen.getByPlaceholderText('Dosya no, konu veya DTN ara...'), {
      target: { value: 'Kırtasiye' }
    })
    expect(screen.getByText('2026/001')).toBeTruthy()
    expect(screen.queryByText('2026/002')).toBeNull()
  })

  it('closes and locks an open dossier and updates EKAP number', async () => {
    render(<DosyaKapatmaMerkeziScreen />)

    await waitFor(() => {
      expect(screen.getByText('2026/001')).toBeTruthy()
    })

    fireEvent.click(screen.getByRole('button', { name: /Kapat & Kilitle/i }))
    await waitFor(() => {
      expect(mockClient.closeClosingDossier).toHaveBeenCalledWith({ id: 1 })
      expect(mockClient.setClosingDossierLock).toHaveBeenCalledWith({
        id: 1,
        isLocked: 1,
        lockReason: 'Aylık kapanış ve EKAP hazırlığı tamamlandı'
      })
    })

    fireEvent.click(screen.getByRole('button', { name: /EKAP No Gir/i }))
    const input = await screen.findByPlaceholderText('Örn: 2026/123456')
    fireEvent.change(input, { target: { value: '2026/DT-555' } })
    fireEvent.click(screen.getByRole('button', { name: /Kaydet/i }))

    await waitFor(() => {
      expect(mockClient.updateClosingDossierEkap).toHaveBeenCalledWith({
        id: 1,
        ekapNo: '2026/DT-555',
        isEkapSent: 0
      })
    })
  })

  it('switches between table, grid, and list views and sorts asc/desc', async () => {
    render(<DosyaKapatmaMerkeziScreen />)

    await waitFor(() => {
      expect(screen.getByText('2026/001')).toBeTruthy()
      expect(screen.getByText('2026/002')).toBeTruthy()
    })

    // Sort by amount DESC (80.000 before 50.000)
    fireEvent.change(screen.getByLabelText('Sıralama ölçütü'), {
      target: { value: 'amount' }
    })
    let rows = screen.getAllByRole('row')
    expect(rows[1].textContent).toContain('2026/002')
    expect(rows[2].textContent).toContain('2026/001')

    // Toggle to ASC (50.000 before 80.000)
    fireEvent.click(screen.getByRole('button', { name: /Azalan sıralama/i }))
    rows = screen.getAllByRole('row')
    expect(rows[1].textContent).toContain('2026/001')
    expect(rows[2].textContent).toContain('2026/002')

    // Click table header to toggle amount back to DESC
    fireEvent.click(screen.getByRole('button', { name: /^Yaklaşık Maliyet$/i }))
    rows = screen.getAllByRole('row')
    expect(rows[1].textContent).toContain('2026/002')

    // Switch to grid view
    fireEvent.click(screen.getByRole('button', { name: 'Kart (Grid) görünümü' }))
    expect(screen.queryByRole('table')).toBeNull()
    expect(screen.getByText('2026/001')).toBeTruthy()
    expect(screen.getByText('2026/002')).toBeTruthy()

    // Switch to list view
    fireEvent.click(screen.getByRole('button', { name: 'Liste görünümü' }))
    expect(screen.queryByRole('table')).toBeNull()
    expect(screen.getByText('2026/001')).toBeTruthy()
    expect(screen.getByText('2026/002')).toBeTruthy()

    // Switch back to table view
    fireEvent.click(screen.getByRole('button', { name: 'Tablo görünümü' }))
    expect(screen.getByRole('table')).toBeTruthy()
  })

  it('displays transferred dossier badges and filters by legacy tab', async () => {
    mockClient.listClosingDossiers.mockResolvedValue({
      success: true,
      data: [
        ...sampleRows,
        {
          id: 3,
          temin_no: '2025/099',
          konu: 'Arşivden Aktarılan Alım',
          tur: 'mal',
          yaklasik_maliyet: 12000,
          status: 'kapandi',
          is_locked: 1,
          dosya_kapali_mi: 1,
          kayit_kaynagi: 'eski_sistem',
          kaynak_kayit_id: 42,
          lock_reason: 'eski_aktarim_imzali',
          ekap_no: '',
          is_ekap_sent: 0,
          ready_count: 0
        },
        {
          id: 4,
          temin_no: '2025/1',
          konu: 'Lisans Sözleşmesi',
          tur: 'hizmet',
          yaklasik_maliyet: 8333,
          temin_tarihi: '2025-10-22',
          status: 'devam_ediyor',
          is_locked: 0,
          dosya_kapali_mi: 0,
          kayit_kaynagi: 'eski_sistem',
          kaynak_kayit_id: 183259,
          ekap_no: '',
          is_ekap_sent: 0,
          ready_count: 10
        }
      ]
    })

    render(<DosyaKapatmaMerkeziScreen />)

    await waitFor(() => {
      expect(screen.getByText('2025/099')).toBeTruthy()
      expect(screen.getByText('2025/1')).toBeTruthy()
    })

    expect(screen.getAllByText('Aktarıldı').length).toBe(2)
    expect(screen.getByText('#42')).toBeTruthy()
    expect(screen.queryByText('Önceki Dönem')).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: /Aktarılanlar \(2\)/i }))
    expect(screen.getByText('2025/099')).toBeTruthy()
    expect(screen.getByText('2025/1')).toBeTruthy()
    expect(screen.queryByText('2026/001')).toBeNull()
    expect(screen.queryByText('2026/002')).toBeNull()
  })

  it('prefixes bare numeric temin_no with dossier year', async () => {
    mockClient.listClosingDossiers.mockResolvedValue({
      success: true,
      data: [
        {
          id: 10,
          temin_no: '10',
          konu: 'Yıl Öneksiz Eski Dosya',
          tur: 'mal',
          yaklasik_maliyet: 15000,
          temin_tarihi: '2025-11-24',
          status: 'kapandi',
          is_locked: 1,
          dosya_kapali_mi: 1,
          kayit_kaynagi: 'eski_sistem',
          kaynak_kayit_id: 184795,
          ekap_no: '',
          is_ekap_sent: 0,
          ready_count: 0
        },
        {
          id: 11,
          temin_no: '5',
          butce_yili: 2025,
          konu: 'Bütçe Yıllı Eski Dosya',
          tur: 'mal',
          yaklasik_maliyet: 25000,
          temin_tarihi: '2026-01-10',
          status: 'devam_ediyor',
          is_locked: 0,
          dosya_kapali_mi: 0,
          ekap_no: '',
          is_ekap_sent: 0,
          ready_count: 0
        }
      ]
    })

    render(<DosyaKapatmaMerkeziScreen />)

    await waitFor(() => {
      expect(screen.getByText('2025/10')).toBeTruthy()
      expect(screen.getByText('2025/5')).toBeTruthy()
    })

    fireEvent.click(screen.getByRole('button', { name: /Temin No'lara Yıl Ekle \(2\)/i }))
    await waitFor(() => {
      expect(mockClient.normalizeClosingTeminNos).toHaveBeenCalledTimes(1)
    })
  })

  it('selects and deselects all dossiers including locked ones and shows bulk actions', async () => {
    render(<DosyaKapatmaMerkeziScreen />)

    await waitFor(() => {
      expect(screen.getByText('2026/001')).toBeTruthy()
      expect(screen.getByText('2026/002')).toBeTruthy()
    })

    const selectAll = screen.getByLabelText('Tüm dosyaları seç') as HTMLInputElement
    expect(selectAll.checked).toBe(false)

    // Select all (both open id 1 and locked id 2)
    fireEvent.click(selectAll)
    expect(selectAll.checked).toBe(true)
    expect((screen.getByLabelText('2026/001 dosyasını seç') as HTMLInputElement).checked).toBe(true)
    expect((screen.getByLabelText('2026/002 dosyasını seç') as HTMLInputElement).checked).toBe(true)
    expect((screen.getByLabelText('2026/002 dosyasını seç') as HTMLInputElement).disabled).toBe(false)
    expect(screen.getByText('dosya seçildi')).toBeTruthy()
    expect(screen.getByRole('button', { name: /Toplu Kapat & Kilitle \(1\)/i })).toBeTruthy()
    expect(screen.getByRole('button', { name: /Toplu Kilidi Aç \(1\)/i })).toBeTruthy()

    // Deselect all
    fireEvent.click(selectAll)
    expect(selectAll.checked).toBe(false)
    expect((screen.getByLabelText('2026/001 dosyasını seç') as HTMLInputElement).checked).toBe(false)
    expect((screen.getByLabelText('2026/002 dosyasını seç') as HTMLInputElement).checked).toBe(false)
    expect(screen.queryByText('dosya seçildi')).toBeNull()
  })
})
