import React from 'react'
import { Moon, Sun } from 'lucide-react'
import { cn } from '../../utils/cn'
import { WindowControls, type WindowControlsProps } from './WindowControls'

export interface DesktopTitlebarProps {
  title: string
  subtitle?: string
  icon?: React.ReactNode
  badge?: React.ReactNode
  center?: React.ReactNode
  actions?: React.ReactNode
  isDark?: boolean
  onToggleTheme?: () => void
  themeToggleLightLabel?: string
  themeToggleDarkLabel?: string
  windowControls?: WindowControlsProps
  className?: string
}

/**
 * Frameless Electron masaüstü uygulamaları için ortak üst başlık (titlebar).
 */
export function DesktopTitlebar({
  title,
  subtitle,
  icon,
  badge,
  center,
  actions,
  isDark,
  onToggleTheme,
  themeToggleLightLabel = 'Açık Tema',
  themeToggleDarkLabel = 'Koyu Tema',
  windowControls,
  className
}: DesktopTitlebarProps): React.JSX.Element {
  return (
    <header
      style={{
        backgroundColor: 'var(--theme-bg-200)',
        borderColor: 'var(--theme-border-100)'
      }}
      className={cn(
        'h-9 pl-3 pr-0 border-b flex items-center justify-between gap-2 app-drag-region shrink-0 select-none',
        className
      )}
    >
      <div className="flex items-center gap-2 min-w-0">
        {icon && <div className="shrink-0 flex items-center">{icon}</div>}
        <span className="text-xs font-bold tracking-tight truncate">{title}</span>
        {subtitle && (
          <span
            className="text-[11px] truncate hidden sm:inline"
            style={{ color: 'var(--theme-text-200)' }}
          >
            — {subtitle}
          </span>
        )}
        {badge && <div className="shrink-0 app-no-drag">{badge}</div>}
      </div>

      {center && <div className="flex items-center justify-center min-w-0 app-no-drag">{center}</div>}

      <div
        className="flex items-center h-9 mr-0 shrink-0"
        style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
      >
        {actions && <div className="flex items-center gap-1 pr-1">{actions}</div>}

        {onToggleTheme && (
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={isDark ? themeToggleLightLabel : themeToggleDarkLabel}
            title={isDark ? themeToggleLightLabel : themeToggleDarkLabel}
            className="w-9 h-9 flex items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            {isDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
          </button>
        )}

        {windowControls && <WindowControls {...windowControls} />}
      </div>
    </header>
  )
}
