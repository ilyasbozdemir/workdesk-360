import React from 'react'
import { Compass, RotateCcw, Save } from 'lucide-react'
import { TemplateCombobox } from './TemplateCombobox'

interface RotaToolbarProps {
  selectedTemplateId: string
  onSelectTemplate: (templateId: string) => void
  activeTemplateTitle: string
  activeSlotCount: number
  mergedPersonelCount: number
  effectiveDosyaId: number | null
  onResetCurrent: () => void
  onApplyToAll: () => void
  onSaveCurrent: () => void
}

export function RotaToolbar({
  selectedTemplateId,
  onSelectTemplate,
  activeTemplateTitle,
  activeSlotCount,
  mergedPersonelCount,
  effectiveDosyaId,
  onResetCurrent,
  onApplyToAll,
  onSaveCurrent
}: RotaToolbarProps): React.JSX.Element {
  return (
    <div className="p-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 bg-slate-50/50 dark:bg-slate-950/40 shrink-0">
      <div className="flex items-center gap-3 min-w-0 flex-1 max-w-2xl">
        <TemplateCombobox
          selectedTemplateId={selectedTemplateId}
          onSelectTemplate={onSelectTemplate}
          activeTemplateTitle={activeTemplateTitle}
          activeSlotCount={activeSlotCount}
          mergedPersonelCount={mergedPersonelCount}
          effectiveDosyaId={effectiveDosyaId}
        />
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={onResetCurrent}
          className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold flex items-center gap-1 cursor-pointer"
          title="Özel ayarı sil ve genel varsayılana dön"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Sıfırla</span>
        </button>
        <button
          type="button"
          onClick={onApplyToAll}
          className="px-2.5 py-1.5 rounded-lg bg-purple-100 hover:bg-purple-200 dark:bg-purple-950/70 border border-purple-300 dark:border-purple-800 text-purple-800 dark:text-purple-200 text-xs font-bold flex items-center gap-1 cursor-pointer"
          title="Bu ayarları tüm 30 şablona uygula"
        >
          <Compass className="w-3.5 h-3.5" />
          <span>Tümüne Uygula</span>
        </button>
        <button
          type="button"
          onClick={onSaveCurrent}
          className="px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-1 shadow-xs cursor-pointer"
        >
          <Save className="w-3.5 h-3.5" />
          <span>Kaydet</span>
        </button>
      </div>
    </div>
  )
}
