import React, { useState, useRef, useEffect } from 'react'
import {
  AlertTriangle,
  Bell,
  BellOff,
  ChevronRight,
  ExternalLink,
  FileCheck2,
  FileText,
  Lock,
  Settings2,
  X
} from 'lucide-react'
import { getStageToolbarItems } from '@temin360/direct-procurement-core'
import {
  useSettingsStore,
  type ItemChangeAlertSettings
} from '@renderer/store/settingsStore'
import type {
  DossierDocumentSnapshotStatus,
  RecentChangeNotice
} from '../../utils/itemChangeGuard'

interface DocumentImpactStatusBarProps {
  snapshotDocuments: DossierDocumentSnapshotStatus[]
  activeQuoteCount: number
  hasLinkedIhtiyacRaporu?: boolean
  hasSnapshots?: boolean
  recentChangeNotice?: RecentChangeNotice | null
  onDismissChangeNotice?: () => void
  onOpenDocument: (targetKey: string) => void
}

function getDocumentChipStyle(doc: DossierDocumentSnapshotStatus): string {
  if (!doc.hasSnapshot) {
    return 'bg-white/80 dark:bg-slate-900/50 text-slate-500 dark:text-slate-400 border-slate-200/90 dark:border-slate-700/80 border-dashed hover:border-slate-300 dark:hover:border-slate-600 hover:text-slate-700 dark:hover:text-slate-200'
  }
  switch (doc.stage) {
    case 'onay':
    case 'sozlesme_kabul':
      return 'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200 border-amber-200/90 dark:border-amber-800/80 hover:bg-amber-100/80 dark:hover:bg-amber-900/50'
    case 'piyasa':
      return 'bg-sky-50 dark:bg-sky-950/40 text-sky-800 dark:text-sky-200 border-sky-200/90 dark:border-sky-800/80 hover:bg-sky-100/80 dark:hover:bg-sky-900/50'
    default:
      return 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200 border-emerald-200/90 dark:border-emerald-800/80 hover:bg-emerald-100/80 dark:hover:bg-emerald-900/50'
  }
}

const STEP1_EXCLUDED_ONAY_KEYS = new Set(['dogrudan-temin-sonuc-onay-belgesi'])

const STEP1_TOOLBAR_ITEMS = getStageToolbarItems(1)
const STEP1_TOOLBAR_ORDER = new Map<string, number>(
  STEP1_TOOLBAR_ITEMS.map((item, idx) => [item.id.replace(/_/g, '-').toLowerCase(), idx])
)
const STEP1_TOOLBAR_LABELS = new Map<string, string>(
  STEP1_TOOLBAR_ITEMS.filter((item) => item.label).map((item) => [
    item.id.replace(/_/g, '-').toLowerCase(),
    item.label!
  ])
)

function normalizeDocKey(key: string): string {
  return key.replace(/_/g, '-').toLowerCase()
}

function isVisibleInStep1Bar(doc: DossierDocumentSnapshotStatus): boolean {
  if (doc.key === 'teknik-sartname') return false
  const nid = normalizeDocKey(doc.key)
  if (!STEP1_TOOLBAR_ORDER.has(nid)) return false
  if (doc.stage === 'onay') {
    return !STEP1_EXCLUDED_ONAY_KEYS.has(doc.key) && doc.hasSnapshot
  }
  return true
}

export function DocumentImpactStatusBar({
  snapshotDocuments,
  hasLinkedIhtiyacRaporu,
  hasSnapshots,
  recentChangeNotice,
  onDismissChangeNotice,
  onOpenDocument
}: DocumentImpactStatusBarProps): React.JSX.Element | null {
  const { itemChangeAlertSettings, updateItemChangeAlertSettings } = useSettingsStore()
  const [settingsOpen, setSettingsOpen] = useState(false)
  const popoverRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!settingsOpen) return
    const handleClickOutside = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setSettingsOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [settingsOpen])

  const visibleDocuments = snapshotDocuments
    .filter(isVisibleInStep1Bar)
    .sort((a, b) => {
      const idxA = STEP1_TOOLBAR_ORDER.get(normalizeDocKey(a.key)) ?? Number.MAX_SAFE_INTEGER
      const idxB = STEP1_TOOLBAR_ORDER.get(normalizeDocKey(b.key)) ?? Number.MAX_SAFE_INTEGER
      return idxA - idxB
    })
  const shouldRenderBar =
    visibleDocuments.length > 0 ||
    Boolean(hasSnapshots) ||
    Boolean(hasLinkedIhtiyacRaporu)

  if (!shouldRenderBar && !recentChangeNotice) {
    return null
  }

  const toggleSetting = (key: keyof ItemChangeAlertSettings) => {
    void updateItemChangeAlertSettings({
      [key]: !itemChangeAlertSettings[key]
    })
  }

  const watchedStageCount = [
    itemChangeAlertSettings.warnOnOnayBelgesi,
    itemChangeAlertSettings.warnOnPiyasaArastirmasi,
    itemChangeAlertSettings.warnOnIhtiyacBelgeleri,
    itemChangeAlertSettings.warnOnSozlesmeKabul
  ].filter(Boolean).length

  return (
    <div className="flex flex-col gap-2">
      {shouldRenderBar && (
        <div className="flex items-center justify-between gap-2.5 flex-wrap px-3 py-2 rounded-2xl bg-slate-50/90 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-700/70">
          {/* Sol: İhtiyaç Raporu Sonrası Dinamik Evrak Durumu */}
          <div className="flex items-center gap-1.5 flex-wrap min-w-0 flex-1">
            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-600 dark:text-slate-300 mr-1 shrink-0">
              <span>{hasLinkedIhtiyacRaporu ? 'İhtiyaç Raporu' : 'Süreç Evrakları'}</span>
              <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
            </span>

            {visibleDocuments.map((doc) => {
              const Icon = !doc.hasSnapshot
                ? FileText
                : doc.stage === 'onay'
                  ? Lock
                  : FileCheck2

              const titleText = doc.hasSnapshot
                ? `${doc.title} (${doc.stageLabel}) — ${doc.snapshotCount} kayıtlı evrak snapshot'ı mevcut. Önizlemek için tıklayın.`
                : `${doc.title} — Henüz oluşturulmamış. Açmak için tıklayın.`

              return (
                <button
                  key={doc.key}
                  type="button"
                  onClick={() => onOpenDocument(doc.key)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-all cursor-pointer active:scale-98 ${getDocumentChipStyle(doc)}`}
                  title={titleText}
                >
                  <Icon className="w-3 h-3 shrink-0" />
                  <span>{STEP1_TOOLBAR_LABELS.get(normalizeDocKey(doc.key)) ?? doc.shortTitle}</span>
                  {doc.hasSnapshot && (
                    <span className="text-[10px] opacity-80 font-bold">
                      {doc.snapshotCount > 1 ? `(${doc.snapshotCount})` : '✓'}
                    </span>
                  )}
                </button>
              )
            })}
          </div>

          {/* Sağ: Değişiklik Uyarısı Ayar Popover'ı */}
          <div className="relative shrink-0" ref={popoverRef}>
            <button
              type="button"
              onClick={() => setSettingsOpen((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-all cursor-pointer ${
                itemChangeAlertSettings.enabled
                  ? 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-750'
                  : 'bg-slate-100 dark:bg-slate-800/60 text-slate-400 dark:text-slate-500 border-slate-200/70 dark:border-slate-700/60'
              }`}
              title="Onay Belgesi, Piyasa Araştırması ve diğer evraklar mevcutken düzenleme/silme işlemlerinde bildirim ayarlarını yönetin"
            >
              {itemChangeAlertSettings.enabled ? (
                <Bell className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
              ) : (
                <BellOff className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              )}
              <span>
                {itemChangeAlertSettings.enabled
                  ? `Değişiklik Uyarısı (${watchedStageCount}/4)`
                  : 'Uyarı Kapalı'}
              </span>
              <Settings2 className="w-3 h-3 text-slate-400 shrink-0" />
            </button>

            {settingsOpen && (
              <div className="absolute right-0 top-full mt-2 w-80 z-50 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xl p-3.5 text-xs">
                <div className="flex items-center justify-between gap-2 pb-2.5 mb-2.5 border-b border-slate-100 dark:border-slate-800">
                  <div>
                    <p className="font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                      <Bell className="w-3.5 h-3.5 text-amber-600" />
                      Değişiklik & Etki Bildirim Ayarları
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      Kalem düzenleme/silmede hangi evraklar için uyarılsın?
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSettingsOpen(false)}
                    className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Genel Anahtar */}
                <label className="flex items-center justify-between gap-2 p-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60 cursor-pointer mb-3">
                  <span className="font-semibold text-slate-800 dark:text-slate-100">
                    Değişikliklerde Haberdar Et
                  </span>
                  <input
                    type="checkbox"
                    checked={itemChangeAlertSettings.enabled}
                    onChange={() => toggleSetting('enabled')}
                    className="w-4 h-4 accent-amber-600 rounded cursor-pointer"
                  />
                </label>

                <div
                  className={`space-y-3 transition-opacity ${
                    itemChangeAlertSettings.enabled ? 'opacity-100' : 'opacity-45 pointer-events-none'
                  }`}
                >
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1.5">
                      İzlenen Evrak & Aşamalar
                    </p>
                    <div className="space-y-1.5">
                      <label className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer">
                        <span className="text-slate-700 dark:text-slate-200">
                          Onay Belgesi / Harcama Talimatı / Sonuç Onayı
                        </span>
                        <input
                          type="checkbox"
                          checked={itemChangeAlertSettings.warnOnOnayBelgesi}
                          onChange={() => toggleSetting('warnOnOnayBelgesi')}
                          className="w-3.5 h-3.5 accent-amber-600 rounded cursor-pointer shrink-0"
                        />
                      </label>
                      <label className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer">
                        <span className="text-slate-700 dark:text-slate-200">
                          Piyasa Araştırması, Yaklaşık Maliyet & Teklifler
                        </span>
                        <input
                          type="checkbox"
                          checked={itemChangeAlertSettings.warnOnPiyasaArastirmasi}
                          onChange={() => toggleSetting('warnOnPiyasaArastirmasi')}
                          className="w-3.5 h-3.5 accent-sky-600 rounded cursor-pointer shrink-0"
                        />
                      </label>
                      <label className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer">
                        <span className="text-slate-700 dark:text-slate-200">
                          İhtiyaç Listesi & Lüzum Müzekkeresi
                        </span>
                        <input
                          type="checkbox"
                          checked={itemChangeAlertSettings.warnOnIhtiyacBelgeleri}
                          onChange={() => toggleSetting('warnOnIhtiyacBelgeleri')}
                          className="w-3.5 h-3.5 accent-emerald-600 rounded cursor-pointer shrink-0"
                        />
                      </label>
                      <label className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer">
                        <span className="text-slate-700 dark:text-slate-200">
                          Sözleşme, Muayene Kabul & Ödeme
                        </span>
                        <input
                          type="checkbox"
                          checked={itemChangeAlertSettings.warnOnSozlesmeKabul}
                          onChange={() => toggleSetting('warnOnSozlesmeKabul')}
                          className="w-3.5 h-3.5 accent-amber-600 rounded cursor-pointer shrink-0"
                        />
                      </label>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1.5">
                      Uyarı Tetikleyen İşlemler
                    </p>
                    <div className="space-y-1.5">
                      <label className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer">
                        <span className="text-slate-700 dark:text-slate-200">
                          Kalem Düzenleme (Ad, Miktar, Birim, KDV)
                        </span>
                        <input
                          type="checkbox"
                          checked={itemChangeAlertSettings.warnOnEdit}
                          onChange={() => toggleSetting('warnOnEdit')}
                          className="w-3.5 h-3.5 accent-blue-600 rounded cursor-pointer shrink-0"
                        />
                      </label>
                      <label className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer">
                        <span className="text-slate-700 dark:text-slate-200">
                          Tekli / Toplu Kalem Silme
                        </span>
                        <input
                          type="checkbox"
                          checked={itemChangeAlertSettings.warnOnDelete}
                          onChange={() => toggleSetting('warnOnDelete')}
                          className="w-3.5 h-3.5 accent-blue-600 rounded cursor-pointer shrink-0"
                        />
                      </label>
                      <label className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer">
                        <span className="text-slate-700 dark:text-slate-200">
                          Hızlı Tablo (Excel) & Katalog Eşitleme
                        </span>
                        <input
                          type="checkbox"
                          checked={itemChangeAlertSettings.warnOnExcelAndSync}
                          onChange={() => toggleSetting('warnOnExcelAndSync')}
                          className="w-3.5 h-3.5 accent-blue-600 rounded cursor-pointer shrink-0"
                        />
                      </label>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Değişiklik Sonrası Hızlı Evrak Gözden Geçirme Bildirimi */}
      {recentChangeNotice && (
        <div className="flex items-center justify-between gap-2.5 flex-wrap px-3 py-2 rounded-2xl bg-amber-50/95 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/80 text-amber-900 dark:text-amber-200 text-xs">
          <div className="flex items-center gap-2 flex-wrap min-w-0 flex-1">
            <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
            <span className="font-medium">{recentChangeNotice.detail}</span>
            <div className="flex items-center gap-1.5 flex-wrap">
              {recentChangeNotice.affectedDocuments.map((doc) => (
                <button
                  key={doc.key}
                  type="button"
                  onClick={() => onOpenDocument(doc.key)}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-white/90 dark:bg-amber-900/50 text-amber-900 dark:text-amber-100 border border-amber-300/90 dark:border-amber-700 hover:bg-amber-100 dark:hover:bg-amber-800/70 transition-colors cursor-pointer"
                >
                  <span>{doc.shortTitle}</span>
                  <ExternalLink className="w-2.5 h-2.5" />
                </button>
              ))}
            </div>
          </div>
          {onDismissChangeNotice && (
            <button
              type="button"
              onClick={onDismissChangeNotice}
              className="p-1 rounded-lg text-amber-700/70 hover:text-amber-900 hover:bg-amber-100/80 dark:text-amber-300 dark:hover:bg-amber-900/60 cursor-pointer shrink-0"
              title="Bildirimi kapat"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}
    </div>
  )
}
