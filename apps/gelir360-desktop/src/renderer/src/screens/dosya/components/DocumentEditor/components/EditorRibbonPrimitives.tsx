import React from 'react'

export function RibbonGroup({
  label,
  children
}: {
  label: string
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <div className="mr-2.5 flex shrink-0 flex-col justify-between border-r border-slate-200/90 pr-2.5 last:mr-0 last:border-r-0 last:pr-0 dark:border-slate-800">
      <div className="flex min-h-8 items-center gap-1">{children}</div>
      <span className="mt-1 select-none text-center text-[9px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
        {label}
      </span>
    </div>
  )
}
