import React from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import DenetimMasasiScreen from '../index.screen'

const mockClient = {
  loadDenetimMasasiOverview: vi.fn(),
  loadDenetimMasasiDosyaDetail: vi.fn(),
  toggleDenetimMasasiDosyaCompleted: vi.fn()
}

vi.mock('../../../services/procurement/procurementClient', () => ({
  getProcurementClient: () => mockClient
}))

vi.mock('../../../store/workspaceStore', () => ({
  useWorkspaceStore: () => ({
    activeDosyaId: 10,
    setActiveDosyaId: vi.fn()
  })
}))

vi.mock('../../../store/tabStore', () => ({
  useTabStore: (selector: any) => selector({ activeTabPath: '/denetim-masasi' })
}))

vi.mock('../../dosya/sub-screens/DosyaAsamalari/useDosyaAsamasiSablons', () => ({
  useDosyaAsamasiSablons: () => ({
    sablons: [{ id: 1, kod: 'onay_belgesi', ad: 'Onay Belgesi', dosya_adi: 'onay_belgesi.html' }],
    handleOpenPreviewForSablon: vi.fn(),
    quickPrint: vi.fn()
  })
}))

vi.mock('../../../store/globalDocumentPreviewStore', () => ({
  useGlobalDocumentPreviewStore: (selector: any) => selector({ openDocument: vi.fn() })
}))

vi.mock('../../../store/printQueueStore', () => {
  const hook = (selector: any) => selector({ items: [] })
  hook.getState = () => ({
    getDocumentStatus: () => 'none',
    removeFromQueue: vi.fn(),
    markAsPrinted: vi.fn()
  })
  return { usePrintQueueStore: hook }
})

vi.mock('../../../services/print/OutputProfileService', () => ({
  outputProfileService: {
    load: vi.fn().mockResolvedValue({ profiles: [], templateDefaults: {} }),
    save: vi.fn().mockResolvedValue(undefined),
    resolveProfileForTemplate: () => ({ id: 'default', name: 'Standart A4' })
  }
}))

vi.mock('../../../services/print/DocumentPackageService', () => ({
  documentPackageService: {
    loadPackages: vi.fn().mockReturnValue([
      {
        id: 'pkg-1',
        name: 'Temel Paket',
        description: 'Test paketi',
        items: { onay_belgesi: { included: true, printCopies: 2 } }
      }
    ])
  }
}))

vi.mock('../../../services/print/PrinterPreferenceService', () => ({
  printerPreferenceService: {
    getJobHistory: vi.fn().mockReturnValue([])
  }
}))

vi.mock('../../../services/print/DistributionService', () => ({
  distributionService: {
    list: vi.fn().mockReturnValue([])
  }
}))

vi.mock('../../system/taslak-yoneticisi/taslak-yoneticisi.screen', () => ({
  default: () => <div data-testid="taslak-yoneticisi">TaslakYoneticisi</div>
}))

vi.mock('../../dosya/sub-screens/DosyaEvrakAkisi', () => ({
  DosyaEvrakAkisiScreen: () => <div data-testid="dosya-evrak-akisi">DosyaEvrakAkisiScreen</div>
}))

vi.mock('../tabs/GenelBakisTab', () => ({
  GenelBakisTab: ({ activeDosya, stats, auditReport, onToggleDosyaCompleted }: any) => (
    <div data-testid="genel-bakis-tab">
      <span>Dosya:{activeDosya?.temin_no || '-'}</span>
      <span>Toplam:{stats.activeDossiersCount}</span>
      <span>Bekleyen:{stats.pendingDossiersCount}</span>
      <span>Tamamlanan:{stats.completedDossiersCount}</span>
      <span>EksikYasak:{auditReport.totalMissingYasaklilikCount}</span>
      <span>SifirSnap:{auditReport.totalZeroSnapshotDossiers}</span>
      <span>Faturalar:{stats.invoicesCount}</span>
      <button
        type="button"
        onClick={() => onToggleDosyaCompleted({ id: 10, durum_asama_id: 3, status: 'devam_ediyor' })}
      >
        Dosyayı Tamamla
      </button>
    </div>
  )
}))

vi.mock('../tabs/MerkeziBelgelerTab', () => ({
  MerkeziBelgelerTab: ({ snapshots, attachments }: any) => (
    <div data-testid="merkezi-belgeler-tab">
      <span>Snapshots:{snapshots.length}</span>
      <span>Attachments:{attachments.length}</span>
    </div>
  )
}))

vi.mock('../tabs/CiktiProfilleriTab', () => ({
  CiktiProfilleriTab: () => <div data-testid="cikti-profilleri-tab">CiktiProfilleriTab</div>
}))

vi.mock('../tabs/DagitmaMerkeziTab', () => ({
  DagitmaMerkeziTab: ({ invitedFirms }: any) => (
    <div data-testid="dagitim-merkezi-tab">Firmalar:{invitedFirms.length}</div>
  )
}))

vi.mock('../tabs/GelenFaturalarTab', () => ({
  GelenFaturalarTab: ({ faturalar }: any) => (
    <div data-testid="gelen-faturalar-tab">FaturaSayisi:{faturalar.length}</div>
  )
}))

vi.mock('../tabs/YazdirmaMerkeziTab', () => ({
  YazdirmaMerkeziTab: () => <div data-testid="yazdirma-merkezi-tab">YazdirmaMerkeziTab</div>
}))

vi.mock('../tabs/GecmisTab', () => ({
  GecmisTab: () => <div data-testid="gecmis-tab">GecmisTab</div>
}))

describe('DenetimMasasiScreen', () => {
  const mockInvoke = vi.fn()

  beforeEach(() => {
    vi.clearAllMocks()
    ;(window as any).electron = {
      ipcRenderer: {
        invoke: mockInvoke
      }
    }
    mockInvoke.mockImplementation(async (channel: string) => {
      if (channel === 'fatura:list') {
        return { success: true, data: [{ id: 1, fatura_no: 'F-001' }] }
      }
      return { success: true, data: [] }
    })

    mockClient.loadDenetimMasasiOverview.mockResolvedValue({
      success: true,
      data: {
        dossierStats: { total: 2, completed: 1 },
        allDossiers: [
          { id: 10, temin_no: '2026/10', ready_count: 1 },
          { id: 20, temin_no: '2026/20', ready_count: 0 }
        ],
        recurringBidders: [
          {
            firma_id: 1,
            unvan: 'Alfa Ltd',
            vergi_no: '1111111111',
            dosya_sayisi: 2,
            teklif_sayisi: 2,
            kazanma_sayisi: 1,
            yasaklilik_eksik_sayisi: 3,
            toplam_kazanilan_tutar: 1500
          }
        ],
        typeBreakdown: [{ tur: 'mal', dosya_sayisi: 2, toplam_tutar: 1500 }],
        lowCompetitionDossiers: []
      }
    })

    mockClient.loadDenetimMasasiDosyaDetail.mockResolvedValue({
      success: true,
      data: {
        activeDosya: { id: 10, temin_no: '2026/10', konu: 'Kırtasiye Alımı' },
        snapshots: [{ id: 1, sablon_kodu: 'onay_belgesi', updated_at: '2026-02-01' }],
        attachments: [{ id: 5, dosya_adi: 'ek.pdf', dosya_yolu: '/tmp/ek.pdf' }],
        invitedFirms: [{ id: 1, firma_id: 1, unvan: 'Alfa Ltd', vergi_no: '1111111111' }]
      }
    })

    mockClient.toggleDenetimMasasiDosyaCompleted.mockResolvedValue({
      success: true,
      data: {
        dosyaId: 10,
        durum_asama_id: 5,
        status: 'tamamlandi',
        updated_at: '2026-02-02T00:00:00Z'
      }
    })
  })

  it('loads overview and active dosya detail via procurement IPC client and preserves derived counts', async () => {
    render(<DenetimMasasiScreen />)

    await waitFor(() => {
      expect(screen.getByText('Dosya:2026/10')).toBeTruthy()
    })

    expect(mockClient.loadDenetimMasasiOverview).toHaveBeenCalledTimes(1)
    expect(mockClient.loadDenetimMasasiDosyaDetail).toHaveBeenCalledWith(10)
    expect(mockInvoke).toHaveBeenCalledWith('fatura:list', { temin_dosya_id: 10 })
    expect(screen.getByText('Toplam:2')).toBeTruthy()
    expect(screen.getByText('Bekleyen:1')).toBeTruthy()
    expect(screen.getByText('Tamamlanan:1')).toBeTruthy()
    expect(screen.getByText('EksikYasak:3')).toBeTruthy()
    expect(screen.getByText('SifirSnap:1')).toBeTruthy()
    expect(screen.getByText('Faturalar:1')).toBeTruthy()
  })

  it('triggers toggleDenetimMasasiDosyaCompleted and refreshes data', async () => {
    render(<DenetimMasasiScreen />)
    await waitFor(() => {
      expect(screen.getByText('Dosya:2026/10')).toBeTruthy()
    })

    fireEvent.click(screen.getByRole('button', { name: 'Dosyayı Tamamla' }))

    await waitFor(() => {
      expect(mockClient.toggleDenetimMasasiDosyaCompleted).toHaveBeenCalledWith({
        dosyaId: 10,
        isDone: false
      })
      expect(mockClient.loadDenetimMasasiOverview).toHaveBeenCalledTimes(2)
    })
  })

  it('switches tabs and belgelerView / paketlerView sub-views', async () => {
    render(<DenetimMasasiScreen />)
    await waitFor(() => {
      expect(screen.getByTestId('genel-bakis-tab')).toBeTruthy()
    })

    // 2. Merkezi Belgeler -> tablo / akis
    fireEvent.click(screen.getByRole('button', { name: '2. Merkezi Belgeler' }))
    expect(screen.getByTestId('merkezi-belgeler-tab')).toBeTruthy()
    expect(screen.getByText('Snapshots:1')).toBeTruthy()
    expect(screen.getByText('Attachments:1')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Dosya Evrak Akışı' }))
    expect(screen.getByTestId('dosya-evrak-akisi')).toBeTruthy()

    // 3. Çıktı Profilleri -> duzenle / profiller / taslaklar
    fireEvent.click(screen.getByRole('button', { name: '3. Çıktı Profilleri' }))
    expect(screen.getByTestId('cikti-profilleri-tab')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Paket Özeti' }))
    expect(screen.getByText('Temel Paket')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: /Çıktı Paketleri & Hızlı Erişim/ }))
    expect(screen.getByTestId('taslak-yoneticisi')).toBeTruthy()

    // 4. Dağıtım Merkezi
    fireEvent.click(screen.getByRole('button', { name: '4. Dağıtım Merkezi' }))
    expect(screen.getByText('Firmalar:1')).toBeTruthy()

    // 5. Gelen Faturalar
    fireEvent.click(screen.getByRole('button', { name: '5. Gelen Faturalar' }))
    expect(screen.getByText('FaturaSayisi:1')).toBeTruthy()

    // 6. Yazdırma Merkezi
    fireEvent.click(screen.getByRole('button', { name: '6. Yazdırma Merkezi' }))
    expect(screen.getByTestId('yazdirma-merkezi-tab')).toBeTruthy()

    // 7. Geçmiş
    fireEvent.click(screen.getByRole('button', { name: '7. Geçmiş' }))
    expect(screen.getByTestId('gecmis-tab')).toBeTruthy()
  })
})
