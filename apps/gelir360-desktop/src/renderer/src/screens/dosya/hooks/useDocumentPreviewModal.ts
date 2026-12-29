import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { DocumentPreviewModalV3Props } from "../components/DocumentPreviewModalV3/types";
import { useDocumentPreviewData } from "../components/DocumentPreviewModalV3/hooks/useDocumentPreviewData";
import { buildSanitizedDebugJson } from "../components/DocumentPreviewModalV3/utils/debugSanitizer";
import { useSettingsStore } from "../../../store/settingsStore";
import { dialogs } from "@renderer/components/ui/alertDialogContext";
import {
  getAdjacentStageTemplate,
  getStageById,
  getStageForTemplate,
  REQUIREMENTS_REPORT_STAGE,
} from "../components/DocumentPreviewModalV3/utils";

export function useDocumentPreviewModal(props: DocumentPreviewModalV3Props) {
  const {
    isOpen,
    documentId,
    persistentDocumentId,
    scopeType,
    scopeId,
    scopeKey,
    allowDuplicateCopy,
    copyId,
    activeTabId,
    dosyaId: propDosyaId,
    source,
    initialTemplateId,
    invitedFirms: propInvitedFirms,
    selectedFirma,
    initialData,
    onClose,
    currentStage: propCurrentStage,
    stage: propStage,
    isBalloon: propIsBalloon,
    onToggleBalloon: propOnToggleBalloon,
  } = props;

  const [internalBalloon, setInternalBalloon] = useState(false);
  const [showDebugPanel, setShowDebugPanel] = useState(false);
  const [debugSearch, setDebugSearch] = useState("");

  const isBalloon = propIsBalloon !== undefined
    ? propIsBalloon
    : internalBalloon;

  const setIsBalloon = useCallback(
    (val: boolean) => {
      if (propOnToggleBalloon) {
        propOnToggleBalloon();
      } else {
        setInternalBalloon(val);
      }
    },
    [propOnToggleBalloon],
  );

  const currentDocKey = initialTemplateId ||
    documentId ||
    (source?.kind === "ihtiyacRaporu" ? `rapor_${source.raporId}` : null);

  const prevDocOpenRef = useRef<{ docKey: string | null; isOpen: boolean }>({
    docKey: currentDocKey,
    isOpen,
  });

  const previewData = useDocumentPreviewData({
    isOpen,
    documentId,
    persistentDocumentId,
    scopeType,
    scopeId,
    scopeKey,
    allowDuplicateCopy,
    copyId,
    activeTabId,
    dosyaId: propDosyaId,
    source,
    initialTemplateId,
    invitedFirms: propInvitedFirms,
    selectedFirma: (selectedFirma as Record<string, unknown> | null) || null,
    initialData: initialData || null,
  });

  // Belge değiştiğinde veya modal yeniden açıldığında yüzen balon durumunu effect içinde sıfırla
  useEffect(() => {
    const prev = prevDocOpenRef.current;
    const docChanged = currentDocKey !== prev.docKey;
    const reopened = !prev.isOpen && isOpen;
    prevDocOpenRef.current = { docKey: currentDocKey, isOpen };
    if ((docChanged || reopened) && isBalloon) {
      setIsBalloon(false);
    }
  }, [currentDocKey, isOpen, isBalloon, setIsBalloon]);

  const rawStage = propCurrentStage ?? propStage;
  const { disableDocumentGuidance } = useSettingsStore();

  const stageInfo = useMemo(() => {
    if (source?.kind === "ihtiyacRaporu") return REQUIREMENTS_REPORT_STAGE;
    if (rawStage !== undefined && rawStage !== null) {
      const found = getStageById(rawStage);
      if (found) return found;
    }
    return getStageForTemplate(
      previewData.selectedDocId,
      previewData.activeTemplateConf?.category,
      source?.kind,
    );
  }, [
    source?.kind,
    rawStage,
    previewData.selectedDocId,
    previewData.activeTemplateConf?.category,
  ]);

  const nextTemplate = useMemo(() => {
    return getAdjacentStageTemplate(
      previewData.selectedDocId,
      stageInfo.id,
      previewData.templateOptions,
      "next",
    );
  }, [previewData.selectedDocId, stageInfo.id, previewData.templateOptions]);

  const prevTemplate = useMemo(() => {
    return getAdjacentStageTemplate(
      previewData.selectedDocId,
      stageInfo.id,
      previewData.templateOptions,
      "prev",
    );
  }, [previewData.selectedDocId, stageInfo.id, previewData.templateOptions]);

  const handleClose = useCallback(async () => {
    if (previewData.isDirty) {
      const confirmClose = await dialogs.confirm({
        message:
          "Belgede kaydedilmemiş değişiklikler var. Kaydetmeden çıkmak istediğinizden emin misiniz?",
        variant: "warning",
      });
      if (!confirmClose) {
        return;
      }
    }
    setIsBalloon(false);
    onClose();
  }, [onClose, previewData.isDirty, setIsBalloon]);

  const docTitle = previewData.activeTemplateConf?.title ||
    previewData.activeTemplateConf?.standartFormAdi ||
    previewData.activeTemplateConf?.name?.replace(/([A-Z])/g, " $1").trim() ||
    "Belge Önizleme";

  const debugJson = useMemo(
    () =>
      buildSanitizedDebugJson({
        isLoading: previewData.isLoading,
        previewScale: previewData.previewScale,
        orientation: previewData.orientation,
        selectedDocId: previewData.selectedDocId,
        isEditingMode: previewData.isEditingMode,
        localShowLogoLeft: previewData.localShowLogoLeft,
        localShowLogoRight: previewData.localShowLogoRight,
        formData: (previewData.formData || {}) as Record<string, unknown>,
        layers: previewData.documentLayers,
      }),
    [
      previewData.isLoading,
      previewData.previewScale,
      previewData.orientation,
      previewData.selectedDocId,
      previewData.isEditingMode,
      previewData.localShowLogoLeft,
      previewData.localShowLogoRight,
      previewData.formData,
      previewData.documentLayers,
    ],
  );

  return {
    isBalloon,
    setIsBalloon,
    docTitle,
    stageInfo,
    disableDocumentGuidance,
    nextTemplate,
    prevTemplate,
    handleClose,
    showDebugPanel,
    setShowDebugPanel,
    debugSearch,
    setDebugSearch,
    debugJson,
    ...previewData,
  };
}
