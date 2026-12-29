import React from 'react'
import type { DocumentPreviewModalV3SandboxProps } from '../types'
import type { UseDocumentPreviewModalV3SandboxResult } from '../index.hooks'
import { resolveShellContainerClassName } from '../index.utils'
import { DocumentPreviewTabBar } from '../components/DocumentPreviewTabBar'
import { DocumentPreviewHeader } from '../components/DocumentPreviewHeader'
import { DocumentPreviewSidebar } from '../components/DocumentPreviewSidebar'
import { DocumentPreviewCanvas } from '../components/DocumentPreviewCanvas'
import { DocumentPreviewDebugModal } from '../components/DocumentPreviewDebugModal'
import { SandboxNoticeBanner } from './SandboxNoticeBanner'
import { CollapsedSidebarControls, SidebarResizeHandle } from './CollapsedSidebarControls'

export interface WorkspaceViewProps {
  modalProps: DocumentPreviewModalV3SandboxProps
  state: Omit<
    UseDocumentPreviewModalV3SandboxResult,
    'bodyContainerRef' | 'previewContainerRef' | 'dropdownRef'
  >
  bodyContainerRef: React.RefObject<HTMLDivElement | null>
  previewContainerRef: React.RefObject<HTMLDivElement | null>
  dropdownRef: React.RefObject<HTMLDivElement | null>
}

export function WorkspaceView({
  modalProps,
  state,
  bodyContainerRef,
  previewContainerRef,
  dropdownRef
}: WorkspaceViewProps): React.JSX.Element {
  const {
    dosyaId: propDosyaId,
    source,
    isModal = false,
    tabs,
    activeTabId,
    onSwitchTab,
    onCloseTab,
    onAddTab
  } = modalProps

  const mainContent = (
    <div
      className={resolveShellContainerClassName(state.isFullScreen, isModal)}
      onClick={(e) => (isModal || state.isFullScreen) && e.stopPropagation()}
    >
      <SandboxNoticeBanner />

      {tabs && tabs.length > 0 && onSwitchTab && onCloseTab && (
        <DocumentPreviewTabBar
          tabs={tabs}
          activeTabId={activeTabId || null}
          onSwitchTab={onSwitchTab}
          onCloseTab={onCloseTab}
          onAddTab={onAddTab}
          templateOptions={state.templateOptions}
          currentDosyaId={propDosyaId}
          onToggleBalloon={state.handleEnterBalloon}
          isFullScreen={state.isFullScreen}
          setIsFullScreen={state.setIsFullScreen}
          onClose={state.handleClose}
          stageInfo={state.stageInfo}
          disableDocumentGuidance={state.disableDocumentGuidance}
          sourceKind={source?.kind}
        />
      )}

      <DocumentPreviewHeader
        onClose={state.handleClose}
        documentTitle={state.docTitle}
        zoomMode={state.zoomMode}
        manualZoom={state.manualZoom}
        previewScale={state.previewScale}
        setZoomMode={state.setZoomMode}
        setManualZoom={state.setManualZoom}
        isFullScreen={state.isFullScreen}
        setIsFullScreen={state.setIsFullScreen}
        sidebarOpen={state.sidebarOpen}
        setSidebarOpen={state.setSidebarOpen}
        isEditingMode={state.isEditingMode}
        setIsEditingMode={state.setIsEditingMode}
        isSaving={state.isSaving}
        saveSuccess={state.saveSuccess}
        saveError={state.saveError}
        isDirty={state.isDirty}
        isLocked={state.isLocked}
        baseVersion={state.baseVersion}
        persistentDocumentId={state.persistentDocumentId}
        conflictState={state.conflictState}
        handleResolveConflict={state.handleResolveConflict}
        handleToggleLock={state.handleToggleLock}
        handleCreateIndependentCopy={state.handleCreateIndependentCopy}
        handleSaveToDb={state.handleSaveToDb}
        isPrinting={state.isPrinting}
        handlePrint={state.handlePrint}
        downloadOpen={state.downloadOpen}
        setDownloadOpen={state.setDownloadOpen}
        dropdownRef={dropdownRef}
        handleRefreshFromDb={state.handleRefreshFromDb}
        handlePdf={state.handlePdf}
        handleDocx={state.handleDocx}
        handleOpenPdfInNewTab={state.handleOpenPdfInNewTab}
        onToggleBalloon={state.handleEnterBalloon}
        dosyaId={propDosyaId}
        docKey={state.selectedDocId}
        orientation={state.orientation}
        stageInfo={state.stageInfo}
        disableDocumentGuidance={state.disableDocumentGuidance}
        nextTemplate={state.nextTemplate}
        onSelectTemplate={state.setSelectedDocId}
        kurumIci={state.kurumIci}
        onChangeKurumIci={state.handleChangeKurumIci}
      />

      <div ref={bodyContainerRef} className="flex-1 flex overflow-hidden min-h-0 relative z-0">
        <DocumentPreviewSidebar
          sidebarOpen={state.sidebarOpen}
          setSidebarOpen={state.setSidebarOpen}
          sidebarPercent={state.sidebarPercent}
          setSidebarPercent={state.setSidebarPercent}
          selectedDocId={state.selectedDocId}
          supportsOlur={state.activeTemplateConf?.capabilities?.supportsOlur}
          supportsLogos={state.activeTemplateConf?.category !== '5-klasor-ve-kapaklar'}
          templateCapabilities={state.activeTemplateConf?.capabilities}
          onSelectTemplate={state.setSelectedDocId}
          templateOptions={state.templateOptions}
          isEditingMode={state.isEditingMode}
          setIsEditingMode={state.setIsEditingMode}
          orientation={state.orientation}
          setOrientation={state.setOrientation}
          formData={state.formData}
          setFormData={state.setFormData}
          localShowLogoLeft={state.localShowLogoLeft}
          setLocalShowLogoLeft={state.setLocalShowLogoLeft}
          localShowLogoRight={state.localShowLogoRight}
          setLocalShowLogoRight={state.setLocalShowLogoRight}
          stageInfo={state.stageInfo}
          disableDocumentGuidance={state.disableDocumentGuidance}
          sourceKind={source?.kind}
          nextTemplate={state.nextTemplate}
          prevTemplate={state.prevTemplate}
          personelListesi={state.personelListesi}
          birimListesi={state.birimListesi}
        />

        {state.sidebarOpen ? (
          <SidebarResizeHandle onMouseDown={state.handleMouseDownResize} />
        ) : (
          <CollapsedSidebarControls onExpand={state.handleOpenSidebar} />
        )}

        <DocumentPreviewCanvas
          isLoading={state.isLoading}
          previewContainerRef={previewContainerRef}
          previewScale={state.previewScale}
          orientation={state.orientation}
          ActiveComponent={state.ActiveComponent}
          selectedDocId={state.selectedDocId}
          dosyaId={propDosyaId}
          isEditingMode={state.isEditingMode}
          formData={state.formData}
          setFormData={state.setFormData}
          documentLayers={state.documentLayers}
          localShowLogoLeft={state.localShowLogoLeft}
          localShowLogoRight={state.localShowLogoRight}
          onSelectTemplate={state.setSelectedDocId}
          templateOptions={state.templateOptions}
        />

        <button
          type="button"
          className="absolute bottom-15 right-4 z-[60] flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xl hover:bg-indigo-500"
          onClick={state.handleOpenDebugPanel}
        >
          <span aria-hidden="true">{`{ }`}</span>
          JSON Debug
        </button>

        <DocumentPreviewDebugModal
          isOpen={state.showDebugPanel}
          onClose={state.handleCloseDebugPanel}
          debugJson={state.debugJson}
          debugSearch={state.debugSearch}
          setDebugSearch={state.setDebugSearch}
        />
      </div>
    </div>
  )

  if (isModal) {
    return (
      <div
        className="fixed inset-0 z-200 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-200"
        style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
      >
        {mainContent}
      </div>
    )
  }

  return mainContent
}
