import React, { useState, useEffect } from 'react'
import { Link } from '@tanstack/react-router'
import { AlertCircle, CheckCircle2, Coins, Eraser, TrendingUp } from 'lucide-react'
import { TeklifMatrisiProps, FirmBasedEntryView, TableView } from './TeklifMatrisi/index'
import { useWorkspaceStore } from '@renderer/store/workspaceStore'
import { emitAppEvent } from '@renderer/utils/appEvents'

export type { TeklifMatrisiProps }

export const TeklifMatrisi: React.FC<TeklifMatrisiProps> = ({
  invitedFirms,
  items,
  bids,
  getEstimatedCostTotal,
  getLowestBidInfo,
  getAverageBid,
  handlePriceChange,
  onClearBids,
  hesaplamaEsasi,
  onSetHesaplamaEsasi,
  handleSaveToDosya,
  showSaveButton
}) => {
  const { activeDosyaId } = useWorkspaceStore()
  const [activeView, setActiveView] = useState<'firm' | 'matrix'>('firm')
  const [selectedFirmId, setSelectedFirmId] = useState<number | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const [saveSuccessMsg, setSaveSuccessMsg] = useState<string | null>(null)

  // Initialize and synchronize selectedFirmId
  useEffect(() => {
    if (
      invitedFirms.length > 0 &&
      (selectedFirmId === null || !invitedFirms.some((f) => f.id === selectedFirmId))
    ) {
      setSelectedFirmId(invitedFirms[0].id)
    }
  }, [invitedFirms, selectedFirmId])

  const onExecuteSave = async (): Promise<void> => {
    if (handleSaveToDosya) {
      handleSaveToDosya('save_only')
      return
    }
    if (!activeDosyaId) return
    const total = getEstimatedCostTotal()
    if (total <= 0) {
      alert('Yaklaşık maliyet ₺0,00 olamaz. Lütfen önce geçerli teklif fiyatları girin.')
      return
    }
    setIsSaving(true)
    try {
      const res = await window.electron.ipcRenderer.invoke(
        'db:run',
        'UPDATE DATA_TeminDosyasi SET yaklasik_maliyet = ? WHERE id = ?',
        [total, activeDosyaId]
      )
      if (res.success) {
        setSaveSuccessMsg(
          `Yaklaşık maliyet başarıyla güncellendi: ₺ ${total.toLocaleString('tr-TR', {
            minimumFractionDigits: 2
          })}`
        )
        setTimeout(() => setSaveSuccessMsg(null), 3500)
        emitAppEvent('dossier:updated', { dosyaId: activeDosyaId })
      } else {
        alert(res.error)
      }
    } catch (err: any) {
      alert(err.message)
    } finally {
      setIsSaving(false)
    }
  }

  // Boş durum kontrolü: İhtiyaç kalemi veya firma yoksa bilgilendirme ekranı
  if (items.length === 0 || invitedFirms.length === 0) {
    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 shadow-sm flex flex-col items-center justify-center gap-3 text-center">
        <AlertCircle className="w-10 h-10 text-slate-350" />
        <h4 className="font-bold text-sm text-slate-700 dark:text-slate-200">
          İşlem Yapılacak Kalem veya Firma Bulunamadı
        </h4>
        <p className="text-xs text-slate-500 max-w-md">
          Bu ekranda işlem yapabilmek için dosyada en az <strong>1 adet malzeme kalemi</strong> ve{' '}
          <strong>1 adet istekli firma</strong> bulunmalıdır.
        </p>
        <div className="flex gap-3 mt-2">
          <Link
            to="/dosya/hazirlik-ve-ihtiyac"
            className="px-4 py-2 bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 rounded-xl text-xs font-bold hover:bg-blue-100 transition-colors"
          >
            Kalem Ekle
          </Link>
          <Link
            to="/dosya/piyasa-fiyat-arastirmasi"
            className="px-4 py-2 bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 rounded-xl text-xs font-bold hover:bg-blue-100 transition-colors"
          >
            Firma Ekle
          </Link>
        </div>
      </div>
    )
  }

  const missingBidFirms = invitedFirms.filter((f) => !f.teklif_toplami || f.teklif_toplami === 0)
  const enteredCount = invitedFirms.length - missingBidFirms.length
  const hasAnyEnteredPrice = Object.values(bids).some((v) => Number(v) > 0)
  const selectedFirm = invitedFirms.find((f) => f.id === selectedFirmId)
  const hasSelectedFirmPrices =
    selectedFirmId !== null &&
    items.some((it) => Number(bids[`${it.id}_${selectedFirmId}`] || 0) > 0)

  const handleClearCurrentScope = async (): Promise<void> => {
    if (!onClearBids) return
    if (activeView === 'firm' && selectedFirmId !== null && selectedFirm) {
      if (
        !confirm(
          `"${selectedFirm.unvan}" firmasına ait tüm girilmiş birim fiyatları temizlemek istiyor musunuz?`
        )
      ) {
        return
      }
      await onClearBids(selectedFirmId)
    } else {
      if (
        !confirm(
          'Tablodaki tüm firmalara ait girilmiş birim fiyatları temizlemek istiyor musunuz?'
        )
      ) {
        return
      }
      await onClearBids()
    }
  }

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 sm:p-5 shadow-2xs flex flex-col gap-3.5 overflow-hidden">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800/80 pb-3">
        <div className="text-left min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0"></span>
            <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">
              Teklif Giriş Tablosu &amp; Karşılaştırma
            </h3>
            {invitedFirms.length > 0 && (
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                  missingBidFirms.length === 0
                    ? 'bg-emerald-50/80 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200/70 dark:border-emerald-800/50'
                    : 'bg-amber-50/80 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border-amber-200/70 dark:border-amber-800/50'
                }`}
                title={
                  missingBidFirms.length === 0
                    ? `Davet edilen ${invitedFirms.length} firmanın tamamı için fiyat girişi yapılmıştır.`
                    : `Teklif bekleyen firmalar: ${missingBidFirms.map((f) => f.unvan).join(', ')}`
                }
              >
                {missingBidFirms.length === 0 ? (
                  <CheckCircle2 className="w-3 h-3 shrink-0" />
                ) : (
                  <AlertCircle className="w-3 h-3 shrink-0" />
                )}
                <span>
                  {missingBidFirms.length === 0
                    ? `Tam Katılım (${enteredCount}/${invitedFirms.length})`
                    : `${enteredCount}/${invitedFirms.length} Teklif Girildi`}
                </span>
              </span>
            )}
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            <span className="font-medium text-slate-600 dark:text-slate-300">Enter / Ok Tuşları</span>: kalem geçişi ·{' '}
            <span className="font-medium text-slate-600 dark:text-slate-300">Tab</span>: sıradaki ·{' '}
            <span className="font-medium text-slate-600 dark:text-slate-300">Alt + Sağ/Sol</span>: firma geçişi
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* View Toggle */}
          <div className="flex items-center gap-1 bg-slate-100/90 dark:bg-slate-950 p-0.5 rounded-xl h-8 border border-slate-200/60 dark:border-slate-800 select-none">
            <button
              type="button"
              onClick={() => setActiveView('firm')}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all cursor-pointer border-0 ${
                activeView === 'firm'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-2xs'
                  : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
              }`}
            >
              Firma Bazlı
            </button>
            <button
              type="button"
              onClick={() => setActiveView('matrix')}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all cursor-pointer border-0 ${
                activeView === 'matrix'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-2xs'
                  : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
              }`}
            >
              Tüm Teklifler (Tablo)
            </button>
          </div>

          <div
            className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-950 px-2.5 rounded-xl border border-slate-200/70 dark:border-slate-800 h-8"
            title="Tüm birim fiyatlar Türk Lirası (TL) ve KDV Hariç olarak girilir."
          >
            <Coins className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
            <span>TL</span>
            <span className="text-slate-300 dark:text-slate-700">·</span>
            <span className="text-amber-700 dark:text-amber-400 font-semibold">KDV Hariç</span>
          </div>

          {showSaveButton !== false && (showSaveButton || handleSaveToDosya) && (
            <button
              type="button"
              onClick={onExecuteSave}
              disabled={isSaving}
              className="h-8 px-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-[11px] font-semibold transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50 border-0"
              title="Hesaplanan yaklaşık maliyeti dosyaya kaydeder"
            >
              <TrendingUp className="w-3.5 h-3.5" />
              <span>{isSaving ? 'Kaydediliyor...' : 'Maliyeti Kaydet'}</span>
            </button>
          )}

          {onClearBids &&
            (activeView === 'firm' ? hasSelectedFirmPrices : hasAnyEnteredPrice) && (
              <button
                type="button"
                onClick={handleClearCurrentScope}
                className="h-8 px-2.5 bg-white dark:bg-slate-900 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-slate-600 dark:text-slate-300 hover:text-rose-600 dark:hover:text-rose-400 rounded-xl text-[11px] font-semibold transition-colors flex items-center gap-1.5 cursor-pointer border border-slate-200/80 dark:border-slate-800 hover:border-rose-200 dark:hover:border-rose-900/60"
                title={
                  activeView === 'firm' && selectedFirm
                    ? `${selectedFirm.unvan} firmasının fiyatlarını temizle`
                    : 'Tablodaki tüm fiyatları temizle'
                }
              >
                <Eraser className="w-3.5 h-3.5" />
                <span>{activeView === 'firm' ? 'Fiyatları Temizle' : 'Tabloyu Temizle'}</span>
              </button>
            )}
        </div>
      </div>

      {saveSuccessMsg && (
        <div className="bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs px-3 py-2 rounded-xl flex items-center gap-2 animate-in fade-in">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span className="font-semibold">{saveSuccessMsg}</span>
        </div>
      )}

      {activeView === 'firm' && invitedFirms.length > 0 && selectedFirmId !== null ? (
        <FirmBasedEntryView
          invitedFirms={invitedFirms}
          items={items}
          bids={bids}
          selectedFirmId={selectedFirmId}
          setSelectedFirmId={setSelectedFirmId}
          getLowestBidInfo={getLowestBidInfo}
          handlePriceChange={handlePriceChange}
        />
      ) : (
        <TableView
          invitedFirms={invitedFirms}
          items={items}
          bids={bids}
          getEstimatedCostTotal={getEstimatedCostTotal}
          getLowestBidInfo={getLowestBidInfo}
          getAverageBid={getAverageBid}
          handlePriceChange={handlePriceChange}
          hesaplamaEsasi={hesaplamaEsasi}
        />
      )}
    </div>
  )
}
