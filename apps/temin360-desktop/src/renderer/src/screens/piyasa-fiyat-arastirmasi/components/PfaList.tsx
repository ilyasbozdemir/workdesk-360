import React from 'react'
import { Coins, CheckCircle2, AlertTriangle, Clock, Building2, ShieldCheck } from 'lucide-react'
import { FiyatArastirmasiItem, PfaAuditRecord, formatPfaCurrency } from '../index.utils'

interface PfaListProps {
  items: FiyatArastirmasiItem[]
  isLoading: boolean
  onOpenDosya: (id: number) => void
  onOpenDosyaTakip: (id: number, e?: React.MouseEvent) => void
  onOpenAudit: (record: PfaAuditRecord) => void
}

export function PfaList({
  items,
  isLoading,
  onOpenDosya,
  onOpenDosyaTakip,
  onOpenAudit
}: PfaListProps): React.JSX.Element {
  if (isLoading) {
    return (
      <div className="space-y-3 py-6">
        {[1, 2, 3, 4, 5].map((n) => (
          <div key={n} className="h-20 rounded-2xl bg-slate-100 dark:bg-slate-800 animate-pulse" />
        ))}
      </div>
    )
  }

  if (items.length === 0) {
    return (
      <div className="py-16 text-center text-slate-500 dark:text-slate-400 space-y-3">
        <Coins className="w-12 h-12 text-slate-300 dark:text-slate-600 mx-auto" />
        <div className="text-sm font-bold">
          Aramanıza uygun piyasa fiyat araştırması dosyası bulunamadı.
        </div>
        <p className="text-xs text-slate-400">
          Arama filtrenizi temizleyebilir veya yeni bir doğrudan temin dosyası başlatabilirsiniz.
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-2.5">
      <div className="hidden lg:grid grid-cols-12 gap-3 px-4 py-2 text-[10px] font-black uppercase tracking-wider text-slate-400 border-b border-slate-100 dark:border-slate-800">
        <div className="col-span-4">Dosya No &amp; Temin Konusu</div>
        <div className="col-span-2">Harcama Birimi &amp; Tür</div>
        <div className="col-span-2 text-right">Yaklaşık Maliyet</div>
        <div className="col-span-2 text-center">Piyasa Teklifleri</div>
        <div className="col-span-2 text-right">Kazanan / Sonuç</div>
      </div>

      {items.map((item) => {
        const isYeterli = item.gecerli_teklif_sayisi >= 3
        const isEksik = item.gecerli_teklif_sayisi > 0 && item.gecerli_teklif_sayisi < 3
        const isBekliyor = item.gecerli_teklif_sayisi === 0

        return (
          <div
            key={item.id}
            onClick={() => onOpenDosya(item.id)}
            className="p-4 rounded-2xl bg-slate-50/70 dark:bg-slate-850/60 border border-slate-200/80 dark:border-slate-800 hover:border-blue-300 dark:hover:border-blue-700 hover:bg-white dark:hover:bg-slate-800/80 transition-all cursor-pointer group"
          >
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-center">
              <div className="lg:col-span-4">
                <div className="flex items-center gap-2 mb-1">
                  <span className="font-mono text-xs font-black text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/60 px-2 py-0.5 rounded-md border border-blue-200/60 dark:border-blue-900/60">
                    {item.temin_no}
                  </span>
                  <span className="text-[10px] font-bold text-slate-400 uppercase">{item.tur}</span>
                </div>
                <h4 className="text-sm font-extrabold text-slate-900 dark:text-slate-100 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors line-clamp-1">
                  {item.konu}
                </h4>
              </div>

              <div className="lg:col-span-2 text-xs font-semibold text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span className="truncate">{item.birim_adi}</span>
              </div>

              <div className="lg:col-span-2 text-left lg:text-right">
                <span className="text-[10px] font-bold text-slate-400 uppercase block lg:hidden">
                  Yaklaşık Maliyet
                </span>
                <span className="font-mono text-xs font-black text-slate-800 dark:text-slate-200">
                  {formatPfaCurrency(item.yaklasik_maliyet)}
                </span>
              </div>

              <div className="lg:col-span-2 flex flex-col items-start lg:items-center">
                {isYeterli && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                    <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                    <span>{item.gecerli_teklif_sayisi} Teklif Kaydı (≥3 Havuz)</span>
                  </span>
                )}
                {isEksik && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                    <AlertTriangle className="w-3 h-3 text-amber-600" />
                    <span>{item.gecerli_teklif_sayisi} Teklif (Ek Önerilir)</span>
                  </span>
                )}
                {isBekliyor && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 border border-slate-200 dark:border-slate-700">
                    <Clock className="w-3 h-3" />
                    <span>Teklif Kaydı Yok</span>
                  </span>
                )}
                {item.en_dusuk_teklif != null && item.en_dusuk_teklif > 0 && (
                  <span className="text-[10px] text-slate-400 font-mono mt-0.5">
                    En Düşük: {formatPfaCurrency(item.en_dusuk_teklif)}
                  </span>
                )}
              </div>

              <div className="lg:col-span-2 flex flex-col items-start lg:items-end gap-1">
                {item.kazanan_firma ? (
                  <div className="text-left lg:text-right">
                    <span className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate block">
                      {item.kazanan_firma}
                    </span>
                    <span className="text-[11px] font-black font-mono text-emerald-600 dark:text-emerald-400">
                      {formatPfaCurrency(item.kazanan_tutar || 0)}
                    </span>
                  </div>
                ) : (
                  <span className="text-[11px] font-semibold text-slate-400 italic">
                    Henüz sonuçlanmadı
                  </span>
                )}
                <div className="flex items-center gap-1 pt-1 opacity-80 group-hover:opacity-100 transition-opacity">
                  <span className="text-[10px] font-bold text-blue-600 dark:text-blue-400">
                    Piyasa Araştırmasını Aç →
                  </span>
                  <button
                    type="button"
                    onClick={(e) => onOpenDosyaTakip(item.id, e)}
                    title="Dosyayı Süreç Takibi Ekranında Gör"
                    className="px-1.5 py-0.5 text-[9px] font-bold rounded bg-slate-200/70 hover:bg-slate-300 dark:bg-slate-700/60 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 transition-colors"
                  >
                    /takip
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      onOpenAudit({
                        id: item.id,
                        tableName: 'DATA_TeminDosyasi',
                        title: `${item.temin_no} - Teftiş Denetim Günlüğü`
                      })
                    }}
                    title="Bu Dosyanın Değişiklik ve Teftiş Günlüğünü Gör"
                    className="px-1.5 py-0.5 text-[9px] font-bold rounded bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/60 dark:hover:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200/60 dark:border-indigo-800 transition-colors flex items-center gap-0.5"
                  >
                    <ShieldCheck className="w-2.5 h-2.5 text-indigo-500" />
                    <span>/teftiş</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        )
      })}
    </div>
  )
}
