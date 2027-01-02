import React, { useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { cn } from '../../utils/cn'

export interface SidebarShellProps {
  children: React.ReactNode
  header?: React.ReactNode
  footer?: React.ReactNode
  isCollapsed?: boolean
  defaultCollapsed?: boolean
  onCollapsedChange?: (collapsed: boolean) => void
  showCollapseToggle?: boolean
  expandedWidthClassName?: string
  collapsedWidthClassName?: string
  collapseLabel?: string
  expandLabel?: string
  className?: string
}

/**
 * Masaüstü uygulamaları için daraltılabilir ortak yan menü (sidebar) kabuğu.
 * Kaynak referans: apps/temin360-desktop/src/renderer/src/components/layout/Sidebar.tsx
 */
export function SidebarShell({
  children,
  header,
  footer,
  isCollapsed: controlledCollapsed,
  defaultCollapsed = false,
  onCollapsedChange,
  showCollapseToggle = true,
  expandedWidthClassName = 'w-64',
  collapsedWidthClassName = 'w-20',
  collapseLabel = 'Menüyü Daralt',
  expandLabel = 'Menüyü Genişlet',
  className
}: SidebarShellProps): React.JSX.Element {
  const [uncontrolledCollapsed, setUncontrolledCollapsed] = useState(defaultCollapsed)
  const isCollapsed = controlledCollapsed ?? uncontrolledCollapsed

  const handleToggle = (): void => {
    const next = !isCollapsed
    if (controlledCollapsed === undefined) {
      setUncontrolledCollapsed(next)
    }
    onCollapsedChange?.(next)
  }

  return (
    <aside
      style={{
        backgroundColor: 'var(--theme-sidebar-bg)',
        color: 'var(--theme-sidebar-text)',
        borderColor: 'var(--theme-sidebar-border)'
      }}
      className={cn(
        'h-full flex flex-col shadow-xl shrink-0 transition-all duration-300 relative z-30 border-r',
        isCollapsed ? collapsedWidthClassName : expandedWidthClassName,
        className
      )}
    >
      {showCollapseToggle && (
        <button
          type="button"
          onClick={handleToggle}
          aria-label={isCollapsed ? expandLabel : collapseLabel}
          title={isCollapsed ? expandLabel : collapseLabel}
          className="absolute -right-3 top-5 z-40 w-6 h-6 rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 shadow-sm flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer"
        >
          {isCollapsed ? (
            <ChevronRight className="w-3.5 h-3.5" />
          ) : (
            <ChevronLeft className="w-3.5 h-3.5" />
          )}
        </button>
      )}

      {header && <div className="shrink-0">{header}</div>}

      <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar">{children}</div>

      {footer && <div className="shrink-0">{footer}</div>}
    </aside>
  )
}
