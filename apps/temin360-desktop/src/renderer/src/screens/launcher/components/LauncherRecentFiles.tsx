import React, { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  Check,
  ChevronRight,
  Clock,
  Copy,
  Folder,
  FolderOpen,
  FolderSearch,
  Trash2,
  X
} from 'lucide-react'
import { dialogs } from '@renderer/components/ui/alertDialogContext'

interface RecentFileItem {
  name: string
  path: string
  lastOpened: number
}

interface LauncherRecentFilesProps {
  recentFiles: RecentFileItem[]
  onOpenRecent: (filePath: string) => void
  onRemoveRecent: (filePath: string, e: React.MouseEvent) => void
}

interface ContextMenuState {
  file: RecentFileItem
  x: number
  y: number
}

function getParentDir(filePath: string): string {
  const lastBackslash = filePath.lastIndexOf('\\')
  const lastSlash = filePath.lastIndexOf('/')
  const idx = Math.max(lastBackslash, lastSlash)
  if (idx <= 0) return filePath
  return filePath.slice(0, idx)
}

export function LauncherRecentFiles({
  recentFiles,
  onOpenRecent,
  onRemoveRecent
}: LauncherRecentFilesProps): React.JSX.Element {
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null)
  const [copiedMessage, setCopiedMessage] = useState<string | null>(null)
  const menuRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!contextMenu) return

    const handleClose = (e: Event): void => {
      if (e.type === 'mousedown' && menuRef.current?.contains(e.target as Node)) {
        return
      }
      setContextMenu(null)
    }

    const handleKeyDown = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') {
        setContextMenu(null)
      }
    }

    window.addEventListener('mousedown', handleClose)
    window.addEventListener('keydown', handleKeyDown)
    window.addEventListener('resize', handleClose)
    window.addEventListener('scroll', handleClose, true)

    return () => {
      window.removeEventListener('mousedown', handleClose)
      window.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('resize', handleClose)
      window.removeEventListener('scroll', handleClose, true)
    }
  }, [contextMenu])

  useEffect(() => {
    if (!copiedMessage) return
    const timer = window.setTimeout(() => setCopiedMessage(null), 2000)
    return () => window.clearTimeout(timer)
  }, [copiedMessage])

  const handleContextMenu = (e: React.MouseEvent, file: RecentFileItem): void => {
    e.preventDefault()
    e.stopPropagation()

    const menuWidth = 224
    const menuHeight = 200
    const x = Math.min(e.clientX, window.innerWidth - menuWidth - 8)
    const y = Math.min(e.clientY, window.innerHeight - menuHeight - 8)

    setContextMenu({
      file,
      x: Math.max(8, x),
      y: Math.max(8, y)
    })
  }

  const handleShowInFolder = async (filePath: string): Promise<void> => {
    setContextMenu(null)
    try {
      const res = (await window.electron?.ipcRenderer.invoke(
        'shell:showItemInFolder',
        filePath
      )) as { success?: boolean; openedParentOnly?: boolean; error?: string } | undefined

      if (res && !res.success) {
        await dialogs.alert({
          message: `Dosya konumu açılamadı!\n${res.error || 'Bilinmeyen hata'}`,
          variant: 'warning'
        })
      } else if (res?.openedParentOnly) {
        setCopiedMessage('Dosya bulunamadı, klasörü açıldı')
      }
    } catch (err: any) {
      await dialogs.alert({
        message: `Dosya konumu açılamadı!\n${err?.message || 'Bilinmeyen hata'}`,
        variant: 'danger'
      })
    }
  }

  const handleCopyText = async (text: string, label: string): Promise<void> => {
    setContextMenu(null)
    try {
      await navigator.clipboard.writeText(text)
      setCopiedMessage(label)
    } catch {
      await dialogs.alert({
        message: 'Pano erişimi sağlanamadı.',
        variant: 'warning'
      })
    }
  }

  return (
    <div className="w-80 border-l border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 p-6 flex flex-col relative">
      <div className="flex items-center justify-between text-sm font-semibold text-slate-500 dark:text-slate-400 mb-4">
        <div className="flex items-center gap-2">
          <Clock className="w-4 h-4" />
          <span>Son Açılanlar</span>
        </div>
        {copiedMessage && (
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
            <Check className="w-3 h-3" />
            {copiedMessage}
          </span>
        )}
      </div>
      <div className="space-y-2 max-h-48 overflow-y-auto pr-2 custom-scrollbar">
        {recentFiles.map((file) => (
          <div
            key={file.path}
            onClick={() => onOpenRecent(file.path)}
            onContextMenu={(e) => handleContextMenu(e, file)}
            title={`${file.path}\n(Sağ tık: diğer seçenekler)`}
            className="w-full flex items-center justify-between p-3 rounded-xl hover:bg-white dark:hover:bg-slate-800 border border-transparent hover:border-slate-200 dark:hover:border-slate-700 transition-all group text-left cursor-pointer"
          >
            <div className="flex items-center gap-3 overflow-hidden">
              <div className="w-8 h-8 rounded-lg bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center text-blue-600 dark:text-blue-400 shrink-0">
                <FolderOpen className="w-4 h-4" />
              </div>
              <div className="truncate">
                <h4 className="text-sm font-medium text-slate-700 dark:text-slate-200 truncate">
                  {file.name}
                </h4>
                <p className="text-xs text-slate-400 dark:text-slate-500 truncate" dir="rtl">
                  {file.path}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                onClick={(e) => onRemoveRecent(file.path, e)}
                className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-red-500 transition-colors opacity-0 group-hover:opacity-100"
                title="Listeden Kaldır"
              >
                <X className="w-4 h-4" />
              </button>
              <ChevronRight className="w-4 h-4 text-slate-300 dark:text-slate-600 group-hover:text-slate-400 dark:group-hover:text-slate-400 opacity-0 group-hover:opacity-100 transition-all shrink-0" />
            </div>
          </div>
        ))}
        {recentFiles.length === 0 && (
          <div className="flex flex-col items-center justify-center h-32 text-center">
            <FolderOpen className="w-8 h-8 text-slate-300 dark:text-slate-700 mb-2" />
            <p className="text-xs text-slate-400 dark:text-slate-500">
              Henüz son açılan bir dosya yok.
            </p>
          </div>
        )}
      </div>

      {contextMenu &&
        createPortal(
          <div
            ref={menuRef}
            style={{ top: contextMenu.y, left: contextMenu.x }}
            onContextMenu={(e) => e.preventDefault()}
            className="fixed z-50 w-56 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl py-1.5 text-sm text-slate-700 dark:text-slate-200 select-none"
          >
            <button
              type="button"
              onClick={() => {
                const target = contextMenu.file.path
                setContextMenu(null)
                onOpenRecent(target)
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-left hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <FolderOpen className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
              <span>Dosyayı Aç</span>
            </button>

            <button
              type="button"
              onClick={() => handleShowInFolder(contextMenu.file.path)}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-left hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <FolderSearch className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
              <span>Dosya Konumunu Aç</span>
            </button>

            <div className="my-1 border-t border-slate-100 dark:border-slate-800" />

            <button
              type="button"
              onClick={() => handleCopyText(contextMenu.file.path, 'Dosya yolu kopyalandı')}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-left hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <Copy className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
              <span>Dosya Yolunu Kopyala</span>
            </button>

            <button
              type="button"
              onClick={() =>
                handleCopyText(getParentDir(contextMenu.file.path), 'Klasör yolu kopyalandı')
              }
              className="w-full flex items-center gap-2.5 px-3 py-2 text-left hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <Folder className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
              <span>Klasör Yolunu Kopyala</span>
            </button>

            <div className="my-1 border-t border-slate-100 dark:border-slate-800" />

            <button
              type="button"
              onClick={(e) => {
                const target = contextMenu.file.path
                setContextMenu(null)
                onRemoveRecent(target, e)
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-left text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors"
            >
              <Trash2 className="w-4 h-4 shrink-0" />
              <span>Listeden Kaldır</span>
            </button>
          </div>,
          document.body
        )}
    </div>
  )
}
