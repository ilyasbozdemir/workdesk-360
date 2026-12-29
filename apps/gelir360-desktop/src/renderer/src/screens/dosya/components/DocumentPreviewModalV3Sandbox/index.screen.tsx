import React from "react";
import type { DocumentPreviewModalV3SandboxProps } from "./types";
import { useDocumentPreviewModalV3Sandbox } from "./index.hooks";
import { BalloonView, WorkspaceView } from "./views";

/**
 * TODO(cleanup): GEÇİCİ V3 SANDBOX — Testler sonrasında bu klasör silinecek.
 */
export function DocumentPreviewModalV3Sandbox(
  props: DocumentPreviewModalV3SandboxProps,
): React.JSX.Element | null {
  const { bodyContainerRef, previewContainerRef, dropdownRef, ...viewState } =
    useDocumentPreviewModalV3Sandbox(props);

  if (!props.isOpen) return null;

  if (viewState.isBalloon) {
    return (
      <BalloonView
        documentTitle={viewState.docTitle}
        onExpand={viewState.handleExpandFromBalloon}
        onClose={viewState.handleClose}
        onPrint={viewState.handlePrint}
        onPdf={viewState.handlePdf}
        isPrinting={viewState.isPrinting}
      />
    );
  }

  return (
    <WorkspaceView
      modalProps={props}
      state={viewState}
      bodyContainerRef={bodyContainerRef}
      previewContainerRef={previewContainerRef}
      dropdownRef={dropdownRef}
    />
  );
}

export default DocumentPreviewModalV3Sandbox;
