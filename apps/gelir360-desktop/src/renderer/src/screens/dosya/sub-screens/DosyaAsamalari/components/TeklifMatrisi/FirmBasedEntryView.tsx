import React, { useRef } from 'react'
import Decimal from 'decimal.js'
import { Award } from 'lucide-react'
import { BiddingFirm, BiddingKalem, FirmBasedEntryViewProps } from './types'
import { BidPriceInput } from './BidPriceInput'
import { distributeTotalAcrossItems } from './bidDistribution'

export function FirmBasedEntryView({
  invitedFirms,
  items,
  bids,
  selectedFirmId,
  setSelectedFirmId,
  getLowestBidInfo,
  handlePriceChange
}: FirmBasedEntryViewProps): React.JSX.Element {
  const selectedFirm = invitedFirms.find((f) => f.id === selectedFirmId)
  const inputRefs = useRef<Map<number, HTMLInputElement>>(new Map())

  const focusInput = (kIdx: number) => {
    if (items.length === 0) return
    const safeIdx = Math.max(0, Math.min(items.length - 1, kIdx))
    const el = inputRefs.current.get(safeIdx)
    if (el) {
      el.focus()
      requestAnimationFrame(() => {
        if (document.activeElement === el) {
          el.select()
        }
      })
    }
  }

  const getFirmCalculatedTotal = (firmId: number, fallbackTotal?: number): number => {
    let sum = new Decimal(0)
    let hasBid = false
    for (const kalem of items) {
      const unitPrice = bids[`${kalem.id}_${firmId}`] || 0
      if (unitPrice > 0) hasBid = true
      const qty = new Decimal(Number(kalem.miktar) || 0)
      sum = sum.plus(new Decimal(unitPrice).times(qty))
    }
    return hasBid ? sum.toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toNumber() : Number(fallbackTotal) || 0
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>, kIdx: number) => {
    const currentFirmIndex = invitedFirms.findIndex((f) => f.id === selectedFirmId)
    const totalFirms = invitedFirms.length
    const totalItems = items.length

    // 1. Alt + Yön Tuşları: Firmalar ve Kalemler arasında hızlı geçiş
    if (e.altKey) {
      if (e.key === 'ArrowRight') {
        e.preventDefault()
        if (totalFirms > 0 && currentFirmIndex !== -1) {
          const nextFirm = invitedFirms[(currentFirmIndex + 1) % totalFirms]
          setSelectedFirmId(nextFirm.id)
          requestAnimationFrame(() => focusInput(kIdx))
        }
        return
      }
      if (e.key === 'ArrowLeft') {
        e.preventDefault()
        if (totalFirms > 0 && currentFirmIndex !== -1) {
          ;(e.currentTarget as HTMLInputElement).blur()
          const prevFirm = invitedFirms[(currentFirmIndex - 1 + totalFirms) % totalFirms]
          setSelectedFirmId(prevFirm.id)
          requestAnimationFrame(() => focusInput(kIdx))
        }
        return
      }
      if (e.key === 'ArrowDown') {
        e.preventDefault()
        if (totalItems > 0) focusInput((kIdx + 1) % totalItems)
        return
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault()
        if (totalItems > 0) focusInput((kIdx - 1 + totalItems) % totalItems)
        return
      }
    }

    // 2. Tab / Shift+Tab: Ekrandaki malzeme listesi sırasına göre sonraki/önceki fiyat alanına geç
    if (e.key === 'Tab') {
      e.preventDefault()
      if (e.shiftKey) {
        if (kIdx > 0) {
          focusInput(kIdx - 1)
        } else if (totalItems > 0) {
          focusInput(totalItems - 1)
        }
      } else {
        if (kIdx < totalItems - 1) {
          focusInput(kIdx + 1)
        } else if (totalItems > 0) {
          focusInput(0)
        }
      }
      return
    }

    // 3. Enter / Shift+Enter veya ArrowDown / ArrowUp: Ekrandan çıkmadan kalemler arası gezinme
    if (e.key === 'Enter') {
      e.preventDefault()
      if (e.shiftKey) {
        if (kIdx > 0) {
          focusInput(kIdx - 1)
        }
      } else if (kIdx < totalItems - 1) {
        focusInput(kIdx + 1)
      } else if (currentFirmIndex !== -1 && currentFirmIndex < totalFirms - 1) {
        ;(e.currentTarget as HTMLInputElement).blur()
        const nextFirm = invitedFirms[currentFirmIndex + 1]
        setSelectedFirmId(nextFirm.id)
        requestAnimationFrame(() => focusInput(0))
      } else {
        ;(e.currentTarget as HTMLInputElement).blur()
      }
      return
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault()
      if (kIdx < totalItems - 1) {
        focusInput(kIdx + 1)
      }
      return
    }

    if (e.key === 'ArrowUp') {
      e.preventDefault()
      if (kIdx > 0) {
        focusInput(kIdx - 1)
      }
    }
  }

  return (
    <div className="flex flex-col gap-4 animate-in fade-in duration-300">
      {/* Firm Select Tab List */}
      <div className="flex flex-wrap gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
        {invitedFirms.map((f, fIdx) => (
          <button
            key={`btn_firm_${f.id ?? fIdx}_${fIdx}`}
            onClick={() => setSelectedFirmId(f.id)}
            className={`px-4 py-2 text-xs font-bold rounded-xl border transition-all cursor-pointer ${
              selectedFirmId === f.id
                ? 'bg-blue-600 border-blue-600 text-white shadow-xs'
                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-855'
            }`}
          >
            <div className="flex items-center gap-2">
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  selectedFirmId === f.id ? 'bg-white' : 'bg-slate-400 dark:bg-slate-500'
                }`}
              ></span>
              <span className="truncate max-w-[160px]" title={f.unvan}>
                {f.unvan}
              </span>
              <span className="text-[10px] font-mono opacity-90">
                (
                {getFirmCalculatedTotal(f.id, f.teklif_toplami).toLocaleString('tr-TR', {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2
                })}{' '}
                ₺)
              </span>
            </div>
          </button>
        ))}
      </div>

      {/* Simple inputs vertical list */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {items.map((kalem, kIdx) => {
          const val =
            bids[`${kalem.id}_${selectedFirmId}`] ??
            (selectedFirm?.firma_id ? bids[`${kalem.id}_${selectedFirm.firma_id}`] : 0) ??
            0
          const lowest = getLowestBidInfo(kalem.id)
          const isLowest = lowest.price > 0 && lowest.firmaId === selectedFirmId

          return (
            <div
              key={`kalem_${kalem.id ?? kIdx}_${kIdx}`}
              className="p-4 bg-slate-50/50 dark:bg-slate-955/20 border border-slate-150 dark:border-slate-850 rounded-2xl flex items-center justify-between gap-4 hover:shadow-xs transition-shadow"
            >
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="text-[10px] font-mono font-bold text-slate-400 dark:text-slate-500 shrink-0">
                    #{kalem.sira_no ?? kIdx + 1}
                  </span>
                  <span
                    className="text-xs font-bold text-slate-800 dark:text-slate-200 block truncate"
                    title={kalem.kalem_adi}
                  >
                    {kalem.kalem_adi}
                  </span>
                </div>
                <span className="text-[10px] text-slate-450 dark:text-slate-400 block mt-0.5 font-semibold">
                  Miktar: {kalem.miktar} {kalem.birim}
                </span>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                {isLowest && (
                  <span className="text-[9px] font-bold text-emerald-600 dark:text-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded-lg border border-emerald-500/10 flex items-center gap-1">
                    <Award className="w-3 h-3 text-emerald-500" />
                    En Uygun
                  </span>
                )}

                <div className="flex items-center gap-2">
                  <div className="flex flex-col items-end gap-0.5">
                    <span className="text-[9px] font-semibold text-slate-400 uppercase">Birim Fiyat</span>
                    <div className="relative flex items-center w-32">
                      <span className="absolute left-2.5 text-[10px] font-bold text-slate-400 select-none">
                        ₺
                      </span>
                      <BidPriceInput
                        key={`${kalem.id}_${selectedFirmId}_unit`}
                        inputRef={(el) => {
                          if (el) inputRefs.current.set(kIdx, el)
                          else inputRefs.current.delete(kIdx)
                        }}
                        initialValue={val}
                        onChange={(newVal) => handlePriceChange(kalem.id, selectedFirmId, newVal)}
                        onKeyDown={(e) => handleKeyDown(e, kIdx)}
                        isLowest={isLowest}
                      />
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-0.5">
                    <span className="text-[9px] font-semibold text-slate-400 uppercase">Toplam</span>
                    <div className="relative flex items-center w-32">
                      <span className="absolute left-2.5 text-[10px] font-bold text-slate-400 select-none">
                        Σ
                      </span>
                      <BidPriceInput
                        key={`${kalem.id}_${selectedFirmId}_total`}
                        title="Toplam Tutar Gir"
                        initialValue={
                          val > 0
                            ? new Decimal(val)
                                .times(Number(kalem.miktar) || 0)
                                .toDecimalPlaces(2, Decimal.ROUND_HALF_UP)
                                .toNumber()
                            : 0
                        }
                        onChange={(newTotalStr) => {
                          const qty = Number(kalem.miktar) || 0
                          if (qty <= 0) return
                          try {
                            const totalDec = new Decimal(newTotalStr || '0')
                            const unitDec = totalDec.gt(0)
                              ? totalDec.div(qty).toDecimalPlaces(4, Decimal.ROUND_HALF_UP)
                              : new Decimal(0)
                            handlePriceChange(kalem.id, selectedFirmId, unitDec.toString())
                          } catch {
                            // invalid decimal ignored
                          }
                        }}
                        isLowest={isLowest}
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )
        })}
      </div>

      {/* Sticky Firm Offer Summary Footer Card (Parçadan Bütüne + Bütünden Parçaya Dağıt) */}
      {selectedFirm && (
        <div className="sticky bottom-2 z-20 mt-2 p-3.5 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-blue-200 dark:border-blue-800 rounded-2xl shadow-lg flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
              {selectedFirm.unvan} Toplam Teklif
            </span>
            <p className="text-[10px] text-slate-550 dark:text-slate-400 mt-0.5">
              Genel toplam girildiğinde kalemlere ağırlıklı olarak dağıtılır (KDV Hariç)
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-36">
              <BidPriceInput
                title="Genel Toplamdan Kalemlere Dağıt"
                initialValue={getFirmCalculatedTotal(selectedFirm.id, selectedFirm.teklif_toplami)}
                onChange={(newTotalStr) => {
                  const newTotal = Number(newTotalStr) || 0
                  const existingMap: Record<number, number> = {}
                  for (const k of items) {
                    existingMap[k.id] = bids[`${k.id}_${selectedFirm.id}`] || 0
                  }
                  const distributed = distributeTotalAcrossItems(newTotal, items, existingMap)
                  Object.entries(distributed).forEach(([kalemIdStr, unitPrice]) => {
                    handlePriceChange(Number(kalemIdStr), selectedFirm.id, String(unitPrice))
                  })
                }}
                isLowest={false}
                isExcelStyle={true}
              />
            </div>
            <span className="text-sm font-mono font-black text-blue-600 dark:text-blue-450">₺</span>
          </div>
        </div>
      )}
    </div>
  )
}
