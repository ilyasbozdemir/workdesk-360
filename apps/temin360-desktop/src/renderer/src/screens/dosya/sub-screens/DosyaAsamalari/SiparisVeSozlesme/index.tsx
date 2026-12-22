import React, { useEffect, useMemo, useState } from 'react'
import { useRouterState } from '@tanstack/react-router'
import { CreditCard, FileCheck, FileSignature } from 'lucide-react'
import { matchesStageCategory } from '@temin360/direct-procurement-core'
import { SubScreen } from '../../../SubScreens.screen'
import {
  isMalAlimiThreeStep,
  MAL_ALIMI_STEPS,
  STEPS
} from '../../../components/ProcessStepper/steps.config'
import { useStepGuards } from '../../../components/ProcessStepper/useStepGuards'
import { useDosyaAsamasiSablons } from '../useDosyaAsamasiSablons'
import { KabulVeOdeme } from '../KabulVeOdeme'
import { DossierDiagnosticsBanner } from '../components/DossierDiagnosticsBanner'
import {
  SiparisGuardWarning,
  SiparisKazananFirmaCard,
  SiparisVeSozlesmeSteps
} from './components'
import { SiparisVeSozlesmeV2 } from './SiparisVeSozlesmeV2'
import { useSiparisDocumentOpener, useSiparisVeSozlesmeData } from './hooks'

const VIEW_VERSION_KEY = 'temin360_siparis_view_version'

export function SiparisVeSozlesme(): React.JSX.Element {
  const {
    sablons,
    dosyaContext,
    previewModalOpen,
    setPreviewModalOpen,
    previewData,
    handleOpenPreviewForSablon
  } = useDosyaAsamasiSablons()
  const routerSearch = useRouterState({ select: (s) => s.location.searchStr || '' })
  const [viewVersion, setViewVersion] = useState<'v1' | 'v2'>(() => {
    try {
      const saved = localStorage.getItem(VIEW_VERSION_KEY)
      return saved === 'v2' ? 'v2' : 'v1'
    } catch {
      return 'v1'
    }
  })

  const handleChangeViewVersion = (next: 'v1' | 'v2'): void => {
    setViewVersion(next)
    try {
      localStorage.setItem(VIEW_VERSION_KEY, next)
    } catch {
      // ignore storage errors
    }
  }
  const [activeMalTab, setActiveMalTab] = useState<'siparis' | 'kabul'>(() => {
    const params = new URLSearchParams(
      routerSearch || (typeof window !== 'undefined' ? window.location.hash.split('?')[1] || '' : '')
    )
    return params.get('tab') === 'kabul' ? 'kabul' : 'siparis'
  })

  useEffect(() => {
    const params = new URLSearchParams(
      routerSearch || (typeof window !== 'undefined' ? window.location.hash.split('?')[1] || '' : '')
    )
    if (params.get('tab') === 'kabul') {
      setActiveMalTab('kabul')
    } else if (params.get('tab') === 'siparis') {
      setActiveMalTab('siparis')
    }
  }, [routerSearch])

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

  const { context: stepGuardContext } = useStepGuards(activeDosyaId)

  const docOpener = useSiparisDocumentOpener({
    stageSablons,
    activeDosyaId,
    sonucOnayEkler,
    islemlerData,
    kazananFirmaId,
    kazananFirmaUnvan,
    handleOpenPreviewForSablon
  })

  const isMal = isMalAlimiThreeStep(
    stepGuardContext?.dosya?.alim_turu ??
      stepGuardContext?.dosya?.tur ??
      dosyaContext?.alimTuru ??
      dosyaContext?.tur ??
      dosyaContext?.alim_turu
  )
  const showKabulTab = isMal && activeMalTab === 'kabul'

  return (
    <SubScreen
      title={isMal ? MAL_ALIMI_STEPS[2].label : STEPS[2].label}
      icon={FileCheck}
      description={
        isMal
          ? 'Mal alımı yüklenici sipariş, sözleşme, muayene kabul tutanağı, fatura ve ödeme süreçlerinizi iki ayrı sekmeden yönetebilirsiniz.'
          : 'Doğrudan temin sonuç onay belgesi, kabul edilen teklif mektubu ve sipariş formu süreçlerinizi bu panelden yönetebilirsiniz.'
      }
      previewDocumentId={
        previewModalOpen && previewData?.dosyaAdi ? previewData.dosyaAdi : null
      }
      onClosePreview={() => setPreviewModalOpen(false)}
    >
      <DossierDiagnosticsBanner ekran="siparis" />
      <div className="flex items-center justify-between gap-2 flex-wrap">
        {isMal ? (
          <div className="flex items-center gap-2 p-1 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 w-fit">
            <button
              type="button"
              onClick={() => setActiveMalTab('siparis')}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                activeMalTab === 'siparis'
                  ? 'bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-xs border border-slate-200 dark:border-slate-700'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <FileSignature className="w-3.5 h-3.5" />
              <span>Sipariş &amp; Sözleşme</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveMalTab('kabul')}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                activeMalTab === 'kabul'
                  ? 'bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-xs border border-slate-200 dark:border-slate-700'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <CreditCard className="w-3.5 h-3.5" />
              <span>Muayene, Kabul &amp; Ödeme</span>
            </button>
          </div>
        ) : (
          <div />
        )}

        {!showKabulTab && (
          <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 w-fit">
            <button
              type="button"
              onClick={() => handleChangeViewVersion('v1')}
              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                viewVersion === 'v1'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs border border-slate-200 dark:border-slate-700'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              V1 Klasik
            </button>
            <button
              type="button"
              onClick={() => handleChangeViewVersion('v2')}
              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                viewVersion === 'v2'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              V2 Yeni
            </button>
          </div>
        )}
      </div>

      {showKabulTab ? (
        <KabulVeOdeme embedded />
      ) : (
        <>
          {kazananFirmaId === undefined && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 shadow-sm flex items-center justify-center">
              <div className="w-5 h-5 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
              <span className="ml-3 text-sm text-slate-500">Kontrol ediliyor...</span>
            </div>
          )}

          {kazananFirmaId === null && <SiparisGuardWarning />}

          {kazananFirmaId && viewVersion === 'v2' && (
            <SiparisVeSozlesmeV2
              kazananFirmaId={kazananFirmaId}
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
              handleOpenSiparisFormu={docOpener.handleOpenSiparisFormu}
              handleOpenDavetMektubu={docOpener.handleOpenDavetMektubu}
              handleOpenStandartSozlesme={docOpener.handleOpenStandartSozlesme}
              handleOpenAlternatifSozlesme={docOpener.handleOpenAlternatifSozlesme}
              handleOpenUzunFormSozlesme={docOpener.handleOpenUzunFormSozlesme}
            />
          )}

          {kazananFirmaId && viewVersion === 'v1' && (
        <div className="flex flex-col gap-4 animate-in fade-in duration-300">
          <SiparisKazananFirmaCard
            kazananFirmaId={kazananFirmaId}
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
        </>
      )}
    </SubScreen>
  )
}
