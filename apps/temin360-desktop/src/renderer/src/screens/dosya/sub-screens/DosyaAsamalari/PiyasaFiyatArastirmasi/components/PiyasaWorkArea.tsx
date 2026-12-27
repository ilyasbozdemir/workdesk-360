import React, { useState } from 'react'
import {
  Building2,
  Calculator,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Edit3,
  FileCheck2,
  FileSpreadsheet,
  FileText,
  Info,
  Mail,
  Plus,
  ShieldAlert,
  TableProperties,
  Trophy,
  Users
} from 'lucide-react'
import { TeklifMatrisi } from '../../components/TeklifMatrisi'
import { PricesSummaryDashboard } from '../../components/PricesSummaryDashboard'
import { FiyatIstenenFirmalarınSecilmesi } from '../../components/FiyatIstenenFirmalarınSecilmesi'
import { cn } from '@renderer/utils/cn'
import {
  normalizePricingBasis as normalizeHesaplamaEsasi,
  PRICING_BASIS_ORTALAMA as HESAPLAMA_ESASI_ORTALAMA,
  PRICING_BASIS_EN_DUSUK as HESAPLAMA_ESASI_EN_DUSUK
} from '@temin360/direct-procurement-core'

interface PiyasaWorkAreaProps {
  activeSection: 'matrix' | 'firms'
  setActiveSection: (val: 'matrix' | 'firms') => void
  setIsEditingPrices: (val: boolean) => void
  showEditableMatrix: boolean
  isApproved: boolean
  invitedFirms: any[]
  items: any[]
  bids: Record<string, number>
  getEstimatedCostTotal: () => number
  getLowestBidInfo: (kalemId: number) => any
  getAverageBid: (kalemId: number) => number
  handlePriceChange: (kalemId: number, teminFirmaId: number, priceStr: string) => Promise<void>
  handleClearBids?: (teminFirmaId?: number) => Promise<void>
  hesaplamaEsasi: string
  setHesaplamaEsasi?: (val: string) => Promise<void> | void
  handleSaveToDosya: (docType?: 'maliyet' | 'tutanak' | 'save_only') => Promise<void> | void
  manualWinnerFirmaId: number | null
  handleSetWinnerFirma?: (id: number | null) => Promise<void>
  handleProtectedAction: (action: () => void) => void
  formattedFirms: any[]
  firmaColumns: any[]
  handleCreateNewFirm?: any
  handleOpenSablonByDosyaAdi?: (targetKey: string, firmData?: any) => void
  handleOpenEkapSorgu: (firma?: any) => void
  setIsFirmModalOpen?: (val: boolean) => void
  handleRemoveFirm?: (id: number) => void
  handleAddSingleFirm?: (firma: any) => void
}

export function PiyasaWorkArea({
  activeSection,
  setActiveSection,
  setIsEditingPrices,
  showEditableMatrix,
  isApproved,
  invitedFirms,
  items,
  bids,
  getEstimatedCostTotal,
  getLowestBidInfo,
  getAverageBid,
  handlePriceChange,
  handleClearBids,
  hesaplamaEsasi,
  setHesaplamaEsasi,
  handleSaveToDosya,
  manualWinnerFirmaId,
  handleSetWinnerFirma,
  handleProtectedAction,
  formattedFirms,
  firmaColumns,
  handleCreateNewFirm,
  handleOpenSablonByDosyaAdi,
  handleOpenEkapSorgu,
  setIsFirmModalOpen,
  handleRemoveFirm,
  handleAddSingleFirm
}: PiyasaWorkAreaProps): React.JSX.Element {
  const [showDetailedSummary, setShowDetailedSummary] = useState(false)

  const estimatedCost = getEstimatedCostTotal()
  const sortedFirms = [...invitedFirms].sort(
    (a, b) => (Number(a.teklif_toplami) || Infinity) - (Number(b.teklif_toplami) || Infinity)
  )
  const winnerOrLowest =
    invitedFirms.find(
      (f) =>
        manualWinnerFirmaId != null &&
        (f.firma_id === manualWinnerFirmaId || f.id === manualWinnerFirmaId)
    ) || sortedFirms.find((f) => Number(f.teklif_toplami) > 0)
  const submittedCount = invitedFirms.filter((f) => Number(f.teklif_toplami) > 0).length
  const lowestPositiveTotal = sortedFirms.find((f) => Number(f.teklif_toplami) > 0)?.teklif_toplami

  const stageDocuments = [
    {
      key: 'harcama-talimati',
      title: '1. Harcama Talimatı',
      subtitle: 'Ödenek ve alım başlangıç talimatı',
      icon: FileText,
      tone: 'bg-teal-50/70 hover:bg-teal-100/80 border-teal-200/80 text-teal-800 dark:bg-teal-950/30 dark:hover:bg-teal-900/40 dark:border-teal-800/60 dark:text-teal-200',
      iconTone: 'text-teal-600 dark:text-teal-400'
    },
    {
      key: 'butce-sorgusu',
      title: '2. Bütçe / Ödenek Sorgusu',
      subtitle: 'Kullanılabilir ödenek ve tertip kontrolü',
      icon: Calculator,
      tone: 'bg-emerald-50/70 hover:bg-emerald-100/80 border-emerald-200/80 text-emerald-800 dark:bg-emerald-950/30 dark:hover:bg-emerald-900/40 dark:border-emerald-800/60 dark:text-emerald-200',
      iconTone: 'text-emerald-600 dark:text-emerald-400'
    },
    {
      key: 'odenek-ve-limit-durumu',
      title: '3. Ödenek ve Limit Durumu',
      subtitle: '22/d parasal limit ve yıllık %10 özeti (OLUR)',
      icon: Calculator,
      tone: 'bg-sky-50/70 hover:bg-sky-100/80 border-sky-200/80 text-sky-900 dark:bg-sky-950/30 dark:hover:bg-sky-900/40 dark:border-sky-800/60 dark:text-sky-200',
      iconTone: 'text-sky-600 dark:text-sky-400'
    },
    {
      key: 'dogrudan-temin-onay-belgesi',
      title: '4. Doğrudan Temin Onay Belgesi',
      subtitle: 'Fiyat araştırmasından önce düzenlenir',
      icon: FileCheck2,
      tone: 'bg-amber-50/70 hover:bg-amber-100/80 border-amber-200/80 text-amber-900 dark:bg-amber-950/30 dark:hover:bg-amber-900/40 dark:border-amber-800/60 dark:text-amber-200',
      iconTone: 'text-amber-600 dark:text-amber-400'
    },
    {
      key: 'piyasa-fiyat-arastirma-gorevlendirmesi',
      title: '5. Piyasa Araştırma Görevlendirmesi',
      subtitle: 'Onay sonrası komisyon görev yazısı',
      icon: Users,
      tone: 'bg-indigo-50/70 hover:bg-indigo-100/80 border-indigo-200/80 text-indigo-800 dark:bg-indigo-950/30 dark:hover:bg-indigo-900/40 dark:border-indigo-800/60 dark:text-indigo-200',
      iconTone: 'text-indigo-600 dark:text-indigo-400'
    },
    {
      key: 'arastirma-mektubu',
      title: '6. Yaklaşık Maliyet Araştırma Mektubu',
      subtitle: 'Yaklaşık maliyet için piyasa araştırma yazısı',
      icon: Mail,
      tone: 'bg-sky-50/70 hover:bg-sky-100/80 border-sky-200/80 text-sky-800 dark:bg-sky-950/30 dark:hover:bg-sky-900/40 dark:border-sky-800/60 dark:text-sky-200',
      iconTone: 'text-sky-600 dark:text-sky-400'
    },
    {
      key: 'birim-fiyat-teklif-cetveli',
      title: '7. Birim Fiyat Teklif Cetveli',
      subtitle: 'Birim fiyat teklif cetveli çıktısı',
      icon: FileText,
      tone: 'bg-cyan-50/70 hover:bg-cyan-100/80 border-cyan-200/80 text-cyan-800 dark:bg-cyan-950/30 dark:hover:bg-cyan-900/40 dark:border-cyan-800/60 dark:text-cyan-200',
      iconTone: 'text-cyan-600 dark:text-cyan-400'
    },
    {
      key: 'firmalar-teklif-cetveli',
      title: '8. Firmalar Teklif Cetveli',
      subtitle: 'Karşılaştırmalı firma teklifleri',
      icon: TableProperties,
      tone: 'bg-blue-50/70 hover:bg-blue-100/80 border-blue-200/80 text-blue-800 dark:bg-blue-950/30 dark:hover:bg-blue-900/40 dark:border-blue-800/60 dark:text-blue-200',
      iconTone: 'text-blue-600 dark:text-blue-400'
    },
    {
      key: 'son-alim-fiyat-cetveli',
      title: '9. Son Alım Fiyat Cetveli',
      subtitle: 'Önceki alım kıyas cetveli',
      icon: FileSpreadsheet,
      tone: 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-800 dark:bg-slate-800/50 dark:hover:bg-slate-800 dark:border-slate-700 dark:text-slate-200',
      iconTone: 'text-slate-600 dark:text-slate-400'
    }
  ]

  return (
    <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs p-4">
      {activeSection === 'matrix' ? (
        invitedFirms.length === 0 ? (
          <div className="py-12 flex flex-col items-center justify-center text-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 flex items-center justify-center">
              <Building2 className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                Fiyat girişi için önce istekli firma ekleyin
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Teklif toplanacak firmaları seçtiğinizde fiyat matrisi burada doğrudan açılır.
              </p>
            </div>
            <button
              type="button"
              onClick={(): void => {
                if (setIsFirmModalOpen) setIsFirmModalOpen(true)
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-colors cursor-pointer border-0"
            >
              <Plus className="w-4 h-4" />
              <span>İstekli Firma Ekle</span>
            </button>
          </div>
        ) : showEditableMatrix ? (
          <TeklifMatrisi
            invitedFirms={invitedFirms}
            items={items}
            bids={bids}
            getEstimatedCostTotal={getEstimatedCostTotal}
            getLowestBidInfo={getLowestBidInfo}
            getAverageBid={getAverageBid}
            handlePriceChange={handlePriceChange}
            onClearBids={handleClearBids}
            hesaplamaEsasi={hesaplamaEsasi}
            onSetHesaplamaEsasi={setHesaplamaEsasi}
            handleSaveToDosya={handleSaveToDosya}
            showSaveButton={false}
          />
        ) : (
          <div className="flex flex-col gap-3">
            {isApproved && (
              <div className="px-3.5 py-2 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-800/70 flex flex-wrap items-center justify-between gap-2 text-xs text-emerald-800 dark:text-emerald-200">
                <span className="flex items-center gap-1.5 font-semibold">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>
                    Araştırma onaylı ve kilitli. Fiyatları değiştirmek için üstten{' '}
                    <strong>Kilidi Aç &amp; Düzenle</strong> butonunu kullanın.
                  </span>
                </span>
              </div>
            )}

            {/* Sade Özet Kartı — Fiyatlar girildiyse kalabalık tablo varsayılan olarak gizli */}
            <div className="p-4 rounded-xl bg-slate-50/70 dark:bg-slate-950/30 border border-slate-200/80 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-4 sm:gap-6">
                <div>
                  <div className="flex items-center gap-2">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Yaklaşık Maliyet
                    </div>
                    {setHesaplamaEsasi && (
                      <select
                        value={normalizeHesaplamaEsasi(hesaplamaEsasi)}
                        onChange={(e) => setHesaplamaEsasi(e.target.value)}
                        className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-amber-100/90 dark:bg-amber-950/80 text-amber-900 dark:text-amber-200 border border-amber-300/80 dark:border-amber-800/80 focus:outline-none cursor-pointer"
                        title="Dosya Hesaplama Esasını Değiştir"
                      >
                        <option value={HESAPLAMA_ESASI_ORTALAMA}>Ortalama Fiyat Esası</option>
                        <option value={HESAPLAMA_ESASI_EN_DUSUK}>En Düşük Fiyat Esası</option>
                      </select>
                    )}
                  </div>
                  <div className="text-base font-extrabold font-mono text-slate-900 dark:text-white">
                    {estimatedCost.toLocaleString('tr-TR', {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2
                    })}{' '}
                    ₺
                  </div>
                </div>

                <div className="h-8 w-px bg-slate-200 dark:bg-slate-800 hidden sm:block" />

                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                    <Trophy className="w-3 h-3 text-amber-500" />
                    <span>En Avantajlı / Kazanan</span>
                  </div>
                  <div className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
                    <span className="truncate max-w-[240px]">
                      {winnerOrLowest?.unvan || 'Belirlenmedi'}
                    </span>
                    {winnerOrLowest?.teklif_toplami > 0 && (
                      <span className="font-mono text-xs font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded-md">
                        {Number(winnerOrLowest.teklif_toplami).toLocaleString('tr-TR', {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2
                        })}{' '}
                        ₺
                      </span>
                    )}
                  </div>
                </div>

                <div className="h-8 w-px bg-slate-200 dark:bg-slate-800 hidden sm:block" />

                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Katılım &amp; Kalem
                  </div>
                  <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {submittedCount}/{invitedFirms.length} Firma Teklif Verdi · {items.length} Kalem
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={(): void => setShowDetailedSummary((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 h-8 px-3 rounded-xl bg-blue-50/80 dark:bg-blue-950/40 hover:bg-blue-100 dark:hover:bg-blue-900/50 text-blue-700 dark:text-blue-300 border border-blue-200/80 dark:border-blue-800 text-xs font-semibold cursor-pointer transition-colors"
                >
                  {showDetailedSummary ? (
                    <>
                      <ChevronUp className="w-3.5 h-3.5" />
                      <span>Detayı Gizle</span>
                    </>
                  ) : (
                    <>
                      <ChevronDown className="w-3.5 h-3.5" />
                      <span>Detaylı Karşılaştırmayı Göster</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Aşama Belgeleri & Hızlı Çıktılar */}
            {handleOpenSablonByDosyaAdi && (
              <div className="space-y-2">
                <div className="flex items-center justify-between px-0.5">
                  <h4 className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Bu Aşama Belgeleri &amp; Hızlı Çıktılar
                  </h4>
                  <button
                    type="button"
                    onClick={(): void => handleOpenEkapSorgu()}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/40 dark:hover:bg-amber-900/50 text-amber-800 dark:text-amber-300 border border-amber-200/80 dark:border-amber-800/60 text-[11px] font-bold cursor-pointer transition-colors"
                  >
                    <ShieldAlert className="w-3.5 h-3.5" />
                    <span>EKAP Yasaklılık Sorgulama</span>
                  </button>
                </div>

                <div className="px-3 py-2 rounded-xl bg-amber-50/70 dark:bg-amber-950/25 border border-amber-200/80 dark:border-amber-800/60 text-[11px] text-amber-900 dark:text-amber-200 flex items-start gap-2">
                  <Info className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                  <span>
                    <strong>Doğrudan Temin Tebliği (1 Şubat 2024 / 40666):</strong> Önce{' '}
                    <strong>Ödenek / Hazırlık</strong> ve{' '}
                    <strong>Doğrudan Temin Onay Belgesi</strong> düzenlenir; ardından{' '}
                    <strong>Piyasa Araştırma Komisyon Görevlendirmesi</strong> ve araştırma
                    belgeleri daha sonraki (veya aynı gün) tarihle düzenlenerek onay belgesine
                    eklenir.
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  {stageDocuments.map((doc) => {
                    const Icon = doc.icon
                    return (
                      <button
                        key={doc.key}
                        type="button"
                        onClick={(): void => handleOpenSablonByDosyaAdi(doc.key)}
                        className={cn(
                          'flex items-center gap-2.5 px-3 py-2.5 rounded-xl border text-left transition-all cursor-pointer group',
                          doc.tone
                        )}
                      >
                        <div className="w-8 h-8 rounded-lg bg-white/80 dark:bg-slate-900/70 flex items-center justify-center shrink-0 shadow-2xs group-hover:scale-105 transition-transform">
                          <Icon className={cn('w-4 h-4', doc.iconTone)} />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-bold truncate">{doc.title}</div>
                          <div className="text-[10px] opacity-75 truncate">{doc.subtitle}</div>
                        </div>
                      </button>
                    )
                  })}
                </div>
              </div>
            )}

            {/* Firma Bazlı Fiyat & Evrak Kartları (Detaylı karşılaştırma açıkken tekrar etmemesi için gizlenir) */}
            {!showDetailedSummary && invitedFirms.length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center justify-between px-0.5">
                  <h4 className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Firma Bazlı Teklif &amp; Evrak İşlemleri ({invitedFirms.length} Firma)
                  </h4>
                  <button
                    type="button"
                    onClick={(): void => setActiveSection('firms')}
                    className="text-[11px] font-bold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer bg-transparent border-0"
                  >
                    Firmaları Yönet →
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5">
                  {invitedFirms.map((firm: any, idx: number) => {
                    const total = Number(firm.teklif_toplami) || 0
                    const isLowest =
                      lowestPositiveTotal != null &&
                      total > 0 &&
                      total === Number(lowestPositiveTotal)
                    const isSelectedWinner = manualWinnerFirmaId
                      ? manualWinnerFirmaId === firm.firma_id || manualWinnerFirmaId === firm.id
                      : isLowest

                    return (
                      <div
                        key={`quick_firm_${firm.id ?? firm.firma_id ?? idx}_${idx}`}
                        className={cn(
                          'p-3 rounded-xl border flex flex-col justify-between gap-2.5 transition-all',
                          isSelectedWinner
                            ? 'bg-amber-50/40 dark:bg-amber-950/15 border-amber-300/90 dark:border-amber-700/70'
                            : 'bg-white dark:bg-slate-900 border-slate-200/90 dark:border-slate-800'
                        )}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
                              {firm.unvan}
                            </div>
                            <div className="flex flex-wrap items-center gap-1 mt-1">
                              {isSelectedWinner && (
                                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-amber-100 dark:bg-amber-900/50 text-amber-800 dark:text-amber-300 text-[10px] font-bold">
                                  <Trophy className="w-2.5 h-2.5" />
                                  Kazanan
                                </span>
                              )}
                              {isLowest && (
                                <span className="px-1.5 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold">
                                  En Düşük
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="text-right shrink-0">
                            <div className="text-[10px] text-slate-400 font-semibold">Teklif</div>
                            <div
                              className={cn(
                                'text-xs font-mono font-extrabold',
                                total > 0
                                  ? 'text-slate-900 dark:text-white'
                                  : 'text-slate-400 font-normal'
                              )}
                            >
                              {total > 0
                                ? `${total.toLocaleString('tr-TR', {
                                    minimumFractionDigits: 2,
                                    maximumFractionDigits: 2
                                  })} ₺`
                                : 'Girilmedi'}
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                          {handleOpenSablonByDosyaAdi && (
                            <button
                              type="button"
                              onClick={(): void =>
                                handleOpenSablonByDosyaAdi('birim-fiyat-teklif-mektubu', firm)
                              }
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-blue-700 dark:bg-slate-800 dark:hover:bg-blue-950/50 dark:text-slate-300 dark:hover:text-blue-300 text-[11px] font-semibold cursor-pointer border-0 transition-colors"
                            >
                              <FileText className="w-3 h-3" />
                              <span>Teklif Cetveli</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={(): void => handleOpenEkapSorgu(firm)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-100 hover:bg-amber-50 text-slate-700 hover:text-amber-700 dark:bg-slate-800 dark:hover:bg-amber-950/50 dark:text-slate-300 dark:hover:text-amber-300 text-[11px] font-semibold cursor-pointer border-0 transition-colors"
                          >
                            <ShieldAlert className="w-3 h-3" />
                            <span>EKAP</span>
                          </button>
                          {handleSetWinnerFirma && !isApproved && total > 0 && (
                            <button
                              type="button"
                              onClick={(): void => {
                                handleSetWinnerFirma(
                                  isSelectedWinner ? null : firm.firma_id || firm.id
                                )
                              }}
                              className={cn(
                                'ml-auto inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold cursor-pointer border-0 transition-colors',
                                isSelectedWinner
                                  ? 'bg-amber-500 text-slate-950 hover:bg-amber-600'
                                  : 'bg-slate-100 hover:bg-amber-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                              )}
                            >
                              <Trophy className="w-3 h-3" />
                              <span>{isSelectedWinner ? 'Seçili' : 'Kazanan Yap'}</span>
                            </button>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            )}

            {showDetailedSummary && (
              <PricesSummaryDashboard
                invitedFirms={invitedFirms}
                items={items}
                bids={bids}
                manualWinnerFirmaId={manualWinnerFirmaId}
                handleSetWinnerFirma={handleSetWinnerFirma}
                hesaplamaEsasi={hesaplamaEsasi}
                onManageFirmsClick={(): void => {
                  handleProtectedAction(() => {
                    setActiveSection('matrix')
                    setIsEditingPrices(true)
                  })
                }}
              />
            )}
          </div>
        )
      ) : (
        <FiyatIstenenFirmalarınSecilmesi
          title="Fiyat İstenen İstekli Firmalar"
          firms={formattedFirms}
          columns={firmaColumns}
          winnerFirmaId={manualWinnerFirmaId}
          onSetWinnerFirma={(f): void => {
            handleProtectedAction(() => {
              if (handleSetWinnerFirma) {
                const targetId = (f.firma_id as number) || f.id
                handleSetWinnerFirma(manualWinnerFirmaId === targetId ? null : targetId)
              }
            })
          }}
          onCreateNewFirm={handleCreateNewFirm}
          onFiyatPiyasaFormu={(f): void => {
            handleOpenSablonByDosyaAdi?.('arastirma-mektubu', f)
          }}
          onIdareFiyatArastirmaMektubu={(f): void => {
            handleOpenSablonByDosyaAdi?.('fiyat-arastirma-mektubu', f)
          }}
          onBirimFiyatArastirmasi={(f): void => {
            handleOpenSablonByDosyaAdi?.('birim-fiyat-teklif-mektubu', f)
          }}
          onBosTeklifCetveli={(f): void => {
            handleOpenSablonByDosyaAdi?.('birim-fiyat-teklif-cetveli', f)
          }}
          onFiyatGir={(): void => {
            handleProtectedAction(() => {
              setActiveSection('matrix')
              setIsEditingPrices(true)
            })
          }}
          onEkapSorgula={handleOpenEkapSorgu}
          onOpenFirmaSecmeModali={(): void => {
            handleProtectedAction(() => {
              if (setIsFirmModalOpen) setIsFirmModalOpen(true)
            })
          }}
          onFirmaCikar={(f): void => {
            handleProtectedAction(() => {
              if (handleRemoveFirm) {
                const targetId = (f as any).temin_firma_id || f.id
                handleRemoveFirm(targetId)
              }
            })
          }}
          onFirmaEkle={(f): void => {
            handleProtectedAction(() => {
              if (handleAddSingleFirm) handleAddSingleFirm(f)
            })
          }}
        />
      )}
    </div>
  )
}
