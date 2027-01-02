import React from 'react'
import { Minus, Square, Copy, X } from 'lucide-react'
import { cn } from '../../utils/cn'

export interface WindowControlsProps {
  onMinimize: () => void
  onMaximize: () => void
  onClose: () => void
  isMaximized?: boolean
  minimizeLabel?: string
  maximizeLabel?: string
  closeLabel?: string
  className?: string
}

/**
 * IPC bağlamasından bağımsız ortak pencere kontrol butonları.
 * Kaynak referans: apps/temin360-desktop/.../header/WindowControls.tsx
 */
export const WindowControls = React.memo(function WindowControls({
  onMinimize,
  onMaximize,
  onClose,
  isMaximized = false,
  minimizeLabel = 'Simge Durumuna Küçült',
  maximizeLabel = 'Ekranı Kapla / Geri Getir',
  closeLabel = 'Pencereyi Kapat',
  className
}: WindowControlsProps): React.JSX.Element {
  return (
    <div
      className={cn('flex items-center mr-0 h-9 shrink-0', className)}
      style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
    >
      <button
        type="button"
        onClick={onMinimize}
        aria-label={minimizeLabel}
        title={minimizeLabel}
        className="w-9 h-9 sm:w-10 sm:h-9 flex items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
      >
        <Minus className="w-3.5 h-3.5" />
      </button>

      <button
        type="button"
        onClick={onMaximize}
        aria-label={maximizeLabel}
        title={maximizeLabel}
        className="w-9 h-9 sm:w-10 sm:h-9 flex items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
      >
        {isMaximized ? <Copy className="w-3 h-3" /> : <Square className="w-3 h-3" />}
      </button>

      <button
        type="button"
        onClick={onClose}
        aria-label={closeLabel}
        title={closeLabel}
        className="w-9 h-9 sm:w-10 sm:h-9 flex items-center justify-center text-slate-500 hover:text-white hover:bg-rose-600 transition-colors cursor-pointer"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  )
})
