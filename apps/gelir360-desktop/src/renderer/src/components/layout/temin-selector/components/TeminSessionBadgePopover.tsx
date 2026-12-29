import React, { Suspense, lazy, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ArrowRight, ChevronDown, Edit, Eye, FolderOpen, Plus, X } from 'lucide-react'
import { APP_ROUTES } from '../../../../constants/routeConstants'
import { useWorkspaceStore } from '../../../../store/workspaceStore'
import { useTeminSelector } from '../useTeminSelector'
import { TeminSelectorDropdown } from './TeminSelectorDropdown'

const YeniDosyaSecimModal = lazy(() =>
  import('../../../modals/YeniDosyaSecimModal').then((m) => ({ default: m.YeniDosyaSecimModal }))
)

interface TeminSessionBadgePopoverProps {
  activeDosyaId?: number | null
  activeDosyaLabel?: string
  activeDosyaMaliyetLabel?: string | null
  onOpenDetay?: () => void
  onEdit?: () => void
  onClose?: () => void
}

export function TeminSessionBadgePopover({
  activeDosyaId: activeDosyaIdProp,
  activeDosyaLabel,
  activeDosyaMaliyetLabel,
  onOpenDetay,
  onEdit,
  onClose
}: TeminSessionBadgePopoverProps): React.JSX.Element {
  const {
    isOpen,
    setIsOpen,
    showYeniDosyaModal,
    setShowYeniDosyaModal,
    procurementMode,
    setGlobalMode,
    isDt,
    is2886,
    activeDosyaId,
    dosyalar,
    isLoadingDosyalar,
    dosyalar2886,
    active2886Dosya,
    dtCount,
    ihaleCount,
    ihale2886Count,
    navigate,
    addTab,
    handleSelect,
    handleSelect2886,
    handleCloseDosya,
    handleClose2886Dosya,
    handleCreateYeniDosya
  } = useTeminSelector({ disableClickOutside: true })

  const [anchorRect, setAnchorRect] = useState<{ top: number; right: number } | null>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const popoverRef = useRef<HTMLDivElement>(null)

  const updateAnchor = (): void => {
    if (!triggerRef.current) return
    const r = triggerRef.current.getBoundingClientRect()
    setAnchorRect({
      top: r.bottom + 8,
      right: Math.max(12, window.innerWidth - r.right)
    })
  }

  useEffect(() => {
    if (!isOpen) return
    const handleOutside = (e: MouseEvent): void => {
      const target = e.target as Node
      if (triggerRef.current?.contains(target) || popoverRef.current?.contains(target)) {
        return
      }
      setIsOpen(false)
    }
    const handleEsc = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') {
        setIsOpen(false)
      }
    }
    const handleResize = (): void => updateAnchor()

    document.addEventListener('mousedown', handleOutside)
    window.addEventListener('keydown', handleEsc)
    window.addEventListener('resize', handleResize)
    return () => {
      document.removeEventListener('mousedown', handleOutside)
      window.removeEventListener('keydown', handleEsc)
      window.removeEventListener('resize', handleResize)
    }
  }, [isOpen, setIsOpen])

  const hasActiveFile = Boolean(activeDosyaIdProp)

  return (
    <>
      {hasActiveFile ? (
        <div className="inline-flex items-center gap-1 rounded-full border border-blue-200/80 bg-white/95 pl-2.5 pr-1 py-0.5 shadow-2xs ring-1 ring-blue-500/5 transition-colors hover:border-blue-300 dark:border-blue-800/70 dark:bg-slate-900/90 dark:hover:border-blue-700">
          <button
            ref={triggerRef}
            type="button"
            onClick={(): void => {
              updateAnchor()
              setIsOpen(!isOpen)
            }}
            aria-expanded={isOpen}
            aria-label={`Aktif dosya ${activeDosyaLabel ?? ''} — dosya seçiciyi aç`}
            title="Dosya seçiciyi aç / değiştir"
            className="inline-flex items-center gap-1.5 rounded-full py-0.5 text-left transition-colors cursor-pointer group"
          >
            <span className="relative flex h-2 w-2 shrink-0">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-blue-400 opacity-60" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-blue-600 dark:bg-blue-400" />
            </span>
            <span className="text-[10px] font-semibold tracking-wide text-slate-500 dark:text-slate-400">
              Aktif
            </span>
            <span className="text-[11px] font-extrabold tabular-nums text-slate-900 transition-colors group-hover:text-blue-700 dark:text-white dark:group-hover:text-blue-300">
              {activeDosyaLabel}
            </span>
            {activeDosyaMaliyetLabel ? (
              <span className="rounded-full bg-blue-50 px-2 py-0.5 font-mono text-[10px] font-bold tabular-nums text-blue-700 ring-1 ring-inset ring-blue-200/70 dark:bg-blue-950/60 dark:text-blue-300 dark:ring-blue-800/60">
                {activeDosyaMaliyetLabel}
              </span>
            ) : (
              <span
                onClick={(e): void => {
                  e.stopPropagation()
                  if (!activeDosyaIdProp) return
                  useWorkspaceStore.getState().setActiveDosyaId(activeDosyaIdProp)
                  setIsOpen(false)
                  addTab(APP_ROUTES.PIYASA_FIYAT_ARASTIRMASI)
                  navigate({ to: APP_ROUTES.PIYASA_FIYAT_ARASTIRMASI })
                }}
                title="Yaklaşık maliyet henüz belirlenmedi — Piyasa Araştırmasına git"
                className="inline-flex items-center gap-0.5 rounded-full border border-amber-300/90 bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-800 transition-colors hover:bg-amber-100 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-300 dark:hover:bg-amber-500/25 cursor-pointer"
              >
                <span>Piyasa Arş.</span>
                <ArrowRight className="h-2.5 w-2.5" />
              </span>
            )}
            <ChevronDown className="h-3 w-3 text-slate-400 transition-transform" />
          </button>

          <span className="mx-0.5 h-3.5 w-px bg-slate-200 dark:bg-slate-700" />

          <div className="flex items-center gap-0.5">
            {onOpenDetay && (
              <button
                type="button"
                onClick={(e): void => {
                  e.stopPropagation()
                  setIsOpen(false)
                  onOpenDetay()
                }}
                title="Detayı aç"
                aria-label="Detayı aç"
                className="flex h-6 w-6 items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-blue-50 hover:text-blue-600 dark:text-slate-400 dark:hover:bg-blue-950/60 dark:hover:text-blue-400 cursor-pointer"
              >
                <Eye className="h-3.5 w-3.5" />
              </button>
            )}
            {onEdit && (
              <button
                type="button"
                onClick={(e): void => {
                  e.stopPropagation()
                  setIsOpen(false)
                  onEdit()
                }}
                title="Düzenle"
                aria-label="Dosyayı düzenle"
                className="flex h-6 w-6 items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-amber-50 hover:text-amber-600 dark:text-slate-400 dark:hover:bg-amber-950/60 dark:hover:text-amber-400 cursor-pointer"
              >
                <Edit className="h-3.5 w-3.5" />
              </button>
            )}
            {onClose && (
              <button
                type="button"
                onClick={(e): void => {
                  e.stopPropagation()
                  setIsOpen(false)
                  onClose()
                }}
                title="Kapat"
                aria-label="Aktif dosyayı kapat"
                className="flex h-6 w-6 items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600 dark:text-slate-500 dark:hover:bg-rose-950/60 dark:hover:text-rose-400 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="inline-flex items-center gap-0.5 rounded-full border border-slate-200/90 bg-white/95 p-0.5 shadow-2xs dark:border-slate-800 dark:bg-slate-900/90">
          <button
            ref={triggerRef}
            type="button"
            onClick={(): void => {
              updateAnchor()
              setIsOpen(!isOpen)
            }}
            aria-expanded={isOpen}
            title="Kayıtlı dosyalardan seçin"
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold text-slate-700 transition-colors hover:bg-slate-100 hover:text-blue-700 dark:text-slate-200 dark:hover:bg-slate-800 dark:hover:text-blue-300"
          >
            <FolderOpen className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" />
            <span>Dosya Seç</span>
            <ChevronDown className="h-3 w-3 text-slate-400" />
          </button>

          <span className="h-3.5 w-px bg-slate-200 dark:bg-slate-700" />

          <button
            type="button"
            onClick={handleCreateYeniDosya}
            title="Yeni doğrudan temin dosyası oluştur"
            className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-blue-600 px-2.5 py-1 text-[11px] font-bold text-white transition-colors hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-400"
          >
            <Plus className="h-3 w-3" />
            <span>Yeni Alım</span>
          </button>
        </div>
      )}

      {isOpen &&
        anchorRect &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={popoverRef}
            onWheel={(e): void => e.stopPropagation()}
            style={
              {
                top: anchorRect.top,
                right: anchorRect.right,
                WebkitAppRegion: 'no-drag'
              } as React.CSSProperties
            }
            className="fixed z-[9999]"
          >
            <div className="w-[780px] max-w-[calc(100vw-2rem)] max-h-[calc(100vh-80px)] overflow-y-auto overscroll-contain rounded-2xl border border-slate-200 bg-white p-3 shadow-2xl animate-in fade-in-0 zoom-in-95 duration-150 select-text dark:border-slate-800 dark:bg-slate-900">
              <TeminSelectorDropdown
                embedded
                procurementMode={procurementMode}
                setGlobalMode={setGlobalMode}
                isDt={isDt}
                is2886={is2886}
                dtCount={dtCount}
                ihaleCount={ihaleCount}
                ihale2886Count={ihale2886Count}
                dosyalar={dosyalar}
                dosyalar2886={dosyalar2886}
                activeDosyaId={activeDosyaId}
                active2886Dosya={active2886Dosya}
                isLoadingDosyalar={isLoadingDosyalar}
                handleSelect={handleSelect}
                onOpenPiyasa={(id: number): void => {
                  useWorkspaceStore.getState().setActiveDosyaId(id)
                  setIsOpen(false)
                  addTab(APP_ROUTES.PIYASA_FIYAT_ARASTIRMASI)
                  navigate({ to: APP_ROUTES.PIYASA_FIYAT_ARASTIRMASI })
                }}
                handleSelect2886={handleSelect2886}
                handleCloseDosya={handleCloseDosya}
                handleClose2886Dosya={handleClose2886Dosya}
                handleCreateYeniDosya={handleCreateYeniDosya}
              />
            </div>
          </div>,
          document.body
        )}
      {showYeniDosyaModal && (
        <Suspense fallback={null}>
          <YeniDosyaSecimModal
            isOpen={showYeniDosyaModal}
            onClose={(): void => setShowYeniDosyaModal(false)}
          />
        </Suspense>
      )}
    </>
  )
}
