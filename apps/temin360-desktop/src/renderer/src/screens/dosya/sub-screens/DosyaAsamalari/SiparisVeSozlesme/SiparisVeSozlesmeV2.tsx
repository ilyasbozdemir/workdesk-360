import React, { useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import {
  ArrowRight,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileCheck,
  FileCheck2,
  FileSignature,
  Info,
  Layers,
  Paperclip,
  Plus,
  Printer,
  ReceiptText,
  ShieldCheck,
  Trophy,
  X
} from 'lucide-react'
import { APP_ROUTES } from '../../../../../constants/routeConstants'
import { cn } from '../../../../../utils/cn'
import { FirmaStats, IslemlerData } from './components/types'
import { STANDART_SUREC_BELGELERI } from './components/Step1SonucOnay'

export interface SiparisVeSozlesmeV2Props {
  kazananFirmaId: number
  kazananFirmaUnvan: string
  firmaStats: FirmaStats
  islemlerData: IslemlerData
  sonucOnayEkler: string[]
  savedFeedback: boolean
  formatCurrency: (val: number | null) => string
  handleUpdateTeslimGunu: (gun: number) => Promise<void>
  handleUpdateTeslimTarihi: (dateStr: string) => Promise<void>
  handleToggleSozlesme: () => Promise<void>
  handleUpdateEkler: (newEkler: string[]) => Promise<void>
  handleOpenSonucOnay: () => void
  handleOpenButceSorgusu: () => void
  handleOpenKabulMektubu: () => void
  handleOpenSiparisFormu: () => void
  handleOpenDavetMektubu: () => void
  handleOpenStandartSozlesme: () => void
  handleOpenAlternatifSozlesme: () => void
  handleOpenUzunFormSozlesme: () => void
}

const PRESET_DAYS = [3, 7, 10, 15, 30, 60]

export function SiparisVeSozlesmeV2({
  kazananFirmaId,
  kazananFirmaUnvan,
  firmaStats,
  islemlerData,
  sonucOnayEkler,
  savedFeedback,
  formatCurrency,
  handleUpdateTeslimGunu,
  handleUpdateTeslimTarihi,
  handleUpdateEkler,
  handleOpenSonucOnay,
  handleOpenButceSorgusu,
  handleOpenKabulMektubu,
  handleOpenSiparisFormu,
  handleOpenDavetMektubu,
  handleOpenStandartSozlesme,
  handleOpenAlternatifSozlesme,
  handleOpenUzunFormSozlesme
}: SiparisVeSozlesmeV2Props): React.JSX.Element {
  const navigate = useNavigate()
  const [newEkInput, setNewEkInput] = useState('')

  const hasSozlesme = Boolean(firmaStats.sozlesmeYapilacakMi || islemlerData.sozlesmeYapilacakMi)
  const currentGun = islemlerData.teslimGunu || 7
  const tasarrufOrani =
    firmaStats.yaklasikMaliyet && firmaStats.teklifToplami
      ? ((firmaStats.yaklasikMaliyet - firmaStats.teklifToplami) / firmaStats.yaklasikMaliyet) *
        100
      : null

  const customEkler = sonucOnayEkler.filter(
    (e) => !STANDART_SUREC_BELGELERI.some((s) => s.label === e)
  )

  const handleOpenFirmaDetay = (): void => {
    void navigate({
      to: APP_ROUTES.FIRMALAR,
      search: {
        firmaId: kazananFirmaId,
        firmaAdi: kazananFirmaUnvan || undefined
      }
    })
  }

  const handleToggleDoc = (label: string): void => {
    const updated = sonucOnayEkler.includes(label)
      ? sonucOnayEkler.filter((e) => e !== label)
      : [...sonucOnayEkler, label]
    void handleUpdateEkler(updated)
  }

  const handleAddCustomEk = (): void => {
    const trimmed = newEkInput.trim()
    if (!trimmed || sonucOnayEkler.includes(trimmed)) return
    void handleUpdateEkler([...sonucOnayEkler, trimmed])
    setNewEkInput('')
  }

  const handleRemoveEk = (label: string): void => {
    void handleUpdateEkler(sonucOnayEkler.filter((e) => e !== label))
  }

  return (
    <div className="flex flex-col gap-4 animate-in fade-in duration-300">
      {/* ═══ Üst: Yüklenici & Özet Şeridi (V2) ═══ */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/60 flex items-center justify-center shrink-0">
              <Trophy className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                  Yüklenici / Kazanan Firma
                </span>
                {firmaStats.yasaklilikDurumu && (
                  <span
                    className={cn(
                      'inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-bold border',
                      firmaStats.yasaklilikDurumu === 'Temiz'
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/60'
                        : firmaStats.yasaklilikDurumu === 'Yasaklı'
                          ? 'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/40 dark:text-red-300 dark:border-red-800/60'
                          : 'bg-slate-50 text-slate-500 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700'
                    )}
                  >
                    <ShieldCheck className="w-2.5 h-2.5" />
                    {firmaStats.yasaklilikDurumu}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2 flex-wrap mt-0.5">
                <button
                  type="button"
                  onClick={handleOpenFirmaDetay}
                  className="text-sm font-extrabold text-slate-900 dark:text-slate-100 hover:text-blue-600 dark:hover:text-blue-400 hover:underline truncate text-left cursor-pointer"
                >
                  {kazananFirmaUnvan || 'Seçili Firma'}
                </button>
                <button
                  type="button"
                  onClick={handleOpenFirmaDetay}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/40 hover:bg-blue-100 dark:hover:bg-blue-900/50 border border-blue-200 dark:border-blue-800/60 cursor-pointer transition-colors"
                >
                  <span>Firma Detayı</span>
                  <ExternalLink className="w-2.5 h-2.5" />
                </button>
              </div>
              {firmaStats.vergiNo && (
                <span className="text-[10px] text-slate-400 font-mono">
                  VKN: {firmaStats.vergiNo}
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <div className="px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-800">
              <span className="block text-[9px] font-bold uppercase text-slate-400">
                Teklif Tutarı
              </span>
              <span className="text-xs font-black text-emerald-700 dark:text-emerald-300">
                {formatCurrency(firmaStats.teklifToplami)}
              </span>
            </div>
            <div className="px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-800">
              <span className="block text-[9px] font-bold uppercase text-slate-400">
                Yaklaşık Maliyet
              </span>
              <span className="text-xs font-black text-slate-800 dark:text-slate-100">
                {formatCurrency(firmaStats.yaklasikMaliyet)}
              </span>
            </div>
            <div className="px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-800">
              <span className="block text-[9px] font-bold uppercase text-slate-400">Tasarruf</span>
              <span
                className={cn(
                  'text-xs font-black',
                  tasarrufOrani !== null && tasarrufOrani >= 0
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-red-600 dark:text-red-400'
                )}
              >
                {tasarrufOrani !== null ? `%${tasarrufOrani.toFixed(1)}` : '—'}
              </span>
            </div>
            <div className="px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-800">
              <span className="block text-[9px] font-bold uppercase text-slate-400">
                Teslim Süresi
              </span>
              <span className="text-xs font-black text-amber-600 dark:text-amber-400">
                {currentGun} Gün
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* ═══ Ana 2 Sütunlu V2 Çalışma Alanı ═══ */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Sol: Teslimat, Ekler ve Sözleşme */}
        <div className="lg:col-span-8 flex flex-col gap-4">
          {/* Sipariş & Teslimat Ayarları */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-xs flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">
                  Teslimat Süresi &amp; Tarihi
                </h3>
              </div>
              {savedFeedback && (
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded-md border border-emerald-200 dark:border-emerald-800">
                  <Check className="w-3 h-3" />
                  Kaydedildi
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {PRESET_DAYS.map((gun) => {
                const isSelected = currentGun === gun
                return (
                  <button
                    key={gun}
                    type="button"
                    onClick={() => void handleUpdateTeslimGunu(gun)}
                    className={cn(
                      'px-3 py-1.5 rounded-lg text-xs font-bold border transition-all cursor-pointer',
                      isSelected
                        ? 'bg-blue-600 text-white border-blue-600 shadow-2xs'
                        : 'bg-slate-50 dark:bg-slate-850 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-blue-400'
                    )}
                  >
                    {gun} Gün
                  </button>
                )
              })}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <label className="flex flex-col gap-1">
                <span className="text-[11px] font-bold text-slate-500">Özel Gün Sayısı</span>
                <input
                  type="number"
                  min={1}
                  max={365}
                  value={islemlerData.teslimGunu || ''}
                  onChange={(e) => {
                    const val = parseInt(e.target.value, 10)
                    if (!isNaN(val) && val > 0) void handleUpdateTeslimGunu(val)
                  }}
                  className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-950/40 text-xs font-bold text-slate-800 dark:text-slate-100 outline-none focus:ring-1 focus:ring-blue-500"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[11px] font-bold text-slate-500 flex items-center gap-1">
                  <Calendar className="w-3 h-3" />
                  Tahmini Teslim Tarihi
                </span>
                <input
                  type="date"
                  value={islemlerData.teslimTarihi || ''}
                  onChange={(e) => void handleUpdateTeslimTarihi(e.target.value)}
                  className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-950/40 text-xs font-medium text-slate-800 dark:text-slate-100 outline-none focus:ring-1 focus:ring-blue-500"
                />
              </label>
            </div>
          </section>

          {/* Sonuç Onay Belgesi Ekleri */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-xs flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">
                  Sonuç Onay Belgesi Ekleri (EKLER)
                </h3>
              </div>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60">
                {sonucOnayEkler.length} Seçili
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {STANDART_SUREC_BELGELERI.map((doc) => {
                const isSelected = sonucOnayEkler.includes(doc.label)
                return (
                  <button
                    key={doc.label}
                    type="button"
                    onClick={() => handleToggleDoc(doc.label)}
                    className={cn(
                      'p-2.5 rounded-xl border text-left flex items-center gap-2 transition-all cursor-pointer',
                      isSelected
                        ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-700'
                        : 'bg-slate-50/50 dark:bg-slate-850/40 border-slate-200 dark:border-slate-800 opacity-75 hover:opacity-100'
                    )}
                  >
                    <CheckCircle2
                      className={cn(
                        'w-4 h-4 shrink-0',
                        isSelected
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-slate-300 dark:text-slate-600'
                      )}
                    />
                    <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                      {doc.label}
                    </span>
                  </button>
                )
              })}
            </div>

            {customEkler.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {customEkler.map((item) => (
                  <span
                    key={item}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-[11px] font-medium text-emerald-800 dark:text-emerald-300"
                  >
                    <Paperclip className="w-3 h-3" />
                    {item}
                    <button
                      type="button"
                      onClick={() => handleRemoveEk(item)}
                      className="hover:text-red-500 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}

            <div className="flex items-center gap-2 pt-1">
              <input
                type="text"
                value={newEkInput}
                onChange={(e) => setNewEkInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    handleAddCustomEk()
                  }
                }}
                placeholder="Özel ek belge adı..."
                className="flex-1 h-8 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-800 dark:text-slate-100 outline-none focus:ring-1 focus:ring-emerald-500"
              />
              <button
                type="button"
                onClick={handleAddCustomEk}
                disabled={!newEkInput.trim()}
                className="h-8 px-3 rounded-lg bg-slate-800 dark:bg-slate-700 hover:bg-slate-900 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
              >
                <Plus className="w-3.5 h-3.5" />
                Ekle
              </button>
            </div>
          </section>

          {/* Sözleşme & Davet (varsa) */}
          {hasSozlesme && (
            <section className="rounded-2xl border border-violet-200/80 dark:border-violet-800/60 bg-violet-50/40 dark:bg-violet-950/20 p-4 shadow-xs flex flex-col gap-3">
              <div className="flex items-center gap-2">
                <FileSignature className="w-4 h-4 text-violet-600 dark:text-violet-400" />
                <h3 className="text-sm font-bold text-violet-900 dark:text-violet-200">
                  Sözleşme &amp; Davet Belgeleri
                </h3>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleOpenDavetMektubu}
                  className="py-2 px-3 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold cursor-pointer transition-colors"
                >
                  Sözleşmeye Davet Mektubu
                </button>
                <button
                  type="button"
                  onClick={handleOpenStandartSozlesme}
                  className="py-2 px-3 rounded-xl bg-white dark:bg-slate-900 hover:bg-violet-50 text-violet-700 dark:text-violet-300 border border-violet-300 dark:border-violet-700 text-xs font-bold cursor-pointer transition-colors"
                >
                  Doğrudan Temin Sözleşmesi
                </button>
                <button
                  type="button"
                  onClick={handleOpenAlternatifSozlesme}
                  className="py-2 px-3 rounded-xl bg-white dark:bg-slate-900 hover:bg-violet-50 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 text-xs font-bold cursor-pointer transition-colors"
                >
                  Alternatif Sözleşme
                </button>
                <button
                  type="button"
                  onClick={handleOpenUzunFormSozlesme}
                  className="py-2 px-3 rounded-xl bg-white dark:bg-slate-900 hover:bg-violet-50 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 text-xs font-bold cursor-pointer transition-colors"
                >
                  Uzun Form Sözleşme
                </button>
              </div>
            </section>
          )}
        </div>

        {/* Sağ: Hızlı Belge Paneli & 1. Adım Yönlendirme */}
        <aside className="lg:col-span-4 flex flex-col gap-3">
          <div className="rounded-2xl border border-blue-200/80 dark:border-blue-900/60 bg-gradient-to-br from-blue-50/80 via-white to-slate-50 dark:from-blue-950/30 dark:via-slate-900 dark:to-slate-900 p-4 shadow-xs flex flex-col gap-2.5">
            <div className="flex items-center gap-2">
              <FileCheck2 className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Sipariş &amp; Kabul Belgeleri
              </h3>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
              Belirlediğiniz <strong>{currentGun} takvim günü</strong> teslim süresi belgelere
              otomatik yansır.
            </p>
            <button
              type="button"
              onClick={handleOpenSiparisFormu}
              className="w-full py-2.5 px-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center justify-center gap-2 shadow-sm cursor-pointer transition-all active:scale-95"
            >
              <Printer className="w-4 h-4" />
              Sipariş Formunu Aç &amp; Yazdır
            </button>
            <button
              type="button"
              onClick={handleOpenKabulMektubu}
              className="w-full py-2 px-3 rounded-xl bg-white dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-slate-750 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <FileCheck2 className="w-3.5 h-3.5" />
              Kabul Edilen Teklif Mektubu
            </button>
            <button
              type="button"
              onClick={handleOpenSonucOnay}
              className="w-full py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <FileCheck className="w-3.5 h-3.5" />
              Sonuç Onay Belgesi
            </button>
            <button
              type="button"
              onClick={handleOpenButceSorgusu}
              className="w-full py-2 px-3 rounded-xl bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-750 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <ReceiptText className="w-3.5 h-3.5" />
              Bütçe Sorgusu Belgesi
            </button>
          </div>

          <div className="rounded-2xl border border-amber-200/80 dark:border-amber-800/50 bg-amber-50/60 dark:bg-amber-950/20 p-3.5 flex flex-col gap-2">
            <div className="flex items-start gap-2">
              <Info className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <div className="text-[11px] text-amber-900 dark:text-amber-200 leading-snug">
                <strong className="block">Bütçe &amp; Onay 1. Adımda</strong>
                Ödenek tertibi ve onay belgeleri 1. aşama üzerinden yönetilir.
              </div>
            </div>
            <button
              type="button"
              onClick={() => void navigate({ to: APP_ROUTES.HAZIRLIK_VE_IHTIYAC })}
              className="w-full py-1.5 px-3 rounded-lg bg-white dark:bg-slate-900 hover:bg-amber-100/70 dark:hover:bg-amber-900/40 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-700/60 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <span>1. Adıma Git</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </aside>
      </div>
    </div>
  )
}
