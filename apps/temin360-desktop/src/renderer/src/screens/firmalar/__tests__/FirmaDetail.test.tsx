import React from 'react'
import { describe, expect, it, vi, beforeEach } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { FirmaDetail, type FirmaDetailRecord } from '../components/FirmaDetail'

vi.mock('../firmalar.hooks', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../firmalar.hooks')>()
  return {
    ...actual,
    useFirmaKisileriHooks: vi.fn(() => ({
      kisiler: [
        {
          id: 1,
          firma_id: 7,
          ad_soyad: 'Ahmet Yılmaz',
          gorev: 'Genel Müdür',
          kisi_rolu: 'Yetkili',
          imza_yetkilisi_mi: 1,
          birincil_mi: 1,
          cep_telefonu: '0532 111 22 33',
          email: 'ahmet@ornek.com',
          aktif_mi: 1
        }
      ],
      isLoadingKisiler: false,
      addKisi: vi.fn(),
      updateKisi: vi.fn(),
      deactivateKisi: vi.fn(),
      setPrimaryKisi: vi.fn()
    })),
    useFirmaIliskiOzeti: vi.fn(() => ({
      iliskiOzeti: {
        teminTeklifSayisi: 4,
        kazanilanDosyaSayisi: 2,
        ihaleKayitSayisi: 0,
        faturaSayisi: 3,
        kisiSayisi: 1,
        bankaHesabiSayisi: 2,
        iletisimNotuSayisi: 5
      },
      isLoadingIliskiOzeti: false,
      isIliskiOzetiError: false,
      refetchIliskiOzeti: vi.fn()
    })),
    useFirmaNotlariHooks: vi.fn(() => ({
      notlar: [],
      isLoadingNotlar: false,
      addNot: vi.fn(),
      deleteNot: vi.fn()
    }))
  }
})

vi.mock('../components/FirmaKisilerTab', () => ({
  FirmaKisilerTab: ({ firmaId }: { firmaId: number }) => (
    <div data-testid="tab-kisiler">Kişiler Sekmesi #{firmaId}</div>
  )
}))
vi.mock('../components/FirmaBankaHesaplariTab', () => ({
  FirmaBankaHesaplariTab: ({ firmaId }: { firmaId: number }) => (
    <div data-testid="tab-banka">Banka Sekmesi #{firmaId}</div>
  )
}))
vi.mock('../components/FirmaGecmisTeminler', () => ({
  FirmaGecmisTeminler: ({ firmaId }: { firmaId: number }) => (
    <div data-testid="tab-teminler">Teminler Sekmesi #{firmaId}</div>
  )
}))
vi.mock('../components/FirmaFaturalariTab', () => ({
  FirmaFaturalariTab: ({ firmaId }: { firmaId: number }) => (
    <div data-testid="tab-faturalar">Faturalar Sekmesi #{firmaId}</div>
  )
}))

const sampleFirma: FirmaDetailRecord = {
  id: 7,
  firma_kodu: '0007',
  firma_tipi: 'TUZEL',
  unvan: 'Örnek Medikal Ticaret Ltd. Şti.',
  sirket_turu: 'Limited',
  uyrugu: 'T.C.',
  istigal_konusu: 'Tıbbi sarf malzeme ve laboratuvar cihazları',
  vergi_dairesi: 'Çankaya',
  vergi_no: '1234567890',
  mersis_no: '0123456789000011',
  telefon: '0312 444 00 00',
  email: 'info@ornek.com',
  adres: 'Atatürk Bulvarı No:12',
  ilce: 'Çankaya',
  il: 'Ankara',
  posta_kodu: '06510',
  imza_yetkilisi: 'Ahmet Yılmaz',
  imza_sirkuleri_bitis_tarihi: '2020-01-01', // süresi dolmuş
  e_fatura_mukellefi_mi: 1,
  aktif_mi: 1,
  deneyim_skoru: 4,
  kalite_skoru: 5,
  odeme_disiplini: 1,
  kara_liste: 0,
  created_at: '2025-01-15 10:00:00',
  updated_at: '2026-02-20 14:30:00'
}

function renderWithQuery(ui: React.ReactElement) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>)
}

describe('FirmaDetail bileşeni', () => {
  beforeEach(() => {
    cleanup()
  })

  it('loading durumunu (skeleton) gösterir', () => {
    renderWithQuery(
      <FirmaDetail
        firmaId={7}
        firma={null}
        isLoading={true}
        isError={false}
        onRetry={vi.fn()}
        onBack={vi.fn()}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
        onToggleAktiflik={vi.fn()}
      />
    )
    expect(screen.getByLabelText('Firma yükleniyor')).toBeTruthy()
  })

  it('error durumunu gösterir ve Tekrar Dene aksiyonunu tetikler', () => {
    const onRetry = vi.fn()
    renderWithQuery(
      <FirmaDetail
        firmaId={7}
        firma={null}
        isLoading={false}
        isError={true}
        errorMessage="Veritabanı erişim hatası"
        onRetry={onRetry}
        onBack={vi.fn()}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
        onToggleAktiflik={vi.fn()}
      />
    )
    expect(screen.getByText('Firma bilgileri yüklenemedi')).toBeTruthy()
    expect(screen.getByText('Veritabanı erişim hatası')).toBeTruthy()
    fireEvent.click(screen.getByText('Tekrar Dene'))
    expect(onRetry).toHaveBeenCalledTimes(1)
  })

  it('firma bulunamadığında boş/not-found durumunu gösterir ve listeye dönüş sağlar', () => {
    const onBack = vi.fn()
    renderWithQuery(
      <FirmaDetail
        firmaId={999}
        firma={null}
        isLoading={false}
        isError={false}
        onRetry={vi.fn()}
        onBack={onBack}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
        onToggleAktiflik={vi.fn()}
      />
    )
    expect(screen.getByText('Firma bulunamadı')).toBeTruthy()
    fireEvent.click(screen.getByText('Firma Listesine Dön'))
    expect(onBack).toHaveBeenCalledTimes(1)
  })

  it('firma bilgilerini, uyarıları, aksiyonları ve sekmeleri doğru çalıştırır', () => {
    const onBack = vi.fn()
    const onEdit = vi.fn()
    const onDelete = vi.fn()
    const onToggleAktiflik = vi.fn()

    const { rerender } = renderWithQuery(
      <FirmaDetail
        firmaId={7}
        firma={sampleFirma}
        isLoading={false}
        isError={false}
        onRetry={vi.fn()}
        onBack={onBack}
        onEdit={onEdit}
        onDelete={onDelete}
        onToggleAktiflik={onToggleAktiflik}
      />
    )

    // Üst bilgi & bölümler
    expect(screen.getAllByText('Örnek Medikal Ticaret Ltd. Şti.').length).toBeGreaterThan(0)
    expect(screen.getAllByText('1234567890').length).toBeGreaterThan(0)
    expect(screen.getByText('Genel Bilgiler')).toBeTruthy()
    expect(screen.getByText('İletişim Bilgileri')).toBeTruthy()
    expect(screen.getByText('Adres ve Vergi Bilgileri')).toBeTruthy()
    expect(screen.getByText('Firma Yetkilileri')).toBeTruthy()
    // Doğrudan temin mevzuat & uyarılar bölümü
    expect(screen.getByText(/Doğrudan Temin Mevzuat & Uyarılar/i)).toBeTruthy()
    expect(screen.getByText('%20 İş Artışı / İş Eksilişi Yoktur')).toBeTruthy()
    expect(screen.getByText('Kısımlara Bölme Yasağı')).toBeTruthy()
    // İmza sirküleri süresi dolmuş uyarısı
    expect(screen.getAllByText(/İmza sirküleri süresi dolmuş/i).length).toBeGreaterThan(0)

    // Araç çubuğu aksiyonları
    fireEvent.click(screen.getByText('Düzenle'))
    expect(onEdit).toHaveBeenCalledWith(sampleFirma)

    fireEvent.click(screen.getByText('Sil'))
    expect(onDelete).toHaveBeenCalledWith(sampleFirma)

    fireEvent.click(screen.getByText('Pasife Al'))
    expect(onToggleAktiflik).toHaveBeenCalledWith(sampleFirma)

    fireEvent.click(screen.getByText('Firmalar'))
    expect(onBack).toHaveBeenCalledTimes(1)

    // Sekme geçişi (Temin Geçmişi)
    fireEvent.click(screen.getByRole('tab', { name: /Temin Geçmişi/i }))
    expect(screen.getByTestId('tab-teminler')).toBeTruthy()

    // Güncelleme sonrası taze veri (pasif + yeni unvan + kara liste) anında yansır
    const updatedFirma: FirmaDetailRecord = {
      ...sampleFirma,
      unvan: 'Örnek Medikal A.Ş.',
      aktif_mi: 0,
      kara_liste: 1,
      kara_liste_neden: 'Teslimat gecikmesi'
    }
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    rerender(
      <QueryClientProvider client={qc}>
        <FirmaDetail
          firmaId={7}
          firma={updatedFirma}
          isLoading={false}
          isError={false}
          onRetry={vi.fn()}
          onBack={onBack}
          onEdit={onEdit}
          onDelete={onDelete}
          onToggleAktiflik={onToggleAktiflik}
        />
      </QueryClientProvider>
    )
    expect(screen.getAllByText('Örnek Medikal A.Ş.').length).toBeGreaterThan(0)
    expect(screen.getByText(/Bu firma pasif durumda/i)).toBeTruthy()
    expect(screen.getByText(/Yasaklı \/ Kara Listedeki Firma/i)).toBeTruthy()
    expect(screen.getByText(/Teslimat gecikmesi/i)).toBeTruthy()
  })
})
