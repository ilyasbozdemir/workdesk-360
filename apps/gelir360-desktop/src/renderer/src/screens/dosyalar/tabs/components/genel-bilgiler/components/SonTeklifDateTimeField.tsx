import React from 'react'
import { combineDateTimeLocal, splitDateTimeLocal } from '../utils/genelBilgilerUtils'

export interface SonTeklifDateTimeFieldProps {
  label?: string
  value?: string | null
  onChange: (nextValue: string) => void
  className?: string
  inputClassName?: string
}

export const SonTeklifDateTimeField: React.FC<SonTeklifDateTimeFieldProps> = ({
  label = 'Son Teklif Verme Tarih & Saati',
  value,
  onChange,
  className,
  inputClassName = 'bg-slate-50 dark:bg-slate-955 border border-slate-200 dark:border-slate-800 rounded-xl text-xs focus:outline-none focus:ring-1 focus:ring-blue-500 text-slate-800 dark:text-slate-200 font-semibold'
}) => {
  const { datePart, timePart } = splitDateTimeLocal(value)

  return (
    <div className={className}>
      <label className="block text-xs font-bold text-slate-600 dark:text-slate-455 mb-1.5">
        {label}
      </label>
      <div className="flex items-center gap-2">
        <input
          type="date"
          value={datePart}
          onChange={(e) => onChange(combineDateTimeLocal(e.target.value, timePart))}
          className={`flex-1 px-3.5 py-2.5 ${inputClassName}`}
        />
        <input
          type="time"
          value={timePart}
          onChange={(e) => onChange(combineDateTimeLocal(datePart, e.target.value))}
          className={`w-28 px-3 py-2.5 ${inputClassName}`}
        />
      </div>
    </div>
  )
}
