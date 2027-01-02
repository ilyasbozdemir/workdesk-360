import React from 'react'
import { ZoomIn, ZoomOut } from 'lucide-react'
import { DocumentRenderer } from '@worksuite-360/document-engine'
import { TEMPLATE_OPTIONS } from '../../dosya/components/DocumentPreviewModalV3/utils'
import { TemplateErrorBoundary } from '../../dosya/components/DocumentPreviewModalV3/components/TemplateErrorBoundary'
import { GLOBAL_ROTA_KEY } from '../../../services/rotaDefaultsService'

const PRESET_SCALES = [0.35, 0.45, 0.55]

interface RotaLivePreviewPanelProps {
  selectedTemplateId: string
  activeTemplateTitle: string
  samplePreviewTemplateKey: string
  onSamplePreviewTemplateChange: (key: string) => void
  effectivePreviewTemplateKey: string
  previewMergedData: Record<string, any>
  isLoadingPreview: boolean
  previewScale: number
  onPreviewScaleChange: React.Dispatch<React.SetStateAction<number>>
}

export function RotaLivePreviewPanel({
  selectedTemplateId,
  activeTemplateTitle,
  samplePreviewTemplateKey,
  onSamplePreviewTemplateChange,
  effectivePreviewTemplateKey,
  previewMergedData,
  isLoadingPreview,
  previewScale,
  onPreviewScaleChange
}: RotaLivePreviewPanelProps): React.JSX.Element {
  return (
    <div className="flex-1 min-h-0 flex flex-col animate-in fade-in duration-150">
      {/* Önizleme Araç Çubuğu */}
      <div className="px-3.5 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          {selectedTemplateId === GLOBAL_ROTA_KEY ? (
            <div className="flex items-center gap-1.5 text-[11px] text-purple-600 dark:text-purple-400 font-semibold truncate">
              <span>Örnek Şablon:</span>
              <select
                value={samplePreviewTemplateKey}
                onChange={(e) => onSamplePreviewTemplateChange(e.target.value)}
                className="bg-purple-50 dark:bg-purple-950/60 border border-purple-200 dark:border-purple-800 rounded-md px-2 py-1 text-[11px] font-bold text-purple-800 dark:text-purple-200 cursor-pointer max-w-[260px] truncate"
              >
                {TEMPLATE_OPTIONS.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium truncate">
              {activeTemplateTitle}
            </span>
          )}
        </div>

        {/* Zoom Kontrolleri */}
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() =>
              onPreviewScaleChange((prev) =>
                Math.max(0.25, parseFloat((prev - 0.05).toFixed(2)))
              )
            }
            className="p-1 hover:bg-slate-200 dark:hover:bg-slate-800 rounded text-slate-500 cursor-pointer"
            title="Küçült"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <div className="flex items-center bg-slate-100 dark:bg-slate-800 rounded-lg p-0.5 border border-slate-200/80 dark:border-slate-700">
            {PRESET_SCALES.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => onPreviewScaleChange(s)}
                className={`px-1.5 py-0.5 text-[9.5px] font-bold rounded cursor-pointer transition-all ${
                  Math.abs(previewScale - s) < 0.01
                    ? 'bg-blue-600 text-white shadow-2xs'
                    : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
                }`}
              >
                %{Math.round(s * 100)}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() =>
              onPreviewScaleChange((prev) =>
                Math.min(1.0, parseFloat((prev + 0.05).toFixed(2)))
              )
            }
            className="p-1 hover:bg-slate-200 dark:hover:bg-slate-800 rounded text-slate-500 cursor-pointer"
            title="Büyüt"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* A4 Kağıt Çizim Alanı */}
      <div className="flex-1 bg-slate-100/90 dark:bg-slate-950 flex justify-center overflow-auto p-4 custom-scrollbar min-h-0 min-w-0 relative [background-image:radial-gradient(#cbd5e1_1px,transparent_1px)] dark:[background-image:radial-gradient(#1e293b_1.5px,transparent_1.5px)] [background-size:24px_24px]">
        {isLoadingPreview ? (
          <div className="flex flex-col items-center justify-center gap-2 text-slate-400">
            <div className="w-5 h-5 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
            <span className="text-xs font-semibold">Belge şablonu hazırlanıyor...</span>
          </div>
        ) : (
          <TemplateErrorBoundary>
            <div className="origin-top transition-transform duration-150">
              <DocumentRenderer
                templateKey={effectivePreviewTemplateKey}
                data={previewMergedData}
                orientation="portrait"
                chrome="paper"
                scale={previewScale}
                isEditing={false}
              />
            </div>
          </TemplateErrorBoundary>
        )}
      </div>

      {/* Alt Bilgilendirme Çubuğu */}
      <div className="px-3 py-1.5 bg-slate-50 dark:bg-slate-950 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-[10px] text-slate-400 shrink-0">
        <span className="truncate">
          💡 Rota panelindeki yetkili ve komisyon seçimleri anında A4 sayfasına yansıtılır.
        </span>
        <span className="font-mono text-[9px] text-slate-400/80 shrink-0 ml-2">
          Ölçek: %{Math.round(previewScale * 100)}
        </span>
      </div>
    </div>
  )
}
