import React from 'react'
import { Building2, FileText, Info } from 'lucide-react'
import { cn } from '../../utils/cn'

export interface DesktopFooterMetaItem {
  label: string
  value: string
  mono?: boolean
}

export interface DesktopFooterProps {
  /** Sol bölümde gösterilen aktif dosya/çalışma alanı adı */
  fileName?: string
  fileTitle?: string
  onFileClick?: () => void
  /** Aktif kurum / birim adı */
  institutionName?: string
  /** Ek meta bilgileri (örn. Bütçe kodu, Son güncelleme vb.) */
  metaItems?: DesktopFooterMetaItem[]
  /** Tamamen özel slot içerikleri */
  left?: React.ReactNode
  center?: React.ReactNode
  right?: React.ReactNode
  /** Sağda sürüm ve Hakkında butonu */
  version?: string
  aboutLabel?: string
  onAboutClick?: () => void
  className?: string
}

/**
 * IPC ve store bağımlılığından arındırılmış ortak masaüstü alt durum çubuğu (footer / status bar).
 * Kaynak referans: apps/temin360-desktop/src/renderer/src/components/layout/Footer.tsx
 */
export function DesktopFooter({
  fileName,
  fileTitle = 'Veritabanı & Dosya Bilgileri',
  onFileClick,
  institutionName,
  metaItems,
  left,
  center,
  right,
  version,
  aboutLabel = 'Hakkında',
  onAboutClick,
  className
}: DesktopFooterProps): React.JSX.Element {
  return (
    <footer
      className={cn(
        'h-8 shrink-0 bg-slate-100 dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800/80 px-4 flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400 select-none z-40',
        className
      )}
    >
      <div className="flex items-center space-x-2 min-w-0">
        {fileName &&
          (onFileClick ? (
            <button
              type="button"
              onClick={onFileClick}
              title={fileTitle}
              className="inline-flex items-center gap-1 font-semibold text-slate-700 dark:text-slate-300 truncate max-w-[200px] hover:text-blue-600 dark:hover:text-blue-400 transition-colors cursor-pointer hover:underline"
            >
              <FileText className="w-3 h-3 shrink-0" />
              <span className="truncate">{fileName}</span>
            </button>
          ) : (
            <span
              title={fileTitle}
              className="inline-flex items-center gap-1 font-semibold text-slate-700 dark:text-slate-300 truncate max-w-[200px]"
            >
              <FileText className="w-3 h-3 shrink-0" />
              <span className="truncate">{fileName}</span>
            </span>
          ))}

        {institutionName && (
          <>
            {fileName && <span className="w-px h-3 bg-slate-300 dark:bg-slate-750 shrink-0" />}
            <span
              className="inline-flex items-center gap-1 truncate max-w-[180px]"
              title={institutionName}
            >
              <Building2 className="w-3 h-3 shrink-0" />
              <span className="truncate">{institutionName}</span>
            </span>
          </>
        )}

        {metaItems?.map((item, idx) => (
          <React.Fragment key={`${item.label}-${idx}`}>
            <span className="w-px h-3 bg-slate-300 dark:bg-slate-750 shrink-0" />
            <span className="flex items-center gap-1 whitespace-nowrap">
              <span className="font-bold text-[9px] uppercase text-slate-450 dark:text-slate-500 tracking-wider">
                {item.label}:
              </span>
              <span
                className={cn(
                  'font-semibold text-slate-700 dark:text-slate-300',
                  item.mono && 'font-mono'
                )}
              >
                {item.value}
              </span>
            </span>
          </React.Fragment>
        ))}

        {left}
      </div>

      <div className="flex items-center justify-center min-w-0">{center}</div>

      <div className="flex items-center space-x-2 shrink-0">
        {right}

        {(onAboutClick || version) && (
          <button
            type="button"
            onClick={onAboutClick}
            disabled={!onAboutClick}
            className={cn(
              'inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md transition-colors',
              onAboutClick &&
                'hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer hover:bg-slate-200/80 dark:hover:bg-slate-800'
            )}
            title={version ? `${aboutLabel} & Lisans (v${version})` : aboutLabel}
          >
            <Info className="w-3.5 h-3.5" />
            <span>{aboutLabel}</span>
            {version && (
              <span className="font-mono text-[10px] text-slate-400 dark:text-slate-500">
                v{version}
              </span>
            )}
          </button>
        )}
      </div>
    </footer>
  )
}
