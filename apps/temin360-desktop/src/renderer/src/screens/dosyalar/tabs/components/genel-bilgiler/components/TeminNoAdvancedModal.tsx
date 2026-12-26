import React, { useMemo, useState } from 'react'
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  FileWarning,
  Hash,
  Lock,
  RefreshCw,
  ShieldAlert,
  X
} from 'lucide-react'
import { cn } from '../../../../../../utils/cn'
import { useTeminNoChecker } from '../../../../../../hooks/useTeminNoChecker'
import type { YeniDosyaTabProps } from '../../../../types'

export interface TeminNoAdvancedModalProps {
  isOpen: boolean
  onClose: () => void
  currentTeminNo: string
  targetYear: number
  currentTargetId: number | null
  ihaleTipi?: string | null
  dosyaAcilisTarihi?: string | null
  dosyalar: YeniDosyaTabProps['dosyalar']
  nextFallbackNo: string
  onApplyTeminNo: (newTeminNo: string) => void
}

function extractSequence(teminNo?: string | null): number | null {
  if (!teminNo) return null
  const match = teminNo.trim().match(/(\d+)\s*$/)
  return match ? parseInt(match[1], 10) : null
}

function formatDateShort(raw?: string | null): string {
  if (!raw) return '—'
  const d = raw.slice(0, 10)
  const parts = d.split('-')
  if (parts.length === 3) return `${parts[2]}.${parts[1]}.${parts[0]}`
  return raw
}

export const TeminNoAdvancedModal: React.FC<TeminNoAdvancedModalProps> = ({
  isOpen,
  onClose,
  currentTeminNo,
  targetYear,
  currentTargetId,
  ihaleTipi,
  dosyaAcilisTarihi,
  dosyalar,
  nextFallbackNo,
  onApplyTeminNo
}) => {
  const [confirmed, setConfirmed] = useState(false)
  const [draftNo, setDraftNo] = useState(currentTeminNo)

  const handleResetAndClose = (): void => {
    setConfirmed(false)
    setDraftNo(currentTeminNo)
    onClose()
  }

  const sameYearSorted = useMemo(() => {
    return (dosyalar || [])
      .filter((d) => {
        const y =
          d.butce_yili ||
          (d.dosya_acilis_tarihi ? new Date(d.dosya_acilis_tarihi).getFullYear() : null)
        return y === targetYear && Boolean(d.temin_no)
      })
      .map((d) => ({
        id: d.id,
        teminNo: d.temin_no || '',
        seq: extractSequence(d.temin_no),
        konu: d.konu || 'Dosya',
        tarih: (d.dosya_acilis_tarihi || '').slice(0, 10)
      }))
      .sort((a, b) => (a.seq ?? 0) - (b.seq ?? 0))
  }, [dosyalar, targetYear])

  const currentSeq = extractSequence(currentTeminNo)
  const laterFiles = useMemo(() => {
    if (currentSeq === null) return []
    return sameYearSorted.filter(
      (d) =>
        d.id !== currentTargetId &&
        d.seq !== null &&
        d.seq > currentSeq
    )
  }, [sameYearSorted, currentSeq, currentTargetId])

  const dateOrderedNeighbor = useMemo(() => {
    const myDate = (dosyaAcilisTarihi || '').slice(0, 10)
    if (!myDate) return { before: null, after: null }
    const others = sameYearSorted
      .filter((d) => d.id !== currentTargetId && Boolean(d.tarih))
      .sort((a, b) => a.tarih.localeCompare(b.tarih))
    const before = [...others].reverse().find((d) => d.tarih <= myDate) || null
    const after = others.find((d) => d.tarih > myDate) || null
    return { before, after }
  }, [sameYearSorted, currentTargetId, dosyaAcilisTarihi])

  const {
    isDuplicate,
    duplicateInfo,
    isYearMismatch,
    isAvailable,
    nextAvailableNo
  } = useTeminNoChecker(
    draftNo,
    targetYear,
    currentTargetId,
    ihaleTipi || undefined
  )

  if (!isOpen) return null

  const trimmedDraft = draftNo.trim()
  const isChanged = trimmedDraft !== currentTeminNo.trim()
  const canApply =
    confirmed &&
    Boolean(trimmedDraft) &&
    isChanged &&
    !isDuplicate &&
    !isYearMismatch

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="temin-no-advanced-title"
    >
      <div className="flex w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 bg-gradient-to-r from-amber-50/80 via-white to-slate-50 px-5 py-4 dark:border-slate-800 dark:from-amber-950/30 dark:via-slate-900 dark:to-slate-900">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700 border border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/60">
              <ShieldAlert className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h2
                id="temin-no-advanced-title"
                className="text-sm font-extrabold text-slate-900 dark:text-white"
              >
                Gelişmiş Dosya Numarası Yönetimi
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Mevcut rezerve numara:{' '}
                <span className="font-mono font-bold text-slate-700 dark:text-slate-200">
                  {currentTeminNo}
                </span>{' '}
                • Bütçe Yılı: <span className="font-bold">{targetYear}</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleResetAndClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 cursor-pointer"
            title="Kapat"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="max-h-[70vh] space-y-4 overflow-y-auto px-5 py-4 text-xs">
          {/* Evrak Basım Uyarısı */}
          <div className="flex items-start gap-2.5 rounded-xl border border-amber-200/80 bg-amber-50/70 p-3 text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/30 dark:text-amber-200">
            <FileWarning className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <div className="space-y-1 leading-relaxed">
              <p className="font-bold">Evrak ve basım bütünlüğü uyarısı</p>
              <p className="text-[11.5px] opacity-90">
                Bu dosya için daha önce <strong>evrak basımı veya imzalı çıktı</strong>{' '}
                aldıysanız, numara değişikliği sonrasında ilgili tüm belgeleri yeniden
                üretmeniz gerekir. Tarih sırası ve denetim bütünlüğü için mümkünse{' '}
                <strong>günü geçmeden (aynı gün içinde)</strong> değişiklik yapmanızı
                öneririz.
              </p>
            </div>
          </div>

          {/* Sonraki Dosya Analizi */}
          {laterFiles.length > 0 && (
            <div className="rounded-xl border border-blue-200/80 bg-blue-50/60 p-3 dark:border-blue-900/60 dark:bg-blue-950/25">
              <div className="mb-2 flex items-center gap-2 font-bold text-blue-900 dark:text-blue-200">
                <Calendar className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                <span>
                  Bu dosyadan sonra {laterFiles.length} dosya numarası daha kayıtlı
                </span>
              </div>
              <p className="mb-2 text-[11px] text-blue-800/90 dark:text-blue-300/90">
                Mevcut açılış tarihi{' '}
                <strong>{formatDateShort(dosyaAcilisTarihi)}</strong>. Tarih sırasını
                bozmadan aşağıdaki komşu numaralar arasında düzenleme yapmanız daha
                sağlıklıdır:
              </p>
              {(dateOrderedNeighbor.before || dateOrderedNeighbor.after) && (
                <div className="mb-2.5 flex flex-wrap items-center gap-2 text-[11px]">
                  {dateOrderedNeighbor.before && (
                    <span className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-white px-2.5 py-1 font-mono font-bold text-slate-700 dark:border-blue-800 dark:bg-slate-900 dark:text-slate-200">
                      Önce: {dateOrderedNeighbor.before.teminNo} (
                      {formatDateShort(dateOrderedNeighbor.before.tarih)})
                    </span>
                  )}
                  <ArrowRight className="h-3.5 w-3.5 text-blue-500" />
                  <span className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 font-mono font-bold text-amber-800 dark:border-amber-700 dark:bg-amber-950/50 dark:text-amber-200">
                    Bu Dosya ({formatDateShort(dosyaAcilisTarihi)})
                  </span>
                  {dateOrderedNeighbor.after && (
                    <>
                      <ArrowRight className="h-3.5 w-3.5 text-blue-500" />
                      <span className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-white px-2.5 py-1 font-mono font-bold text-slate-700 dark:border-blue-800 dark:bg-slate-900 dark:text-slate-200">
                        Sonra: {dateOrderedNeighbor.after.teminNo} (
                        {formatDateShort(dateOrderedNeighbor.after.tarih)})
                      </span>
                    </>
                  )}
                </div>
              )}
              <div className="max-h-28 space-y-1 overflow-y-auto rounded-lg border border-blue-100 bg-white/80 p-2 dark:border-blue-900/50 dark:bg-slate-900/60">
                {laterFiles.slice(0, 6).map((item) => (
                  <div
                    key={`${item.id}-${item.teminNo}`}
                    className="flex items-center justify-between gap-2 text-[11px]"
                  >
                    <span className="truncate text-slate-700 dark:text-slate-300">
                      <span className="font-mono font-bold text-slate-900 dark:text-white">
                        {item.teminNo}
                      </span>{' '}
                      — {item.konu}
                    </span>
                    <span className="shrink-0 font-mono text-[10px] text-slate-400">
                      {formatDateShort(item.tarih)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Onay Checkbox */}
          <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50/80 p-3 hover:border-blue-300 dark:border-slate-700 dark:bg-slate-800/40">
            <input
              type="checkbox"
              checked={confirmed}
              onChange={(e) => setConfirmed(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
            />
            <span className="text-[11.5px] font-semibold leading-snug text-slate-800 dark:text-slate-100">
              Eminim, bu dosya üzerinde numara değişikliği yapmak istiyorum ve basılı
              evrakları gerekirse yenilemem gerektiğini onaylıyorum.
            </span>
          </label>

          {/* Yeni Numara Girişi */}
          <div className={cn('space-y-1.5 transition-opacity', !confirmed && 'opacity-50 pointer-events-none')}>
            <label className="flex items-center gap-1.5 font-bold text-slate-700 dark:text-slate-300">
              {confirmed ? <Hash className="h-3.5 w-3.5 text-blue-600" /> : <Lock className="h-3.5 w-3.5 text-slate-400" />}
              <span>Yeni Doğrudan Temin Numarası</span>
            </label>
            <div className="relative">
              <input
                type="text"
                value={draftNo}
                disabled={!confirmed}
                onChange={(e) => setDraftNo(e.target.value)}
                placeholder={`Örn: ${nextAvailableNo || nextFallbackNo}`}
                className={cn(
                  'w-full rounded-xl border bg-slate-50 pl-3.5 pr-28 py-2.5 font-mono text-xs font-bold text-slate-900 focus:outline-none focus:ring-1 dark:bg-slate-950 dark:text-white',
                  isYearMismatch
                    ? 'border-rose-400 focus:ring-rose-400/20'
                    : isDuplicate && isChanged
                      ? 'border-amber-400 focus:ring-amber-400/20'
                      : isAvailable && isChanged
                        ? 'border-emerald-400 focus:ring-emerald-400/20'
                        : 'border-slate-200 focus:ring-blue-500 dark:border-slate-700'
                )}
              />
              <button
                type="button"
                disabled={!confirmed}
                onClick={() => setDraftNo(nextAvailableNo || nextFallbackNo)}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 inline-flex items-center gap-1 rounded-lg bg-blue-50 px-2.5 py-1 text-[10px] font-bold text-blue-700 hover:bg-blue-100 dark:bg-blue-900/40 dark:text-blue-300 cursor-pointer"
              >
                <RefreshCw className="h-3 w-3" />
                Sıradaki No
              </button>
            </div>

            {isChanged && isYearMismatch && (
              <p className="flex items-center gap-1.5 text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                <AlertTriangle className="h-3.5 w-3.5" />
                Girilen numara {targetYear} bütçe yılı ile uyumlu değil.
              </p>
            )}
            {isChanged && !isYearMismatch && isDuplicate && duplicateInfo && (
              <p className="flex items-center gap-1.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                <AlertTriangle className="h-3.5 w-3.5" />
                Bu numara #{duplicateInfo.id} ({duplicateInfo.konu}) dosyasında zaten kullanılıyor.
              </p>
            )}
            {isChanged && !isYearMismatch && isAvailable && (
              <p className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Bu numara kullanılabilir. Uyguladıktan sonra formu kaydetmeyi unutmayın.
              </p>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 border-t border-slate-100 bg-slate-50/80 px-5 py-3 dark:border-slate-800 dark:bg-slate-900/90">
          <button
            type="button"
            onClick={handleResetAndClose}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
          >
            Vazgeç
          </button>
          <button
            type="button"
            disabled={!canApply}
            onClick={() => {
              onApplyTeminNo(trimmedDraft)
              handleResetAndClose()
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            Numarayı Güncelle
          </button>
        </div>
      </div>
    </div>
  )
}
