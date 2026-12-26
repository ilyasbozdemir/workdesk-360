import * as React from 'react'
import { cn } from '../../utils/cn'

export type BadgeVariant = 'default' | 'secondary' | 'destructive' | 'outline' | 'emerald' | 'amber' | 'purple'

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  default: 'border-transparent bg-blue-100 text-blue-800 dark:bg-blue-500/15 dark:text-blue-300',
  secondary: 'border-transparent bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-300',
  destructive: 'border-transparent bg-red-100 text-red-800 dark:bg-rose-500/15 dark:text-rose-300',
  emerald: 'border-emerald-500/20 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
  amber: 'border-amber-500/20 bg-amber-500/10 text-amber-700 dark:text-amber-300',
  purple: 'border-purple-500/20 bg-purple-500/10 text-purple-700 dark:text-purple-300',
  outline: 'border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200'
}

export interface BadgeProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: BadgeVariant
}

export function Badge({ className, variant = 'default', ...props }: BadgeProps) {
  return (
    <div
      className={cn(
        'inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide transition-colors',
        VARIANT_CLASSES[variant],
        className
      )}
      {...props}
    />
  )
}
