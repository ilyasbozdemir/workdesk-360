import React from 'react'
import { cn } from '../../utils/cn'

export interface DesktopShellProps {
  titlebar?: React.ReactNode
  sidebar?: React.ReactNode
  tabsBar?: React.ReactNode
  footer?: React.ReactNode
  children: React.ReactNode
  className?: string
  mainClassName?: string
}

/**
 * Titlebar + Sidebar + (TabsBar) + İçerik + Footer yapısını birleştiren ortak masaüstü kabuğu.
 */
export function DesktopShell({
  titlebar,
  sidebar,
  tabsBar,
  footer,
  children,
  className,
  mainClassName
}: DesktopShellProps): React.JSX.Element {
  return (
    <div
      style={{ backgroundColor: 'var(--theme-bg-100)', color: 'var(--theme-text-100)' }}
      className={cn(
        'h-screen w-screen flex flex-col overflow-hidden transition-colors duration-200',
        className
      )}
    >
      {titlebar}

      <div className="flex-1 min-h-0 flex overflow-hidden">
        {sidebar}

        <div className="flex-1 min-w-0 flex flex-col overflow-hidden">
          {tabsBar}
          <main className={cn('flex-1 min-h-0 overflow-y-auto custom-scrollbar', mainClassName)}>
            {children}
          </main>
        </div>
      </div>

      {footer}
    </div>
  )
}
