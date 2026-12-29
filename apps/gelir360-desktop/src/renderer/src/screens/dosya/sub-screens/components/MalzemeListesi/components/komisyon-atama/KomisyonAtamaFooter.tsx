import React from 'react'
import { Check, FileText, Save, Users } from 'lucide-react'
import type { AlimYontemiModu, KomisyonType } from './types'

interface KomisyonAtamaFooterProps {
  activeTab: KomisyonType
  alimYontemi?: AlimYontemiModu
  loading: boolean
  saving: boolean
  saveSuccess: boolean
  onOpenDoc: (targetDoc?: string) => void
  onSyncFromKomisyonYonetimi?: () => void
  onSeedDefaultCommissions?: () => void
  onCopyFromLastDossier?: () => void
  onApplyToAllDossiers?: () => void
  onSave: () => void
}

export const KomisyonAtamaFooter: React.FC<KomisyonAtamaFooterProps> = ({
  activeTab,
  alimYontemi = 'dogrudan_temin',
  loading,
  saving,
  saveSuccess,
  onOpenDoc,
  onApplyToAllDossiers,
  onSave
}) => {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 w-full">
      <div className="flex items-center gap-2">
        {activeTab === 'yaklasik_maliyet' ? (
          alimYontemi === 'ihale' ? (
            <button
              type="button"
              onClick={() => onOpenDoc('yaklasik-maliyet-cetveli')}
              disabled={saving || loading}
              className="flex items-center gap-1.5 px-3 py-2 bg-slate-800 hover:bg-slate-900 active:scale-95 text-white rounded-lg text-xs font-semibold transition-all shadow-xs cursor-pointer disabled:opacity-50"
              title="Yaklaşık Maliyet Hesap Cetvelini Aç"
            >
              <FileText className="w-3.5 h-3.5" />
              Yaklaşık Maliyet Hesap Cetveli
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onOpenDoc('piyasa-fiyat-arastirma-tutanagi')}
              disabled={saving || loading}
              className="flex items-center gap-1.5 px-3 py-2 bg-slate-800 hover:bg-slate-900 active:scale-95 text-white rounded-lg text-xs font-semibold transition-all shadow-xs cursor-pointer disabled:opacity-50"
              title="Piyasa Fiyat Araştırması Tutanağını Aç"
            >
              <FileText className="w-3.5 h-3.5" />
              Piyasa Fiyat Araştırması Tutanağı
            </button>
          )
        ) : (
          <button
            type="button"
            onClick={() => onOpenDoc('muayene-kabul-komisyonu')}
            disabled={saving || loading}
            className="flex items-center gap-1.5 px-3 py-2 bg-slate-800 hover:bg-slate-900 active:scale-95 text-white rounded-lg text-xs font-semibold transition-all shadow-xs cursor-pointer disabled:opacity-50"
            title="Muayene ve Kabul Komisyonu Belgesini Aç"
          >
            <FileText className="w-3.5 h-3.5" />
            Muayene ve Kabul Komisyonu
          </button>
        )}
      </div>

      <div className="flex items-center gap-2">
        {onApplyToAllDossiers && (
          <button
            type="button"
            onClick={onApplyToAllDossiers}
            disabled={saving || loading}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/50 dark:hover:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800/70 rounded-lg text-xs font-bold transition-all shadow-xs cursor-pointer disabled:opacity-50"
            title="Bu dosyadaki komisyon kadrosunu tüm aktif dosyalara uygula"
          >
            <Users className="w-3.5 h-3.5" />
            Tüm Dosyalara Uygula
          </button>
        )}

        <button
          type="button"
          onClick={onSave}
          disabled={saving || loading}
          className="flex items-center gap-1.5 px-5 py-2 bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white rounded-lg text-xs font-bold transition-all shadow-xs cursor-pointer disabled:opacity-50"
        >
          {saveSuccess ? (
            <>
              <Check className="w-3.5 h-3.5 text-white" />
              Kaydedildi
            </>
          ) : (
            <>
              <Save className="w-3.5 h-3.5" />
              {saving ? 'Kaydediliyor...' : 'Kaydet'}
            </>
          )}
        </button>
      </div>
    </div>
  )
}
