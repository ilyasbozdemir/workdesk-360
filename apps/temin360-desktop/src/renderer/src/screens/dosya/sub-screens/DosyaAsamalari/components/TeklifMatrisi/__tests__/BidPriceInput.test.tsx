// @vitest-environment jsdom
import React from 'react'
import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { BidPriceInput } from '../BidPriceInput'

describe('BidPriceInput — boş/0 girişi mevcut fiyatı silmez', () => {
  it('boş bırakılıp blur edilirse mevcut fiyat korunur ve onChange çağrılmaz', () => {
    const onChange = vi.fn()
    render(<BidPriceInput initialValue={1500} onChange={onChange} isLowest={false} />)

    const input = screen.getByTitle('Fiyat Gir')
    fireEvent.focus(input)
    fireEvent.change(input, { target: { value: '' } })
    fireEvent.blur(input)

    expect(onChange).not.toHaveBeenCalled()
    expect((input as HTMLInputElement).value).toBe('1.500,00')
  })

  it('0 girilip blur edilirse mevcut fiyat silinmez ve onChange çağrılmaz', () => {
    const onChange = vi.fn()
    render(<BidPriceInput initialValue={1500} onChange={onChange} isLowest={false} />)

    const input = screen.getByTitle('Fiyat Gir')
    fireEvent.focus(input)
    fireEvent.change(input, { target: { value: '0' } })
    fireEvent.blur(input)

    expect(onChange).not.toHaveBeenCalled()
    expect((input as HTMLInputElement).value).toBe('1.500,00')
  })

  it('geçerli yeni fiyat girilirse onChange yeni değerle çağrılır', () => {
    const onChange = vi.fn()
    render(<BidPriceInput initialValue={1500} onChange={onChange} isLowest={false} />)

    const input = screen.getByTitle('Fiyat Gir')
    fireEvent.focus(input)
    fireEvent.change(input, { target: { value: '2.500,50' } })
    fireEvent.blur(input)

    expect(onChange).toHaveBeenCalledTimes(1)
    expect(onChange).toHaveBeenCalledWith('2500.5')
  })
})
