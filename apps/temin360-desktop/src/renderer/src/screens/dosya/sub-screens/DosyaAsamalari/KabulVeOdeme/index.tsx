import React, { useEffect } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { CreditCard, FileCheck, PackageCheck, Users } from 'lucide-react'
import { APP_ROUTES } from '@renderer/constants/routeConstants'
import { isMalAlimiThreeStep } from '../../../components/ProcessStepper/steps.config'
import { SubScreen } from '../../../SubScreens.screen'
import { PrintDropdownButton } from '../../../components/PrintDropdownButton'
import { TifOlusturModal } from '../../../../../components/ui/TifOlusturModal'
import { Button } from '../../../../../components/ui/Button'
import { KomisyonAtamaModal } from '../../components/MalzemeListesi/components/KomisyonAtamaModal'
import {
  KabulGuardWarning,
  KabulTutanaklariListCard,
  KabulTutanakModal,
  KabulYukleniciCard
} from './components'
import { useKabulVeOdemeData } from './hooks'

interface KabulVeOdemeProps {
  embedded?: boolean
}

export function KabulVeOdeme({ embedded = false }: KabulVeOdemeProps = {}): React.JSX.Element {
  const navigate = useNavigate()
  const {
    activeDosyaId,
    dosyaContext,
    dosyaKalemler,
    disableDocumentGuidance,
    activeStarredDocs,
    sablons,
    stageSablons,
    ciktiLoading,
    previewModalOpen,
    setPreviewModalOpen,
    previewData,
    handleOpenPreviewForSablon,
    quickPrint,
    quickExport,
    quickOpenExternal,
    isSablonDisabled,
    kazananFirmaId,
    kazananFirmaUnvan,
    komisyonBaskani,
    komisyonUyeleri,
    teslimYeri,
    firmaStats,
    faturaNo,
    faturaTarihi,
    dosyaFaturalari,
    isTifModalOpen,
    setIsTifModalOpen,
    isKomisyonModalOpen,
    setIsKomisyonModalOpen,
    tutanaklar,
    isTutanakModalOpen,
    setIsTutanakModalOpen,
    editingTutanak,
    setEditingTutanak,
    isMal,
    alimTuru,
    handleOpenAddTutanak,
    handleOpenEditTutanak,
    handleSaveTutanak,
    handleDeleteTutanak,
    handleBulkDeleteTutanaklar,
    handleToggleApproveTutanak,
    handleBulkApproveTutanaklar,
    handleQuickPreview,
    handleReloadKomisyon,
    formatCurrency,
    formatDate
  } = useKabulVeOdemeData()

  const isYapim = alimTuru === 'yapim'
  const isHizmet = alimTuru === 'hizmet'
  const isMalStandalone = !embedded && isMalAlimiThreeStep(alimTuru)

  useEffect(() => {
    if (isMalStandalone) {
      navigate({ to: `${APP_ROUTES.SIPARIS_VE_SOZLESME}?tab=kabul` as any, replace: true })
    }
  }, [isMalStandalone, navigate])

  const content = (
    <>
      {kazananFirmaId === undefined && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 shadow-sm flex items-center justify-center">
          <div className="w-5 h-5 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
          <span className="ml-3 text-sm text-slate-500">Kontrol ediliyor...</span>
        </div>
      )}

      {kazananFirmaId === null && <KabulGuardWarning />}

      {kazananFirmaId !== undefined && (
        <div
          className={`flex flex-col gap-6 animate-in fade-in duration-300 transition-opacity ${
            !kazananFirmaId ? 'opacity-55 pointer-events-none select-none' : ''
          }`}
          aria-disabled={!kazananFirmaId}
        >
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800/60 pb-5">
            <div className="flex items-center gap-2 flex-wrap">
              <Button
                disabled={!kazananFirmaId}
                onClick={() => setIsKomisyonModalOpen(true)}
                className="gap-2 bg-blue-600 hover:bg-blue-700 text-white shadow-sm text-xs font-bold py-2.5 px-4 rounded-xl shrink-0 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                title="Muayene ve Kabul Komisyonunu Düzenle / Üyeleri Gör"
              >
                <Users className="w-4 h-4" />
                Kabul Komisyonu
              </Button>

              <Button
                disabled={!kazananFirmaId}
                onClick={() => handleQuickPreview('ihale-komisyon-karari')}
                className="gap-2 bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm text-xs font-bold py-2.5 px-4 rounded-xl shrink-0 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                title="İhale Komisyon Kararını Önizle ve Yazdır"
              >
                <FileCheck className="w-4 h-4" />
                İhale Komisyon Kararı
              </Button>

              {isMal && (
                <Button
                  disabled={!kazananFirmaId}
                  onClick={() => setIsTifModalOpen(true)}
                  className="gap-2 bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm text-xs font-bold py-2.5 px-4 rounded-xl shrink-0 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                  title="Taşınır İşlem Fişi (TİF) Oluştur ve Ambara Aktar"
                >
                  <PackageCheck className="w-4 h-4" />
                  TİF Oluştur &amp; Ambara Aktar
                </Button>
              )}
            </div>

            {stageSablons.length > 0 && (
              <div className="shrink-0 self-start md:self-center">
                <PrintDropdownButton
                  kategori="4-kabul-ve-odeme-islemleri"
                  sablons={sablons}
                  overrideSablons={stageSablons}
                  activeStarredDocs={activeStarredDocs}
                  ciktiLoading={ciktiLoading}
                  handleOpenPreviewForSablon={handleOpenPreviewForSablon}
                  quickPrint={quickPrint}
                  quickExport={quickExport}
                  quickOpenExternal={quickOpenExternal}
                  isSablonDisabled={isSablonDisabled}
                  buttonHeightClass="h-10"
                  variant={disableDocumentGuidance ? 'dark' : 'default'}
                  label={
                    disableDocumentGuidance ? 'Belge İşlemleri' : 'Belgeleri İncele ve Çıktı Al'
                  }
                />
              </div>
            )}
          </div>

          <KabulYukleniciCard
            kazananFirmaUnvan={kazananFirmaUnvan}
            firmaStats={firmaStats}
            alimTuru={alimTuru}
            isMal={isMal}
            isHizmet={isHizmet}
            isYapim={isYapim}
            formatCurrency={formatCurrency}
            formatDate={formatDate}
            onOpenAddTutanak={handleOpenAddTutanak}
            onOpenPreview={handleQuickPreview}
            onOpenKomisyonModal={() => setIsKomisyonModalOpen(true)}
          />

          <KabulTutanaklariListCard
            kazananFirmaUnvan={kazananFirmaUnvan}
            firmaStats={firmaStats}
            faturaNo={faturaNo}
            faturaTarihi={faturaTarihi}
            komisyonBaskani={komisyonBaskani}
            komisyonUyeleri={komisyonUyeleri}
            teslimYeri={teslimYeri}
            dosyaNo={dosyaContext?.dosya_no}
            alimTuru={alimTuru}
            tutanaklar={tutanaklar}
            onOpenAddTutanak={handleOpenAddTutanak}
            onEditTutanak={handleOpenEditTutanak}
            onDeleteTutanak={handleDeleteTutanak}
            onBulkDeleteTutanaklar={handleBulkDeleteTutanaklar}
            onToggleApproveTutanak={handleToggleApproveTutanak}
            onBulkApproveTutanaklar={handleBulkApproveTutanaklar}
            onOpenPreview={handleQuickPreview}
            onOpenTifModal={() => setIsTifModalOpen(true)}
            onOpenKomisyonModal={() => setIsKomisyonModalOpen(true)}
            onSaveTutanak={handleSaveTutanak}
          />
        </div>
      )}

      <TifOlusturModal
        isOpen={isTifModalOpen}
        onClose={() => setIsTifModalOpen(false)}
        teminDosyaId={activeDosyaId || 0}
        dosyaNo={dosyaContext?.dosya_no}
        dosyaAdi={dosyaContext?.dosya_adi}
      />

      <KomisyonAtamaModal
        isOpen={isKomisyonModalOpen}
        onClose={async () => {
          setIsKomisyonModalOpen(false)
          await handleReloadKomisyon()
        }}
        initialType="muayene_kabul"
        activeDosyaId={activeDosyaId}
        onOpenDocument={(doc) => handleQuickPreview(doc)}
      />

      <KabulTutanakModal
        isOpen={isTutanakModalOpen}
        onClose={() => {
          setIsTutanakModalOpen(false)
          setEditingTutanak(null)
        }}
        onSave={handleSaveTutanak}
        initialTutanak={editingTutanak}
        existingTutanaklar={tutanaklar}
        firmaId={kazananFirmaId ?? undefined}
        existingFaturalar={dosyaFaturalari}
        defaultTutar={firmaStats.teklifToplami || undefined}
        defaultFaturaNo={faturaNo}
        defaultFaturaTarihi={faturaTarihi}
        defaultTeslimYeri={teslimYeri}
        defaultTeslimAlan={komisyonBaskani}
        alimTuru={alimTuru}
        dosyaKalemler={
          dosyaKalemler && dosyaKalemler.length > 0 ? dosyaKalemler : dosyaContext?.kalemler || []
        }
      />
    </>
  )

  if (embedded) {
    return content
  }

  return (
    <SubScreen
      title="Muayene & Kabul & Ödeme İşlemleri"
      icon={CreditCard}
      description="Muayene kabul tutanağı, hakediş raporu, taşınır işlem fişi (TİF) ve ödeme emri belgesi gibi evrakları düzenleyebilir, kabul ve ödeme süreçlerinizi tamamlayabilirsiniz."
      previewDocumentId={previewModalOpen && previewData?.dosyaAdi ? previewData.dosyaAdi : null}
      onClosePreview={() => setPreviewModalOpen(false)}
    >
      {content}
    </SubScreen>
  )
}
