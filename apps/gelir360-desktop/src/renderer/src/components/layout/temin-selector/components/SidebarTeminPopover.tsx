import React, { Suspense, lazy, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ArrowRight, Edit, Eye, FileText, Gavel, X } from 'lucide-react'
import { cn } from '../../../../utils/cn'
import { formatDosyaNo } from '../../../../utils/formatDosyaNo'
import { APP_ROUTES } from '../../../../constants/routeConstants'
import { useWorkspaceStore } from '../../../../store/workspaceStore'
import { TUR_COLOR, TUR_LABEL } from '../teminSelector.constants'
import {
  getDosya2886SelectorDisplayMeta,
  getDosyaSelectorDisplayMeta,
  getMevzuatBadgeInfo
} from '../teminSelector.utils'
import { useTeminSelector } from '../useTeminSelector'
import { TeminSelectorDropdown } from './TeminSelectorDropdown'

const YeniDosyaSecimModal = lazy(() =>
  import('../../../modals/YeniDosyaSecimModal').then((m) => ({ default: m.YeniDosyaSecimModal }))
)

export function SidebarTeminPopover(): React.JSX.Element {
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
    selectedDosya,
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

  const [isPinned, setIsPinned] = useState(false)
  const [anchorRect, setAnchorRect] = useState<{ left: number; bottom: number } | null>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const popoverRef = useRef<HTMLDivElement>(null)
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const clearCloseTimer = (): void => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current)
      closeTimerRef.current = null
    }
  }

  const updateAnchor = (): void => {
    if (!triggerRef.current) return
    const r = triggerRef.current.getBoundingClientRect()
    setAnchorRect({
      left: r.right,
      bottom: Math.max(12, window.innerHeight - r.bottom - 12)
    })
  }

  const openFromHover = (): void => {
    clearCloseTimer()
    updateAnchor()
    setIsOpen(true)
  }

  const scheduleClose = (): void => {
    if (isPinned) return
    clearCloseTimer()
    closeTimerRef.current = setTimeout(() => {
      setIsOpen(false)
    }, 180)
  }

  useEffect(() => {
    return () => clearCloseTimer()
  }, [])

  useEffect(() => {
    if (!isOpen) return
    const handleOutside = (e: MouseEvent): void => {
      const target = e.target as Node
      if (triggerRef.current?.contains(target) || popoverRef.current?.contains(target)) {
        return
      }
      setIsPinned(false)
      setIsOpen(false)
    }
    const handleEsc = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') {
        setIsPinned(false)
        setIsOpen(false)
      }
    }
    document.addEventListener('mousedown', handleOutside)
    window.addEventListener('keydown', handleEsc)
    return () => {
      document.removeEventListener('mousedown', handleOutside)
      window.removeEventListener('keydown', handleEsc)
    }
  }, [isOpen, setIsOpen])

  const hasActiveFile = Boolean(selectedDosya || (is2886 && active2886Dosya))
  const mevzuat = selectedDosya ? getMevzuatBadgeInfo(selectedDosya) : null
  const activeDisplayMeta = is2886
    ? getDosya2886SelectorDisplayMeta(active2886Dosya)
    : getDosyaSelectorDisplayMeta(selectedDosya)
  const railPrimaryText = activeDisplayMeta.compactNo || activeDisplayMeta.yil

  const triggerTitle = selectedDosya
    ? `Aktif Dosya: ${activeDisplayMeta.fullLabel ? `${activeDisplayMeta.fullLabel} — ` : ''}${selectedDosya.konu} (Değiştirmek için tıklayın veya üzerine gelin)`
    : is2886 && active2886Dosya
      ? `Aktif 2886 Dosyası: ${activeDisplayMeta.fullLabel ? `${activeDisplayMeta.fullLabel} — ` : ''}${active2886Dosya.ihaleAdi} (Değiştirmek için tıklayın veya üzerine gelin)`
      : 'Doğrudan Temin Dosyası Seçin (KİK Md. 22)'

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        title={triggerTitle}
        aria-label={triggerTitle}
        aria-expanded={isOpen}
        data-testid="rail-temin-selector"
        onMouseEnter={openFromHover}
        onMouseLeave={scheduleClose}
        onClick={(): void => {
          clearCloseTimer()
          updateAnchor()
          if (isOpen && isPinned) {
            setIsPinned(false)
            setIsOpen(false)
          } else {
            setIsPinned(true)
            setIsOpen(true)
          }
        }}
        className={cn(
          'shrink-0 rounded-xl flex flex-col items-center justify-center gap-0.5 transition-all duration-200 border cursor-pointer relative overflow-hidden',
          hasActiveFile && railPrimaryText
            ? 'w-full max-w-[48px] 2xl:max-w-[54px] px-1 py-1.5'
            : 'w-8 h-8 2xl:w-9 2xl:h-9',
          isOpen
            ? 'bg-blue-600 border-blue-600 text-white shadow-md shadow-blue-500/25 scale-105'
            : hasActiveFile
              ? 'bg-blue-50 dark:bg-blue-950/50 border-blue-300/80 dark:border-blue-700/80 text-blue-600 dark:text-blue-400 hover:bg-blue-100 dark:hover:bg-blue-900/50 hover:scale-105'
              : 'bg-transparent border-dashed border-slate-300 dark:border-slate-700 text-slate-500 hover:text-blue-600 hover:border-blue-400 hover:bg-blue-50/60 dark:hover:bg-blue-950/30 hover:scale-105'
        )}
      >
        {!isDt && !is2886 ? (
          <Gavel className="w-3.5 h-3.5 2xl:w-4 2xl:h-4 shrink-0" />
        ) : (
          <FileText className="w-3.5 h-3.5 2xl:w-4 2xl:h-4 shrink-0" />
        )}
        {hasActiveFile && railPrimaryText && (
          <span
            data-testid="rail-temin-meta"
            className="w-full flex flex-col items-center leading-none min-w-0"
          >
            <span className="text-[9px] font-mono font-extrabold leading-tight truncate max-w-full">
              {railPrimaryText}
            </span>
          </span>
        )}
        {hasActiveFile && (
          <span
            className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-emerald-500 ring-1 ring-white dark:ring-slate-900"
            aria-hidden="true"
          />
        )}
      </button>

      {isOpen &&
        anchorRect &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={popoverRef}
            onMouseEnter={clearCloseTimer}
            onMouseLeave={scheduleClose}
            onWheel={(e): void => e.stopPropagation()}
            style={{
              left: anchorRect.left,
              bottom: anchorRect.bottom,
              WebkitAppRegion: 'no-drag'
            } as React.CSSProperties}
            className="fixed z-[9999] pl-2"
          >
            <div className="w-[780px] max-w-[calc(100vw-5.5rem)] max-h-[calc(100vh-24px)] overflow-y-auto overscroll-contain bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl p-3 animate-in fade-in-0 zoom-in-95 duration-150 select-text">
            {/* Aktif Dosya Özet Şeridi */}
            {selectedDosya && mevzuat && (
              <div className="mb-2.5 px-3 py-2 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200/70 dark:border-blue-800/50 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="shrink-0 text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-blue-100 text-blue-800 dark:bg-blue-900/70 dark:text-blue-200 border border-blue-200 dark:border-blue-700">
                    {formatDosyaNo(selectedDosya)}
                  </span>
                  {selectedDosya.tur && (
                    <span
                      className={`shrink-0 text-[9px] px-1.5 py-0.5 rounded font-bold uppercase border ${
                        TUR_COLOR[selectedDosya.tur] ??
                        'bg-slate-100 text-slate-600 border-slate-200'
                      }`}
                    >
                      {TUR_LABEL[selectedDosya.tur] ?? selectedDosya.tur}
                    </span>
                  )}
                  <span
                    className={`hidden sm:inline-block shrink-0 text-[9px] px-1.5 py-0.5 rounded font-semibold border ${mevzuat.className}`}
                  >
                    {mevzuat.label}
                  </span>
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                    {selectedDosya.konu}
                  </span>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  {Number(selectedDosya.yaklasik_maliyet || 0) <= 0 && (
                    <button
                      type="button"
                      onClick={(): void => {
                        useWorkspaceStore.getState().setActiveDosyaId(selectedDosya.id)
                        setIsPinned(false)
                        setIsOpen(false)
                        addTab(APP_ROUTES.PIYASA_FIYAT_ARASTIRMASI)
                        navigate({ to: APP_ROUTES.PIYASA_FIYAT_ARASTIRMASI })
                      }}
                      className="inline-flex items-center gap-1 px-2 py-1 text-[10px] font-bold text-amber-800 dark:text-amber-300 bg-amber-50 hover:bg-amber-100 dark:bg-amber-500/15 dark:hover:bg-amber-500/25 border border-amber-300/90 dark:border-amber-500/40 rounded-lg transition-colors cursor-pointer"
                      title="Yaklaşık maliyet henüz belirlenmedi — Piyasa Araştırmasına git"
                    >
                      <span>Piyasa Arş.</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={(): void => {
                      try {
                        useWorkspaceStore.getState().setActiveDosyaId(selectedDosya.id)
                        localStorage.setItem('temin_takip_view_mode', 'detay')
                        window.dispatchEvent(
                          new CustomEvent('takip:view-mode-changed', {
                            detail: { mode: 'detay', dosyaId: selectedDosya.id, tab: 'kunye' }
                          })
                        )
                      } catch {
                        // ignore
                      }
                      setIsPinned(false)
                      setIsOpen(false)
                      addTab(APP_ROUTES.DOSYA_DETAY)
                      navigate({ to: APP_ROUTES.DOSYA_DETAY })
                    }}
                    className="p-1.5 text-slate-500 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-blue-500/10 rounded-lg transition-colors cursor-pointer"
                    title="Dosya Detayına Git"
                  >
                    <Eye className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={(): void => {
                      setIsPinned(false)
                      setIsOpen(false)
                      addTab(`/dosyalar/yeni?id=${selectedDosya.id}`)
                      navigate({ to: `${APP_ROUTES.YENI_DOSYA}?id=${selectedDosya.id}` })
                    }}
                    className="p-1.5 text-slate-500 hover:text-amber-600 dark:hover:text-amber-400 hover:bg-amber-500/10 rounded-lg transition-colors cursor-pointer"
                    title="Dosya Formunu Düzenle"
                  >
                    <Edit className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={(): void => {
                      setIsPinned(false)
                      handleCloseDosya()
                    }}
                    className="p-1.5 text-slate-500 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors cursor-pointer"
                    title="Dosyayı Kapat"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}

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
              handleSelect={(id: number): void => {
                setIsPinned(false)
                handleSelect(id)
              }}
              onOpenPiyasa={(id: number): void => {
                useWorkspaceStore.getState().setActiveDosyaId(id)
                setIsPinned(false)
                setIsOpen(false)
                addTab(APP_ROUTES.PIYASA_FIYAT_ARASTIRMASI)
                navigate({ to: APP_ROUTES.PIYASA_FIYAT_ARASTIRMASI })
              }}
              handleSelect2886={(item): void => {
                setIsPinned(false)
                handleSelect2886(item)
              }}
              handleCloseDosya={(): void => {
                setIsPinned(false)
                handleCloseDosya()
              }}
              handleClose2886Dosya={(): void => {
                setIsPinned(false)
                handleClose2886Dosya()
              }}
              handleCreateYeniDosya={(e): void => {
                setIsPinned(false)
                handleCreateYeniDosya(e)
              }}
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
