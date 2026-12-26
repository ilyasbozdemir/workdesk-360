import React from 'react'
import { describe, expect, it, beforeEach } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { DogrudanTeminMevzuatUyarisi } from '../DogrudanTeminMevzuatUyarisi'

describe('DogrudanTeminMevzuatUyarisi', () => {
  beforeEach(() => {
    cleanup()
  })

  it('compact modda %20 iş artışı uyarısını gösterir ve Detay ile maddeleri açıp kapatır', () => {
    render(<DogrudanTeminMevzuatUyarisi variant="compact" />)

    expect(screen.getByRole('note', { name: /Doğrudan temin mevzuat uyarısı/i })).toBeTruthy()
    expect(screen.getByText(/%20 iş artışı \/ eksilişi yoktur/i)).toBeTruthy()
    expect(screen.queryByText('Kısımlara Bölme Yasağı')).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: /Detay/i }))
    expect(screen.getByText('Kısımlara Bölme Yasağı')).toBeTruthy()
    expect(screen.getByText('EKAP Yasaklılık ve Kara Liste Kontrolü')).toBeTruthy()
    expect(screen.getByText('EKAP Bildirim Zorunluluğu')).toBeTruthy()
    expect(screen.getByText('Alım Türüne Göre Teslim ve Kabul')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: /Gizle/i }))
    expect(screen.queryByText('Kısımlara Bölme Yasağı')).toBeNull()
  })

  it('detail modda tüm mevzuat maddelerini ve firma özel uyarılarını gösterir', () => {
    render(
      <DogrudanTeminMevzuatUyarisi
        variant="detail"
        karaListe={true}
        imzaSirkuleriDurumu="suresi_doldu"
      />
    )

    expect(screen.getByText('%20 İş Artışı / İş Eksilişi Yoktur')).toBeTruthy()
    expect(screen.getByText('Vergi ve SGK Borcu Teyidi')).toBeTruthy()
    expect(screen.getByText('EKAP Bildirim Zorunluluğu')).toBeTruthy()
    expect(screen.getByText('Alım Türüne Göre Teslim ve Kabul')).toBeTruthy()
    expect(screen.getByText(/Bu firma kara listededir/i)).toBeTruthy()
    expect(screen.getByText(/İmza sirküleri süresi dolmuş/i)).toBeTruthy()
  })
})
