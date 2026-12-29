import React, { useState } from 'react'
import { CheckCircle2, Eye, GitFork } from 'lucide-react'
import { DocumentPreviewRotaSection } from '../dosya/components/DocumentPreviewModalV3/components/DocumentPreviewRotaSection'
import { useRotaYonetimiData } from './hooks/useRotaYonetimiData'
import { RotaHeaderBar } from './components/RotaHeaderBar'
import { RotaToolbar } from './components/RotaToolbar'
import { RotaLivePreviewPanel } from './components/RotaLivePreviewPanel'
import type { RotaPanelTab } from './utils/rotaYonetimi.utils'

export default function RotaYonetimiScreen(): React.JSX.Element {
  const {
    activeDosyaId,
    scopeMode,
    setScopeMode,
    effectiveDosyaId,
    selectedTemplateId,
    setSelectedTemplateId,
    activeDefinition,
    activeTemplateTitle,
    birimListesi,
    mergedPersonel,
    formData,
    setFormData,
    toastMsg,
    samplePreviewTemplateKey,
    setSamplePreviewTemplateKey,
    effectivePreviewTemplateKey,
    previewMergedData,
    isLoadingPreview,
    handleSaveCurrent,
    handleApplyToAll,
    handleResetCurrent
  } = useRotaYonetimiData()

  const [activePanelTab, setActivePanelTab] = useState<RotaPanelTab>('rota')
  const [previewScale, setPreviewScale] = useState<number>(0.45)

  return (
    <div className="w-full h-full min-h-0 flex flex-col bg-slate-50 dark:bg-slate-950 overflow-hidden">
      <RotaHeaderBar
        scopeMode={scopeMode}
        onScopeModeChange={setScopeMode}
        activeDosyaId={activeDosyaId}
      />

      {toastMsg && (
        <div className="mx-5 mt-2.5 px-4 py-2 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 rounded-xl flex items-center gap-2 text-xs font-bold text-emerald-800 dark:text-emerald-200 shrink-0">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      <div className="flex-1 min-h-0 flex flex-col p-4 lg:p-5 overflow-hidden">
        <div className="flex-1 min-w-0 flex flex-col min-h-0 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs">
          <RotaToolbar
            selectedTemplateId={selectedTemplateId}
            onSelectTemplate={setSelectedTemplateId}
            activeTemplateTitle={activeTemplateTitle}
            activeSlotCount={activeDefinition.slots.length}
            mergedPersonelCount={mergedPersonel.length}
            effectiveDosyaId={effectiveDosyaId}
            onResetCurrent={handleResetCurrent}
            onApplyToAll={handleApplyToAll}
            onSaveCurrent={handleSaveCurrent}
          />

          {/* Sekme Çubuğu: Rota & Görevli Ayarları / Canlı Belge Önizlemesi */}
          <div
            role="tablist"
            aria-label="Rota paneli sekmeleri"
            className="px-3.5 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center gap-1 shrink-0"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activePanelTab === 'rota'}
              onClick={() => setActivePanelTab('rota')}
              className={`px-3.5 py-2.5 text-xs font-bold flex items-center gap-2 border-b-2 transition-colors cursor-pointer ${
                activePanelTab === 'rota'
                  ? 'border-purple-600 text-purple-700 dark:text-purple-300 bg-purple-50/40 dark:bg-purple-950/20'
                  : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/50'
              }`}
            >
              <GitFork className="w-3.5 h-3.5" />
              <span>Rota &amp; Görevli Ayarları</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activePanelTab === 'preview'}
              onClick={() => setActivePanelTab('preview')}
              className={`px-3.5 py-2.5 text-xs font-bold flex items-center gap-2 border-b-2 transition-colors cursor-pointer ${
                activePanelTab === 'preview'
                  ? 'border-blue-600 text-blue-700 dark:text-blue-300 bg-blue-50/40 dark:bg-blue-950/20'
                  : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/50'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Canlı Belge Önizlemesi</span>
            </button>
          </div>

          {activePanelTab === 'rota' ? (
            <div className="flex-1 overflow-y-auto p-4 custom-scrollbar min-h-0">
              <DocumentPreviewRotaSection
                formData={formData}
                setFormData={setFormData}
                personelListesi={mergedPersonel}
                birimListesi={birimListesi}
                supportsOlur={true}
                templateId={selectedTemplateId}
                dosyaId={effectiveDosyaId}
              />
            </div>
          ) : (
            <RotaLivePreviewPanel
              selectedTemplateId={selectedTemplateId}
              activeTemplateTitle={activeTemplateTitle}
              samplePreviewTemplateKey={samplePreviewTemplateKey}
              onSamplePreviewTemplateChange={setSamplePreviewTemplateKey}
              effectivePreviewTemplateKey={effectivePreviewTemplateKey}
              previewMergedData={previewMergedData}
              isLoadingPreview={isLoadingPreview}
              previewScale={previewScale}
              onPreviewScaleChange={setPreviewScale}
            />
          )}
        </div>
      </div>
    </div>
  )
}
