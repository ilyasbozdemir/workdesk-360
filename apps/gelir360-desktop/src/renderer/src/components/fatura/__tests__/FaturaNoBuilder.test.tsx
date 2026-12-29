import React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { FaturaNoBuilder } from '../FaturaNoBuilder'

describe('FaturaNoBuilder — Tam Fatura No Yapıştırma & Tarih Uyarısı', () => {
  it('Sıra no alanına EAR2025000000156 girildiğinde seri, yıl ve sıra otomatik ayrıştırılır ve yanıp sönen tarih uyarısı gösterilir', () => {
    const onChangeFaturaNo = vi.fn()
    const onChangeFaturaTarihi = vi.fn()

    render(
      <FaturaNoBuilder
        faturaNo=""
        faturaTarihi="2026-12-09"
        onChangeFaturaNo={onChangeFaturaNo}
        onChangeFaturaTarihi={onChangeFaturaTarihi}
      />
    )

    const siraInput = screen.getByPlaceholderText('1 veya EAR2025000000156') as HTMLInputElement
    fireEvent.change(siraInput, { target: { value: 'EAR2025000000156' } })

    const seriInput = screen.getByPlaceholderText('ACA') as HTMLInputElement
    expect(seriInput.value).toBe('EAR')
    expect(siraInput.value).toBe('000000156')
    expect(onChangeFaturaTarihi).toHaveBeenCalledWith('2025-12-09')
    expect(onChangeFaturaNo).toHaveBeenCalledWith('EAR2025000000156')
    expect(
      screen.getByText(/Seri \(EAR\) ve yıl \(2025\) otomatik alındı/i)
    ).toBeTruthy()
  })
})
