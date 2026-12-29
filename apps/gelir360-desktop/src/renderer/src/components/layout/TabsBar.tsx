import React, { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import {
  BarChart3,
  Building2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Coins,
  Database,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  FolderTree,
  HardHat,
  Home,
  LayoutGrid,
  LucideIcon,
  Moon,
  PackageSearch,
  Scale,
  Settings,
  Sparkles,
  Store,
  Tag,
  Users,
  X,
} from "lucide-react";
import { getTabLabel, useTabStore } from "../../store/tabStore";
import { useWorkspaceStore } from "../../store/workspaceStore";
import { useWorkspaceContextStore } from "../../store/workspaceContextStore";
import { useGlobalDocumentPreviewStore } from "../../store/globalDocumentPreviewStore";
import { APP_ROUTES } from "../../constants/routeConstants";
import { useShallow } from "zustand/react/shallow";
import { cn } from "../../utils/cn";

// Map of route paths to Lucide Icon components
const tabIcons: Record<string, LucideIcon> = {
  "/": Home,
  "/dosyalar": FileText,
  "/takip": ClipboardList,
  "/birimler": LayoutGrid,
  "/ambar": Database,
  "/malzemeler": PackageSearch,
  "/tasinirkod": FolderTree,
  "/okaskod": Tag,
  "/pozlar": HardHat,
  "/firmalar": Building2,
  "/personel": Users,
  "/kurum": Building2,
  "/raporlar": BarChart3,
  "/mevzuat": Scale,
  "/ayarlar": Settings,
  "/tema": Moon,
  "/profil": Users,
  "/dosya": FileText,
  "/modul-magazasi": Store,
  [APP_ROUTES.ASISTAN]: Sparkles,
  [APP_ROUTES.IHTIYAC_RAPORLARI]: FileSpreadsheet,
  [APP_ROUTES.BKMYBS_MALI_YONETIM]: Coins,
  [APP_ROUTES.DOSYA_BELGE_YONETIMI]: FileText,
};

export function TabsBar(): React.JSX.Element {
  const { tabs, activeTabPath, closeTab, setActiveTab, reorderTabs } = useTabStore(
    useShallow((s) => ({
      tabs: s.tabs,
      activeTabPath: s.activeTabPath,
      closeTab: s.closeTab,
      setActiveTab: s.setActiveTab,
      reorderTabs: s.reorderTabs,
    })),
  );
  const { activeFilePath, activeDosyaId } = useWorkspaceStore(
    useShallow((s) => ({
      activeFilePath: s.activeFilePath,
      activeDosyaId: s.activeDosyaId,
    })),
  );
  const navigate = useNavigate();
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [draggedPath, setDraggedPath] = useState<string | null>(null);
  const [dragOverPath, setDragOverPath] = useState<string | null>(null);
  const [dropSide, setDropSide] = useState<"before" | "after">("before");

  const updateScrollState = useCallback((): void => {
    const el = scrollContainerRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 1);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 1);
  }, []);

  // Track overflow and scroll position
  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;

    updateScrollState();
    const resizeObserver = new ResizeObserver(updateScrollState);
    resizeObserver.observe(el);
    window.addEventListener("resize", updateScrollState);

    return () => {
      resizeObserver.disconnect();
      window.removeEventListener("resize", updateScrollState);
    };
  }, [tabs.length, updateScrollState]);

  // Close overflow dropdown on outside click or Escape
  useEffect(() => {
    if (!isMenuOpen) return;
    const handleClickOutside = (e: MouseEvent): void => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent): void => {
      if (e.key === "Escape") setIsMenuOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isMenuOpen]);

  // Scroll to active tab on change
  useEffect(() => {
    if (!scrollContainerRef.current) return;
    const activeElement = scrollContainerRef.current.querySelector(
      '[data-active="true"]',
    );
    if (activeElement) {
      activeElement.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
        inline: "nearest",
      });
    }
    const timer = window.setTimeout(updateScrollState, 220);
    return () => window.clearTimeout(timer);
  }, [activeTabPath, tabs.length, updateScrollState]);

  const handleTabClick = (path: string): void => {
    setActiveTab(path);
    if (path.startsWith(APP_ROUTES.BKMYBS_MALI_YONETIM)) {
      useWorkspaceContextStore.getState().setActiveWorkspace("finance");
    } else {
      useWorkspaceContextStore.getState().setActiveWorkspace("procurement");
    }
    navigate({ to: path });
  };

  const handleCloseClick = (e: React.SyntheticEvent, path: string): void => {
    e.stopPropagation();
    const cleanPath = path.split("?")[0];
    if (cleanPath.startsWith(APP_ROUTES.BELGE_ONIZLEME)) {
      useGlobalDocumentPreviewStore.getState().closeDocument();
    }
    const nextPath = closeTab(path);
    if (nextPath) {
      if (nextPath.startsWith(APP_ROUTES.BKMYBS_MALI_YONETIM)) {
        useWorkspaceContextStore.getState().setActiveWorkspace("finance");
      } else {
        useWorkspaceContextStore.getState().setActiveWorkspace("procurement");
      }
      navigate({ to: nextPath });
    }
  };

  const handleTabAuxClick = (
    e: React.MouseEvent<HTMLElement>,
    path: string,
  ): void => {
    if (e.button !== 1) return;
    e.preventDefault();
    e.stopPropagation();
    if (path === "/") return;
    handleCloseClick(e, path);
  };

  const handleTabMouseDown = (e: React.MouseEvent<HTMLElement>): void => {
    if (e.button === 1) {
      e.preventDefault();
    }
  };

  const handleOpenInWindow = (
    e: React.SyntheticEvent,
    path: string,
    label: string,
  ): void => {
    e.stopPropagation();
    // Open in a separate Electron window WITHOUT closing the tab in main window
    window.electron?.ipcRenderer.send("tab:open-in-window", {
      path,
      title: label,
      workspacePath: activeFilePath || undefined,
      dosyaId: activeDosyaId || undefined,
    });
  };

  // Mouse wheel horizontal scrolling support
  const handleWheel = (e: React.WheelEvent<HTMLDivElement>): void => {
    const el = scrollContainerRef.current;
    if (!el) return;
    if (el.scrollWidth > el.clientWidth && Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
      el.scrollLeft += e.deltaY;
    }
  };

  const scrollTabsBy = (delta: number): void => {
    scrollContainerRef.current?.scrollBy({
      left: delta,
      behavior: "smooth",
    });
  };

  const resetDragState = (): void => {
    setDraggedPath(null);
    setDragOverPath(null);
  };

  const handleDragStart = (
    e: React.DragEvent<HTMLButtonElement>,
    path: string,
  ): void => {
    if (path === "/") {
      e.preventDefault();
      return;
    }
    setDraggedPath(path);
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", path);
  };

  const handleDragOver = (
    e: React.DragEvent<HTMLButtonElement>,
    targetPath: string,
  ): void => {
    if (!draggedPath || draggedPath === targetPath) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    const rect = e.currentTarget.getBoundingClientRect();
    const isRightHalf = e.clientX >= rect.left + rect.width / 2;
    const nextSide: "before" | "after" =
      targetPath === "/" ? "after" : isRightHalf ? "after" : "before";
    if (dragOverPath !== targetPath) setDragOverPath(targetPath);
    if (dropSide !== nextSide) setDropSide(nextSide);
  };

  const handleDrop = (
    e: React.DragEvent<HTMLButtonElement>,
    targetPath: string,
  ): void => {
    e.preventDefault();
    const fromPath = draggedPath || e.dataTransfer.getData("text/plain");
    if (fromPath && fromPath !== targetPath) {
      reorderTabs(fromPath, targetPath, targetPath === "/" ? "after" : dropSide);
    }
    resetDragState();
  };

  const hasOverflow = canScrollLeft || canScrollRight;

  return (
    <div className="relative flex items-end bg-slate-100/80 dark:bg-slate-950/40 border-b border-slate-200/50 dark:border-slate-800/50 h-11 px-2 gap-1 select-none shrink-0">
      {/* Scroll Left button */}
      {hasOverflow && (
        <button
          type="button"
          onClick={() => scrollTabsBy(-240)}
          disabled={!canScrollLeft}
          title="Sola kaydır"
          aria-label="Sekmeleri sola kaydır"
          className={cn(
            "mb-1.5 h-7 w-7 shrink-0 flex items-center justify-center rounded-lg border border-transparent transition-colors cursor-pointer",
            canScrollLeft
              ? "text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800 hover:border-slate-200 dark:hover:border-slate-700"
              : "text-slate-300 dark:text-slate-700 cursor-default",
          )}
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
      )}

      {/* Scrollable tab viewport */}
      <div className="relative flex-1 min-w-0 h-full overflow-hidden">
        {canScrollLeft && (
          <div className="pointer-events-none absolute left-0 top-0 bottom-0 w-6 z-10 bg-gradient-to-r from-slate-100/95 dark:from-slate-950/90 to-transparent" />
        )}
        {canScrollRight && (
          <div className="pointer-events-none absolute right-0 top-0 bottom-0 w-6 z-10 bg-gradient-to-l from-slate-100/95 dark:from-slate-950/90 to-transparent" />
        )}

        <div
          ref={scrollContainerRef}
          onWheel={handleWheel}
          onScroll={updateScrollState}
          className="flex items-end gap-[2px] px-1 h-full overflow-x-auto overflow-y-hidden no-scrollbar scroll-smooth"
        >
          {tabs.map((tab) => {
            const cleanTabPath = tab.path.split("?")[0];
            const Icon = tabIcons[cleanTabPath] || tabIcons[tab.path] || FileText;
            const isActive = activeTabPath === tab.path;
            const isBelgePath = cleanTabPath.startsWith(APP_ROUTES.BELGE_ONIZLEME);
            const displayLabel = !tab.label ||
                tab.label === "Yeni Sekme" ||
                (isBelgePath && tab.label === "Dosya Detayları")
              ? getTabLabel(tab.path)
              : tab.label;

            return (
              <button
                key={tab.path}
                draggable={tab.path !== "/"}
                onDragStart={(e) => handleDragStart(e, tab.path)}
                onDragOver={(e) => handleDragOver(e, tab.path)}
                onDragLeave={() => {
                  if (dragOverPath === tab.path) setDragOverPath(null);
                }}
                onDrop={(e) => handleDrop(e, tab.path)}
                onDragEnd={resetDragState}
                onClick={() => handleTabClick(tab.path)}
                onMouseDown={handleTabMouseDown}
                onAuxClick={(e) => handleTabAuxClick(e, tab.path)}
                data-active={isActive}
                title={displayLabel}
                className={cn(
                  "group flex items-center gap-1.5 h-9 pl-3 text-xs font-semibold rounded-t-xl transition-all duration-200 border-x border-t border-transparent relative flex-1 min-w-[110px] max-w-[190px] cursor-pointer",
                  tab.path === "/" ? "pr-3" : "pr-12",
                  draggedPath === tab.path && "opacity-45 scale-[0.98] cursor-grabbing",
                  isActive
                    ? "bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 border-slate-200/80 dark:border-slate-800 shadow-[0_-2px_10px_rgba(0,0,0,0.02)]"
                    : "text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-white/40 dark:hover:bg-slate-900/20",
                )}
              >
                {/* Drop position indicator */}
                {dragOverPath === tab.path && draggedPath !== tab.path && (
                  <span
                    className={cn(
                      "pointer-events-none absolute top-1 bottom-1 w-[2.5px] rounded-full bg-blue-500 z-20",
                      dropSide === "before" ? "-left-[2px]" : "-right-[2px]",
                    )}
                  />
                )}

                {/* Top Indicator bar for active tab */}
                {isActive && (
                  <span
                    className={cn(
                      "absolute top-0 left-0 right-0 h-[3px] rounded-t-full",
                      cleanTabPath.startsWith(APP_ROUTES.BKMYBS_MALI_YONETIM)
                        ? "bg-emerald-600"
                        : "bg-blue-600",
                    )}
                  />
                )}

                <Icon
                  className={cn(
                    "w-3.5 h-3.5 shrink-0",
                    isActive
                      ? cleanTabPath.startsWith(APP_ROUTES.BKMYBS_MALI_YONETIM)
                        ? "text-emerald-500"
                        : "text-blue-500"
                      : "text-slate-400 group-hover:text-slate-500",
                  )}
                />

                <span className="truncate">{displayLabel}</span>

                {/* Open in Window button */}
                {tab.path !== "/" && (
                  <span
                    role="button"
                    tabIndex={0}
                    title="Pencerede Aç"
                    onClick={(e) => handleOpenInWindow(e, tab.path, displayLabel)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        handleOpenInWindow(e, tab.path, tab.label);
                      }
                    }}
                    className={cn(
                      "absolute right-7 p-0.5 rounded-md hover:bg-blue-100 dark:hover:bg-blue-900/40 hover:text-blue-600 dark:hover:text-blue-400 transition-all flex items-center justify-center cursor-pointer",
                      isActive
                        ? "opacity-60 hover:opacity-100"
                        : "opacity-0 group-hover:opacity-40 hover:opacity-100",
                    )}
                  >
                    <ExternalLink className="w-3 h-3" />
                  </span>
                )}

                {/* Close button */}
                {tab.path !== "/" && (
                  <span
                    role="button"
                    tabIndex={0}
                    title="Sekmeyi Kapat"
                    onClick={(e) => handleCloseClick(e, tab.path)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        handleCloseClick(e, tab.path);
                      }
                    }}
                    className={cn(
                      "absolute right-2 p-0.5 rounded-md hover:bg-slate-200 dark:hover:bg-slate-800 hover:text-red-500 dark:hover:text-red-400 transition-all flex items-center justify-center cursor-pointer",
                      isActive
                        ? "opacity-80 hover:opacity-100"
                        : "opacity-0 group-hover:opacity-60 hover:opacity-100",
                    )}
                  >
                    <X className="w-3 h-3" />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Scroll Right & Open Tabs Dropdown */}
      {hasOverflow && (
        <div className="flex items-center gap-0.5 mb-1.5 shrink-0">
          <button
            type="button"
            onClick={() => scrollTabsBy(240)}
            disabled={!canScrollRight}
            title="Sağa kaydır"
            aria-label="Sekmeleri sağa kaydır"
            className={cn(
              "h-7 w-7 flex items-center justify-center rounded-lg border border-transparent transition-colors cursor-pointer",
              canScrollRight
                ? "text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800 hover:border-slate-200 dark:hover:border-slate-700"
                : "text-slate-300 dark:text-slate-700 cursor-default",
            )}
          >
            <ChevronRight className="w-4 h-4" />
          </button>

          <div ref={dropdownRef} className="relative">
            <button
              type="button"
              onClick={() => setIsMenuOpen((prev) => !prev)}
              title="Açık sekmeler listesi"
              aria-label="Açık sekmeler listesi"
              aria-expanded={isMenuOpen}
              className="h-7 px-1.5 flex items-center gap-1 rounded-lg text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800 border border-slate-200/80 dark:border-slate-700/80 transition-colors cursor-pointer"
            >
              <span>{tabs.length}</span>
              <ChevronDown className="w-3.5 h-3.5" />
            </button>

            {isMenuOpen && (
              <div className="absolute right-0 top-9 z-50 w-64 max-h-80 overflow-y-auto custom-scrollbar rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-lg p-1.5">
                <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Açık Sekmeler ({tabs.length})
                </div>
                {tabs.map((tab) => {
                  const cleanTabPath = tab.path.split("?")[0];
                  const Icon = tabIcons[cleanTabPath] || tabIcons[tab.path] || FileText;
                  const isActive = activeTabPath === tab.path;
                  const isBelgePath = cleanTabPath.startsWith(APP_ROUTES.BELGE_ONIZLEME);
                  const displayLabel = !tab.label ||
                      tab.label === "Yeni Sekme" ||
                      (isBelgePath && tab.label === "Dosya Detayları")
                    ? getTabLabel(tab.path)
                    : tab.label;

                  return (
                    <div
                      key={tab.path}
                      className={cn(
                        "group flex items-center gap-2 px-2 py-1.5 rounded-lg text-xs cursor-pointer transition-colors",
                        isActive
                          ? "bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 font-semibold"
                          : "text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800",
                      )}
                      onClick={() => {
                        handleTabClick(tab.path);
                        setIsMenuOpen(false);
                      }}
                      onMouseDown={handleTabMouseDown}
                      onAuxClick={(e) => handleTabAuxClick(e, tab.path)}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0 opacity-75" />
                      <span className="truncate flex-1">{displayLabel}</span>
                      {tab.path !== "/" && (
                        <button
                          type="button"
                          title="Sekmeyi Kapat"
                          onClick={(e) => handleCloseClick(e, tab.path)}
                          className="p-0.5 rounded hover:bg-slate-200 dark:hover:bg-slate-700 hover:text-red-500 opacity-60 group-hover:opacity-100 cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
