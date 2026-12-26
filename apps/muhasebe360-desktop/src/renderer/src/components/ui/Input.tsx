import * as React from 'react'
import { cn } from '../../utils/cn'

export type InputVariant = 'default' | 'subtle' | 'mono'
export type InputSize = 'sm' | 'md'

const INPUT_VARIANT_CLASSES: Record<InputVariant, string> = {
  default:
    'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100',
  subtle:
    'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-100',
  mono:
    'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-100 font-mono font-semibold'
}

const INPUT_SIZE_CLASSES: Record<InputSize, string> = {
  sm: 'h-8 px-2.5 py-1 text-xs rounded-lg',
  md: 'h-10 px-3 py-2 text-sm rounded-xl'
}

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  variant?: InputVariant
  inputSize?: InputSize
  error?: boolean
}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, variant = 'default', inputSize = 'sm', error = false, ...props }, ref) => {
    return (
      <input
        ref={ref}
        type={type}
        aria-invalid={error || props['aria-invalid']}
        className={cn(
          'flex w-full border placeholder:text-slate-400 dark:placeholder:text-slate-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-50 transition-colors',
          INPUT_VARIANT_CLASSES[variant],
          INPUT_SIZE_CLASSES[inputSize],
          error && 'border-rose-500 focus-visible:ring-rose-500',
          className
        )}
        {...props}
      />
    )
  }
)
Input.displayName = 'Input'

export { Input }
