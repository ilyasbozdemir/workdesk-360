import React, { useCallback, useEffect, useRef, useState } from 'react'
import { dialogs } from '@renderer/components/ui/alertDialogContext'
import { createPortal } from 'react-dom'
import {
  CheckCircle2,
  CreditCard,
  Edit2,
  FileCheck,
  FileText,
  MoreHorizontal,
  PackageCheck,
  ShieldCheck,
  Trash2
} from 'lucide-react'
import { KabulTutanakItem } from '../types'

interface TutanakRowActionsMenuProps {
  tut: KabulTutanakItem
  primarySablonKey: string
  isMal: boolean
  isYapim?: boolean
  onOpenPreview?: (sablonKey: string, tutanak?: KabulTutanakItem) => void
  onToggleApproveTutanak?: (id: string) => void
  onEditTutanak?: (tutanak: KabulTutanakItem) => void
  onDeleteTutanak?: (id: string) => void
  onOpenTifModal?: () => void
}

export function TutanakRowActionsMenu({
  tut,
  primarySablonKey,
  isMal,
  isYapim = false,
  onOpenPreview,
  onToggleApproveTutanak,
  onEditTutanak,
  onDeleteTutanak,
  onOpenTifModal
}: TutanakRowActionsMenuProps): React.JSX.Element {
  const [open, setOpen] = useState(false)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const [coords, setCoords] = useState<{ top: number; left: number } | null>(null)

  const effectiveIsYapim =
    isYapim ||
    tut.sablonKodu?.includes('yapim') ||
    tut.sablonKodu?.includes('kik0') ||
    tut.tutanakTuru === 'gecici_kabul' ||
    tut.tutanakTuru === 'kesin_kabul' ||
    tut.tutanakTuru === 'gecici_teklif' ||
    tut.tutanakTuru === 'kesin_teklif'

  const updateCoords = useCallback(() => {
    if (buttonRef.current) {
      const rect = buttonRef.current.getBoundingClientRect()
      const menuWidth = 240
      let left = rect.right - menuWidth
      if (left < 10) left = 10
      const menuHeight = 380
      let top = rect.bottom + 4
      if (top + menuHeight > window.innerHeight) {
        top = Math.max(10, rect.top - menuHeight - 4)
      }
      setCoords({ top, left })
    }
  }, [])

  useEffect(() => {
    if (!open) return undefined
    updateCoords()
    window.addEventListener('resize', updateCoords)
    window.addEventListener('scroll', updateCoords, true)
    return () => {
      window.removeEventListener('resize', updateCoords)
      window.removeEventListener('scroll', updateCoords, true)
    }
  }, [open, updateCoords])

  useEffect(() => {
    if (!open) return
    const handler = (e: MouseEvent): void => {
      const target = e.target as Node
      if (
        buttonRef.current &&
        !buttonRef.current.contains(target) &&
        menuRef.current &&
        !menuRef.current.contains(target)
      ) {
        setOpen(false)
      }
    }
    const handleClear = (): void => setOpen(false)
    document.addEventListener('mousedown', handler)
    window.addEventListener('app:clear-overlays', handleClear)
    return () => {
      document.removeEventListener('mousedown', handler)
      window.removeEventListener('app:clear-overlays', handleClear)
    }
  }, [open])

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
        title="Tutanak İşlemleri"
      >
        <MoreHorizontal size={15} />
      </button>

      {open &&
        coords &&
        createPortal(
          <div
            ref={menuRef}
            style={{ top: `${coords.top}px`, left: `${coords.left}px` }}
            className="fixed z-[9999] w-64 max-h-[85vh] overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 shadow-2xl py-1 text-left animate-in fade-in zoom-in-95 duration-150"
          >
            {onToggleApproveTutanak && (
              <button
                type="button"
                onClick={() => {
                  setOpen(false)
                  onToggleApproveTutanak(tut.id)
                }}
                className={`w-full px-3 py-2 text-xs font-semibold flex items-center gap-2 cursor-pointer ${
                  (tut.onaylandi ?? true)
                    ? 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700'
                    : 'text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 font-bold'
                }`}
              >
                <CheckCircle2
                  size={13}
                  className={(tut.onaylandi ?? true) ? 'text-slate-400' : 'text-emerald-600'}
                />
                <span>
                  {(tut.onaylandi ?? true) ? 'Onayı Kaldır (Taslak Yap)' : 'Onayla & İşleme Al'}
                </span>
              </button>
            )}

            {onEditTutanak && (
              <button
                type="button"
                onClick={() => {
                  setOpen(false)
                  onEditTutanak(tut)
                }}
                className="w-full px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 flex items-center gap-2 cursor-pointer"
              >
                <Edit2 size={13} className="text-blue-500" />
                <span>Düzenle / Özelleştir</span>
              </button>
            )}

            {effectiveIsYapim ? (
              <>
                <div className="px-3 py-1 text-[10px] font-bold text-amber-600 dark:text-amber-400 bg-amber-50/60 dark:bg-amber-950/20 border-y border-amber-100 dark:border-amber-900/30">
                  Yapım İşleri Kabul Belgeleri
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false)
                    onOpenPreview?.(tut.sablonKodu || 'kik049-yapim-gecici-kabul-tutanagi', tut)
                  }}
                  className="w-full px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 flex items-center gap-2 cursor-pointer"
                >
                  <FileText size={13} className="text-amber-600" />
                  <span>KİK049.0/Y Geçici Kabul Tutanağı</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setOpen(false)
                    onOpenPreview?.('kik048-yapim-gecici-kabul-teklif', tut)
                  }}
                  className="w-full px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 flex items-center gap-2 cursor-pointer"
                >
                  <FileText size={13} className="text-amber-500" />
                  <span>KİK048.0/Y Geçici Kabul Teklif</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setOpen(false)
                    onOpenPreview?.('kik051-yapim-kesin-kabul-tutanagi', tut)
                  }}
                  className="w-full px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 flex items-center gap-2 cursor-pointer"
                >
                  <ShieldCheck size={13} className="text-blue-600" />
                  <span>KİK051.0/Y Kesin Kabul Tutanağı</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setOpen(false)
                    onOpenPreview?.('kik050-yapim-kesin-kabul-teklif', tut)
                  }}
                  className="w-full px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 flex items-center gap-2 cursor-pointer"
                >
                  <FileText size={13} className="text-blue-500" />
                  <span>KİK050.0/Y Kesin Kabul Teklif</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setOpen(false)
                    onOpenPreview?.('hakedis-raporu', tut)
                  }}
                  className="w-full px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 flex items-center gap-2 cursor-pointer border-t border-slate-100 dark:border-slate-700/60"
                >
                  <CreditCard size={13} className="text-emerald-500" />
                  <span>Hakediş Raporu / Ödeme</span>
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false)
                    onOpenPreview?.(primarySablonKey, tut)
                  }}
                  className="w-full px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 flex items-center gap-2 cursor-pointer"
                >
                  <FileText size={13} className="text-blue-500" />
                  <span>Kabul Tutanağı Belgesi</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setOpen(false)
                    onOpenPreview?.('muayene-kabul-komisyonu', tut)
                  }}
                  className="w-full px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 flex items-center gap-2 cursor-pointer"
                >
                  <ShieldCheck size={13} className="text-indigo-500" />
                  <span>Komisyon Kararı Belgesi</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => {
                setOpen(false)
                onOpenPreview?.('odeme-yazisi', tut)
              }}
              className="w-full px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 flex items-center gap-2 cursor-pointer border-t border-slate-100 dark:border-slate-700/60"
            >
              <FileText size={13} className="text-emerald-500" />
              <span>Ödeme Yazısı Al</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setOpen(false)
                onOpenPreview?.('odeme-emri-belgesi', tut)
              }}
              className="w-full px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 flex items-center gap-2 cursor-pointer"
            >
              <CreditCard size={13} className="text-blue-500" />
              <span>Ödeme Emri (MİF) Al</span>
            </button>

            {!effectiveIsYapim && (
              <button
                type="button"
                onClick={() => {
                  setOpen(false)
                  onOpenPreview?.('kabul-edilen-teklif', tut)
                }}
                className="w-full px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 flex items-center gap-2 cursor-pointer"
              >
                <FileCheck size={13} className="text-violet-500" />
                <span>Ödeme Onay Yazısı (Kabul)</span>
              </button>
            )}

            {isMal && onOpenTifModal && (
              <button
                type="button"
                onClick={() => {
                  setOpen(false)
                  onOpenTifModal()
                }}
                className="w-full px-3 py-2 text-xs font-medium text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 flex items-center gap-2 cursor-pointer border-t border-slate-100 dark:border-slate-700/60"
              >
                <PackageCheck size={13} className="text-emerald-600" />
                <span>Ambara Aktar (TİF)</span>
              </button>
            )}

            {onDeleteTutanak && (
              <button
                type="button"
                onClick={async () => {
                  setOpen(false)
                  if (
                    await dialogs.confirm({
                      message: `"${tut.tutanakNo}" numaralı tutanağı silmek istediğinizden emin misiniz?`,
                      variant: 'danger'
                    })
                  ) {
                    onDeleteTutanak(tut.id)
                  }
                }}
                className="w-full px-3 py-2 text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 flex items-center gap-2 cursor-pointer border-t border-slate-100 dark:border-slate-700/60"
              >
                <Trash2 size={13} />
                <span>Tutanağı Sil</span>
              </button>
            )}
          </div>,
          document.body
        )}
    </>
  )
}
