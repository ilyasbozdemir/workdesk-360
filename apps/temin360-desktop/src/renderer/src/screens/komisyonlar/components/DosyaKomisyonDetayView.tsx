import React, { useState } from 'react'
import { ArrowLeft, CheckCircle2, Clock, History, RefreshCw, RotateCcw, Users, Zap } from 'lucide-react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { restoreCommissionFromHistoryFis } from '../../../services/commission/commissionSeedService'
import {
  KomisyonAtamaFooter,
  KomisyonAtamaTable,
  KomisyonAtamaTabs,
  KomisyonOverlapWarning,
  KomisyonSyncToggle,
  KurumInfoBar,
  useKomisyonAtama
} from '../../dosya/sub-screens/components/MalzemeListesi/components/komisyon-atama'

interface DosyaKomisyonDetayViewProps {
  dosyaId: number
  dosyaNo: string
  isTanimi: string
  initialTab?: 'kadro' | 'revizyon'
  onBack: () => void
  onRefreshList?: () => void
  isEmbedded?: boolean
}

export const DosyaKomisyonDetayView: React.FC<DosyaKomisyonDetayViewProps> = ({
  dosyaId,
  dosyaNo,
  isTanimi,
  initialTab = 'kadro',
  onBack,
  onRefreshList,
  isEmbedded = false
}) => {
  const queryClient = useQueryClient()
  const [activeScreenTab, setActiveScreenTab] = useState<'kadro' | 'revizyon'>(initialTab)
  const [isRestoringFis, setIsRestoringFis] = useState(false)
  const [fisFeedback, setFisFeedback] = useState<string | null>(null)

  // useKomisyonAtama hook'u doğrudan tam ekran içinde çalışıyor (Modal/Dialog yok)
  const {
    activeTab: komisyonType,
    setActiveTab: setKomisyonType,
    alimYontemi,
    overlapWarnings,
    personeller,
    gorevler,
    kurumInfo,
    currentRows,
    loading: atamaLoading,
    saving,
    saveSuccess,
    syncToGlobalCommission,
    setSyncToGlobalCommission,
    sourceDossierInfo,
    handleCopyFromLastDossier,
    handlePersonelChange,
    handleGorevChange,
    handleToggleBelgedeGoster,
    handleRowFieldChange,
    handleAddRow,
    handleRemoveRow,
    handleSyncFromKomisyonYonetimi,
    handleSeedDefaultCommissions,
    handleApplyToAllDossiers,
    handleSave,
    handleOpenDoc
  } = useKomisyonAtama({
    isOpen: true,
    onClose: onBack,
    initialType: 'yaklasik_maliyet',
    activeDosyaId: dosyaId
  })

  // Atama Geçmiş / Snapshot Kayıtları
  const {
    data: historyLogs = [],
    isLoading: isHistoryLoading,
    refetch: refetchHistory
  } = useQuery({
    queryKey: ['dosya-komisyon-history', dosyaId],
    queryFn: async () => {
      const res = await window.electron.ipcRenderer.invoke(
        'db:query',
        `SELECT * FROM DATA_TeminKomisyonHistory WHERE temin_dosya_id = ? ORDER BY id DESC`,
        [dosyaId]
      )
      return res.success ? res.data : []
    }
  })

  const onSaveWithRefresh = async (type: any): Promise<void> => {
    await handleSave(type)
    refetchHistory()
    if (onRefreshList) onRefreshList()
  }

  const handleRestoreFis = async (historyId: number, mode: 'single' | 'all'): Promise<void> => {
    setIsRestoringFis(true)
    setFisFeedback(null)
    try {
      const res = await restoreCommissionFromHistoryFis(historyId, mode, dosyaId)
      if (res.success) {
        const msg =
          mode === 'all'
            ? `✅ [${res.fisNo}] Fiş #${String(historyId).padStart(4, '0')} kadrosu toplam ${res.affectedDossiersCount} dosyaya tek tıkla uygulandı!`
            : `✅ [${res.fisNo}] Fiş #${String(historyId).padStart(4, '0')} kadrosu (${res.count} görevli) bu dosyaya geri yüklendi!`
        setFisFeedback(msg)
        refetchHistory()
        queryClient.invalidateQueries({ queryKey: ['dosya-komisyonlari-v2-list'] })
        queryClient.invalidateQueries({ queryKey: ['global-komisyon-history-list'] })
        if (onRefreshList) onRefreshList()
        setTimeout(() => setFisFeedback(null), 5000)
      } else {
        alert('Fiş geri yükleme hatası: ' + (res.error || 'İşlem başarısız oldu'))
      }
    } catch (err: any) {
      alert('Fiş geri yükleme hatası: ' + err.message)
    } finally {
      setIsRestoringFis(false)
    }
  }

  return (
    <div className="flex flex-col h-full space-y-4 animate-in fade-in duration-200">
      {/* Üst Navigasyon & Dosya Başlık Barı */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4 gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-blue-600 transition-all font-bold text-xs cursor-pointer shadow-2xs"
            title="Dosyalar Listesine Geri Dön"
          >
            <ArrowLeft className="w-4 h-4 text-blue-600" />
            <span>{isEmbedded ? 'Tüm Dosyalar Özeti (Rapor)' : 'Tüm Dosyalar'}</span>
          </button>

          <div className="h-6 w-px bg-slate-200 dark:bg-slate-800 hidden sm:block" />

          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-mono font-black text-xs text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/60 px-2.5 py-1 rounded-lg border border-blue-200 dark:border-blue-800">
                {dosyaNo}
              </span>
              <h2 className="text-lg sm:text-xl font-black text-slate-800 dark:text-white tracking-tight">
                {isTanimi}
              </h2>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Buradaki değişiklikler <strong>yalnızca aktif dosyayı etkiler</strong>. Yeni dosyada personeller en sonki dosyaya göre manuel gelir.
            </p>
          </div>
        </div>

        {/* Sekme Değiştirici Butonları */}
        <div className="flex items-center gap-1.5 p-1 bg-slate-100 dark:bg-slate-850 border border-slate-200 dark:border-slate-700/60 rounded-2xl shrink-0 self-start lg:self-auto">
          <button
            type="button"
            onClick={() => setActiveScreenTab('kadro')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activeScreenTab === 'kadro'
                ? 'bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-sm border border-slate-200 dark:border-slate-700'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>Komisyon Kadrosu &amp; Ayarları</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveScreenTab('revizyon')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activeScreenTab === 'revizyon'
                ? 'bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 shadow-sm border border-slate-200 dark:border-slate-700'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <History className="w-4 h-4" />
            <span>🧾 Fiş Geçmişi &amp; Revizyon</span>
            <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 font-mono font-extrabold">
              {historyLogs.length}
            </span>
          </button>
        </div>
      </div>

      {/* SEKME 1: KOMİSYON KADROSU VE DÜZENLEME EKRANI */}
      {activeScreenTab === 'kadro' && (
        <div className="flex-1 overflow-y-auto custom-scrollbar space-y-4 pr-1">
          <KurumInfoBar kurumInfo={kurumInfo} />

          {sourceDossierInfo && (
            <div className="flex items-center gap-2.5 p-3.5 rounded-xl bg-blue-50/90 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800/60 text-xs text-blue-700 dark:text-blue-300 shadow-2xs">
              <span className="font-bold shrink-0">💡 Otomatik Kadro Aktarımı:</span>
              <span>
                Bu dosyada henüz komisyon tanımlanmadığı için bir önceki dosyanız olan{' '}
                <strong>{sourceDossierInfo.dosyaNo}</strong> komisyon kadrosu varsayılan olarak
                yüklendi. Düzenleme yapabilir veya doğrudan &quot;Kaydet&quot; butonuna
                basabilirsiniz.
              </span>
            </div>
          )}

          {/* Piyasa vs Muayene Sekmeleri */}
          <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
              <KomisyonAtamaTabs
                activeTab={komisyonType}
                onSelectTab={setKomisyonType}
                alimYontemi={alimYontemi}
              />
              <KomisyonSyncToggle
                checked={syncToGlobalCommission}
                onChange={setSyncToGlobalCommission}
              />
            </div>

            <KomisyonOverlapWarning warnings={overlapWarnings} />

            {/* Üye Listesi Tablosu */}
            <div className="space-y-2">
              <KomisyonAtamaTable
                rows={currentRows}
                personeller={personeller}
                gorevler={gorevler}
                activeTab={komisyonType}
                alimYontemi={alimYontemi}
                onPersonelChange={handlePersonelChange}
                onGorevChange={handleGorevChange}
                onToggleBelgedeGoster={handleToggleBelgedeGoster}
                onRowFieldChange={handleRowFieldChange}
                onAddRow={handleAddRow}
                onRemoveRow={handleRemoveRow}
              />
            </div>

            {/* Alt İşlem Butonları (Her Zaman Altta Sabit & Görünür) */}
            <div className="sticky bottom-0 z-20 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md pt-3 pb-1 -mx-4 px-4 border-t border-slate-200 dark:border-slate-800 rounded-b-2xl shadow-[0_-4px_12px_-4px_rgba(0,0,0,0.06)]">
              <KomisyonAtamaFooter
                activeTab={komisyonType}
                alimYontemi={alimYontemi}
                loading={atamaLoading}
                saving={saving}
                saveSuccess={saveSuccess}
                onOpenDoc={handleOpenDoc}
                onSyncFromKomisyonYonetimi={handleSyncFromKomisyonYonetimi}
                onSeedDefaultCommissions={handleSeedDefaultCommissions}
                onCopyFromLastDossier={handleCopyFromLastDossier}
                onApplyToAllDossiers={handleApplyToAllDossiers}
                onSave={() => onSaveWithRefresh(komisyonType)}
              />
            </div>
          </div>
        </div>
      )}

      {/* SEKME 2: FİŞ BAZLI REVİZYON VE ZAMAN ÇİZELGESİ EKRANI */}
      {activeScreenTab === 'revizyon' && (
        <div className="flex-1 overflow-y-auto custom-scrollbar space-y-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800 gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                <History className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-800 dark:text-slate-100">
                  Fiş Bazlı Komisyon İşlem &amp; Revizyon Tarihçesi
                </h3>
                <p className="text-xs text-slate-500">
                  Bu dosyada yapılan tüm komisyon atamaları ve aktarımlar <strong>İşlem Fişi</strong>{' '}
                  olarak kaydedilmiştir. İstediğiniz fişteki kadroyu tek tıkla geri yükleyebilir veya
                  tüm dosyalara uygulayabilirsiniz.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => refetchHistory()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-800 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-50 transition-colors cursor-pointer self-start sm:self-auto"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Yenile
            </button>
          </div>

          {fisFeedback && (
            <div className="flex items-center gap-2 p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs font-bold animate-in fade-in">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{fisFeedback}</span>
            </div>
          )}

          {isHistoryLoading ? (
            <div className="p-12 text-center text-xs text-slate-400">Fiş tarihçesi yükleniyor...</div>
          ) : historyLogs.length === 0 ? (
            <div className="p-16 text-center text-xs text-slate-400 dark:text-slate-500 bg-slate-50/50 dark:bg-slate-950/30 border border-dashed border-slate-200 dark:border-slate-800 rounded-2xl space-y-2">
              <History className="w-8 h-8 mx-auto text-slate-300 dark:text-slate-600" />
              <p className="font-semibold">Bu dosyaya ait henüz bir komisyon işlem fişi oluşmadı.</p>
              <p className="text-[11px] text-slate-400">
                Komisyon kadrosunda herhangi bir değişiklik yapıp kaydettiğinizde otomatik işlem fişi
                oluşturulur.
              </p>
            </div>
          ) : (
            <div className="relative pl-6 space-y-6 before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200 dark:before:bg-slate-800">
              {historyLogs.map((log: any) => {
                let membersData: any[] = []
                try {
                  membersData = JSON.parse(log.snapshot_data || '[]')
                } catch (_) {
                  membersData = []
                }

                const fisNoFromSnapshot =
                  Array.isArray(membersData) && membersData[0]?.fisNo ? membersData[0].fisNo : null
                const fisBadgeText = fisNoFromSnapshot || `FİŞ #${String(log.id).padStart(4, '0')}`
                const cleanIslemTuru = String(log.islem_turu || 'Güncelleme').replace(
                  /^\[FIS-[^\]]+\]\s*/i,
                  ''
                )

                const komTurStr = String(log.komisyon_turu || '').toLowerCase()
                const isYaklasik =
                  komTurStr === 'yaklasik_maliyet' ||
                  komTurStr.includes('maliyet') ||
                  komTurStr.includes('fiyat')
                const isGenel = komTurStr.includes('genel')

                return (
                  <div key={log.id} className="relative group">
                    {/* Timeline Node */}
                    <div className="absolute -left-7.75 top-2.5 w-4 h-4 rounded-full bg-white dark:bg-slate-900 border-2 border-indigo-500 group-hover:scale-125 transition-transform ring-2 ring-indigo-100 dark:ring-indigo-950" />

                    <div className="bg-slate-50/80 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800/80 rounded-2xl p-4 sm:p-5 shadow-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-dashed border-slate-200/80 dark:border-slate-800/80 pb-2.5 mb-3">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono font-black text-xs text-amber-800 dark:text-amber-300 bg-amber-100 dark:bg-amber-950/80 px-2.5 py-0.5 rounded-md border border-amber-300 dark:border-amber-800">
                            🧾 {fisBadgeText}
                          </span>
                          <span
                            className={`px-2.5 py-0.5 rounded-md text-xs font-black uppercase tracking-wider border ${
                              isGenel
                                ? 'bg-indigo-100 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800'
                                : isYaklasik
                                  ? 'bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800'
                                  : 'bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                            }`}
                          >
                            {isGenel
                              ? 'Genel Komisyon Kadrosu'
                              : isYaklasik
                                ? 'Piyasa Fiyat Araştırma Kadrosu'
                                : 'Muayene & Kabul Kadrosu'}
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-slate-200 dark:bg-slate-800 text-[11px] font-bold text-slate-700 dark:text-slate-300">
                            {cleanIslemTuru}
                          </span>
                        </div>

                        <div className="flex items-center gap-2 flex-wrap">
                          <div className="flex items-center gap-1.5 text-xs text-slate-400 font-mono mr-1">
                            <Clock className="w-3.5 h-3.5 text-slate-400" />
                            <span>{new Date(log.created_at).toLocaleString('tr-TR')}</span>
                          </div>

                          {membersData.length > 0 && (
                            <>
                              <button
                                type="button"
                                disabled={isRestoringFis}
                                onClick={() => handleRestoreFis(log.id, 'single')}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 transition-colors cursor-pointer disabled:opacity-50"
                                title="Bu fişteki kadroyu bu dosyaya geri yükle"
                              >
                                <RotateCcw className="w-3 h-3" />
                                <span>Bu Dosyaya Geri Yükle</span>
                              </button>

                              <button
                                type="button"
                                disabled={isRestoringFis}
                                onClick={() => handleRestoreFis(log.id, 'all')}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800 transition-colors cursor-pointer disabled:opacity-50"
                                title="Bu fişteki kadroyu tek tıkla sistemdeki tüm dosyalara uygula"
                              >
                                <Zap className="w-3 h-3 text-amber-600" />
                                <span>Bu Fişi Tümüne Uygula</span>
                              </button>
                            </>
                          )}
                        </div>
                      </div>

                      {/* Snapshot Kadrosu */}
                      <div className="space-y-2">
                        <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                          Fiş Kadro Kalemleri ({membersData.length} Görevli)
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
                          {membersData.map((m: any, mIdx: number) => {
                            const adSoyad = m.ad_soyad || m.personel_ad_soyad || 'Atanmamış'
                            const gorevAdi = m.gorev || m.gorev_adi || m.rol || 'Üye'
                            const isAsil = m.asil_mi !== 0 && m.asli_yedek !== 'Yedek'

                            return (
                              <div
                                key={mIdx}
                                className="flex items-center justify-between p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs shadow-2xs"
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  <span
                                    className={`w-2 h-2 rounded-full shrink-0 ${
                                      isAsil ? 'bg-emerald-500' : 'bg-amber-500'
                                    }`}
                                  />
                                  <span className="font-extrabold text-slate-800 dark:text-slate-100 truncate">
                                    {adSoyad}
                                  </span>
                                </div>
                                <span className="text-[10px] text-slate-500 dark:text-slate-400 font-semibold truncate ml-2">
                                  {gorevAdi} ({isAsil ? 'Asil' : 'Yedek'})
                                </span>
                              </div>
                            )
                          })}
                        </div>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
