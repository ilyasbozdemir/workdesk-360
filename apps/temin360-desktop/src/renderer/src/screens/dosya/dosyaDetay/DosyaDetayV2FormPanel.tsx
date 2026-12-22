import React, { useState } from 'react'
import { AlertCircle, CheckCircle2, Loader2, Save, X } from 'lucide-react'
import { useYeniDosyaScreen } from '../../dosyalar/yeni.hooks'
import type { YeniDosyaTabProps } from '../../dosyalar/types'
import { GenelBilgilerVeIdariAntetSection } from '../../dosyalar/tabs/components/genel-bilgiler/GenelBilgilerVeIdariAntetSection'
import { MaliAnalizVeButceSection } from '../../dosyalar/tabs/components/genel-bilgiler/MaliAnalizVeButceSection'
import { IhaleVeTeklifFinansalSection } from '../../dosyalar/tabs/components/genel-bilgiler/IhaleVeTeklifFinansalSection'
import { SorumlularVeSurecTarihleriSection } from '../../dosyalar/tabs/components/genel-bilgiler/SorumlularVeSurecTarihleriSection'

export type DosyaDetayV2FormMode = 'genel' | 'finans' | 'sorumlular'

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
      className="flex flex-col gap-4 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
        <div>
          <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
            {title ||
              (mode === 'genel'
                ? 'Genel Bilgiler & İdari Antet'
                : mode === 'finans'
                  ? 'Bütçe, Ödenek & Finansal Bilgiler'
                  : 'Sorumlular & Süreç Tarihleri')}
          </h3>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Dosya düzenleme formuyla aynı tek kaynak (hook ve bölümler) üzerinden kaydedilir.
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

      {formHook.validationError && (
        <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{formHook.validationError}</span>
        </div>
      )}

      {mode === 'genel' && <GenelBilgilerVeIdariAntetSection {...sectionProps} />}
      {mode === 'finans' && (
        <div className="flex flex-col gap-5">
          <MaliAnalizVeButceSection {...sectionProps} />
          <IhaleVeTeklifFinansalSection {...sectionProps} />
        </div>
      )}
      {mode === 'sorumlular' && <SorumlularVeSurecTarihleriSection {...sectionProps} />}
    </form>
  )
}
