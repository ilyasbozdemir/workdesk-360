import React, { useRef, useState } from "react";
import { Award } from "lucide-react";
import { TableViewProps } from "./types";
import { BidPriceInput } from "./BidPriceInput";
import {
  computeUnitPriceFromRowTotal,
  distributeTotalAcrossItems,
} from "./bidDistribution";

export function TableView({
  invitedFirms,
  items,
  bids,
  getEstimatedCostTotal,
  getLowestBidInfo,
  getAverageBid,
  handlePriceChange,
}: TableViewProps): React.JSX.Element {
  const tableRef = useRef<HTMLTableElement | null>(null);
  const inputRefs = useRef<Map<string, HTMLInputElement>>(new Map());
  const [activeColIndex, setActiveColIndex] = useState<number | null>(null);
  const [activeRowIndex, setActiveRowIndex] = useState<number | null>(null);
  const [activeCellKey, setActiveCellKey] = useState<string | null>(null);

  const focusCell = (itemIdx: number, firmIdx: number) => {
    if (items.length === 0 || invitedFirms.length === 0) return;
    const safeItemIdx = Math.max(0, Math.min(items.length - 1, itemIdx));
    const safeFirmIdx = Math.max(0, Math.min(invitedFirms.length - 1, firmIdx));
    const key = `${safeItemIdx}_${safeFirmIdx}`;
    setActiveColIndex(safeFirmIdx);
    setActiveRowIndex(safeItemIdx);
    setActiveCellKey(key);
    const el = inputRefs.current.get(key);
    if (el) {
      el.focus();
      requestAnimationFrame(() => {
        if (document.activeElement === el) {
          el.select();
        }
      });
    }
  };

  const handleKeyDown = (
    e: React.KeyboardEvent<HTMLInputElement>,
    itemIdx: number,
    firmIdx: number,
  ) => {
    const totalItems = items.length;
    const totalFirms = invitedFirms.length;

    // 1. Alt + Yön Tuşları: Tüm firmalar arasında yatay veya dikey hızlı geçiş
    //    Alt+ArrowRight: Sonraki firma
    //    Alt+ArrowLeft: Önceki firma
    //    Alt+ArrowDown: Sonraki kalem (aynı firma)
    //    Alt+ArrowUp: Önceki kalem (aynı firma)
    if (e.altKey) {
      if (e.key === "ArrowRight") {
        e.preventDefault();
        const nextFirm = (firmIdx + 1) % totalFirms;
        focusCell(itemIdx, nextFirm);
        return;
      }
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        const prevFirm = (firmIdx - 1 + totalFirms) % totalFirms;
        focusCell(itemIdx, prevFirm);
        return;
      }
      if (e.key === "ArrowDown") {
        e.preventDefault();
        const nextItem = (itemIdx + 1) % totalItems;
        focusCell(nextItem, firmIdx);
        return;
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        const prevItem = (itemIdx - 1 + totalItems) % totalItems;
        focusCell(prevItem, firmIdx);
        return;
      }
    }

    // 2. Tab / Shift+Tab: Hücreler arası kararlı yatay geçiş (odak kaybı olmadan)
    if (e.key === "Tab") {
      if (e.shiftKey) {
        if (firmIdx > 0) {
          e.preventDefault();
          focusCell(itemIdx, firmIdx - 1);
        } else if (itemIdx > 0) {
          e.preventDefault();
          focusCell(itemIdx - 1, totalFirms - 1);
        }
      } else {
        if (firmIdx < totalFirms - 1) {
          e.preventDefault();
          focusCell(itemIdx, firmIdx + 1);
        } else if (itemIdx < totalItems - 1) {
          e.preventDefault();
          focusCell(itemIdx + 1, 0);
        }
      }
      return;
    }

    // 3. Normal Enter: Bir sonraki kaleme (aşağı) in (Excel stili)
    //    Shift + Enter: Bir önceki kaleme (yukarı) çık
    if (e.key === "Enter") {
      e.preventDefault();
      if (e.shiftKey) {
        if (itemIdx > 0) {
          focusCell(itemIdx - 1, firmIdx);
        }
      } else {
        if (itemIdx < totalItems - 1) {
          focusCell(itemIdx + 1, firmIdx);
        } else if (firmIdx < totalFirms - 1) {
          // Son kalemde Enter'a basarsa bir sonraki firmanın ilk kalemine geç
          focusCell(0, firmIdx + 1);
        } else {
          // Son hücrede Enter'a basıldığında odak kaldırılarak fiyat anında kaydedilir
          (e.currentTarget as HTMLInputElement).blur();
        }
      }
      return;
    }

    // 4. Normal Ok Tuşları ile Hücreler Arası Gezinme (Yukarı / Aşağı kesin)
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (itemIdx < totalItems - 1) {
        focusCell(itemIdx + 1, firmIdx);
      }
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (itemIdx > 0) {
        focusCell(itemIdx - 1, firmIdx);
      }
    }
  };
  return (
    <div className="overflow-x-auto w-full border border-slate-200 dark:border-slate-800 rounded-xl shadow-xs animate-in fade-in duration-300">
      <table
        ref={tableRef}
        className="w-full text-left border-collapse border border-slate-200 dark:border-slate-800 text-xs"
      >
        <thead>
          <tr className="bg-slate-50 dark:bg-slate-950/60">
            <th className="p-3 border border-slate-200 dark:border-slate-800 font-bold text-slate-700 dark:text-slate-300 w-48">
              Malzeme/Hizmet Adı
            </th>
            <th className="p-3 border border-slate-200 dark:border-slate-800 font-bold text-slate-700 dark:text-slate-300 text-center w-28">
              Miktar / Birim
            </th>
            {invitedFirms.map((firma, fIdx) => {
              const isColActive = activeColIndex === fIdx;
              return (
                <th
                  key={`th_firm_${firma.id ?? fIdx}_${fIdx}`}
                  className={`p-3 border font-bold text-right min-w-[155px] transition-all cursor-pointer ${
                    isColActive
                      ? "bg-blue-600 text-white border-blue-600 shadow-sm"
                      : "border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100/60 dark:hover:bg-slate-900/60"
                  }`}
                  onClick={() => focusCell(0, fIdx)}
                  title={`${firma.unvan} sütununa odaklan (Alt+Sağ/Sol)`}
                >
                  <div className="flex items-center justify-end gap-1.5">
                    {isColActive && (
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse">
                      </span>
                    )}
                    <div
                      className="truncate max-w-[140px] text-right font-extrabold"
                      title={firma.unvan}
                    >
                      {firma.unvan}
                    </div>
                  </div>
                </th>
              );
            })}
            <th className="p-3 border border-slate-200 dark:border-slate-800 font-bold text-slate-700 dark:text-slate-300 text-right w-36 bg-slate-100/30 dark:bg-slate-950/20">
              Ort. (Yaklaşık)
            </th>
            <th className="p-3 border border-slate-200 dark:border-slate-800 font-bold text-slate-700 dark:text-slate-300 text-right w-36 bg-emerald-500/[0.02] dark:bg-emerald-500/[0.01]">
              En Düşük
            </th>
          </tr>
        </thead>
        <tbody>
          {items.map((kalem, kIdx) => {
            const lowest = getLowestBidInfo(kalem.id);
            const avgPrice = getAverageBid(kalem.id);
            const isRowActive = activeRowIndex === kIdx;

            return (
              <tr
                key={`tr_kalem_${kalem.id ?? kIdx}_${kIdx}`}
                className={`transition-colors ${
                  isRowActive
                    ? "bg-blue-50/50 dark:bg-blue-955/25"
                    : "hover:bg-slate-50/30 dark:hover:bg-slate-955/10"
                }`}
              >
                <td
                  className={`p-3 border font-semibold transition-colors ${
                    isRowActive
                      ? "bg-blue-100/60 dark:bg-blue-900/40 text-blue-900 dark:text-blue-100 border-blue-300 dark:border-blue-800"
                      : "border-slate-200 dark:border-slate-805 text-slate-800 dark:text-slate-200 bg-slate-50/20 dark:bg-slate-950/5"
                  }`}
                >
                  <div className="flex items-center gap-1.5">
                    {isRowActive && (
                      <span className="w-1.5 h-1.5 rounded-full bg-blue-600 dark:bg-blue-400 shrink-0">
                      </span>
                    )}
                    <span className="text-[10px] font-mono text-slate-400 shrink-0">
                      #{kalem.sira_no ?? kIdx + 1}
                    </span>
                    <span className="truncate" title={kalem.kalem_adi}>
                      {kalem.kalem_adi}
                    </span>
                  </div>
                </td>
                <td
                  className={`p-3 border text-center font-medium transition-colors ${
                    isRowActive
                      ? "bg-blue-50/70 dark:bg-blue-950/30 text-blue-800 dark:text-blue-200 border-blue-200 dark:border-blue-900/60"
                      : "border-slate-200 dark:border-slate-805 text-slate-500"
                  }`}
                >
                  {kalem.miktar} {kalem.birim}
                </td>
                {invitedFirms.map((firma, fIdx) => {
                  const val = bids[`${kalem.id}_${firma.id}`] ??
                    (firma.firma_id
                      ? bids[`${kalem.id}_${firma.firma_id}`]
                      : 0) ??
                    0;
                  const isLowest = lowest.price > 0 &&
                    lowest.firmaId === firma.id;
                  const isColActive = activeColIndex === fIdx;
                  const isCellFocused = activeCellKey === `${kIdx}_${fIdx}`;

                  return (
                    <td
                      key={`td_firm_${kalem.id ?? kIdx}_${
                        firma.id ?? fIdx
                      }_${fIdx}`}
                      className={`p-0 border text-right transition-colors ${
                        isCellFocused
                          ? "ring-2 ring-blue-600 dark:ring-blue-400 z-10 border-blue-600 dark:border-blue-400 bg-blue-100/90 dark:bg-blue-900/60 shadow-xs"
                          : isColActive && isRowActive
                          ? "bg-blue-100/50 dark:bg-blue-900/35 border-blue-300 dark:border-blue-800"
                          : isColActive
                          ? "bg-blue-50/40 dark:bg-blue-950/25 border-blue-200 dark:border-blue-900/60"
                          : isRowActive
                          ? "bg-blue-50/30 dark:bg-blue-955/20 border-slate-200 dark:border-slate-805"
                          : isLowest
                          ? "bg-emerald-500/[0.05] dark:bg-emerald-500/[0.02] border-slate-200 dark:border-slate-805"
                          : "bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-805"
                      }`}
                    >
                      <div className="relative flex flex-col justify-center w-full h-full py-0.5">
                        <div className="relative flex items-center w-full">
                          <span
                            className={`absolute left-2 text-[10px] font-bold select-none ${
                              isCellFocused
                                ? "text-blue-700 dark:text-blue-300"
                                : isColActive || isRowActive
                                ? "text-blue-500 dark:text-blue-400"
                                : "text-slate-400"
                            }`}
                          >
                            ₺
                          </span>
                          <BidPriceInput
                            inputRef={(el) => {
                              if (el) {
                                inputRefs.current.set(`${kIdx}_${fIdx}`, el);
                              } else {inputRefs.current.delete(
                                  `${kIdx}_${fIdx}`,
                                );}
                            }}
                            initialValue={val}
                            onChange={(newVal) =>
                              handlePriceChange(kalem.id, firma.id, newVal)}
                            onKeyDown={(e) =>
                              handleKeyDown(e, kIdx, fIdx)}
                            onFocus={() => {
                              setActiveColIndex(fIdx);
                              setActiveRowIndex(kIdx);
                              setActiveCellKey(`${kIdx}_${fIdx}`);
                            }}
                            onBlur={(e) => {
                              const nextTarget = e.relatedTarget as Node | null;
                              if (
                                !nextTarget ||
                                !tableRef.current?.contains(nextTarget)
                              ) {
                                setActiveCellKey(null);
                              }
                            }}
                            isLowest={isLowest}
                            isExcelStyle={true}
                          />
                        </div>
                        {kalem.miktar > 0 && (
                          <div className="flex items-center gap-1 justify-end">
                            <span className="text-[9px] font-semibold text-slate-400 select-none">
                              Toplam:
                            </span>
                            <div className="w-24">
                              <BidPriceInput
                                initialValue={Number(
                                  (val * kalem.miktar).toFixed(2),
                                )}
                                onChange={(newRowTotalStr) => {
                                  const unit = computeUnitPriceFromRowTotal(
                                    Number(newRowTotalStr) || 0,
                                    kalem.miktar,
                                  );
                                  handlePriceChange(
                                    kalem.id,
                                    firma.id,
                                    String(unit),
                                  );
                                }}
                                isLowest={false}
                                title="Satır Toplamından Birim Fiyat Hesapla"
                                isExcelStyle={true}
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    </td>
                  );
                })}
                <td
                  className={`p-3 border text-right font-bold font-mono transition-colors ${
                    isRowActive
                      ? "bg-blue-50/60 dark:bg-blue-950/30 text-blue-900 dark:text-blue-200 border-blue-200 dark:border-blue-900/60"
                      : "border-slate-200 dark:border-slate-805 text-slate-700 dark:text-slate-300 bg-slate-100/10 dark:bg-slate-950/10"
                  }`}
                >
                  <div>
                    {avgPrice > 0
                      ? `${
                        avgPrice.toLocaleString("tr-TR", {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })
                      } ₺`
                      : "-"}
                  </div>
                  {avgPrice > 0 && kalem.miktar > 1 && (
                    <div className="text-[9px] text-slate-400 font-normal mt-0.5">
                      Toplam:{" "}
                      {(avgPrice * kalem.miktar).toLocaleString("tr-TR", {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })} ₺
                    </div>
                  )}
                </td>
                <td
                  className={`p-3 border text-right font-extrabold font-mono transition-colors ${
                    isRowActive
                      ? "bg-emerald-500/[0.08] dark:bg-emerald-500/[0.04] text-emerald-700 dark:text-emerald-300 border-blue-200 dark:border-blue-900/60"
                      : "border-slate-200 dark:border-slate-805 text-emerald-600 dark:text-emerald-400 bg-emerald-500/[0.02] dark:bg-emerald-500/[0.005]"
                  }`}
                >
                  <div className="flex items-center justify-end gap-1">
                    {lowest.price > 0 && (
                      <Award className="w-3.5 h-3.5 text-emerald-500" />
                    )}
                    <span>
                      {lowest.price > 0
                        ? `${
                          lowest.price.toLocaleString("tr-TR", {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })
                        } ₺`
                        : "-"}
                    </span>
                  </div>
                  {lowest.price > 0 && kalem.miktar > 1 && (
                    <div className="text-[9px] text-emerald-600/70 dark:text-emerald-400/70 font-normal mt-0.5">
                      Toplam:{" "}
                      {(lowest.price * kalem.miktar).toLocaleString("tr-TR", {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })} ₺
                    </div>
                  )}
                </td>
              </tr>
            );
          })}
          {/* TOPLAM TEKLİFLER SATIRI */}
          <tr className="sticky bottom-0 z-10 bg-slate-100/95 dark:bg-slate-900/95 backdrop-blur-xs shadow-[0_-4px_12px_-4px_rgba(15,23,42,0.12)] font-bold text-slate-850 dark:text-slate-100">
            <td className="p-3.5 border border-slate-200 dark:border-slate-800">
              Toplam Teklif Tutarı
            </td>
            <td className="p-3.5 border border-slate-200 dark:border-slate-800">
            </td>
            {invitedFirms.map((firma, fIdx) => {
              const isColActive = activeColIndex === fIdx;
              return (
                <td
                  key={`td_total_firm_${firma.id ?? fIdx}_${fIdx}`}
                  className={`p-2.5 border text-right text-sm font-extrabold font-mono transition-colors ${
                    isColActive
                      ? "bg-blue-100/70 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 border-blue-400 dark:border-blue-700"
                      : "border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
                  }`}
                >
                  <div className="flex flex-col items-end gap-1">
                    <div className="w-32">
                      <BidPriceInput
                        initialValue={Number(firma.teklif_toplami || 0)}
                        onChange={(newTotalStr) => {
                          const newTotal = Number(newTotalStr) || 0;
                          const existingMap: Record<number, number> = {};
                          for (const k of items) {
                            existingMap[k.id] = bids[`${k.id}_${firma.id}`] ||
                              0;
                          }
                          const distributed = distributeTotalAcrossItems(
                            newTotal,
                            items,
                            existingMap,
                          );
                          Object.entries(distributed).forEach(
                            ([kalemIdStr, unitPrice]) => {
                              handlePriceChange(
                                Number(kalemIdStr),
                                firma.id,
                                String(unitPrice),
                              );
                            },
                          );
                        }}
                        isLowest={false}
                        title="Genel Toplamdan Kalemlere Dağıt"
                        isExcelStyle={true}
                      />
                    </div>
                  </div>
                </td>
              );
            })}
            <td className="p-3.5 border border-slate-200 dark:border-slate-800 bg-emerald-50/40 dark:bg-emerald-950/20 text-right font-extrabold text-emerald-700 dark:text-emerald-400 font-mono">
              {getEstimatedCostTotal() > 0
                ? `${
                  getEstimatedCostTotal().toLocaleString("tr-TR", {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })
                } ₺`
                : "-"}
            </td>
            <td className="p-3.5 border border-slate-200 dark:border-slate-800 bg-emerald-500/[0.02] dark:bg-emerald-500/[0.005]">
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}
