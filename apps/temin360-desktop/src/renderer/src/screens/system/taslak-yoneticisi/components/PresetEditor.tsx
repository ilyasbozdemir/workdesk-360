import React, { useState } from 'react'
import { SlidersHorizontal, Star } from 'lucide-react'
import {
  getStatusBadgeLightClass,
  normalizeForMatch,
  parseStatusAndName,
  STAGES
} from '../../utils/statusUtils'
import { Sablon } from '../../../sablonlar/sablonlar.hooks'
import type { PackageDocumentItemConfig } from '../../../../services/print/DocumentPackageService'

interface PresetEditorProps {
  presetName: string
  activeStage: string
  setActiveStage: (stage: string) => void
  groupedSablonlar: Record<string, Sablon[]>
  starredList: string[]
  routeMap: Record<string, string>
  toggleStar: (name: string) => void
  onAddAllStageDocs: () => void
  onRemoveAllStageDocs: () => void
  onCloseEdit: () => void
  quickStarredList?: string[]
  onToggleQuickStar?: (name: string) => void
  packageConfigs?: Record<string, PackageDocumentItemConfig>
  onUpdatePackageConfig?: (templateCode: string, patch: Partial<PackageDocumentItemConfig>) => void
}

export const PresetEditor: React.FC<PresetEditorProps> = ({
  presetName,
  activeStage,
  setActiveStage,
  groupedSablonlar,
  starredList,
  routeMap,
  toggleStar,
  onAddAllStageDocs,
  onRemoveAllStageDocs,
  onCloseEdit,
  quickStarredList,
  onToggleQuickStar,
  packageConfigs,
  onUpdatePackageConfig
}) => {
  const [expandedDocCode, setExpandedDocCode] = useState<string | null>(null)
  const effectiveQuickList = quickStarredList ?? starredList
  const handleQuickStarToggle = onToggleQuickStar ?? toggleStar
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
        <div>
          <h2 className="text-lg font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
            ✍️ Belge Seçimi: {presetName}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Aşağıdaki aşamalardan pakete eklenecek belgeleri seçin. Checkbox&apos;ları işaretlemek
            belgenin anında eklenmesini/çıkarılmasını sağlar.
          </p>
        </div>
        <button
          onClick={onCloseEdit}
          className="px-4 py-1.5 rounded-lg text-xs font-bold transition-all bg-emerald-600 hover:bg-emerald-700 text-white flex items-center gap-1.5 shadow-xs cursor-pointer"
        >
          ✓ Tamamlandı
        </button>
      </div>

      {/* Aşama Seçici (Tabs) */}
      <div className="flex flex-wrap gap-2 pb-4">
        {STAGES.map((stage) => {
          const isActive = activeStage === stage.key
          const count = (groupedSablonlar[stage.key] || []).length
          return (
            <button
              key={stage.key}
              onClick={() => setActiveStage(stage.key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                isActive
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'bg-slate-50 dark:bg-slate-950 hover:bg-slate-100 dark:hover:bg-slate-850 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-800'
              }`}
            >
              {stage.label} ({count})
            </button>
          )
        })}
      </div>

      {/* Belge Listesi */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-700 dark:text-slate-300 flex items-center gap-2">
            📋 {activeStage} ({(groupedSablonlar[activeStage] || []).length} belge)
          </h3>
        </div>

        <div className="space-y-2">
          {(groupedSablonlar[activeStage] || []).map((sablon) => {
            const { status, cleanName } = parseStatusAndName(sablon.ad, sablon.aciklama)
            const isStarred = starredList.some(
              (d) => d === sablon.dosya_adi || normalizeForMatch(d) === normalizeForMatch(cleanName)
            )
            const isQuickStarred = effectiveQuickList.some(
              (d) => d === sablon.dosya_adi || normalizeForMatch(d) === normalizeForMatch(cleanName)
            )
            const docCfg = packageConfigs?.[sablon.dosya_adi]
            const isExpanded = expandedDocCode === sablon.dosya_adi
            return (
              <div
                key={sablon.id}
                className={`rounded-xl border transition-all ${
                  isStarred
                    ? 'bg-blue-50/30 dark:bg-blue-950/10 border-blue-300 dark:border-blue-800'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-855'
                }`}
              >
                <div className="flex items-center justify-between p-3">
                  <div className="flex items-center gap-3 min-w-0 flex-1 pr-2">
                    <input
                      type="checkbox"
                      checked={isStarred}
                      onChange={() => toggleStar(sablon.dosya_adi)}
                      title="Pakete Dahil Et"
                      className="w-4 h-4 text-blue-600 bg-slate-100 border-slate-300 rounded focus:ring-blue-500 dark:focus:ring-blue-600 dark:ring-offset-slate-800 dark:bg-slate-700 dark:border-slate-600 focus:ring-2 cursor-pointer"
                    />

                    <div className="flex items-center gap-2 truncate text-xs font-medium text-slate-600 dark:text-slate-300 cursor-default select-none">
                      <span className="truncate">{cleanName}</span>
                      {status && (
                        <span
                          className={`px-1.5 py-0.5 rounded text-[8px]  text-slate-600 dark:text-slate-400 font-extrabold uppercase tracking-wide shrink-0 ${getStatusBadgeLightClass(
                            status
                          )}`}
                        >
                          {status}
                        </span>
                      )}
                      {isStarred && docCfg && (
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 shrink-0">
                          {docCfg.docQuantityMode === 'per_firm'
                            ? 'Firma başı'
                            : `${docCfg.docQuantity} adet`}{' '}
                          · {docCfg.printCopies} nüsha
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0 ml-2">
                    {onUpdatePackageConfig && isStarred && (
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedDocCode(isExpanded ? null : sablon.dosya_adi)
                        }
                        className="p-1 hover:bg-slate-100 dark:hover:bg-slate-800 rounded shrink-0 cursor-pointer text-slate-500 hover:text-blue-600"
                        title="Adet, Nüsha, Alıcı & Çıktı Profili Ayarları"
                      >
                        <SlidersHorizontal className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault()
                        handleQuickStarToggle(sablon.dosya_adi)
                      }}
                      className="p-1 hover:bg-slate-100 dark:hover:bg-slate-800 rounded shrink-0 cursor-pointer"
                      title={
                        isQuickStarred
                          ? 'Hızlı Erişimden Kaldır'
                          : 'Hızlı Erişime Ekle (Yıldızla)'
                      }
                    >
                      <Star
                        className={`w-3.5 h-3.5 ${
                          isQuickStarred
                            ? 'fill-amber-500 text-amber-500'
                            : 'text-slate-400 hover:text-amber-500'
                        }`}
                      />
                    </button>
                  </div>
                </div>

                {onUpdatePackageConfig && isStarred && isExpanded && (
                  <div className="px-3 pb-3 pt-2 border-t border-slate-200/70 dark:border-slate-800 grid grid-cols-2 sm:grid-cols-5 gap-2 text-[11px]">
                    <div>
                      <label className="block text-slate-500 mb-0.5">Üretim Adedi</label>
                      <select
                        value={docCfg?.docQuantityMode || 'single'}
                        onChange={(e) =>
                          onUpdatePackageConfig(sablon.dosya_adi, {
                            docQuantityMode: e.target.value as any
                          })
                        }
                        className="w-full px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                      >
                        <option value="single">Sabit ({docCfg?.docQuantity || 1})</option>
                        <option value="per_firm">İstekli Firma Başı</option>
                        <option value="per_recipient">Alıcı Başı</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-slate-500 mb-0.5">Yazdırma Nüshası</label>
                      <input
                        type="number"
                        min={1}
                        max={20}
                        value={docCfg?.printCopies ?? 1}
                        onChange={(e) =>
                          onUpdatePackageConfig(sablon.dosya_adi, {
                            printCopies: Math.max(1, Number(e.target.value) || 1)
                          })
                        }
                        className="w-full px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-500 mb-0.5">Alıcı / Birim</label>
                      <input
                        type="text"
                        value={docCfg?.recipientTarget || ''}
                        onChange={(e) =>
                          onUpdatePackageConfig(sablon.dosya_adi, {
                            recipientTarget: e.target.value
                          })
                        }
                        placeholder="Dosya / Firma"
                        className="w-full px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-500 mb-0.5">Çıktı Profili</label>
                      <select
                        value={docCfg?.outputProfileId || 'kurum-ici'}
                        onChange={(e) =>
                          onUpdatePackageConfig(sablon.dosya_adi, {
                            outputProfileId: e.target.value
                          })
                        }
                        className="w-full px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                      >
                        <option value="kurum-ici">Kurum İçi</option>
                        <option value="kurum-disi">Kurum Dışı</option>
                        <option value="firma-yazismasi">Firma Yazışması</option>
                        <option value="ust-makam">Üst Makam</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-slate-500 mb-0.5">Yazdırma Profili</label>
                      <select
                        value={docCfg?.printerProfileId || 'normal-a4-sb'}
                        onChange={(e) =>
                          onUpdatePackageConfig(sablon.dosya_adi, {
                            printerProfileId: e.target.value
                          })
                        }
                        className="w-full px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                      >
                        <option value="normal-a4-sb">Normal A4 S-B</option>
                        <option value="a4-renkli">A4 Renkli</option>
                        <option value="a3-yatay-cetvel">A3 Yatay Cetvel</option>
                        <option value="kurum-ici-yazdirma">Kurum İçi</option>
                        <option value="dis-yazisma-yazdirma">Dış Yazışma</option>
                      </select>
                    </div>
                  </div>
                )}
              </div>
            )
          })}
          {(groupedSablonlar[activeStage] || []).length === 0 && (
            <span className="text-xs italic text-slate-400 block py-1">
              Bu aşamada bağlı şablon bulunamadı.
            </span>
          )}
        </div>

        {/* Alt Aksiyon Paneli */}
        <div className="mt-6 p-4 bg-slate-50 dark:bg-slate-955/40 border border-slate-150 dark:border-slate-850 rounded-2xl flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="text-xs text-slate-600 dark:text-slate-400">
            <span className="font-bold text-slate-800 dark:text-slate-200">
              {starredList.length}
            </span>{' '}
            belge pakete dahil.
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={onAddAllStageDocs}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold transition-all border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 cursor-pointer"
            >
              Tümünü Seç
            </button>
            <button
              onClick={onRemoveAllStageDocs}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold transition-all border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 cursor-pointer"
            >
              Tümünü Kaldır
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
