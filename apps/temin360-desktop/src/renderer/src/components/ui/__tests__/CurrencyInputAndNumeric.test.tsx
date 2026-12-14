import React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { CurrencyInput } from '../CurrencyInput'
import {
  evaluateCalculatorExpression,
  parseTurkishNumber,
  sanitizeNumericDraft
} from '../../../utils/numericInput'

describe('Ortak Sayısal Input ve Fiyat Hesap Makinesi (#109)', () => {
  it('sanitizeNumericDraft geçersiz karakterleri ve mükerrer virgül/noktaları engeller', () => {
    expect(sanitizeNumericDraft('12abc,5,7')).toBe('12,57')
    expect(sanitizeNumericDraft('1..250,,50')).toBe('1.250,50')
    expect(sanitizeNumericDraft(',5')).toBe('0,5')
    expect(sanitizeNumericDraft('-15,25', { allowNegative: true })).toBe('-15,25')
    expect(sanitizeNumericDraft('-15,25', { allowNegative: false })).toBe('15,25')
  })

  it('parseTurkishNumber Türkçe ve noktalı ondalıkları tutarlı çözer', () => {
    expect(parseTurkishNumber('1.250,50')).toBe(1250.5)
    expect(parseTurkishNumber('10,336', 2)).toBe(10.34)
    expect(parseTurkishNumber('10.5', 2)).toBe(10.5)
    expect(parseTurkishNumber('bozuk')).toBe(0)
  })

  it('evaluateCalculatorExpression güvenli aritmetik hesaplama yapar', () => {
    expect(evaluateCalculatorExpression('3 * 10,50 + 25')).toEqual({ ok: true, value: 56.5 })
    expect(evaluateCalculatorExpression('(100 + 50) / 2')).toEqual({ ok: true, value: 75 })
    expect(evaluateCalculatorExpression('10 / 0').ok).toBe(false)
    expect(evaluateCalculatorExpression('alert(1)').ok).toBe(false)
  })

  it('CurrencyInput doğrudan klavye girişini destekler ve hesap makinesi yalnızca kullanıcı onayıyla değer aktarır', () => {
    const handleChange = vi.fn()
    render(<CurrencyInput value={0} onChange={handleChange} aria-label="Birim Fiyat" />)

    const input = screen.getByLabelText('Birim Fiyat') as HTMLInputElement
    fireEvent.focus(input)
    fireEvent.change(input, { target: { value: '1250,,75' } })
    expect(input.value).toBe('1250,75')
    fireEvent.blur(input)
    expect(handleChange).toHaveBeenCalledWith(1250.75)

    handleChange.mockClear()

    // Hesap makinesi açılır
    const calcBtn = screen.getByTestId('currency-calculator-trigger')
    fireEvent.click(calcBtn)

    const exprInput = screen.getByLabelText('Hesaplama ifadesi') as HTMLInputElement
    fireEvent.change(exprInput, { target: { value: '3 * 10,50 + 25' } })

    // Henüz Alana Aktar'a basılmadığı için onChange çağrılmamalı
    expect(handleChange).not.toHaveBeenCalled()
    expect(screen.getByTestId('calculator-preview-result').textContent).toContain('56,50')

    // Kullanıcı onayıyla aktarılır
    fireEvent.click(screen.getByTestId('calculator-apply-button'))
    expect(handleChange).toHaveBeenCalledWith(56.5)
  })
})
