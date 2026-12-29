import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Calculator, Check, Delete, X } from 'lucide-react'
import { createPortal } from 'react-dom'
import { cn } from '../../utils/cn'
import {
  evaluateCalculatorExpression,
  formatTurkishNumber
} from '../../utils/numericInput'

export interface PriceCalculatorPopoverProps {
  initialValue?: number
  fractionDigits?: number
  currencySymbol?: string
  disabled?: boolean
  onApply: (value: number) => void
  onCloseFocusReturn?: () => void
  triggerClassName?: string
}

const KEYPAD_ROWS: Array<Array<{ label: string; value: string; tone?: 'op' | 'action' | 'num' }>> = [
  [
    { label: '7', value: '7' },
    { label: '8', value: '8' },
    { label: '9', value: '9' },
    { label: '÷', value: '/', tone: 'op' }
  ],
  [
    { label: '4', value: '4' },
    { label: '5', value: '5' },
    { label: '6', value: '6' },
    { label: '×', value: '*', tone: 'op' }
  ],
  [
    { label: '1', value: '1' },
    { label: '2', value: '2' },
    { label: '3', value: '3' },
    { label: '−', value: '-', tone: 'op' }
  ],
  [
    { label: '0', value: '0' },
    { label: ',', value: ',' },
    { label: 'C', value: 'CLEAR', tone: 'action' },
    { label: '+', value: '+', tone: 'op' }
  ]
]

export const PriceCalculatorPopover: React.FC<PriceCalculatorPopoverProps> = ({
  initialValue = 0,
  fractionDigits = 2,
  currencySymbol = '₺',
  disabled = false,
  onApply,
  onCloseFocusReturn,
  triggerClassName
}) => {
  const [isOpen, setIsOpen] = useState(false)
  const [expression, setExpression] = useState('')
  const [anchorRect, setAnchorRect] = useState<{ top: number; left: number } | null>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const popoverRef = useRef<HTMLDivElement>(null)
  const exprInputRef = useRef<HTMLInputElement>(null)

  const evalResult = useMemo(() => {
    if (!expression.trim()) return null
    return evaluateCalculatorExpression(expression, fractionDigits)
  }, [expression, fractionDigits])

  const closePopover = (restoreFocus = false) => {
    setIsOpen(false)
    if (restoreFocus) {
      setTimeout(() => {
        if (onCloseFocusReturn) {
          onCloseFocusReturn()
        } else {
          triggerRef.current?.focus()
        }
      }, 0)
    }
  }

  const openPopover = () => {
    if (disabled) return
    if (triggerRef.current) {
      const r = triggerRef.current.getBoundingClientRect()
      const width = 264
      const left = Math.max(8, Math.min(r.right - width, window.innerWidth - width - 8))
      const spaceBelow = window.innerHeight - r.bottom
      const top = spaceBelow >= 300 ? r.bottom + 6 : Math.max(8, r.top - 300)
      setAnchorRect({ top, left })
    }
    const seed =
      initialValue > 0
        ? formatTurkishNumber(initialValue, fractionDigits).replace(/\./g, '')
        : ''
    setExpression(seed)
    setIsOpen(true)
    setTimeout(() => {
      exprInputRef.current?.focus()
      exprInputRef.current?.select()
    }, 15)
  }

  useEffect(() => {
    if (!isOpen) return
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node
      if (triggerRef.current?.contains(target) || popoverRef.current?.contains(target)) return
      closePopover(false)
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopPropagation()
        closePopover(true)
      }
    }
    document.addEventListener('mousedown', handleOutside)
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handleOutside)
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [isOpen])

  const handleApply = () => {
    if (!evalResult || !evalResult.ok) return
    onApply(evalResult.value)
    closePopover(true)
  }

  const handleKeyAction = (val: string) => {
    if (val === 'CLEAR') {
      setExpression('')
      exprInputRef.current?.focus()
      return
    }
    setExpression((prev) => `${prev}${val}`)
    exprInputRef.current?.focus()
  }

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-label="Fiyat hesap makinesini aç"
        aria-expanded={isOpen}
        aria-haspopup="dialog"
        data-testid="currency-calculator-trigger"
        onClick={() => (isOpen ? closePopover(true) : openPopover())}
        title="Hesap Makinesi ile Hesapla"
        className={cn(
          'p-1 rounded-md text-slate-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:text-blue-400 dark:hover:bg-blue-950/50 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed',
          isOpen && 'text-blue-600 bg-blue-50 dark:text-blue-400 dark:bg-blue-950/50',
          triggerClassName
        )}
      >
        <Calculator className="w-3.5 h-3.5" />
      </button>

      {isOpen &&
        anchorRect &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={popoverRef}
            role="dialog"
            aria-modal="false"
            aria-label="Fiyat Hesap Makinesi"
            data-testid="currency-calculator-popover"
            style={{
              top: anchorRect.top,
              left: anchorRect.left,
              WebkitAppRegion: 'no-drag'
            } as React.CSSProperties}
            className="fixed z-[9999] w-[264px] max-w-[92vw] rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl p-3 space-y-2.5 animate-in fade-in-0 zoom-in-95 duration-150"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                <Calculator className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                <span>Fiyat Hesap Makinesi</span>
              </span>
              <button
                type="button"
                onClick={() => closePopover(true)}
                aria-label="Hesap makinesini kapat"
                className="p-1 rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="space-y-1">
              <div className="flex items-center gap-1">
                <input
                  ref={exprInputRef}
                  type="text"
                  inputMode="text"
                  aria-label="Hesaplama ifadesi"
                  value={expression}
                  onChange={(e) => setExpression(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && evalResult?.ok) {
                      e.preventDefault()
                      handleApply()
                    }
                  }}
                  placeholder="Örn: 3 * 10,50 + 25"
                  className="w-full h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-mono text-right text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <button
                  type="button"
                  aria-label="Son karakteri sil"
                  onClick={() => {
                    setExpression((prev) => prev.slice(0, -1))
                    exprInputRef.current?.focus()
                  }}
                  className="h-8 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
                >
                  <Delete className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="px-2.5 py-1.5 rounded-lg bg-slate-100/80 dark:bg-slate-800/70 flex items-center justify-between text-xs">
                <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                  Sonuç
                </span>
                {evalResult === null ? (
                  <span className="font-mono text-slate-400">-</span>
                ) : evalResult.ok ? (
                  <span
                    data-testid="calculator-preview-result"
                    className="font-mono font-bold text-emerald-700 dark:text-emerald-400"
                  >
                    {formatTurkishNumber(evalResult.value, fractionDigits)} {currencySymbol}
                  </span>
                ) : (
                  <span className="text-[10px] font-medium text-rose-600 dark:text-rose-400 truncate max-w-[165px]">
                    {evalResult.error}
                  </span>
                )}
              </div>
            </div>

            <div className="grid grid-cols-4 gap-1.5">
              {KEYPAD_ROWS.flat().map((btn) => (
                <button
                  key={btn.label}
                  type="button"
                  onClick={() => handleKeyAction(btn.value)}
                  className={cn(
                    'h-8 rounded-lg text-xs font-bold transition-colors cursor-pointer border',
                    btn.tone === 'op'
                      ? 'bg-blue-50 hover:bg-blue-100 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:hover:bg-blue-900/60 dark:text-blue-300 dark:border-blue-800'
                      : btn.tone === 'action'
                        ? 'bg-rose-50 hover:bg-rose-100 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:hover:bg-rose-900/60 dark:text-rose-300 dark:border-rose-800'
                        : 'bg-white hover:bg-slate-100 text-slate-800 border-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-100 dark:border-slate-700'
                  )}
                >
                  {btn.label}
                </button>
              ))}
            </div>

            <div className="flex items-center justify-end gap-1.5 pt-1 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => closePopover(true)}
                className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                İptal
              </button>
              <button
                type="button"
                disabled={!evalResult?.ok}
                data-testid="calculator-apply-button"
                onClick={handleApply}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-[11px] font-bold bg-blue-600 hover:bg-blue-700 text-white disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Alana Aktar</span>
              </button>
            </div>
          </div>,
          document.body
        )}
    </>
  )
}
