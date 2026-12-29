import React from 'react'
import { FolderTree } from 'lucide-react'
import { SubScreen } from '../../../SubScreens.screen'
import {
  KlasorArsivKonumCard,
  KlasorChecklistCard,
  KlasorKapakCiktiCard,
  KlasorPreviewAttachmentModal,
  KlasorStatusHeader
} from './components'
import { useKlasorVeKapaklar } from './hooks'

export function KlasorVeKapaklar(): React.JSX.Element {
  const {
    sablonsContext: {
      activeStarredDocs,
      sablons,
      ciktiLoading,
      previewModalOpen,
      setPreviewModalOpen,
      previewData,
      quickPrint,
      quickExport,
      quickOpenExternal,
      isSablonDisabled
    },
    stageSablons,
    isDosyaClosed,
    arsivLokasyon,
    setArsivLokasyon,
    klasorNo,
    setKlasorNo,
    rafNo,
    setRafNo,
    isSavingKonum,
    konumSaveSuccess,
    globalArsivLokasyonlari,
    checklist,
    globalBelgeler,
    previewAttachment,
    closeAttachmentPreview,
    handleAddLocationToSettings,
    handleToggleChecklist,
    handleRemoveItem,
    handleAddFromGlobal,
    handleAddCustomItem,
    handleMoveUp,
    handleMoveDown,
    handleSaveKonum,
    handleToggleDosyaClosed,
    handlePreviewAttachment,
    handleOpenExternal,
    handleCustomSablonPreview
  } = useKlasorVeKapaklar()

  return (
    <SubScreen
      title="Klasör & Kapaklar"
      icon={FolderTree}
      description="İhale kapağı, kapak içi indeks şablonu ve fiziksel arşiv dosyalarınızı hazırlayabilirsiniz. Süreci tamamlayıp dosyayı kapatabilirsiniz."
      previewDocumentId={
        previewModalOpen && previewData?.dosyaAdi ? previewData.dosyaAdi : null
      }
      onClosePreview={() => setPreviewModalOpen(false)}
    >
      <div className="flex flex-col gap-6 animate-in fade-in duration-300">
        <KlasorStatusHeader
          isDosyaClosed={isDosyaClosed}
          onToggleDosyaClosed={handleToggleDosyaClosed}
        />

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="flex flex-col gap-6">
            <KlasorChecklistCard
              checklist={checklist}
              isDosyaClosed={isDosyaClosed}
              onToggleChecklist={handleToggleChecklist}
              onRemoveItem={handleRemoveItem}
              onAddFromGlobal={handleAddFromGlobal}
              onAddCustomItem={handleAddCustomItem}
              onMoveUp={handleMoveUp}
              onMoveDown={handleMoveDown}
              globalBelgeler={globalBelgeler}
              onPreviewAttachment={handlePreviewAttachment}
            />
          </div>

          <div className="flex flex-col gap-6">
            <KlasorArsivKonumCard
              isDosyaClosed={isDosyaClosed}
              arsivLokasyon={arsivLokasyon}
              klasorNo={klasorNo}
              rafNo={rafNo}
              globalArsivLokasyonlari={globalArsivLokasyonlari}
              onArsivLokasyonChange={setArsivLokasyon}
              onKlasorNoChange={setKlasorNo}
              onRafNoChange={setRafNo}
              onSaveKonum={handleSaveKonum}
              onAddLocation={handleAddLocationToSettings}
              isSaving={isSavingKonum}
              saveSuccess={konumSaveSuccess}
            />

            <KlasorKapakCiktiCard
              stageSablons={stageSablons}
              sablons={sablons}
              activeStarredDocs={activeStarredDocs}
              ciktiLoading={ciktiLoading}
              handleOpenPreviewForSablon={handleCustomSablonPreview}
              quickPrint={quickPrint}
              quickExport={quickExport}
              quickOpenExternal={quickOpenExternal}
              isSablonDisabled={isSablonDisabled}
            />
          </div>
        </div>

        <KlasorPreviewAttachmentModal
          previewAttachment={previewAttachment}
          onClose={closeAttachmentPreview}
          onOpenExternal={handleOpenExternal}
        />
      </div>
    </SubScreen>
  )
}
