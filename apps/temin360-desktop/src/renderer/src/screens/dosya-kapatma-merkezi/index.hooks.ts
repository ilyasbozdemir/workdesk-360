import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { getCurrentMonthlyClosingInfo } from "../../../../shared/monthlyClosingRule";
import { APP_ROUTES } from "../../constants/routeConstants";
import { useWorkspaceStore } from "../../store/workspaceStore";
import { useSettingsStore } from "../../store/settingsStore";
import { usePrintQueueStore } from "../../store/printQueueStore";
import { getProcurementClient } from "../../services/procurement/procurementClient";
import {
  analyzeClosingDossier,
  buildClosingFilterTabs,
  buildDossierPrintMap,
  computeClosingStats,
  filterClosingDossiers,
  getClosingTimingBadge,
  getErrorMessage,
  type ClosingFilterTab,
  type DossierClosingItem,
} from "./index.utils";

async function triggerNotificationScan(): Promise<void> {
  try {
    const notifApi = (window.api as any)?.notifications;
    if (notifApi?.scanNow) {
      await notifApi.scanNow();
    }
  } catch {
    // sessiz geç
  }
}

export function useDosyaKapatmaMerkeziScreen() {
  const navigate = useNavigate();
  const { setActiveDosyaId } = useWorkspaceStore();
  const queueItems = usePrintQueueStore((s) => s.items);
  const monthlyClosingRuleSettings = useSettingsStore(
    (s) => s.monthlyClosingRuleSettings,
  );

  const [items, setItems] = useState<DossierClosingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<ClosingFilterTab>("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedIds, setSelectedIds] = useState<number[]>([]);

  // EKAP düzenleme modalı
  const [ekapEditing, setEkapEditing] = useState<DossierClosingItem | null>(
    null,
  );
  const [ekapNoInput, setEkapNoInput] = useState("");
  const [ekapSentInput, setEkapSentInput] = useState(false);

  const closingInfo = useMemo(
    () =>
      getCurrentMonthlyClosingInfo(new Date(), {
        deadlineDay: monthlyClosingRuleSettings.deadlineDay,
        shiftOnHoliday: monthlyClosingRuleSettings.shiftOnHoliday,
        approachingDays: monthlyClosingRuleSettings.approachingDays,
        extraHolidays: monthlyClosingRuleSettings.extraHolidays,
      }),
    [monthlyClosingRuleSettings],
  );

  const fetchDossiers = useCallback(async (): Promise<DossierClosingItem[]> => {
    const client = getProcurementClient();
    const res = await client.listClosingDossiers();
    if (!res?.success) {
      throw new Error(getErrorMessage(res?.error, "Dosya listesi yüklenemedi"));
    }
    if (!Array.isArray(res.data)) {
      throw new Error("Dosya listesi yüklenemedi");
    }
    return res.data
      .map((row: Record<string, unknown>) =>
        analyzeClosingDossier(row, new Date()),
      )
      .filter((x: DossierClosingItem | null): x is DossierClosingItem =>
        x !== null,
      );
  }, []);

  const loadDossiers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const analyzed = await fetchDossiers();
      setItems(analyzed);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, [fetchDossiers]);

  useEffect(() => {
    let cancelled = false;
    fetchDossiers()
      .then((analyzed) => {
        if (!cancelled) {
          setItems(analyzed);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : String(err));
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [fetchDossiers]);

  const printMap = useMemo(
    () => buildDossierPrintMap(items, queueItems),
    [items, queueItems],
  );

  const stats = useMemo(
    () => computeClosingStats(items, printMap),
    [items, printMap],
  );

  const filteredItems = useMemo(
    () => filterClosingDossiers(items, printMap, activeTab, searchTerm),
    [items, printMap, activeTab, searchTerm],
  );

  const filterTabs = useMemo(() => buildClosingFilterTabs(stats), [stats]);

  const timingBadge = useMemo(
    () => getClosingTimingBadge(closingInfo),
    [closingInfo],
  );

  const handleOpenDossier = useCallback(
    (item: DossierClosingItem) => {
      setActiveDosyaId(item.id);
      void navigate({ to: APP_ROUTES.DOSYA_DETAY });
    },
    [navigate, setActiveDosyaId],
  );

  const handleOpenPrintCenter = useCallback(
    (item: DossierClosingItem) => {
      setActiveDosyaId(item.id);
      void navigate({ to: APP_ROUTES.DENETIM_MASASI });
    },
    [navigate, setActiveDosyaId],
  );

  const handleToggleLock = useCallback(
    async (item: DossierClosingItem) => {
      setBusyId(item.id);
      setError(null);
      setStatusMessage(null);
      try {
        const nextLocked = item.isLocked ? 0 : 1;
        const reason = nextLocked ? "Aylık kapanış ve EKAP hazırlığı" : null;
        const client = getProcurementClient();
        const res = await client.setClosingDossierLock({
          id: item.id,
          isLocked: nextLocked as 0 | 1,
          lockReason: reason,
        });
        if (res && res.success === false) {
          throw new Error(
            getErrorMessage(res.error, "Kilit durumu güncellenemedi"),
          );
        }
        setStatusMessage(
          nextLocked
            ? `${item.teminNo} dosyası kilitlendi.`
            : `${item.teminNo} dosyasının kilidi açıldı.`,
        );
        await loadDossiers();
        void triggerNotificationScan();
      } catch (err) {
        setError(err instanceof Error ? err.message : String(err));
      } finally {
        setBusyId(null);
      }
    },
    [loadDossiers],
  );

  const handleCloseAndLock = useCallback(
    async (item: DossierClosingItem) => {
      setBusyId(item.id);
      setError(null);
      setStatusMessage(null);
      try {
        // Önce kilitsiz durumda kapat, ardından kilitle (dossierLockGuard uyumu)
        const client = getProcurementClient();
        if (!item.isClosed) {
          const resClose = await client.closeClosingDossier({ id: item.id });
          if (resClose && resClose.success === false) {
            throw new Error(
              getErrorMessage(resClose.error, "Dosya kapatılamadı"),
            );
          }
        }
        if (!item.isLocked) {
          const resLock = await client.setClosingDossierLock({
            id: item.id,
            isLocked: 1,
            lockReason: "Aylık kapanış ve EKAP hazırlığı tamamlandı",
          });
          if (resLock && resLock.success === false) {
            throw new Error(
              getErrorMessage(resLock.error, "Dosya kilitlenemedi"),
            );
          }
        }
        setStatusMessage(`${item.teminNo} dosyası kapatıldı ve kilitlendi.`);
        await loadDossiers();
        void triggerNotificationScan();
      } catch (err) {
        setError(err instanceof Error ? err.message : String(err));
      } finally {
        setBusyId(null);
      }
    },
    [loadDossiers],
  );

  const handleBulkCloseAndLock = useCallback(async () => {
    if (selectedIds.length === 0) return;
    setError(null);
    setStatusMessage(null);
    let done = 0;
    const client = getProcurementClient();
    for (const id of selectedIds) {
      const item = items.find((i) => i.id === id);
      if (!item || item.isLocked) continue;
      try {
        await client.closeClosingDossier({ id });
        await client.setClosingDossierLock({
          id,
          isLocked: 1,
          lockReason: "Toplu aylık kapanış ve EKAP hazırlığı",
        });
        done++;
      } catch {
        // devam et
      }
    }
    setSelectedIds([]);
    setStatusMessage(`${done} dosya toplu olarak kapatıldı ve kilitlendi.`);
    await loadDossiers();
    void triggerNotificationScan();
  }, [items, loadDossiers, selectedIds]);

  const openEkapEditor = useCallback((item: DossierClosingItem) => {
    setEkapEditing(item);
    setEkapNoInput(item.ekapNo);
    setEkapSentInput(item.isEkapSent);
  }, []);

  const closeEkapEditor = useCallback(() => {
    setEkapEditing(null);
  }, []);

  const saveEkapInfo = useCallback(async () => {
    if (!ekapEditing) return;
    setBusyId(ekapEditing.id);
    setError(null);
    setStatusMessage(null);
    try {
      const client = getProcurementClient();
      const res = await client.updateClosingDossierEkap({
        id: ekapEditing.id,
        ekapNo: ekapNoInput.trim() || null,
        isEkapSent: ekapSentInput ? 1 : 0,
      });
      if (res && res.success === false) {
        throw new Error(
          getErrorMessage(res.error, "EKAP bilgileri güncellenemedi"),
        );
      }
      setStatusMessage(
        `${ekapEditing.teminNo} için EKAP bilgileri güncellendi.`,
      );
      setEkapEditing(null);
      await loadDossiers();
      void triggerNotificationScan();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusyId(null);
    }
  }, [ekapEditing, ekapNoInput, ekapSentInput, loadDossiers]);

  const toggleSelect = useCallback((id: number) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  }, []);

  return {
    loading,
    busyId,
    error,
    setError,
    statusMessage,
    setStatusMessage,
    activeTab,
    setActiveTab,
    searchTerm,
    setSearchTerm,
    selectedIds,
    ekapEditing,
    ekapNoInput,
    setEkapNoInput,
    ekapSentInput,
    setEkapSentInput,
    closingInfo,
    timingBadge,
    printMap,
    stats,
    filteredItems,
    filterTabs,
    loadDossiers,
    handleOpenDossier,
    handleOpenPrintCenter,
    handleToggleLock,
    handleCloseAndLock,
    handleBulkCloseAndLock,
    openEkapEditor,
    closeEkapEditor,
    saveEkapInfo,
    toggleSelect,
  };
}
