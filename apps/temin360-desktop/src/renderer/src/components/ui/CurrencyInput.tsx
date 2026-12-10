import React, { useRef, useState } from 'react'
import { cn } from '../../utils/cn'
import { Input, type InputProps } from './Input'
import { PriceCalculatorPopover } from './PriceCalculatorPopover'
import {
  formatTurkishNumber,
  parseTurkishNumber,
  sanitizeNumericDraft
} from '../../utils/numericInput'

export interface CurrencyInputProps
  extends Omit<InputProps, 'value' | 'onChange' | 'type'> {
  value: number | string | undefined | null
  onChange: (value: number) => void
  currencySymbol?: string
  fractionDigits?: number
  allowNegative?: boolean
  showCalculator?: boolean
}

/**
 * Standardized Turkish Currency Input (tr-TR)
 * - Ortak Input temel bileşeninden türetilir
 * - Türkçe sayı biçimi (binlik nokta, ondalık virgül) ve mükerrer ayırıcı koruması
 * - İsteğe bağlı Fiyat Hesap Makinesi popover'ı (sonuç kullanıcı onayıyla aktarılır)
 */
export const CurrencyInput: React.FC<CurrencyInputProps> = ({
  value,
  onChange,
  currencySymbol = '₺',
  fractionDigits = 2,
  allowNegative = false,
  showCalculator = true,
  variant = 'mono',
  inputSize = 'sm',
  className,
  disabled,
  readOnly,
  placeholder = '0,00',
  onFocus,
  onBlur,
  ...rest
}) => {
  const inputRef = useRef<HTMLInputElement>(null)
  const [isFocused, setIsFocused] = useState(false)
  const [tempValue, setTempValue] = useState('')

  const numValue =
    typeof value === 'number'
      ? Number.isFinite(value)
        ? value
        : 0
      : parseTurkishNumber(value, fractionDigits)

  const isEmptyValue =
    numValue === 0 && (value === '' || value === undefined || value === null)

  const handleFocus = (e: React.FocusEvent<HTMLInputElement>) => {
    setIsFocused(true)
    if (isEmptyValue || numValue === 0) {
      setTempValue('')
    } else {
      const hasFractions = numValue % 1 !== 0
      setTempValue(
        hasFractions
          ? numValue.toFixed(fractionDigits).replace('.', ',')
          : numValue.toString()
      )
    }
    setTimeout(() => {
      e.target.select()
    }, 10)
    onFocus?.(e)
  }

  const handleBlur = (e: React.FocusEvent<HTMLInputElement>) => {
    setIsFocused(false)
    const raw = tempValue.trim()
    if (!raw) {
      onChange(0)
    } else {
      onChange(parseTurkishNumber(raw, fractionDigits))
    }
    onBlur?.(e)
  }

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const sanitized = sanitizeNumericDraft(e.target.value, {
      allowNegative,
      maxFractionDigits: Math.max(fractionDigits, 2)
    })
    setTempValue(sanitized)
  }

  const displayValue = isFocused
    ? tempValue
    : isEmptyValue
      ? ''
      : formatTurkishNumber(numValue, fractionDigits)

  const canShowCalculator = Boolean(showCalculator && !disabled && !readOnly)

  return (
    <div className="relative flex items-center w-full">
      {canShowCalculator && (
        <div className="absolute left-1.5 top-1/2 -translate-y-1/2 z-10 flex items-center">
          <PriceCalculatorPopover
            initialValue={numValue}
            fractionDigits={fractionDigits}
            currencySymbol={currencySymbol}
            disabled={disabled}
            onApply={(calculated) => {
              onChange(calculated)
              if (isFocused) {
                setTempValue(
                  calculated === 0
                    ? ''
                    : calculated.toFixed(fractionDigits).replace('.', ',')
                )
              }
            }}
            onCloseFocusReturn={() => inputRef.current?.focus()}
          />
        </div>
      )}

      <Input
        ref={inputRef}
        type="text"
        inputMode="decimal"
        variant={variant}
        inputSize={inputSize}
        value={displayValue}
        placeholder={placeholder}
        disabled={disabled}
        readOnly={readOnly}
        onFocus={handleFocus}
        onBlur={handleBlur}
        onChange={handleChange}
        className={cn(
          'text-right',
          canShowCalculator ? 'pl-7' : '',
          currencySymbol ? 'pr-7' : '',
          className
        )}
        {...rest}
      />

      {currencySymbol && (
        <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400 pointer-events-none select-none font-sans">
          {currencySymbol}
        </span>
      )}
    </div>
  )
}

export default CurrencyInput
