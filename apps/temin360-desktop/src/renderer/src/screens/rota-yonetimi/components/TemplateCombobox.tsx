import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Check, ChevronDown, FileText, Search, Sparkles, Users, X } from 'lucide-react'
import { getTemplateRouteDefinition } from '@temin360/document-templates'
import {
  DOCUMENT_STAGES,
  TEMPLATE_OPTIONS
} from '../../dosya/components/DocumentPreviewModalV3/utils'
import {
  GLOBAL_ROTA_KEY,
  getDirectRotaConfig
} from '../../../services/rotaDefaultsService'
import { filterRotaTemplates } from '../utils/rotaYonetimi.utils'

interface TemplateComboboxProps {
  selectedTemplateId: string
  onSelectTemplate: (templateId: string) => void
  activeTemplateTitle: string
  activeSlotCount: number
  mergedPersonelCount: number
  effectiveDosyaId: number | null
}

export function TemplateCombobox({
  selectedTemplateId,
  onSelectTemplate,
  activeTemplateTitle,
  activeSlotCount,
  mergedPersonelCount,
  effectiveDosyaId
}: TemplateComboboxProps): React.JSX.Element {
  const [selectedStageId, setSelectedStageId] = useState<number | 'all'>('all')
  const [templateSearch, setTemplateSearch] = useState<string>('')
  const [isOpen, setIsOpen] = useState<boolean>(false)
  const menuRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!isOpen) return
    const handlePointerDown = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsOpen(false)
      }
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false)
      }
    }
    document.addEventListener('mousedown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [isOpen])

  const filteredTemplates = useMemo(
    () => filterRotaTemplates(selectedStageId, templateSearch),
    [selectedStageId, templateSearch]
  )

  return (
    <div className="relative flex-1 min-w-[260px]" ref={menuRef}>
      <button
        type="button"
        role="combobox"
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        aria-label="Belge şablonu seç"
        onClick={() => setIsOpen((prev) => !prev)}
        className={`w-full px-3 py-2 rounded-xl border text-left transition-all flex items-center justify-between gap-2.5 cursor-pointer shadow-2xs ${
          isOpen
            ? 'bg-white dark:bg-slate-900 border-purple-500 ring-2 ring-purple-500/20'
            : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 hover:border-purple-300 dark:hover:border-purple-700'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
              selectedTemplateId === GLOBAL_ROTA_KEY
                ? 'bg-purple-600 text-white'
                : 'bg-blue-100 dark:bg-blue-950/70 text-blue-600 dark:text-blue-400'
            }`}
          >
            {selectedTemplateId === GLOBAL_ROTA_KEY ? (
              <Sparkles className="w-4 h-4" />
            ) : (
              <FileText className="w-4 h-4" />
            )}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-purple-600 dark:text-purple-400">
                {selectedTemplateId === GLOBAL_ROTA_KEY
                  ? 'Genel Slot Şeması'
                  : `Şablon Slot Şeması (${activeSlotCount} Slot)`}
              </span>
              <span className="text-[10px] text-slate-400 flex items-center gap-1">
                &bull; <Users className="w-3 h-3" /> {mergedPersonelCount} Personel
              </span>
            </div>
            <div className="text-sm font-extrabold text-slate-900 dark:text-slate-100 truncate">
              {activeTemplateTitle}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <span className="hidden sm:inline-flex text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
            {TEMPLATE_OPTIONS.length} Şablon
          </span>
          <ChevronDown
            className={`w-4 h-4 text-slate-400 transition-transform duration-150 ${
              isOpen ? 'rotate-180 text-purple-600' : ''
            }`}
          />
        </div>
      </button>

      {isOpen && (
        <div className="absolute left-0 right-0 mt-2 z-40 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-xl overflow-hidden flex flex-col max-h-[420px]">
          {/* Arama ve Aşama Filtreleri */}
          <div className="p-2.5 border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 shrink-0 space-y-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-400 pointer-events-none" />
              <input
                type="text"
                autoFocus
                value={templateSearch}
                onChange={(e) => setTemplateSearch(e.target.value)}
                placeholder="Şablon ara..."
                className="w-full pl-8 pr-8 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-hidden focus:border-purple-500 transition-colors"
              />
              {templateSearch && (
                <button
                  type="button"
                  onClick={() => setTemplateSearch('')}
                  title="Aramayı temizle"
                  className="absolute right-2 top-1.5 p-0.5 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap gap-1">
              <button
                type="button"
                onClick={() => setSelectedStageId('all')}
                className={`px-2 py-0.5 rounded-md text-[10px] font-bold cursor-pointer transition-colors ${
                  selectedStageId === 'all'
                    ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                }`}
              >
                Tümü ({TEMPLATE_OPTIONS.length})
              </button>
              {DOCUMENT_STAGES.map((stg) => (
                <button
                  key={stg.id}
                  type="button"
                  onClick={() => setSelectedStageId(stg.id)}
                  className={`px-2 py-0.5 rounded-md text-[10px] font-bold cursor-pointer transition-colors ${
                    selectedStageId === stg.id
                      ? `${stg.badgeBg} ${stg.badgeText} ring-1 ring-blue-500/30`
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {stg.shortName}
                </button>
              ))}
            </div>
          </div>

          {/* Liste */}
          <div
            role="listbox"
            className="flex-1 overflow-y-auto p-2 space-y-1 custom-scrollbar min-h-0"
          >
            {/* Genel Varsayılan Rota */}
            <button
              type="button"
              role="option"
              aria-selected={selectedTemplateId === GLOBAL_ROTA_KEY}
              onClick={() => {
                onSelectTemplate(GLOBAL_ROTA_KEY)
                setIsOpen(false)
              }}
              className={`w-full p-2.5 rounded-xl border text-left transition-all flex items-center justify-between gap-2.5 cursor-pointer ${
                selectedTemplateId === GLOBAL_ROTA_KEY
                  ? 'bg-purple-50/90 dark:bg-purple-950/60 border-purple-300 dark:border-purple-700 text-purple-950 dark:text-purple-100 shadow-xs'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-purple-300'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-6 h-6 rounded-md bg-purple-600 text-white flex items-center justify-center shrink-0">
                  <Sparkles className="w-3.5 h-3.5" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-extrabold truncate">
                    🌐 Genel Varsayılan Rota
                  </div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                    Tüm belgelerin ortak slot atamaları
                  </div>
                </div>
              </div>
              {selectedTemplateId === GLOBAL_ROTA_KEY && (
                <Check className="w-4 h-4 text-purple-600 shrink-0" />
              )}
            </button>

            <div className="h-px bg-slate-100 dark:bg-slate-800 my-1" />

            {filteredTemplates.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-400">
                Aramayla eşleşen şablon bulunamadı.
              </div>
            ) : (
              filteredTemplates.map((tpl) => {
                const isSelected = tpl.id === selectedTemplateId
                const directConf = getDirectRotaConfig(tpl.id, effectiveDosyaId)
                const tplDef = getTemplateRouteDefinition(tpl.id)
                const hasListSlot = tplDef.slots.some((s) => s.kind === 'person-list')

                return (
                  <button
                    key={tpl.id}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => {
                      onSelectTemplate(tpl.id)
                      setIsOpen(false)
                    }}
                    className={`w-full p-2 rounded-xl border text-left transition-all flex items-center justify-between gap-2 cursor-pointer ${
                      isSelected
                        ? 'bg-blue-50/90 dark:bg-blue-950/60 border-blue-300 dark:border-blue-800 text-blue-950 dark:text-blue-100 shadow-2xs'
                        : 'bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <FileText
                        className={`w-3.5 h-3.5 shrink-0 ${
                          isSelected ? 'text-blue-600' : 'text-slate-400'
                        }`}
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-bold truncate">{tpl.title}</div>
                        <div className="text-[10px] text-slate-400 truncate">
                          {tpl.categoryLabel} &bull; {tplDef.slots.length} Slot
                          {hasListSlot ? ' (Komisyon)' : ''}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {directConf ? (
                        <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-purple-100 text-purple-700 dark:bg-purple-950/80 dark:text-purple-300">
                          Özel
                        </span>
                      ) : (
                        <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-400">
                          Genel
                        </span>
                      )}
                      {isSelected && (
                        <Check className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                      )}
                    </div>
                  </button>
                )
              })
            )}
          </div>
        </div>
      )}
    </div>
  )
}
