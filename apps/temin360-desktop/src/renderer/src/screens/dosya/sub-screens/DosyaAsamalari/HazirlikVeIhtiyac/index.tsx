import React from 'react'
import { Package } from 'lucide-react'
import { normalizeDocumentCode } from '@temin360/direct-procurement-core'
import { SubScreen } from '../../../SubScreens.screen'
import { STEP_LABELS } from '../../../../../constants/stepLabels'
import { MalzemeEkleModal } from '../../components/MalzemeListesi/MalzemeEkleModal'
import { MalzemeTablosu } from '../../components/MalzemeListesi/MalzemeTablosu'
import { DossierDiagnosticsBanner } from '../components/DossierDiagnosticsBanner'
import { OnayBelgesiChecklistCard } from './components/OnayBelgesiChecklistCard'
import { useOnayBelgesiChecklist } from './hooks/useOnayBelgesiChecklist'
import type { OnayChecklistItemVM } from './onayBelgesiChecklist.vm'
import { useHazirlikVeIhtiyac } from './hooks'

export function HazirlikVeIhtiyac(): React.JSX.Element {
  const {
    activeDosyaId,
    activeDosya,
    activeStarredDocs,
    sablons,
    stageSablons,
    dagitimSablons,
    ciktiLoading,
    previewModalOpen,
    setPreviewModalOpen,
    previewData,
    handleOpenPreviewForSablon,
    quickPrint,
    quickExport,
    quickOpenExternal,
    isSablonDisabled,
    malzemeState,
    isYapim,
    isHizmet
  } = useHazirlikVeIhtiyac()

  const checklistVm = useOnayBelgesiChecklist({
    activeDosya,
    items: malzemeState.items,
    snapshotDocuments: malzemeState.snapshotDocuments
  })

  // VM'deki aksiyonları mevcut ekran yeteneklerine bağlar (UI iş mantığı içermez).
  const handleChecklistAction = (item: OnayChecklistItemVM): void => {
    const action = item.action
    if (!action) return

    if (action.kind === 'add-item') {
      malzemeState.setIsAddModalOpen(true)
      return
    }

    if (action.kind === 'open-document') {
      const targetCode = normalizeDocumentCode(action.documentCode)
      const target = sablons.find((s) => {
        const code = normalizeDocumentCode(s.dosya_adi || s.ad || '')
        return code === targetCode || code.includes(targetCode) || targetCode.includes(code)
      })
      if (target) handleOpenPreviewForSablon(target, target.ad || 'Belge')
    }
  }

  return (
    <SubScreen
      title={
        isYapim
          ? 'İmalat / Poz Listesi & Maliyet & Onay'
          : isHizmet
            ? 'Hizmet Listesi & Maliyet & Onay'
            : STEP_LABELS.STEP_1
      }
      icon={Package}
      description={
        isYapim
          ? 'Dosyanıza ait inşaat, tesisat ve onarım imalat kalemlerini (Bakanlık/ÇŞB Poz No) ekleyebilir, yaklaşık maliyet ve onay süreçlerini yönetebilirsiniz.'
          : isHizmet
            ? 'Dosyanıza ait hizmet kalemlerini ve faaliyet kapsamını ekleyebilir, piyasa fiyat araştırması ve onay süreçlerini yönetebilirsiniz.'
            : 'Dosyanıza malzeme ve tüketim kalemi ekleyebilir ve yönetebilirsiniz. Son Alım Fiyat Cetveli şablonu sayesinde geçmiş alım analiz verileri otomatik listelenir.'
      }
      previewDocumentId={
        previewModalOpen && previewData?.dosyaAdi ? previewData.dosyaAdi : null
      }
      onClosePreview={() => setPreviewModalOpen(false)}
    >
      <DossierDiagnosticsBanner ekran="hazirlik" />
      <OnayBelgesiChecklistCard vm={checklistVm} onAction={handleChecklistAction} />
      <MalzemeEkleModal state={malzemeState} activeDosya={activeDosya} />

      <MalzemeTablosu
        state={malzemeState}
        stageSablons={stageSablons}
        dagitimSablons={dagitimSablons}
        sablons={sablons}
        onSablonClick={handleOpenPreviewForSablon}
        ciktiLoading={ciktiLoading}
        activeStarredDocs={activeStarredDocs}
        onQuickPrint={quickPrint}
        onExport={quickExport}
        onOpenExternal={quickOpenExternal}
        isSablonDisabled={isSablonDisabled}
        activeDosya={activeDosya}
        activeDosyaId={activeDosyaId}
      />
    </SubScreen>
  )
}
