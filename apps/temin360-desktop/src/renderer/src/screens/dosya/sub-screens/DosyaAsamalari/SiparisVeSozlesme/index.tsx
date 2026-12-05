import React, { useMemo } from 'react'
import { FileCheck } from 'lucide-react'
import { matchesStageCategory } from '@temin360/direct-procurement-core'
import { SubScreen } from '../../../SubScreens.screen'
import { useDosyaAsamasiSablons } from '../useDosyaAsamasiSablons'
import {
  SiparisGuardWarning,
  SiparisKazananFirmaCard,
  SiparisVeSozlesmeSteps
} from './components'
import { useSiparisDocumentOpener, useSiparisVeSozlesmeData } from './hooks'

export function SiparisVeSozlesme(): React.JSX.Element {
  const {
    sablons,
    previewModalOpen,
    setPreviewModalOpen,
    previewData,
    handleOpenPreviewForSablon
  } = useDosyaAsamasiSablons()

  const stageSablons = useMemo(
    () => sablons.filter((s) => matchesStageCategory(s, 3)),
    [sablons]
  )

  const {
    activeDosyaId,
    kazananFirmaId,
    kazananFirmaUnvan,
    firmaStats,
    islemlerData,
    sonucOnayEkler,
    savedFeedback,
    formatCurrency,
    handleUpdateTeslimGunu,
    handleUpdateTeslimTarihi,
    handleToggleSozlesme,
    handleUpdateEkler
  } = useSiparisVeSozlesmeData()

  const docOpener = useSiparisDocumentOpener({
    stageSablons,
    activeDosyaId,
    sonucOnayEkler,
    islemlerData,
    kazananFirmaId,
    kazananFirmaUnvan,
    handleOpenPreviewForSablon
  })

  return (
    <SubScreen
      title="Yüklenici & Sipariş İşlemleri"
      icon={FileCheck}
      description="Doğrudan temin sonuç onay belgesi, kabul edilen teklif mektubu ve sipariş formu süreçlerinizi bu panelden yönetebilirsiniz."
      previewDocumentId={
        previewModalOpen && previewData?.dosyaAdi ? previewData.dosyaAdi : null
      }
      onClosePreview={() => setPreviewModalOpen(false)}
    >
      {kazananFirmaId === undefined && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 shadow-sm flex items-center justify-center">
          <div className="w-5 h-5 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
          <span className="ml-3 text-sm text-slate-500">Kontrol ediliyor...</span>
        </div>
      )}

      {kazananFirmaId === null && <SiparisGuardWarning />}

      {kazananFirmaId && (
        <div className="flex flex-col gap-4 animate-in fade-in duration-300">
          <SiparisKazananFirmaCard
            kazananFirmaUnvan={kazananFirmaUnvan}
            firmaStats={firmaStats}
            islemlerData={islemlerData}
            formatCurrency={formatCurrency}
            onToggleSozlesme={handleToggleSozlesme}
            onPrintResultApproval={docOpener.handleOpenSonucOnay}
            onPrintAcceptanceLetter={docOpener.handleOpenKabulMektubu}
            onPrintOrderForm={docOpener.handleOpenSiparisFormu}
            onPrintButceSorgusu={docOpener.handleOpenButceSorgusu}
            onPrintContractInvitation={docOpener.handleOpenDavetMektubu}
            onPrintContract={docOpener.handleOpenStandartSozlesme}
            onPrintContractAlternative={docOpener.handleOpenAlternatifSozlesme}
            onPrintContractLong={docOpener.handleOpenUzunFormSozlesme}
          />

          <SiparisVeSozlesmeSteps
            kazananFirmaUnvan={kazananFirmaUnvan}
            firmaStats={firmaStats}
            islemlerData={islemlerData}
            sonucOnayEkler={sonucOnayEkler}
            savedFeedback={savedFeedback}
            formatCurrency={formatCurrency}
            handleUpdateTeslimGunu={handleUpdateTeslimGunu}
            handleUpdateTeslimTarihi={handleUpdateTeslimTarihi}
            handleToggleSozlesme={handleToggleSozlesme}
            handleUpdateEkler={handleUpdateEkler}
            handleOpenSonucOnay={docOpener.handleOpenSonucOnay}
            handleOpenButceSorgusu={docOpener.handleOpenButceSorgusu}
            handleOpenKabulMektubu={docOpener.handleOpenKabulMektubu}
            handleOpenDavetMektubu={docOpener.handleOpenDavetMektubu}
            handleOpenStandartSozlesme={docOpener.handleOpenStandartSozlesme}
            handleOpenAlternatifSozlesme={docOpener.handleOpenAlternatifSozlesme}
            handleOpenUzunFormSozlesme={docOpener.handleOpenUzunFormSozlesme}
          />
        </div>
      )}
    </SubScreen>
  )
}
