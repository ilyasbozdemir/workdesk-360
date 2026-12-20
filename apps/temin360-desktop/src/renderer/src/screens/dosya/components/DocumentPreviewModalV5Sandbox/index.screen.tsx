import React, { useMemo, useState } from 'react'
import { DocumentPreviewDebugModal } from '../DocumentPreviewModalV3/components/DocumentPreviewDebugModal'
import { ModalHeader } from './components/ModalHeader'
import { ModalContent } from './components/ModalContent'
import { ModalFooter } from './components/ModalFooter'
import { InlineView, ModalView, BalloonView } from './views'
import { useDocumentPreviewModalV5Sandbox } from './index.hooks'
import { safeJson } from './utils'
import type { DocumentPreviewModalV5SandboxProps } from './types'

/**
 * TODO(cleanup): GEÇİCİ V5 SANDBOX — Testler sonrasında bu klasör silinecek.
 *
 * DocumentPreviewModalV4'ten bağımsız kopyadır; değişiklikler V4'ü etkilemez.
 * Deneme ve geliştirme tamamlandığında istenmeyen kopya güvenle silinebilir.
 */
export function DocumentPreviewModalV5Sandbox(
  props: DocumentPreviewModalV5SandboxProps
): React.JSX.Element | null {
  const {
    isOpen,
    isModal,
    onClose,
    tabs,
    activeTabId,
    onSwitchTab,
    onCloseTab,
    isBalloon,
    setIsBalloon,
    docTitle,
    templateOptions,
    effectiveTemplateKey,
    templateDef,
    onTemplateChange,
    onTabSwitch,
    reload,
    isLoading,
    loadError,
    loadedRecord,
    incomingPropsSummary,
    templateMetaSummary,
    toast,
    handleCopied,
    copyEverything
  } = useDocumentPreviewModalV5Sandbox(props)

  const [debugOpen, setDebugOpen] = useState<boolean>(false)
  const [debugSearch, setDebugSearch] = useState<string>('')

  const debugJson = useMemo(
    () =>
      safeJson({
        documentData: loadedRecord,
        props: incomingPropsSummary,
        template: templateMetaSummary
      }),
    [loadedRecord, incomingPropsSummary, templateMetaSummary]
  )

  if (!isOpen) return null

  if (isBalloon) {
    return (
      <BalloonView
        documentTitle={docTitle}
        onExpand={() => setIsBalloon(false)}
        onClose={onClose}
      />
    )
  }

  const shell = (
    <div
      className={
        isModal
          ? 'relative bg-white dark:bg-slate-900 w-full max-w-[95vw] h-[95vh] rounded-2xl shadow-2xl flex flex-col border border-slate-200 dark:border-slate-800 overflow-hidden'
          : 'absolute inset-0 z-40 w-full h-full flex flex-col bg-slate-100 dark:bg-slate-950 overflow-hidden'
      }
      onClick={(e) => isModal && e.stopPropagation()}
    >
      <ModalHeader
        templateDef={templateDef}
        effectiveTemplateKey={effectiveTemplateKey}
        templateOptions={templateOptions}
        onTemplateChange={onTemplateChange}
        onOpenDebug={() => setDebugOpen(true)}
        onCopyAll={copyEverything}
        onReload={reload}
        isLoading={isLoading}
        onClose={onClose}
        tabs={tabs}
        activeTabId={activeTabId}
        onTabSwitch={onSwitchTab ? onTabSwitch : undefined}
        onCloseTab={onCloseTab}
        onToggleBalloon={() => setIsBalloon(true)}
      />

      <ModalContent
        isLoading={isLoading}
        loadError={loadError}
        incomingPropsSummary={incomingPropsSummary}
        templateMetaSummary={templateMetaSummary}
        loadedRecord={loadedRecord}
        onCopied={handleCopied}
      />

      <ModalFooter toast={toast} />

      <DocumentPreviewDebugModal
        isOpen={debugOpen}
        onClose={() => setDebugOpen(false)}
        debugJson={debugJson}
        debugSearch={debugSearch}
        setDebugSearch={setDebugSearch}
      />
    </div>
  )

  return isModal ? <ModalView>{shell}</ModalView> : <InlineView>{shell}</InlineView>
}

export default DocumentPreviewModalV5Sandbox
