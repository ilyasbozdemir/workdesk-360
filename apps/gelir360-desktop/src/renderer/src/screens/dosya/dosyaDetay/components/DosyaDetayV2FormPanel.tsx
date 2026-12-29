import React, { useState } from 'react'
import { AlertCircle, CheckCircle2, Loader2, Save, X } from 'lucide-react'
import { useYeniDosyaScreen } from '../../../dosyalar/yeni.hooks'
import type { YeniDosyaTabProps } from '../../../dosyalar/types'
import { GenelBilgilerVeIdariAntetSection } from '../../../dosyalar/tabs/components/genel-bilgiler/GenelBilgilerVeIdariAntetSection'
import { MaliAnalizVeButceSection } from '../../../dosyalar/tabs/components/genel-bilgiler/MaliAnalizVeButceSection'
import { IhaleVeTeklifFinansalSection } from '../../../dosyalar/tabs/components/genel-bilgiler/IhaleVeTeklifFinansalSection'
import { SorumlularVeSurecTarihleriSection } from '../../../dosyalar/tabs/components/genel-bilgiler/SorumlularVeSurecTarihleriSection'

export type DosyaDetayV2FormMode = 'genel' | 'finans' | 'sorumlular' | 'all'

export interface DosyaDetayV2FormPanelProps {
  dosyaId: number
  mode: DosyaDetayV2FormMode
  title?: string
  onClose?: () => void
  onSaved?: () => void
}

/**
 * DosyaDetayV2FormPanel
 *
 * Dosya düzenleme / oluşturma ekranındaki tek kaynak hook (`useYeniDosyaScreen`)
 * ve bölüm bileşenlerini (`GenelBilgilerVeIdariAntetSection`, `MaliAnalizVeButceSection`,
 * `IhaleVeTeklifFinansalSection`, `SorumlularVeSurecTarihleriSection`)
 * DosyaDetayV2 sekmeleri içinde yerinde (inline) yeniden kullanır.
 */
export function DosyaDetayV2FormPanel({
  dosyaId,
  mode,
  title,
  onClose,
  onSaved
}: DosyaDetayV2FormPanelProps): React.JSX.Element {
  const [savedToast, setSavedToast] = useState(false)
  const [saving, setSaving] = useState(false)
  const [activeSection, setActiveSection] = useState<
    'tumu' | 'genel' | 'mali' | 'ihale' | 'sorumlular'
  >('tumu')

  const formHook = useYeniDosyaScreen({
    overrideEditId: dosyaId,
    stayOnSave: true,
    onSaved: () => {
      setSavedToast(true)
      window.setTimeout(() => setSavedToast(false), 3000)
      window.dispatchEvent(
        new CustomEvent('dossier:updated', {
          detail: { dosyaId }
        })
      )
      onSaved?.()
    }
  })

  const sectionProps: YeniDosyaTabProps = {
    formData: formHook.formData,
    setFormData: formHook.setFormData,
    birimler: formHook.birimler,
    personeller: formHook.personeller,
    roller: formHook.roller,
    kodSozlugu: formHook.kodSozlugu,
    dosyalar: formHook.dosyalar,
    kurum: formHook.kurum,
    isEdit: true,
    editId: dosyaId,
    isDescLoading: formHook.isDescLoading,
    showKonuSuggestions: formHook.showKonuSuggestions,
    setShowKonuSuggestions: formHook.setShowKonuSuggestions,
    showBirimSearch: formHook.showBirimSearch,
    setShowBirimSearch: formHook.setShowBirimSearch,
    birimSearchQuery: formHook.birimSearchQuery,
    setBirimSearchQuery: formHook.setBirimSearchQuery,
    showPersonelSearch: formHook.showPersonelSearch,
    setShowPersonelSearch: formHook.setShowPersonelSearch,
    personelSearchQuery: formHook.personelSearchQuery,
    setPersonelSearchQuery: formHook.setPersonelSearchQuery,
    filteredBirimler: formHook.filteredBirimler,
    filteredPersoneller: formHook.filteredPersoneller,
    handleCopyKonuToAciklama: formHook.handleCopyKonuToAciklama,
    openTextGenerator: formHook.openTextGenerator,
    handleAiDescGenerate: formHook.handleAiDescGenerate,
    handleSelectBirim: formHook.handleSelectBirim,
    handleCreateAndSelectBirim: formHook.handleCreateAndSelectBirim,
    matchedSuggestions: formHook.matchedSuggestions,
    exactMatchCount: formHook.exactMatchCount,
    getNextTeminNo: formHook.getNextTeminNo
  }

  const handleSubmit = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault()
    setSaving(true)
    try {
      await formHook.handleSave(e)
    } finally {
      setSaving(false)
    }
  }

  if (formHook.loadingDb) {
    return (
      <div className="flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white p-8 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900">
        <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
        <span>Dosya bilgileri yükleniyor...</span>
      </div>
    )
  }

  return (
    <form
      onSubmit={(e) => void handleSubmit(e)}
      className="flex flex-col max-h-[calc(100vh-190px)] overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900"
    >
      {/* Sabit (Sticky) Üst Başlık, Kaydet Butonu ve Bölüm Sekmeleri */}
      <div className="shrink-0 z-20 flex flex-col gap-3 border-b border-slate-100 bg-white/95 px-4 pt-4 pb-3 backdrop-blur-sm dark:border-slate-800 dark:bg-slate-900/95">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
              {title ||
                (mode === 'all'
                  ? 'Dosya Detayı & Genel Ayarlar'
                  : mode === 'genel'
                    ? 'Genel Bilgiler & İdari Antet'
                    : mode === 'finans'
                      ? 'Bütçe, Ödenek & Finansal Bilgiler'
                      : 'Sorumlular & Süreç Tarihleri')}
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Dosya düzenleme formuyla aynı tek kaynak (hook ve bölümler) üzerinden kaydedilir; yapılan değişiklikler belgeler ve formlara otomatik yansır.
            </p>
          </div>

          <div className="flex items-center gap-2">
            {savedToast && (
              <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-300">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Kaydedildi
              </span>
            )}
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-bold text-white shadow-xs hover:bg-blue-700 disabled:opacity-60 cursor-pointer transition-colors"
            >
              {saving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              <span>{saving ? 'Kaydediliyor...' : 'Değişiklikleri Kaydet'}</span>
            </button>
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-slate-200 p-2 text-slate-500 hover:bg-slate-50 hover:text-slate-800 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800 cursor-pointer"
                title="Kapat"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        {mode === 'all' && (
          <div className="flex flex-wrap items-center gap-1.5 rounded-xl bg-slate-100/90 p-1 dark:bg-slate-800/70">
            {(
              [
                { id: 'tumu', label: 'Tüm Alanlar' },
                { id: 'genel', label: 'Genel Bilgiler & İdari Antet' },
                { id: 'mali', label: 'Mali Analiz & Bütçe' },
                { id: 'ihale', label: 'İhale & Teklif Finansal' },
                { id: 'sorumlular', label: 'Sorumlular & Süreç Tarihleri' }
              ] as const
            ).map((sec) => {
              const isActive = activeSection === sec.id
              return (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => setActiveSection(sec.id)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-all cursor-pointer ${
                    isActive
                      ? 'bg-white text-blue-600 shadow-xs dark:bg-slate-900 dark:text-blue-400'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                  }`}
                >
                  {sec.label}
                </button>
              )
            })}
          </div>
        )}
      </div>

      {/* Kaydırılabilir Form İçeriği */}
      <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar px-4 py-4 space-y-6">
        {formHook.validationError && (
          <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{formHook.validationError}</span>
          </div>
        )}

        {(mode === 'genel' ||
          (mode === 'all' && (activeSection === 'tumu' || activeSection === 'genel'))) && (
          <GenelBilgilerVeIdariAntetSection {...sectionProps} />
        )}
        {(mode === 'finans' ||
          (mode === 'all' && (activeSection === 'tumu' || activeSection === 'mali'))) && (
          <MaliAnalizVeButceSection {...sectionProps} />
        )}
        {(mode === 'finans' ||
          (mode === 'all' && (activeSection === 'tumu' || activeSection === 'ihale'))) && (
          <IhaleVeTeklifFinansalSection {...sectionProps} />
        )}
        {(mode === 'sorumlular' ||
          (mode === 'all' && (activeSection === 'tumu' || activeSection === 'sorumlular'))) && (
          <SorumlularVeSurecTarihleriSection {...sectionProps} />
        )}
      </div>

      {/* Sabit Alt Kaydet Çubuğu */}
      <div className="shrink-0 z-10 flex items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/90 px-4 py-2.5 backdrop-blur-sm dark:border-slate-800 dark:bg-slate-900/95">
        <span className="text-[11px] text-slate-500 dark:text-slate-400">
          Form içinde kaydırırken üst sekme ve kaydet çubukları sabit kalır.
        </span>
        <div className="flex items-center gap-2">
          {savedToast && (
            <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Kaydedildi
            </span>
          )}
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-1.5 text-xs font-bold text-white shadow-xs hover:bg-blue-700 disabled:opacity-60 cursor-pointer transition-colors"
          >
            {saving ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Save className="h-3.5 w-3.5" />
            )}
            <span>{saving ? 'Kaydediliyor...' : 'Değişiklikleri Kaydet'}</span>
          </button>
        </div>
      </div>
    </form>
  )
}
