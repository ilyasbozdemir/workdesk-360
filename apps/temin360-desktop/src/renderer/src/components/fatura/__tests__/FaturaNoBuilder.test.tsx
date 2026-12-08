import React, { useState } from 'react'
import { describe, expect, it } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { FaturaNoBuilder } from '../FaturaNoBuilder'

function Wrapper({ initialNo, initialDate }: { initialNo: string; initialDate: string }) {
  const [no, setNo] = useState(initialNo)
  const [date, setDate] = useState(initialDate)
  return (
    <div>
      <FaturaNoBuilder
        faturaNo={no}
        faturaTarihi={date}
        onChangeFaturaNo={setNo}
        onChangeFaturaTarihi={setDate}
        seriler={[
          { kod: 'ACA', varsayilan: true, aktif: true },
          { kod: 'WEB', varsayilan: false, aktif: true }
        ]}
      />
      <div data-testid="committed-no">{no}</div>
    </div>
  )
}

describe('FaturaNoBuilder', () => {
  it('mevcut OZC2026000000044 faturasının seri önekini düzenlemeye izin verir ve geri atmaz', () => {
    render(<Wrapper initialNo="OZC2026000000044" initialDate="2026-12-08" />)

    const seriInput = screen.getByPlaceholderText('ACA') as HTMLInputElement
    expect(seriInput.value).toBe('OZC')

    // Kullanıcı silip yeni önek yazarken eski değere geri dönmemeli
    fireEvent.change(seriInput, { target: { value: 'OZ' } })
    expect(seriInput.value).toBe('OZ')

    fireEvent.change(seriInput, { target: { value: 'aca' } })
    expect(seriInput.value).toBe('ACA')
    expect(screen.getByTestId('committed-no').textContent).toBe('ACA2026000000044')
  })

  it('önceki girilen klasik fatura numarasını silmez, mevcut değeri korur ve seri+sıra girilince günceller', () => {
    render(<Wrapper initialNo="000777" initialDate="2026-12-08" />)

    // Eski fatura numarası silinmemeli ve önizlemede görünmeli
    expect(screen.getByTestId('committed-no').textContent).toBe('000777')
    expect(screen.getByText('Mevcut: 000777')).toBeTruthy()

    const seriInput = screen.getByPlaceholderText('ACA') as HTMLInputElement
    const siraInput = screen.getByPlaceholderText('1') as HTMLInputElement

    fireEvent.change(seriInput, { target: { value: 'WEB' } })
    // Sıra henüz girilmediği için mevcut fatura no korunmalı
    expect(screen.getByTestId('committed-no').textContent).toBe('000777')

    fireEvent.change(siraInput, { target: { value: '12' } })
    expect(screen.getByTestId('committed-no').textContent).toBe('WEB2026000000012')
  })
})
