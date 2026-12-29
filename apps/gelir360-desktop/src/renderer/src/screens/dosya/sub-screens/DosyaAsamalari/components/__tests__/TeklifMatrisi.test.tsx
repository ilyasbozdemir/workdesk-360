// @vitest-environment jsdom
import React from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { dialogs } from '@renderer/components/ui/alertDialogContext'
import { TeklifMatrisi } from '../TeklifMatrisi'
import type { BiddingFirm, BiddingKalem } from '../TeklifMatrisi/types'

vi.mock('@tanstack/react-router', () => ({
  Link: ({ children, to }: { children: React.ReactNode; to: string }) => (
    <a href={to}>{children}</a>
  )
}))

vi.mock('@renderer/store/workspaceStore', () => ({
  useWorkspaceStore: () => ({ activeDosyaId: 1 })
}))

vi.mock('@renderer/utils/appEvents', () => ({
  emitAppEvent: vi.fn()
}))

describe('TeklifMatrisi — Sıra Senkronizasyonu, Yön Tuşları ve Tablo Temizleme', () => {
  const firms: BiddingFirm[] = [
    { id: 10, unvan: 'Firma A Ltd.', teklif_toplami: 500 },
    { id: 20, unvan: 'Firma B A.Ş.', teklif_toplami: 0 }
  ]

  const baseItems: BiddingKalem[] = [
    { id: 1, sira_no: 1, kalem_adi: 'A4 Fotokopi Kağıdı', miktar: 10, birim: 'Paket' },
    { id: 2, sira_no: 2, kalem_adi: 'Toner Kartuş', miktar: 2, birim: 'Adet' },
    { id: 3, sira_no: 3, kalem_adi: 'Mavi Tükenmez Kalem', miktar: 50, birim: 'Adet' }
  ]

  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('1. Malzeme listesi sırası değiştiğinde Teklif Giriş Tablosu sırası anında güncellenir', () => {
    const props = {
      invitedFirms: firms,
      items: baseItems,
      bids: { '1_10': 50 },
      getEstimatedCostTotal: () => 500,
      getLowestBidInfo: () => ({ price: 50, firmaId: 10 }),
      getAverageBid: () => 50,
      handlePriceChange: vi.fn().mockResolvedValue(undefined),
      onClearBids: vi.fn().mockResolvedValue(undefined),
      hesaplamaEsasi: 'En Düşük Fiyat'
    }

    const { rerender } = render(<TeklifMatrisi {...props} />)

    const initialTitles = screen
      .getAllByTitle(/A4 Fotokopi Kağıdı|Toner Kartuş|Mavi Tükenmez Kalem/)
      .map((el) => el.getAttribute('title'))
    expect(initialTitles).toEqual([
      'A4 Fotokopi Kağıdı',
      'Toner Kartuş',
      'Mavi Tükenmez Kalem'
    ])

    // Malzeme listesinde sıra değiştirildi (3. kalem en başa alındı)
    const reorderedItems: BiddingKalem[] = [
      { ...baseItems[2], sira_no: 1 },
      { ...baseItems[0], sira_no: 2 },
      { ...baseItems[1], sira_no: 3 }
    ]

    rerender(<TeklifMatrisi {...props} items={reorderedItems} />)

    const updatedTitles = screen
      .getAllByTitle(/A4 Fotokopi Kağıdı|Toner Kartuş|Mavi Tükenmez Kalem/)
      .map((el) => el.getAttribute('title'))
    expect(updatedTitles).toEqual([
      'Mavi Tükenmez Kalem',
      'A4 Fotokopi Kağıdı',
      'Toner Kartuş'
    ])
  })

  it('2. Firma bazlı görünümde ArrowDown, ArrowUp ve Tab tuşları malzeme sırasına göre alanlar içinde gezinir', () => {
    render(
      <TeklifMatrisi
        invitedFirms={firms}
        items={baseItems}
        bids={{ '1_10': 50 }}
        getEstimatedCostTotal={() => 500}
        getLowestBidInfo={() => ({ price: 50, firmaId: 10 })}
        getAverageBid={() => 50}
        handlePriceChange={vi.fn().mockResolvedValue(undefined)}
        hesaplamaEsasi="Ortalama"
      />
    )

    const inputs = screen.getAllByTitle('Fiyat Gir') as HTMLInputElement[]
    expect(inputs).toHaveLength(3)

    inputs[0].focus()
    expect(document.activeElement).toBe(inputs[0])

    fireEvent.keyDown(inputs[0], { key: 'ArrowDown' })
    expect(document.activeElement).toBe(inputs[1])

    fireEvent.keyDown(inputs[1], { key: 'Tab' })
    expect(document.activeElement).toBe(inputs[2])

    fireEvent.keyDown(inputs[2], { key: 'ArrowUp' })
    expect(document.activeElement).toBe(inputs[1])

    // İlk elemanda ArrowUp ekran dışına çıkarmaz
    fireEvent.keyDown(inputs[1], { key: 'ArrowUp' })
    expect(document.activeElement).toBe(inputs[0])
    fireEvent.keyDown(inputs[0], { key: 'ArrowUp' })
    expect(document.activeElement).toBe(inputs[0])
  })

  it('3. Fiyatları Temizle ve Tabloyu Temizle butonları onay sonrası onClearBids çağırır', async () => {
    const onClearBids = vi.fn().mockResolvedValue(undefined)
    const confirmSpy = vi.spyOn(dialogs, 'confirm').mockResolvedValue(true)

    render(
      <TeklifMatrisi
        invitedFirms={firms}
        items={baseItems}
        bids={{ '1_10': 50, '2_10': 100 }}
        getEstimatedCostTotal={() => 700}
        getLowestBidInfo={() => ({ price: 50, firmaId: 10 })}
        getAverageBid={() => 50}
        handlePriceChange={vi.fn().mockResolvedValue(undefined)}
        onClearBids={onClearBids}
        hesaplamaEsasi="Ortalama"
      />
    )

    // Firma Bazlı görünümde seçili firma (id: 10) için temizle
    const clearFirmBtn = screen.getByRole('button', { name: /Fiyatları Temizle/i })
    fireEvent.click(clearFirmBtn)
    await waitFor(() => {
      expect(confirmSpy).toHaveBeenCalled()
      expect(onClearBids).toHaveBeenCalledWith(10)
    })

    // Tüm Teklifler (Tablo) görünümünde tüm tabloyu temizle
    fireEvent.click(screen.getByRole('button', { name: /Tüm Teklifler/i }))
    const clearTableBtn = screen.getByRole('button', { name: /Tabloyu Temizle/i })
    fireEvent.click(clearTableBtn)
    await waitFor(() => {
      expect(onClearBids).toHaveBeenCalledWith()
    })

    confirmSpy.mockRestore()
  })
})
