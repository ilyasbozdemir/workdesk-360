import React from 'react'
import { AlertTriangle, RotateCcw, ShieldAlert, Unlock } from 'lucide-react'

interface PiyasaWarningModalsProps {
  isWarningModalOpen: boolean
  onCancelWarning: () => void
  onConfirmWarning: () => void
  isResetConfirmOpen: boolean
  onCancelReset: () => void
  onConfirmReset: () => void
}

export function PiyasaWarningModals({
  isWarningModalOpen,
  onCancelWarning,
  onConfirmWarning,
  isResetConfirmOpen,
  onCancelReset,
  onConfirmReset
}: PiyasaWarningModalsProps): React.JSX.Element | null {
  if (!isWarningModalOpen && !isResetConfirmOpen) return null

  return (
    <>
      {isWarningModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="w-full max-w-md p-6 bg-white dark:bg-slate-900 rounded-3xl border border-amber-300 dark:border-amber-800 shadow-2xl flex flex-col gap-4">
            <div className="flex items-start gap-3.5">
              <div className="p-3 rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400 shrink-0">
                <ShieldAlert className="w-7 h-7" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-slate-900 dark:text-slate-100">
                  Piyasa Araştırması Onaylanmış Durumda!
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                  Bu dosyaya ait piyasa fiyat araştırması ve yaklaşık maliyet tutanakları
                  onaylanmıştır. Fiyatlar üzerinde oynama yapmak veya kazanan firmayı değiştirmek
                  düzenlenmiş resmî evrakları doğrudan etkileyecektir.
                </p>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-[11px] text-amber-900 dark:text-amber-200">
              <span className="font-bold">Önlem Uyarısı:</span> Düzenlemeye devam etmek için
              araştırmanın onay kilidini kaldırmanız gerekmektedir.
            </div>

            <div className="flex items-center justify-end gap-2.5 mt-2">
              <button
                type="button"
                onClick={onCancelWarning}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-all cursor-pointer border border-slate-200 dark:border-slate-700"
              >
                Vazgeç
              </button>
              <button
                type="button"
                onClick={onConfirmWarning}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white transition-all shadow-sm cursor-pointer flex items-center gap-1.5"
              >
                <Unlock className="w-3.5 h-3.5" />
                <span>Onayı Kaldır ve Düzenle</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {isResetConfirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="w-full max-w-md p-6 bg-white dark:bg-slate-900 rounded-3xl border border-amber-300 dark:border-amber-800 shadow-2xl flex flex-col gap-4">
            <div className="flex items-start gap-3.5">
              <div className="p-3 rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400 shrink-0">
                <AlertTriangle className="w-7 h-7" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-slate-900 dark:text-slate-100">
                  Kazanan Firma Seçimi Sıfırlansın Mı?
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-1.5 leading-relaxed">
                  Seçili kazanan firmanın sıfırlanması;{' '}
                  <strong>Piyasa Fiyat Araştırması Tutanağı</strong>,{' '}
                  <strong>Yaklaşık Maliyet Hesap Cetveli</strong> ve ilgili resmî karar
                  belgelerindeki kazanan istekli ve onaylanan teklif tutarı atamalarını doğrudan
                  etkileyecektir.
                </p>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-[11px] text-amber-900 dark:text-amber-200 space-y-1">
              <div className="font-bold flex items-center gap-1.5 text-amber-800 dark:text-amber-300">
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Belge Güvenliği Hatırlatması</span>
              </div>
              <p>
                Teklif matrisindeki birim fiyat verileriniz silinmez; yalnızca belirlenen kazanan
                firma seçimi kaldırılarak dosya &quot;Taslak / İncelemede&quot; durumuna geri
                alınır.
              </p>
            </div>

            <div className="flex items-center justify-end gap-2.5 mt-2">
              <button
                type="button"
                onClick={onCancelReset}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-all cursor-pointer border border-slate-200 dark:border-slate-700"
              >
                Vazgeç
              </button>
              <button
                type="button"
                onClick={onConfirmReset}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white transition-all shadow-sm cursor-pointer flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Evet, Sıfırla</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
