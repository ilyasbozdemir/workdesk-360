import * as React from 'react'
import { cn } from '../../utils/cn'
import {
  formatTurkishNumber,
  parseTurkishNumber,
  sanitizeNumericDraft
} from '../../utils/numericInput'

export type InputVariant = 'default' | 'subtle' | 'mono'
export type InputSize = 'sm' | 'md'

export const INPUT_VARIANT_CLASSES: Record<InputVariant, string> = {
  default:
    'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100',
  subtle:
    'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-100',
  mono:
    'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-100 font-mono font-semibold'
}

export const INPUT_SIZE_CLASSES: Record<InputSize, string> = {
  sm: 'h-8 px-2.5 py-1 text-xs rounded-lg',
  md: 'h-10 px-3 py-2 text-sm rounded-xl'
}

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  variant?: InputVariant
  inputSize?: InputSize
  error?: boolean
}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, variant = 'default', inputSize = 'md', error = false, ...props }, ref) => {
    return (
      <input
        type={type}
        aria-invalid={error || props['aria-invalid']}
        className={cn(
          'flex w-full border ring-offset-white dark:ring-offset-slate-950 file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-slate-400 dark:placeholder:text-slate-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-50 transition-colors',
          INPUT_VARIANT_CLASSES[variant],
          INPUT_SIZE_CLASSES[inputSize],
          error && 'border-rose-500 focus-visible:ring-rose-500',
          className
        )}
        ref={ref}
        {...props}
      />
    )
  }
)
Input.displayName = 'Input'

export interface NumberInputProps
  extends Omit<InputProps, 'value' | 'onChange' | 'type'> {
  value: number | string | undefined | null
  onChange: (value: number) => void
  fractionDigits?: number
  allowNegative?: boolean
  formatOnBlur?: boolean
}

const NumberInput = React.forwardRef<HTMLInputElement, NumberInputProps>(
  (
    {
      value,
      onChange,
      fractionDigits = 2,
      allowNegative = false,
      formatOnBlur = true,
      variant = 'mono',
      inputSize = 'sm',
      className,
      onFocus,
      onBlur,
      ...rest
    },
    ref
  ) => {
    const [isFocused, setIsFocused] = React.useState(false)
    const [draft, setDraft] = React.useState('')

    const numericValue =
      typeof value === 'number'
        ? Number.isFinite(value)
          ? value
          : 0
        : parseTurkishNumber(value, fractionDigits)

    const isEmptyValue =
      numericValue === 0 && (value === '' || value === undefined || value === null)

    const handleFocus = (e: React.FocusEvent<HTMLInputElement>) => {
      setIsFocused(true)
      if (isEmptyValue || numericValue === 0) {
        setDraft('')
      } else {
        const hasFractions = numericValue % 1 !== 0
        setDraft(
          hasFractions
            ? numericValue.toFixed(fractionDigits).replace('.', ',')
            : String(numericValue)
        )
      }
      setTimeout(() => e.target.select(), 10)
      onFocus?.(e)
    }

    const handleBlur = (e: React.FocusEvent<HTMLInputElement>) => {
      setIsFocused(false)
      const trimmed = draft.trim()
      if (!trimmed) {
        onChange(0)
      } else {
        onChange(parseTurkishNumber(trimmed, fractionDigits))
      }
      onBlur?.(e)
    }

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      const sanitized = sanitizeNumericDraft(e.target.value, {
        allowNegative,
        maxFractionDigits: Math.max(fractionDigits, 2)
      })
      setDraft(sanitized)
    }

    const displayValue = isFocused
      ? draft
      : isEmptyValue
        ? ''
        : formatOnBlur
          ? formatTurkishNumber(numericValue, fractionDigits)
          : String(numericValue).replace('.', ',')

    return (
      <Input
        ref={ref}
        type="text"
        inputMode="decimal"
        variant={variant}
        inputSize={inputSize}
        value={displayValue}
        onFocus={handleFocus}
        onBlur={handleBlur}
        onChange={handleChange}
        className={cn('text-right', className)}
        {...rest}
      />
    )
  }
)
NumberInput.displayName = 'NumberInput'

export { Input, NumberInput }
