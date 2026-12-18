import React from 'react'
import { ArrowLeft, FileSpreadsheet, FileText, Mail, Save } from 'lucide-react'

import { PiyasaFiyatFormHeaderProps } from './types'

export function PiyasaFiyatFormHeader({
  itemsCount,
  invitedFirmsCount,
  estimatedCostTotal,
  setIsFormOpen,
  handleSaveToDosya,
  onOpenFirmDocuments
}: PiyasaFiyatFormHeaderProps): React.JSX.Element {
  return (
    <div className="px-4 md:px-6 py-3 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/70 dark:border-slate-800/70">
      {/* Sol: Geri + Kısa Başlık & Özet */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={() => setIsFormOpen(false)}
          className="flex items-center justify-center w-8.5 h-8.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-300 transition-colors cursor-pointer border border-slate-200 dark:border-slate-700 shrink-0"
          title="Geri Dön"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>

        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <h3 className="text-sm font-extrabold text-slate-900 dark:text-slate-100 truncate">
            Teklif &amp; Fiyat Girişi
          </h3>

          <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
            {itemsCount} Kalem · {invitedFirmsCount} Firma
          </span>

          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/80 dark:border-emerald-900/60 text-xs">
            <span className="text-slate-500 dark:text-slate-400 font-medium">YM:</span>
            <strong className="font-mono font-extrabold text-emerald-700 dark:text-emerald-300">
              ₺{' '}
              {estimatedCostTotal.toLocaleString('tr-TR', {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2
              })}
            </strong>
          </span>
        </div>
      </div>

      {/* Sağ: Net, Gizlenmemiş 4 Aksiyon Butonu */}
      <div className="flex flex-wrap items-center gap-2 shrink-0">
        {onOpenFirmDocuments && (
          <button
            type="button"
            onClick={onOpenFirmDocuments}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 h-8.5 rounded-xl bg-white hover:bg-slate-50 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 text-xs font-semibold transition-colors cursor-pointer"
            title="Firmalara gönderilecek teklif mektupları"
          >
            <Mail className="w-3.5 h-3.5 text-slate-500 shrink-0" />
            <span>Mektuplar</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => handleSaveToDosya('save_only')}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 h-8.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 border border-slate-200/90 dark:border-slate-700 text-xs font-bold transition-colors cursor-pointer"
          title="Sadece girilen fiyatları kaydet"
        >
          <Save className="w-3.5 h-3.5 shrink-0" />
          <span>Fiyatları Kaydet</span>
        </button>

        <button
          type="button"
          onClick={() => handleSaveToDosya('maliyet')}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 h-8.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors cursor-pointer shadow-2xs border-0"
          title="Fiyatları kaydet ve Yaklaşık Maliyet Cetvelini güncelle"
        >
          <FileSpreadsheet className="w-3.5 h-3.5 shrink-0" />
          <span>Cetveli Güncelle</span>
        </button>

        <button
          type="button"
          onClick={() => handleSaveToDosya('tutanak')}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 h-8.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition-colors cursor-pointer shadow-2xs border-0"
          title="Fiyatları kaydet ve Piyasa Fiyat Araştırma Tutanağını güncelle"
        >
          <FileText className="w-3.5 h-3.5 shrink-0" />
          <span>Tutanağı Güncelle</span>
        </button>
      </div>
    </div>
  )
}
