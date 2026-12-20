import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DocumentPreviewModalV3Sandbox } from "../index.screen";
import { useDocumentPreviewModal } from "../hooks/useDocumentPreviewModal";

vi.mock("../hooks/useDocumentPreviewModal", () => ({
  useDocumentPreviewModal: vi.fn(),
}));

vi.mock("../components/FloatingDocumentBubble", () => ({
  FloatingDocumentBubble: (
    props: { documentTitle: string; onExpand: () => void },
  ) => (
    <div data-testid="floating-bubble">
      <span>{props.documentTitle}</span>
      <button type="button" onClick={props.onExpand}>
        Genişlet
      </button>
    </div>
  ),
}));

vi.mock("../components/DocumentPreviewTabBar", () => ({
  DocumentPreviewTabBar: () => <div data-testid="tab-bar" />,
}));

vi.mock("../components/DocumentPreviewHeader", () => ({
  DocumentPreviewHeader: (props: { documentTitle: string }) => (
    <div data-testid="preview-header">{props.documentTitle}</div>
  ),
}));

vi.mock("../components/DocumentPreviewSidebar", () => ({
  DocumentPreviewSidebar: () => <div data-testid="preview-sidebar" />,
}));

vi.mock("../components/DocumentPreviewCanvas", () => ({
  DocumentPreviewCanvas: () => <div data-testid="preview-canvas" />,
}));

vi.mock("../components/DocumentPreviewDebugModal", () => ({
  DocumentPreviewDebugModal: (
    props: { isOpen: boolean; onClose: () => void },
  ) =>
    props.isOpen
      ? (
        <div data-testid="debug-modal">
          <button type="button" onClick={props.onClose}>
            Debug Kapat
          </button>
        </div>
      )
      : null,
}));

type MockModalState = ReturnType<typeof useDocumentPreviewModal>;

function createMockModalState(
  overrides: Record<string, unknown> = {},
): MockModalState {
  return {
    isBalloon: false,
    setIsBalloon: vi.fn(),
    docTitle: "Harcama Talimatı",
    stageInfo: null,
    disableDocumentGuidance: false,
    nextTemplate: null,
    prevTemplate: null,
    handleClose: vi.fn(),
    showDebugPanel: false,
    setShowDebugPanel: vi.fn(),
    debugSearch: "",
    setDebugSearch: vi.fn(),
    debugJson: {},
    isLoading: false,
    selectedDocId: "harcama-talimati",
    setSelectedDocId: vi.fn(),
    templateOptions: [],
    activeTemplateConf: null,
    ActiveComponent: () => null,
    formData: {},
    setFormData: vi.fn(),
    documentLayers: { headerData: {}, bodyData: {}, footerData: {} },
    personelListesi: [],
    birimListesi: [],
    localShowLogoLeft: true,
    setLocalShowLogoLeft: vi.fn(),
    localShowLogoRight: false,
    setLocalShowLogoRight: vi.fn(),
    orientation: "portrait",
    setOrientation: vi.fn(),
    isEditingMode: false,
    setIsEditingMode: vi.fn(),
    previewScale: 1,
    isPrinting: false,
    isSaving: false,
    saveSuccess: false,
    saveError: null,
    isDirty: false,
    isLocked: false,
    baseVersion: 1,
    persistentDocumentId: null,
    conflictState: null,
    handleResolveConflict: vi.fn(),
    handleToggleLock: vi.fn(),
    handleCreateIndependentCopy: vi.fn(),
    downloadOpen: false,
    setDownloadOpen: vi.fn(),
    sidebarOpen: true,
    setSidebarOpen: vi.fn(),
    zoomMode: "fit",
    setZoomMode: vi.fn(),
    manualZoom: 100,
    setManualZoom: vi.fn(),
    isFullScreen: false,
    setIsFullScreen: vi.fn(),
    previewContainerRef: React.createRef<HTMLDivElement>(),
    dropdownRef: React.createRef<HTMLDivElement>(),
    handleSaveToDb: vi.fn(),
    handlePrint: vi.fn(),
    handlePdf: vi.fn(),
    handleDocx: vi.fn(),
    handleOpenPdfInNewTab: vi.fn(),
    handleRefreshFromDb: vi.fn(),
    ...overrides,
  } as unknown as MockModalState;
}

describe("DocumentPreviewModalV3Sandbox", () => {
  const mockedUseDocumentPreviewModal = vi.mocked(useDocumentPreviewModal);

  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it("isOpen false iken null döner", () => {
    mockedUseDocumentPreviewModal.mockReturnValue(createMockModalState());

    const { container } = render(
      <DocumentPreviewModalV3Sandbox isOpen={false} onClose={vi.fn()} />,
    );
    expect(container.firstChild).toBeNull();
  });

  it("isBalloon true iken BalloonView gösterir ve genişletince setIsBalloon(false) çağırır", () => {
    const setIsBalloon = vi.fn();
    mockedUseDocumentPreviewModal.mockReturnValue(
      createMockModalState({ isBalloon: true, setIsBalloon }),
    );

    render(<DocumentPreviewModalV3Sandbox isOpen={true} onClose={vi.fn()} />);

    expect(screen.getByTestId("floating-bubble")).toBeTruthy();
    expect(screen.getByText("Harcama Talimatı")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Genişlet" }));
    expect(setIsBalloon).toHaveBeenCalledWith(false);
  });

  it("workspace modunda uyarı şeridi, başlık, tuval, kapalı panel kontrolleri, debug ve modal backdrop render eder", () => {
    const setSidebarOpen = vi.fn();
    const setShowDebugPanel = vi.fn();
    mockedUseDocumentPreviewModal.mockReturnValue(
      createMockModalState({
        sidebarOpen: false,
        setSidebarOpen,
        setShowDebugPanel,
      }),
    );

    const { container } = render(
      <DocumentPreviewModalV3Sandbox
        isOpen={true}
        isModal={true}
        onClose={vi.fn()}
      />,
    );

    expect(container.firstElementChild?.className).toContain(
      "fixed inset-0 z-200",
    );
    expect(screen.getByText("GEÇİCİ V3 SANDBOX — Testler sonrasında silinecek"))
      .toBeTruthy();
    expect(screen.getByTestId("preview-header")).toBeTruthy();
    expect(screen.getByTestId("preview-canvas")).toBeTruthy();

    fireEvent.click(screen.getByTitle("Belge & Süreç Panelini Aç (Genişlet)"));
    expect(setSidebarOpen).toHaveBeenCalledWith(true);

    fireEvent.click(screen.getByRole("button", { name: /JSON Debug/i }));
    expect(setShowDebugPanel).toHaveBeenCalledWith(true);
  });
});
