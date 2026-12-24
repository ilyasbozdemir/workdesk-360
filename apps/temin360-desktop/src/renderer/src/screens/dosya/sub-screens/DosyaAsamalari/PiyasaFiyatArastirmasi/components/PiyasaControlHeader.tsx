import React from 'react'
import {
  Building2,
  Edit3,
  FileSpreadsheet,
  FileText,
  Lock,
  Mail,
  Plus,
  RotateCcw,
  Save,
  ShieldCheck,
  Sparkles,
  Table,
  Trophy,
  Unlock,
  X
} from 'lucide-react'
import { getStageToolbarItems } from '@temin360/direct-procurement-core'
import { cn } from '@renderer/utils/cn'
import { MalzemeTabloPopover } from '../../../components/MalzemeListesi/components/MalzemeTabloPopover'

const STAGE2_TOOLBAR_STYLES: Record<
  string,
  { className: string; icon: React.ComponentType<{ className?: string }>; title?: string }
> = {
  'yaklasik-maliyet-cetveli': {
    className:
      'bg-emerald-50/80 hover:bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:hover:bg-emerald-900/50 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-800/70',
    icon: FileSpreadsheet,
    title: 'Yaklaşık Maliyet Hesap Cetveli'
  },
  'arastirma-mektubu': {
    className:
      'bg-purple-50/80 hover:bg-purple-100 text-purple-700 dark:bg-purple-950/40 dark:hover:bg-purple-900/50 dark:text-purple-300 border border-purple-200/70 dark:border-purple-800/70',
    icon: Mail,
    title: 'Yaklaşık Maliyet Tespiti İçin Piyasa Araştırma Mektubu'
  },
  'birim-fiyat-teklif-cetveli': {
    className:
      'bg-sky-50/80 hover:bg-sky-100 text-sky-700 dark:bg-sky-950/40 dark:hover:bg-sky-900/50 dark:text-sky-300 border border-sky-200/70 dark:border-sky-800/70',
    icon: Table,
    title: 'Birim Fiyat Teklif Cetveli'
  },
  'birim-fiyat-teklif-mektubu': {
    className:
      'bg-sky-50/80 hover:bg-sky-100 text-sky-700 dark:bg-sky-950/40 dark:hover:bg-sky-900/50 dark:text-sky-300 border border-sky-200/70 dark:border-sky-800/70',
    icon: Table,
    title: 'Birim Fiyat Teklif Mektubu'
  },
  'piyasa-fiyat-arastirma-tutanagi': {
    className:
      'bg-indigo-50/80 hover:bg-indigo-100 text-indigo-700 dark:bg-indigo-950/40 dark:hover:bg-indigo-900/50 dark:text-indigo-300 border border-indigo-200/70 dark:border-indigo-800/70',
    icon: FileText,
    title: 'Piyasa Fiyat Araştırma Tutanağı (Onay Belgesinden sonra tarihlenir)'
  }
}

const DEFAULT_TOOLBAR_STYLE = {
  className:
    'bg-slate-50/80 hover:bg-slate-100 text-slate-700 dark:bg-slate-800/60 dark:hover:bg-slate-800 dark:text-slate-200 border border-slate-200/70 dark:border-slate-700/70',
  icon: FileText
}

interface PiyasaControlHeaderProps {
  activeWinnerFirma: any
  lowestBidFirm: any
  isApproved: boolean
  piyasaFiyatOnayTarihi: string | null
  isLowestBasis: boolean
  isLowestAlreadyWinner: boolean
  handleSetWinnerFirma?: (id: number | null) => Promise<void> | void
  onOpenResetConfirm: () => void
  handleOpenSablonByDosyaAdi: (targetKey: string, firmData?: any) => void
  handleOpenEkapSorgu: (firma?: any) => void
  disableDocumentGuidance: boolean
  activeSection: 'matrix' | 'firms'
  setActiveSection: (val: 'matrix' | 'firms') => void
  itemsCount: number
  invitedFirmsCount: number
  handleProtectedAction: (action: () => void) => void
  showEditableMatrix: boolean
  hasPricesEntered: boolean
  setIsEditingPrices: (val: boolean) => void
  handleSaveToDosya: (docType?: 'maliyet' | 'tutanak' | 'save_only') => Promise<void> | void
  setIsFirmModalOpen?: (val: boolean) => void
  togglePiyasaFiyatOnay?: () => Promise<unknown> | void
  onRequestUnlockAndEdit: () => void
  hideSectionTabs?: boolean
}

export function PiyasaControlHeader({
  activeWinnerFirma,
  lowestBidFirm,
  isApproved,
  piyasaFiyatOnayTarihi,
  isLowestBasis,
  isLowestAlreadyWinner,
  handleSetWinnerFirma,
  onOpenResetConfirm,
  handleOpenSablonByDosyaAdi,
  handleOpenEkapSorgu,
  disableDocumentGuidance,
  activeSection,
  setActiveSection,
  itemsCount,
  invitedFirmsCount,
  handleProtectedAction,
  showEditableMatrix,
  hasPricesEntered,
  setIsEditingPrices,
  handleSaveToDosya,
  setIsFirmModalOpen,
  togglePiyasaFiyatOnay,
  onRequestUnlockAndEdit,
  hideSectionTabs = false
}: PiyasaControlHeaderProps): React.JSX.Element {
  const hasSecondaryActions =
    isApproved ||
    showEditableMatrix ||
    (!hasPricesEntered && activeSection !== 'firms') ||
    (invitedFirmsCount > 0 && itemsCount > 0) ||
    (hasPricesEntered && Boolean(togglePiyasaFiyatOnay))
  const showFooterBar = !hideSectionTabs || hasSecondaryActions
  return (
    <div className="sticky top-2 z-20 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md shadow-sm shadow-slate-200/50 dark:shadow-black/30 overflow-hidden">
      {/* Üst Satır: Kazanan / Onay Durumu (Sol) + Resmî Belgeler (Sağ) */}
      <div
        className={cn(
          'px-3.5 py-2 flex flex-wrap items-center justify-between gap-2.5',
          showFooterBar && 'border-b border-slate-100 dark:border-slate-800/80'
        )}
      >
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <div
            className={cn(
              'w-7 h-7 rounded-lg flex items-center justify-center shrink-0',
              isApproved
                ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                : 'bg-amber-50 dark:bg-amber-500/15 text-amber-600 dark:text-amber-400'
            )}
          >
            {isApproved ? <ShieldCheck className="w-3.5 h-3.5" /> : <Trophy className="w-3.5 h-3.5" />}
          </div>

          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
            <span className="text-xs font-bold text-slate-900 dark:text-white truncate max-w-[320px]">
              {activeWinnerFirma
                ? activeWinnerFirma.unvan
                : lowestBidFirm
                  ? `${lowestBidFirm.unvan} (${isLowestBasis ? 'En Düşük' : 'En Uygun'})`
                  : 'Henüz teklif girilmedi'}
            </span>

            {isApproved ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-600 text-white shrink-0">
                <Lock className="w-2.5 h-2.5" />
                <span>
                  Onaylı
                  {piyasaFiyatOnayTarihi
                    ? ` · ${new Date(piyasaFiyatOnayTarihi).toLocaleDateString('tr-TR')}`
                    : ''}
                </span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200/80 dark:border-blue-800 shrink-0">
                <Unlock className="w-2.5 h-2.5" />
                <span>Düzenleme Açık</span>
              </span>
            )}

            {lowestBidFirm && !isApproved && !isLowestAlreadyWinner && (
              <button
                type="button"
                onClick={(): void => {
                  if (handleSetWinnerFirma) {
                    handleSetWinnerFirma(lowestBidFirm.firma_id || lowestBidFirm.id)
                  }
                }}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-100 hover:bg-amber-200 dark:bg-amber-950/60 dark:hover:bg-amber-900/60 text-amber-900 dark:text-amber-200 font-bold text-[10px] transition-colors cursor-pointer border border-amber-200/80 dark:border-amber-800"
                title="En uygun teklif sahibini kazanan olarak ata"
              >
                <Sparkles className="w-3 h-3" />
                <span>En Uygunu Seç</span>
              </button>
            )}

            {activeWinnerFirma && !isApproved && (
              <button
                type="button"
                onClick={onOpenResetConfirm}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-300 text-[10px] font-semibold transition-colors cursor-pointer border-0"
                title="Kazanan seçimini sıfırla"
              >
                <RotateCcw className="w-2.5 h-2.5" />
                <span>Sıfırla</span>
              </button>
            )}
          </div>
        </div>

        {/* Sağ: Resmî Belgeler (ProcurementStages.ts -> STAGE_DOCUMENT_ITEMS[2] toolbar) + Tablo & Belge İşlemleri */}
        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          {getStageToolbarItems(2).map((item) => {
            const meta = STAGE2_TOOLBAR_STYLES[item.id] ?? DEFAULT_TOOLBAR_STYLE
            const Icon = meta.icon
            const label = item.label ?? item.id
            return (
              <button
                key={item.id}
                type="button"
                onClick={(): void => handleOpenSablonByDosyaAdi(item.id)}
                className={cn(
                  'inline-flex items-center gap-1.5 px-2.5 h-7 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer',
                  meta.className
                )}
                title={meta.title ?? label}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{label}</span>
              </button>
            )
          })}

          <MalzemeTabloPopover
            step={2}
            buttonLabel="Tablo & Belge İşlemleri"
            disableDocumentGuidance={disableDocumentGuidance}
            onHarcamaTalimati={(): void => handleOpenSablonByDosyaAdi('harcama-talimati')}
            onButceSorgusu={(): void => handleOpenSablonByDosyaAdi('butce-sorgusu')}
            onLuzumMuzekkeresi={(): void => handleOpenSablonByDosyaAdi('luzum-muzekkeresi')}
            onLuzumMuzekkeresiOnayEki={(): void =>
              handleOpenSablonByDosyaAdi('luzum-muzekkeresi-onay-eki')
            }
            onYaklasikMaliyetHesapCetveli={(): void =>
              handleOpenSablonByDosyaAdi('yaklasik-maliyet-cetveli')
            }
            onYaklasikMaliyetArastirmaMektubu={(): void =>
              handleOpenSablonByDosyaAdi('arastirma-mektubu')
            }
            onPiyasaArastirmaTutanagi={(): void =>
              handleOpenSablonByDosyaAdi('piyasa-fiyat-arastirma-tutanagi')
            }
            onSonAlimCetveli={(): void => handleOpenSablonByDosyaAdi('son-alim-fiyat-cetveli')}
            onPiyasaSonucCetveli={(): void =>
              handleOpenSablonByDosyaAdi('dogrudan-temin-onay-belgesi')
            }
            onTeklifIstemeMektubu={(): void => handleOpenSablonByDosyaAdi('arastirma-mektubu')}
            onTeklifMektubuDagitim={(): void => handleOpenSablonByDosyaAdi('fiyat-arastirma-mektubu')}
            onTeklifMektubuKarma={(): void =>
              handleOpenSablonByDosyaAdi('birim-fiyat-teklif-mektubu')
            }
            onFirmalarTeklifCetveli={(): void =>
              handleOpenSablonByDosyaAdi('firmalar-teklif-cetveli')
            }
            onYasaklilikSorgulama={(): void => handleOpenEkapSorgu()}
            onOnayBelgesi={(): void => handleOpenSablonByDosyaAdi('dogrudan-temin-onay-belgesi')}
            onPiyasaArastirmaGorevlendirmesi={(): void =>
              handleOpenSablonByDosyaAdi('piyasa-fiyat-arastirma-gorevlendirmesi')
            }
            onMuayeneKabulKomisyonu={(): void =>
              handleOpenSablonByDosyaAdi('muayene-kabul-komisyonu')
            }
            onGorevlendirmeOnayi={(): void =>
              handleOpenSablonByDosyaAdi('komisyon-gorevlendirme-onayi')
            }
            onGorevlendirmeOnayEki={(): void =>
              handleOpenSablonByDosyaAdi('komisyon-gorevlendirme-onayi-eki')
            }
          />
        </div>
      </div>

      {/* Alt Satır: Görünüm Sekmeleri (Sol) + Onay Durumuna Göre Net Aksiyonlar (Sağ) */}
      {showFooterBar && (
      <div
        className={cn(
          'px-3.5 py-1.5 bg-slate-50/70 dark:bg-slate-950/35 flex flex-wrap items-center gap-2',
          hideSectionTabs ? 'justify-end' : 'justify-between'
        )}
      >
        {!hideSectionTabs && (
        <div className="flex flex-wrap items-center gap-2">
          <div
            role="tablist"
            aria-label="Piyasa araştırması bölümleri"
            className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-200/60 dark:bg-slate-800/90 border border-slate-200/90 dark:border-slate-700/80"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeSection === 'firms'}
              onClick={(): void => setActiveSection('firms')}
              className={cn(
                'inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-[11.5px] font-bold transition-all cursor-pointer',
                activeSection === 'firms'
                  ? 'bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-300 shadow-xs ring-1 ring-blue-200/80 dark:ring-blue-800/70'
                  : 'bg-transparent text-slate-600 dark:text-slate-400 hover:bg-white/60 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-100'
              )}
            >
              <Building2 className="w-3.5 h-3.5 shrink-0 text-blue-600 dark:text-blue-400" />
              <span>İstekli Firmalar</span>
              <span
                className={cn(
                  'text-[10px] font-mono font-bold px-1.5 py-0.5 rounded-full leading-none',
                  activeSection === 'firms'
                    ? 'bg-blue-50 dark:bg-blue-950/70 text-blue-700 dark:text-blue-300'
                    : 'bg-slate-200/80 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                )}
              >
                {invitedFirmsCount}
              </span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeSection === 'matrix'}
              onClick={(): void => setActiveSection('matrix')}
              className={cn(
                'inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-[11.5px] font-bold transition-all cursor-pointer',
                activeSection === 'matrix'
                  ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-300 shadow-xs ring-1 ring-emerald-200/80 dark:ring-emerald-800/70'
                  : 'bg-transparent text-slate-600 dark:text-slate-400 hover:bg-white/60 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-100'
              )}
            >
              <Table className="w-3.5 h-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <span>Teklif Girişi</span>
              <span
                className={cn(
                  'text-[10px] font-mono font-bold px-1.5 py-0.5 rounded-full leading-none',
                  activeSection === 'matrix'
                    ? 'bg-emerald-50 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300'
                    : 'bg-slate-200/80 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                )}
              >
                {itemsCount}
              </span>
            </button>
          </div>
        </div>
        )}

        <div className="flex flex-wrap items-center gap-1.5">
          {!isApproved ? (
            showEditableMatrix ? (
              <>
                {hasPricesEntered && (
                  <button
                    type="button"
                    onClick={(): void => setIsEditingPrices(false)}
                    className="inline-flex items-center gap-1 px-2.5 h-7 rounded-lg bg-white hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 font-semibold text-[11px] border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer"
                    title="Düzenlemeyi kapat ve özet görünüme dön"
                  >
                    <X className="w-3 h-3" />
                    <span>Özete Dön</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={async (): Promise<void> => {
                    if (document.activeElement instanceof HTMLElement) {
                      document.activeElement.blur()
                      await new Promise((resolve) => setTimeout(resolve, 60))
                    }
                    await handleSaveToDosya('save_only')
                  }}
                  className="inline-flex items-center gap-1.5 px-3 h-7 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold text-[11px] transition-colors cursor-pointer border-0 shadow-2xs"
                  title="Girilen teklif fiyatlarını dosyaya kaydeder"
                >
                  <Save className="w-3 h-3" />
                  <span>Fiyatları Kaydet</span>
                </button>
              </>
            ) : (
              <>
                {!hasPricesEntered && activeSection !== 'firms' && (
                  <button
                    type="button"
                    onClick={(): void => {
                      if (setIsFirmModalOpen) setIsFirmModalOpen(true)
                    }}
                    className="inline-flex items-center gap-1 px-2.5 h-7 rounded-lg bg-white hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold text-[11px] border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer"
                    title="İstekli firma ekle"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Firma Ekle</span>
                  </button>
                )}

                {invitedFirmsCount > 0 && itemsCount > 0 && (
                  <button
                    type="button"
                    onClick={(): void => {
                      setActiveSection('matrix')
                      setIsEditingPrices(true)
                    }}
                    className={cn(
                      'inline-flex items-center gap-1.5 px-3 h-7 rounded-lg font-semibold text-[11px] transition-colors cursor-pointer shadow-2xs',
                      hasPricesEntered
                        ? 'bg-white hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700'
                        : 'bg-blue-600 hover:bg-blue-700 text-white border-0'
                    )}
                    title="Teklif fiyat giriş matrisini aç"
                  >
                    <Edit3 className="w-3 h-3" />
                    <span>Fiyatları Düzenle</span>
                  </button>
                )}

                {hasPricesEntered && togglePiyasaFiyatOnay && (
                  <button
                    type="button"
                    onClick={async (): Promise<void> => {
                      setIsEditingPrices(false)
                      await togglePiyasaFiyatOnay()
                    }}
                    className="inline-flex items-center gap-1.5 px-3 h-7 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-[11px] transition-colors cursor-pointer border-0 shadow-2xs"
                    title="Araştırmayı onayla ve fiyat düzenlemeyi kilitle"
                  >
                    <ShieldCheck className="w-3 h-3" />
                    <span>Onayla &amp; Kilitle</span>
                  </button>
                )}
              </>
            )
          ) : (
            <button
              type="button"
              onClick={onRequestUnlockAndEdit}
              className="inline-flex items-center gap-1.5 px-3 h-7 rounded-lg bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/50 dark:hover:bg-amber-900/50 text-amber-800 dark:text-amber-200 border border-amber-300/80 dark:border-amber-700 font-semibold text-[11px] transition-colors cursor-pointer"
              title="Onay kilidini kaldır ve fiyat düzenlemeyi aç"
            >
              <Unlock className="w-3 h-3" />
              <span>Kilidi Aç &amp; Düzenle</span>
            </button>
          )}
        </div>
      </div>
      )}
    </div>
  )
}
