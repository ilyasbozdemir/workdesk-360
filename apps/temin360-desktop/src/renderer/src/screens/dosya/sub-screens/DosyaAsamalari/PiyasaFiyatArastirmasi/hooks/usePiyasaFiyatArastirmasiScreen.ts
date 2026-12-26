import { useEffect, useMemo, useState } from 'react'
import {
  hasSubmittedFirmPrices,
  isLowestPriceBasis,
  isSameProcurementFirm,
  normalizePricingBasis
} from '@temin360/direct-procurement-core'
import { useSettingsStore } from '../../../../../../store/settingsStore'
import { usePiyasaFiyatArastirmasiDashboard } from './usePiyasaFiyatArastirmasiDashboard'

export function usePiyasaFiyatArastirmasiScreen(
  logic: any,
  options?: { initialSection?: 'matrix' | 'firms' }
) {
  const {
    sablonsContext: {
      activeStarredDocs,
      handleOpenPreviewForSablon,
      quickPrint,
      quickExport,
      quickOpenExternal,
      sablons,
      ciktiLoading,
      isSablonDisabled
    },
    invitedFirms,
    allPoolFirms,
    items,
    bids,
    hesaplamaEsasi,
    setHesaplamaEsasi,
    setIsFormOpen,
    handleNewDocument,
    handleAddSingleFirm,
    handleCreateNewFirm,
    handleRemoveFirm,
    setIsFirmModalOpen,
    handleSaveToDosya,
    getEstimatedCostTotal,
    manualWinnerFirmaId,
    handleSetWinnerFirma,
    lowestTotalFirmaId,
    savedDocuments,
    stageSablons,
    handleUpdateDocumentDate,
    handleDeleteDocument,
    piyasaFiyatOnayDurumu,
    togglePiyasaFiyatOnay
  } = logic

  const { disableDocumentGuidance } = useSettingsStore()

  const [activeFormTab, setActiveFormTab] = useState<'firms' | 'matrix' | 'comparison'>(() =>
    invitedFirms.length > 0 ? 'matrix' : 'firms'
  )
  const [activeActionDropdown, setActiveActionDropdown] = useState<string | null>(null)
  const [isFormFullscreen] = useState<boolean>(false)
  const [dashboardViewMode, setDashboardViewMode] = useState<'documents' | 'prices'>('documents')
  const [docViewMode, setDocViewMode] = useState<'grid' | 'list' | 'table'>(() => {
    try {
      return (localStorage.getItem('dta_doc_view_mode') as any) || 'grid'
    } catch {
      return 'grid'
    }
  })
  const [activeSection, setActiveSection] = useState<'matrix' | 'firms'>(
    options?.initialSection ?? 'firms'
  )

  useEffect(() => {
    if (options?.initialSection) {
      setActiveSection(options.initialSection)
    }
  }, [options?.initialSection])
  const [isEditingPrices, setIsEditingPrices] = useState<boolean>(true)
  const [isWarningModalOpen, setIsWarningModalOpen] = useState<boolean>(false)
  const [isResetConfirmOpen, setIsResetConfirmOpen] = useState<boolean>(false)
  const [pendingAction, setPendingAction] = useState<(() => void) | null>(null)

  const changeDocViewMode = (mode: 'grid' | 'list' | 'table'): void => {
    setDocViewMode(mode)
    try {
      localStorage.setItem('dta_doc_view_mode', mode)
    } catch (e) {
      console.error(e)
    }
  }

  const hasPricesEntered = useMemo(() => hasSubmittedFirmPrices(invitedFirms), [invitedFirms])
  const isApproved = piyasaFiyatOnayDurumu === 'onaylandi'

  // Dosya değiştiğinde teklif giriş tablosunu varsayılan olarak açık tut (fiyatlar gizlenmesin)
  useEffect(() => {
    setIsEditingPrices(true)
  }, [logic.activeDosyaId])

  // Henüz fiyat girilmemişken matris otomatik açıldığında, ilk fiyat girilince matris kapanmasın
  useEffect(() => {
    if (!isApproved && invitedFirms.length > 0 && items.length > 0 && !hasPricesEntered) {
      setIsEditingPrices(true)
    }
  }, [isApproved, invitedFirms.length, items.length, hasPricesEntered])

  const showEditableMatrix =
    !isApproved &&
    invitedFirms.length > 0 &&
    items.length > 0 &&
    (isEditingPrices || !hasPricesEntered)

  const handleProtectedAction = (action: () => void): void => {
    if (isApproved) {
      setPendingAction(() => action)
      setIsWarningModalOpen(true)
    } else {
      action()
    }
  }

  const handleConfirmWarning = async (): Promise<void> => {
    if (togglePiyasaFiyatOnay) {
      await togglePiyasaFiyatOnay()
    }
    setIsWarningModalOpen(false)
    if (pendingAction) {
      pendingAction()
      setPendingAction(null)
    }
  }

  const dashboardHelpers = usePiyasaFiyatArastirmasiDashboard({
    stageDocs: savedDocuments,
    stageSablons,
    sablons,
    activeStarredDocs,
    ciktiLoading,
    handleOpenPreviewForSablon,
    quickPrint,
    quickExport,
    quickOpenExternal,
    isSablonDisabled,
    disableDocumentGuidance,
    invitedFirms,
    allPoolFirms,
    handleAddSingleFirm,
    handleCreateNewFirm,
    handleRemoveFirm,
    items,
    bids,
    setActiveFormTab,
    activeActionDropdown,
    setActiveActionDropdown,
    handleUpdateDocumentDate,
    handleDeleteDocument,
    setIsFirmModalOpen,
    handleSaveToDosya,
    getEstimatedCostTotal,
    manualWinnerFirmaId,
    handleSetWinnerFirma,
    lowestTotalFirmaId,
    hesaplamaEsasi,
    setHesaplamaEsasi,
    setIsFormOpen,
    handleNewDocument,
    dashboardViewMode,
    setDashboardViewMode,
    docViewMode,
    changeDocViewMode
  })

  const normalizedEsas = useMemo(() => normalizePricingBasis(hesaplamaEsasi), [hesaplamaEsasi])
  const isLowestBasis = isLowestPriceBasis(hesaplamaEsasi)

  const isLowestAlreadyWinner = useMemo(
    () => isSameProcurementFirm(dashboardHelpers.activeWinnerFirma, dashboardHelpers.lowestBidFirm),
    [dashboardHelpers.activeWinnerFirma, dashboardHelpers.lowestBidFirm]
  )

  return {
    disableDocumentGuidance,
    activeFormTab,
    setActiveFormTab,
    isFormFullscreen,
    activeSection,
    setActiveSection,
    isEditingPrices,
    setIsEditingPrices,
    isWarningModalOpen,
    setIsWarningModalOpen,
    isResetConfirmOpen,
    setIsResetConfirmOpen,
    setPendingAction,
    hasPricesEntered,
    isApproved,
    showEditableMatrix,
    normalizedEsas,
    isLowestBasis,
    isLowestAlreadyWinner,
    handleProtectedAction,
    handleConfirmWarning,
    ...dashboardHelpers
  }
}
