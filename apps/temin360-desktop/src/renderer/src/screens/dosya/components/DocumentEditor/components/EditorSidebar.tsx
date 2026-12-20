import React, { useMemo, useState } from 'react'
import {
  ArrowRight,
  Check,
  ChevronLeft,
  Compass,
  Edit3,
  FileText,
  GitFork,
  Layers,
  Maximize2,
  RotateCcw,
  ShieldCheck,
  Sliders,
  Sparkles,
  Users
} from 'lucide-react'
import {
  type AlimTuru,
  type IhtiyacListesiType,
  type TemplateCapabilities,
  detectAlimTuru
} from '@temin360/document-templates'
import type { TemplateOptionItem } from '../../DocumentPreviewModalV3/templateResolver'
import { DocumentPreviewRotaSection } from '../../DocumentPreviewModalV3/components/DocumentPreviewRotaSection'
import { DocumentPreviewFormBuilder } from '../../DocumentPreviewModalV3/components/DocumentPreviewFormBuilder'
import {
  DOCUMENT_STAGES,
  type DocumentStageInfo,
  IHTIYAC_RAPORU_STAGE,
  filterTemplatesByStage
} from '../../DocumentPreviewModalV3/stages'
import { useSettingsStore } from '../../../../../store/settingsStore'
import type { DocumentEditorState, EditorPageMargins } from '../types/editor.types'
import { isIhtiyacListesiHbsSupported } from '../utils/hbsTemplateSupport'
import {
  EDITOR_MARGIN_PRESETS,
  MAX_MARGIN_MM,
  MIN_MARGIN_MM,
  detectMarginPreset,
  formatMarginsBadge
} from '../utils/pageMargins'

export type EditorSidebarTab = 'belgeler' | 'alanlar' | 'rota' | 'duzen'

interface EditorSidebarProps {
  editor: DocumentEditorState
  sidebarOpen: boolean
  setSidebarOpen: (open: boolean) => void
  sidebarPercent: number
  setSidebarPercent: (pct: number) => void
  selectedDocId?: string
  supportsOlur?: boolean
  supportsLogos?: boolean
  templateCapabilities?: Partial<TemplateCapabilities>
  onSelectTemplate?: (id: string) => void
  templateOptions?: TemplateOptionItem[]
  isEditingMode: boolean
  setIsEditingMode: (editing: boolean) => void
  orientation: 'portrait' | 'landscape'
  setOrientation: (orientation: 'portrait' | 'landscape') => void
  formData: Partial<IhtiyacListesiType>
  setFormData: React.Dispatch<React.SetStateAction<Partial<IhtiyacListesiType>>>
  localShowLogoLeft: boolean
  setLocalShowLogoLeft: (show: boolean) => void
  localShowLogoRight: boolean
  setLocalShowLogoRight: (show: boolean) => void
  stageInfo?: DocumentStageInfo
  disableDocumentGuidance?: boolean
  sourceKind?: string
  nextTemplate?: TemplateOptionItem
  personelListesi?: unknown[]
  birimListesi?: unknown[]
}

const MARGIN_SIDES: readonly { key: keyof EditorPageMargins; label: string }[] = [
  { key: 'top', label: 'Üst' },
  { key: 'right', label: 'Sağ' },
  { key: 'bottom', label: 'Alt' },
  { key: 'left', label: 'Sol' }
]

const SIDEBAR_WIDTH_PRESETS = [25, 33, 40, 50] as const

export function EditorSidebar({
  editor,
  sidebarOpen,
  setSidebarOpen,
  sidebarPercent,
  setSidebarPercent,
  selectedDocId,
  supportsOlur,
  supportsLogos = true,
  templateCapabilities,
  onSelectTemplate,
  templateOptions = [],
  isEditingMode,
  setIsEditingMode,
  orientation,
  setOrientation,
  formData,
  setFormData,
  localShowLogoLeft,
  setLocalShowLogoLeft,
  localShowLogoRight,
  setLocalShowLogoRight,
  stageInfo,
  disableDocumentGuidance = true,
  sourceKind,
  nextTemplate,
  personelListesi = [],
  birimListesi = []
}: EditorSidebarProps): React.JSX.Element {
  const { page, pageActions, document: editorDocument } = editor
  const activeMarginPreset = detectMarginPreset(page.margins)

  const [activeSidebarTab, setActiveSidebarTab] = useState<EditorSidebarTab>('belgeler')
  const [selectedStageId, setSelectedStageId] = useState<number>(() => stageInfo?.id ?? 1)
  const [prevStageInfoId, setPrevStageInfoId] = useState<number | undefined>(stageInfo?.id)
  const [onlyCompatibleAlimTuru, setOnlyCompatibleAlimTuru] = useState(true)

  if (stageInfo?.id !== prevStageInfoId) {
    setPrevStageInfoId(stageInfo?.id)
    setSelectedStageId(stageInfo?.id ?? 1)
  }

  const activeAlimTuru: AlimTuru = useMemo(() => detectAlimTuru(formData), [formData])

  const stagesList = useMemo(() => {
    if (sourceKind === 'ihtiyacRaporu') {
      return [IHTIYAC_RAPORU_STAGE]
    }
    return DOCUMENT_STAGES
  }, [sourceKind])

  const currentStageTemplates = useMemo(() => {
    let list = templateOptions
    if (selectedStageId !== 0) {
      list = filterTemplatesByStage(selectedStageId, templateOptions)
    }

    if (!onlyCompatibleAlimTuru) return list

    return list.filter((tpl) => {
      if (!tpl.alimTurleri || tpl.alimTurleri.length === 0) return true
      return tpl.alimTurleri.includes(activeAlimTuru)
    })
  }, [selectedStageId, templateOptions, activeAlimTuru, onlyCompatibleAlimTuru])

  const handleZoomChange = (event: React.ChangeEvent<HTMLInputElement>): void => {
    pageActions.setZoom(Number(event.target.value))
  }

  const rawForm = formData as Record<string, unknown>
  const isKurumIci = rawForm.kurumIci !== false
  const isAppointment =
    Boolean(selectedDocId?.includes('gorevlendirme')) ||
    Boolean(selectedDocId?.includes('komisyon'))
  const rotaList = Array.isArray(rawForm.rota) ? rawForm.rota : []

  return (
    <aside
      style={
        sidebarOpen
          ? {
              width: `${sidebarPercent}%`,
              minWidth: 320,
              maxWidth: '65%'
            }
          : { width: 0 }
      }
      className={`bg-slate-50 dark:bg-slate-900/50 flex flex-col shrink-0 h-full overflow-hidden transition-[width] duration-150 ease-out ${
        sidebarOpen
          ? 'border-r border-slate-200 dark:border-slate-800 opacity-100'
          : 'border-0 opacity-0 pointer-events-none hidden'
      }`}
    >
      {/* Sidebar Header & Tab Switcher */}
      <div className="flex flex-col border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 shrink-0 select-none">
        <div className="flex items-center justify-between p-2 sm:p-2.5 border-b border-slate-100 dark:border-slate-800/60 gap-1.5 min-w-0">
          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 flex-1">
            <Layers className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
            <span
              className="text-xs font-bold text-slate-800 dark:text-slate-100 uppercase tracking-wide truncate"
              title="Belge & Süreç Paneli"
            >
              {sidebarPercent <= 25 ? 'Belge & Süreç' : 'Belge & Süreç Paneli'}
            </span>

            <div
              className="hidden sm:flex items-center bg-blue-50/80 dark:bg-slate-900 rounded-lg p-0.5 border border-blue-100/80 dark:border-slate-700/80 gap-0.5 shrink-0"
              title="Panel Genişliği"
            >
              {SIDEBAR_WIDTH_PRESETS.map((pct) => (
                <button
                  key={pct}
                  type="button"
                  onClick={() => setSidebarPercent(pct)}
                  className={`px-1.5 py-0.5 text-[9px] font-bold rounded-md transition-all cursor-pointer ${
                    sidebarPercent === pct
                      ? 'bg-blue-600 text-white shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                  }`}
                  title={`Paneli %${pct} genişliğe ayarla`}
                >
                  %{pct}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setIsEditingMode(!isEditingMode)}
              className={`px-2 py-1 rounded-lg text-xs font-bold transition-all flex items-center gap-1 cursor-pointer border shrink-0 ${
                isEditingMode
                  ? 'bg-amber-500 hover:bg-amber-600 text-white border-amber-600 shadow-2xs ring-1 ring-amber-400/40'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
              title={
                isEditingMode ? 'Düzenleme modu açık (Tıklayarak kapatın)' : 'Düzenleme modunu açın'
              }
            >
              <Edit3
                className={`w-3.5 h-3.5 ${
                  isEditingMode ? 'text-white' : 'text-amber-600 dark:text-amber-400'
                }`}
              />
              <span className="text-[11px]">
                {isEditingMode ? (sidebarPercent <= 25 ? 'Açık' : 'Düzenleme Açık') : 'Düzenle'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              className="p-1 sm:p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg transition-colors cursor-pointer shrink-0"
              title="Paneli Gizle / Daralt"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 4 Ana Sekme: Belgeler | Alanlar | Rota | Düzen */}
        <div className="grid grid-cols-4 p-1 gap-1 bg-slate-100/80 dark:bg-slate-900 border-b border-slate-200/60 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setActiveSidebarTab('belgeler')}
            className={`px-1.5 py-1.5 rounded-lg text-[11px] font-bold transition-all flex items-center justify-center gap-1 cursor-pointer ${
              activeSidebarTab === 'belgeler'
                ? 'bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-2xs font-extrabold ring-1 ring-blue-500/20'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-200/50 dark:hover:bg-slate-800/50'
            }`}
            title="Aşama Evrakları ve HBS Şablonları"
          >
            <Compass className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Belgeler</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSidebarTab('alanlar')}
            className={`px-1.5 py-1.5 rounded-lg text-[11px] font-bold transition-all flex items-center justify-center gap-1 cursor-pointer ${
              activeSidebarTab === 'alanlar'
                ? 'bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-2xs font-extrabold ring-1 ring-blue-500/20'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-200/50 dark:hover:bg-slate-800/50'
            }`}
            title="Form Verileri, Bütçe ve Açıklamalar"
          >
            <FileText className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Alanlar</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSidebarTab('rota')}
            className={`px-1.5 py-1.5 rounded-lg text-[11px] font-bold transition-all flex items-center justify-center gap-1 cursor-pointer ${
              activeSidebarTab === 'rota'
                ? 'bg-white dark:bg-slate-800 text-purple-600 dark:text-purple-400 shadow-2xs font-extrabold ring-1 ring-purple-500/20'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-200/50 dark:hover:bg-slate-800/50'
            }`}
            title="İmza Rotası, Yetkililer ve Kurum Birimi"
          >
            <Users className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Rota</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSidebarTab('duzen')}
            className={`px-1.5 py-1.5 rounded-lg text-[11px] font-bold transition-all flex items-center justify-center gap-1 cursor-pointer ${
              activeSidebarTab === 'duzen'
                ? 'bg-white dark:bg-slate-800 text-emerald-600 dark:text-emerald-400 shadow-2xs font-extrabold ring-1 ring-emerald-500/20'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-200/50 dark:hover:bg-slate-800/50'
            }`}
            title="Sayfa Kenar Boşlukları, Yönü, Yakınlaştırma ve Logolar"
          >
            <Sliders className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Düzen</span>
          </button>
        </div>
      </div>

      {/* 1. SEKME: BELGELER (AŞAMA EVRAKLARI & HBS DURUMU) */}
      {activeSidebarTab === 'belgeler' && (
        <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
          <div className="shrink-0 p-2.5 bg-white dark:bg-slate-950 border-b border-slate-200/80 dark:border-slate-800 space-y-2">
            {!disableDocumentGuidance ? (
              <div className="px-2.5 py-1.5 bg-blue-50/80 dark:bg-blue-950/40 border border-blue-200/80 dark:border-blue-800/60 rounded-lg flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <Compass className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                  <span className="text-[11px] font-bold text-blue-900 dark:text-blue-200 truncate">
                    Kılavuzlu Sıra
                  </span>
                </div>
                {nextTemplate && onSelectTemplate && (
                  <button
                    type="button"
                    onClick={() => onSelectTemplate(nextTemplate.id)}
                    className="px-2 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded-md text-[10px] font-bold transition-all flex items-center gap-1 shrink-0 cursor-pointer"
                  >
                    <span>Sıradaki</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                )}
              </div>
            ) : (
              <div className="px-2.5 py-1 bg-slate-100/80 dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 rounded-lg flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <Sparkles className="w-3 h-3 text-slate-500 shrink-0" />
                  <span className="text-[11px] font-bold text-slate-700 dark:text-slate-300">
                    V4 HBS Şablon Seçimi
                  </span>
                </div>
                <span className="text-[10px] font-semibold text-slate-400">
                  {templateOptions.length} Şablon
                </span>
              </div>
            )}

            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  Satın Alma Aşaması
                </span>
                {stagesList.length > 1 && (
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedStageId(selectedStageId === 0 ? (stageInfo?.id ?? 1) : 0)
                    }
                    className={`text-[10px] font-bold px-1.5 py-0.5 rounded cursor-pointer transition-colors ${
                      selectedStageId === 0
                        ? 'bg-blue-600 text-white'
                        : 'text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40'
                    }`}
                  >
                    {selectedStageId === 0 ? '✓ Tüm Aşamalar' : 'Tümünü Gör'}
                  </button>
                )}
              </div>
              <div className="grid grid-cols-2 gap-1">
                {stagesList.map((stg) => {
                  const isSelected = stg.id === selectedStageId
                  return (
                    <button
                      key={stg.id}
                      type="button"
                      onClick={() => setSelectedStageId(stg.id)}
                      className={`px-2 py-1 rounded-lg text-[11px] font-bold transition-all flex items-center gap-1.5 cursor-pointer border text-left ${
                        isSelected
                          ? `${stg.badgeBg} ${stg.badgeText} shadow-2xs font-extrabold ring-1 ring-blue-500/30`
                          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-current shrink-0" />
                      <span className="truncate">{stg.shortName}</span>
                    </button>
                  )
                })}
              </div>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-2.5 space-y-1.5 custom-scrollbar min-h-0">
            <div className="flex items-center justify-between px-0.5 pb-1">
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  Aşama Evrakları ({currentStageTemplates.length})
                </span>
                <span
                  className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase ${
                    activeAlimTuru === 'yapim'
                      ? 'bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-700'
                      : activeAlimTuru === 'hizmet'
                        ? 'bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700'
                        : activeAlimTuru === 'danismanlik'
                          ? 'bg-purple-100 dark:bg-purple-950/80 text-purple-800 dark:text-purple-300 border border-purple-300 dark:border-purple-700'
                          : 'bg-blue-100 dark:bg-blue-950/80 text-blue-800 dark:text-blue-300 border border-blue-300 dark:border-blue-700'
                  }`}
                  title={`Aktif dosya alım türü: ${activeAlimTuru.toUpperCase()}`}
                >
                  {activeAlimTuru === 'yapim'
                    ? 'Yapım'
                    : activeAlimTuru === 'hizmet'
                      ? 'Hizmet'
                      : activeAlimTuru === 'danismanlik'
                        ? 'Danışmanlık'
                        : 'Mal'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setOnlyCompatibleAlimTuru((prev) => !prev)}
                className={`text-[9px] font-bold px-1.5 py-0.5 rounded transition-colors cursor-pointer ${
                  onlyCompatibleAlimTuru
                    ? 'text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/50 hover:bg-blue-100'
                    : 'text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {onlyCompatibleAlimTuru ? 'Filtreli' : 'Tümü'}
              </button>
            </div>

            {currentStageTemplates.length === 0 ? (
              <div className="p-4 text-center text-xs text-slate-400 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800">
                Bu aşamada ve alım türünde ({activeAlimTuru.toUpperCase()}) şablon bulunamadı.
              </div>
            ) : (
              currentStageTemplates.map((tpl) => {
                const isActive = tpl.id === selectedDocId
                const hbsReady = isIhtiyacListesiHbsSupported(tpl.id)
                return (
                  <div
                    key={tpl.id}
                    onClick={() => onSelectTemplate?.(tpl.id)}
                    className={`p-2.5 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-2 ${
                      isActive
                        ? 'bg-blue-50/90 dark:bg-blue-950/60 border-blue-400 dark:border-blue-600 shadow-2xs ring-1 ring-blue-400/40'
                        : 'bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 mb-0.5">
                        <span
                          className={`text-xs font-bold truncate ${
                            isActive
                              ? 'text-blue-900 dark:text-blue-200 font-extrabold'
                              : 'text-slate-800 dark:text-slate-200'
                          }`}
                        >
                          {tpl.title}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 flex-wrap text-[10px] text-slate-400">
                        <span className="truncate">{tpl.categoryLabel}</span>
                        <span
                          className={`px-1.5 py-0.5 rounded text-[9px] font-bold shrink-0 ${
                            hbsReady
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                              : 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300'
                          }`}
                        >
                          {hbsReady ? 'HBS Hazır' : 'HBS Bekliyor'}
                        </span>
                        {tpl.capabilities?.requiresCommission && (
                          <span className="px-1 py-0.5 bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 rounded text-[9px] font-semibold shrink-0">
                            Komisyon
                          </span>
                        )}
                      </div>
                    </div>
                    {isActive && (
                      <Check className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                    )}
                  </div>
                )
              })
            )}
          </div>

          <div className="shrink-0 px-2.5 py-2 bg-white dark:bg-slate-950 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
            <div className="min-w-0 flex-1 text-[10px] leading-tight">
              {!isAppointment && (
                <div className="flex items-center gap-1 font-bold text-slate-700 dark:text-slate-200 truncate">
                  <GitFork className="w-3 h-3 text-purple-600 shrink-0" />
                  <span className="truncate">
                    {formData.hazirlayanPersonelAdi || 'Hazırlayan Seçilmedi'}
                  </span>
                </div>
              )}
              <div
                className={`truncate ${
                  isAppointment
                    ? 'font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1'
                    : 'text-slate-400'
                }`}
              >
                {isAppointment && <Users className="w-3 h-3 text-blue-600 shrink-0" />}
                <span>
                  Onay: {formData.onaylayanPersonelAdi || formData.baskanAdi || 'Seçilmedi'}
                  {rotaList.length > 0 ? ` • ${rotaList.length} Adım` : ''}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setActiveSidebarTab('rota')}
              className="px-2 py-1 bg-purple-50 hover:bg-purple-100 dark:bg-purple-950/50 border border-purple-200 dark:border-purple-800/60 text-purple-700 dark:text-purple-300 rounded-lg text-[10px] font-bold transition-colors flex items-center gap-1 shrink-0 cursor-pointer"
            >
              <Users className="w-3 h-3" />
              <span>Rota &amp; Ayar</span>
            </button>
          </div>
        </div>
      )}

      {/* 2. SEKME: ALANLAR (FORM BUILDER & CANLI VERİ KÖPRÜSÜ) */}
      {activeSidebarTab === 'alanlar' && (
        <div className="flex-1 overflow-y-auto p-3 sm:p-4 custom-scrollbar min-h-0">
          <DocumentPreviewFormBuilder
            formData={formData}
            setFormData={setFormData}
            selectedDocId={selectedDocId}
          />
        </div>
      )}

      {/* 3. SEKME: ROTA & İMZA */}
      {activeSidebarTab === 'rota' && (
        <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-4 custom-scrollbar min-h-0">
          <div className="p-3 bg-purple-50/60 dark:bg-purple-950/30 border border-purple-200/60 dark:border-purple-800/40 rounded-xl text-xs text-purple-900 dark:text-purple-300 leading-relaxed">
            <strong>Rota &amp; Yetkili Yönetimi:</strong> Harcama birimini, kurum antetini, onay
            makamını ve komisyon üyelerini bu alandan tekil veya şablon varsayılanı olarak
            ayarlayabilirsiniz.
          </div>

          <div id="sidebar-ayarlar-rota">
            <DocumentPreviewRotaSection
              formData={formData}
              setFormData={setFormData}
              personelListesi={
                personelListesi as Array<{
                  id?: number | string
                  ad_soyad?: string
                  unvan?: string
                  birim?: string
                  birim_id?: number | string | null
                  aktif_mi?: number | boolean | null
                }>
              }
              birimListesi={birimListesi as Array<{ id?: number | string; ad?: string }>}
              supportsOlur={supportsOlur}
              supportsAntet={templateCapabilities?.supportsAntet}
              templateCapabilities={templateCapabilities}
              templateId={selectedDocId}
              dosyaId={typeof rawForm.dosyaId === 'number' ? rawForm.dosyaId : undefined}
            />
          </div>
        </div>
      )}

      {/* 4. SEKME: DÜZEN (KENAR BOŞLUKLARI, YÖN, YAKINLAŞTIRMA, LOGO, ALT BİLGİ) */}
      {activeSidebarTab === 'duzen' && (
        <div className="flex-1 overflow-y-auto p-3 space-y-3 custom-scrollbar min-h-0">
          {/* Kenar Boşlukları (Resmî / HBS) */}
          <section className="space-y-2 rounded-xl border border-slate-200 bg-white p-2.5 shadow-2xs dark:border-slate-800 dark:bg-slate-950">
            <div className="flex items-center justify-between gap-1">
              <div className="flex items-center gap-1.5">
                <Maximize2 className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                <h3 className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Kenar Boşlukları
                </h3>
              </div>
              <div className="flex items-center gap-1">
                <span className="rounded-md bg-blue-50 px-1.5 py-0.5 font-mono text-[10px] font-bold text-blue-600 dark:bg-blue-950/60 dark:text-blue-400">
                  {formatMarginsBadge(page.margins)}
                </span>
                {activeMarginPreset !== 'resmi' && (
                  <button
                    type="button"
                    onClick={() => pageActions.applyMarginPreset('resmi')}
                    className="inline-flex items-center rounded-md bg-slate-100 p-1 text-slate-600 transition-colors hover:bg-blue-50 hover:text-blue-600 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-blue-950/60 dark:hover:text-blue-400"
                    title="Resmî standarda (15 mm) sıfırla"
                    aria-label="Kenar boşluklarını Resmî standarda sıfırla"
                  >
                    <RotateCcw className="h-3 w-3" />
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              {EDITOR_MARGIN_PRESETS.map((preset) => {
                const isActive = activeMarginPreset === preset.id
                return (
                  <button
                    key={preset.id}
                    type="button"
                    title={preset.description}
                    onClick={() => pageActions.applyMarginPreset(preset.id)}
                    className={`rounded-lg border px-2 py-1.5 text-left text-[10px] font-bold transition-colors cursor-pointer ${
                      isActive
                        ? 'border-blue-500 bg-blue-50 text-blue-700 dark:border-blue-500/70 dark:bg-blue-950/60 dark:text-blue-300'
                        : 'border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-300 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                    }`}
                  >
                    {preset.label}
                  </button>
                )
              })}
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              {MARGIN_SIDES.map(({ key, label }) => (
                <label
                  key={key}
                  className="flex items-center justify-between gap-1.5 rounded-lg bg-slate-50 px-2 py-1 text-[11px] dark:bg-slate-900"
                >
                  <span className="font-medium text-slate-500 dark:text-slate-400">{label}</span>
                  <div className="flex items-center gap-1">
                    <input
                      type="number"
                      min={MIN_MARGIN_MM}
                      max={MAX_MARGIN_MM}
                      value={page.margins[key]}
                      onChange={(event) =>
                        pageActions.setMarginSide(key, Number(event.target.value))
                      }
                      className="h-6 w-12 rounded-md border border-slate-200 bg-white px-1 text-center font-mono text-[11px] font-bold text-slate-800 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                      aria-label={`${label} kenar boşluğu (mm)`}
                    />
                    <span className="text-[10px] text-slate-400">mm</span>
                  </div>
                </label>
              ))}
            </div>

            <p className="text-[10px] leading-snug text-slate-400 dark:text-slate-500">
              Resmî Yazışma Yönetmeliği m.8 standart kenar boşluğu 15 mm (1,5 cm).
            </p>
          </section>

          {/* Sayfa Yönü */}
          <div className="p-2.5 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl space-y-2">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 block">
              Sayfa Yönü (Düzen)
            </span>
            <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 dark:bg-slate-900 rounded-lg">
              <button
                type="button"
                onClick={() => setOrientation('portrait')}
                className={`px-2.5 py-1.5 rounded-md text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                  orientation === 'portrait'
                    ? 'bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-2xs font-extrabold'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                }`}
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Dikey</span>
              </button>
              <button
                type="button"
                onClick={() => setOrientation('landscape')}
                className={`px-2.5 py-1.5 rounded-md text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                  orientation === 'landscape'
                    ? 'bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-2xs font-extrabold'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                }`}
              >
                <FileText className="w-3.5 h-3.5 rotate-90" />
                <span>Yatay</span>
              </button>
            </div>
          </div>

          {/* Yakınlaştırma */}
          <section className="space-y-2 rounded-xl border border-slate-200 bg-white p-2.5 shadow-2xs dark:border-slate-800 dark:bg-slate-950">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <Sliders className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                <h3 className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Yakınlaştırma
                </h3>
              </div>
              <span className="rounded-md bg-blue-50 px-1.5 py-0.5 font-mono text-[10px] font-bold text-blue-600 dark:bg-blue-950/60 dark:text-blue-400">
                {page.zoom}%
              </span>
            </div>

            <div className="rounded-lg bg-slate-50 p-2.5 dark:bg-slate-900">
              <input
                type="range"
                min={50}
                max={200}
                step={10}
                value={page.zoom}
                onChange={handleZoomChange}
                className="h-1 w-full cursor-pointer rounded-lg bg-slate-200 accent-blue-600 dark:bg-slate-800"
                aria-label="Belge yakınlaştırma"
              />
              <div className="mt-2 flex items-center justify-between text-[10px] text-slate-400">
                <span>50%</span>
                <button
                  type="button"
                  onClick={() => pageActions.setZoom(100)}
                  className="inline-flex items-center gap-1 rounded-md bg-blue-50 px-1.5 py-0.5 font-bold text-blue-600 transition-colors hover:bg-blue-100 dark:bg-blue-950/60 dark:text-blue-400 dark:hover:bg-blue-950"
                >
                  <RotateCcw className="h-3 w-3" />
                  Varsayılan
                </button>
                <span>200%</span>
              </div>
            </div>
          </section>

          {/* OLUR Bloğu Toggle */}
          {(supportsOlur || typeof rawForm.olurYazisi === 'boolean') && (
            <label className="flex items-center justify-between p-2.5 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl cursor-pointer hover:border-slate-300 transition-colors">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                OLUR Bloğunu Göster
              </span>
              <input
                type="checkbox"
                checked={formData.olurYazisi !== false}
                onChange={(e) =>
                  setFormData((prev) => ({
                    ...prev,
                    olurYazisi: e.target.checked
                  }))
                }
                className="w-4 h-4 text-blue-600 rounded cursor-pointer"
              />
            </label>
          )}

          {/* Sol / Sağ Amblem Toggles */}
          {supportsLogos && (
            <>
              <label className="flex items-center justify-between p-2.5 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl cursor-pointer hover:border-slate-300 transition-colors">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Sol Amblem / Logo
                </span>
                <input
                  type="checkbox"
                  checked={localShowLogoLeft}
                  onChange={(e) => {
                    const checked = e.target.checked
                    setLocalShowLogoLeft(checked)
                    if (checked) {
                      const store = useSettingsStore.getState()
                      const fallback = store.logoLeft || store.institutionLogo || null
                      if (fallback && !String(formData.solLogo || '').trim()) {
                        setFormData((prev) => ({ ...prev, solLogo: fallback }))
                      }
                    }
                  }}
                  className="w-4 h-4 text-blue-600 rounded cursor-pointer"
                />
              </label>

              <label className="flex items-center justify-between p-2.5 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl cursor-pointer hover:border-slate-300 transition-colors">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Sağ Amblem / Logo
                </span>
                <input
                  type="checkbox"
                  checked={localShowLogoRight}
                  onChange={(e) => {
                    const checked = e.target.checked
                    setLocalShowLogoRight(checked)
                    if (checked) {
                      const store = useSettingsStore.getState()
                      const fallback = store.logoRight || null
                      if (fallback && !String(formData.sagLogo || '').trim()) {
                        setFormData((prev) => ({ ...prev, sagLogo: fallback }))
                      }
                    }
                  }}
                  className="w-4 h-4 text-blue-600 rounded cursor-pointer"
                />
              </label>
            </>
          )}

          {/* Kurum İçi / Kurum Dışı */}
          <div className="p-2.5 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 block">
                Yazışma Kapsamı &amp; Alt Bilgi
              </span>
              <span
                className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                  isKurumIci
                    ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                    : 'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300'
                }`}
              >
                {isKurumIci ? 'Kurum İçi' : 'Kurum Dışı'}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 dark:bg-slate-900 rounded-lg">
              <button
                type="button"
                onClick={() =>
                  setFormData((prev) => ({
                    ...prev,
                    kurumIci: true,
                    _kurumIciManualOverride: true
                  }))
                }
                className={`px-2 py-1.5 rounded-md text-xs font-bold transition-all cursor-pointer ${
                  isKurumIci
                    ? 'bg-white dark:bg-slate-800 text-amber-600 dark:text-amber-400 shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                }`}
              >
                Kurum İçi
              </button>
              <button
                type="button"
                onClick={() =>
                  setFormData((prev) => ({
                    ...prev,
                    kurumIci: false,
                    _kurumIciManualOverride: true
                  }))
                }
                className={`px-2 py-1.5 rounded-md text-xs font-bold transition-all cursor-pointer ${
                  !isKurumIci
                    ? 'bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                }`}
              >
                Kurum Dışı
              </button>
            </div>
          </div>

          {/* Belge Durumu */}
          <section className="space-y-2 rounded-xl border border-slate-200 bg-white p-2.5 shadow-2xs dark:border-slate-800 dark:bg-slate-950">
            <div className="flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
              <h3 className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Belge Durumu
              </h3>
            </div>
            <div
              className={`flex items-center gap-2 rounded-lg px-2.5 py-2 text-[11px] font-semibold leading-tight ${
                editorDocument.readOnly
                  ? 'bg-amber-50 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300'
                  : 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                  editorDocument.readOnly ? 'bg-amber-500' : 'bg-emerald-500'
                }`}
              />
              <span>
                {editorDocument.readOnly
                  ? 'Bu belge salt okunur modda açık.'
                  : 'Belge düzenlemeye açık.'}
              </span>
            </div>
          </section>
        </div>
      )}
    </aside>
  )
}

export default EditorSidebar
