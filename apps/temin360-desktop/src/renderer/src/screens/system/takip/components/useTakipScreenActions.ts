/* eslint-disable */
import React, { useEffect, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import type { TeminDosyasi } from "../../../dosyalar/dosyalar.hooks";
import { useDosyalarHooks } from "../../../dosyalar/dosyalar.hooks";
import { dialogs } from "../../../../components/ui/alertDialogContext";
import { logActivity } from "../../../../utils/logger";
import { useWorkspaceStore } from "../../../../store/workspaceStore";
import type { TakipViewMode } from "./TakipHeader";

export type TakipDetayTab = "ozet" | "kalemler" | "evraklar";

interface UseTakipScreenActionsParams {
  activeDosyaId: number | null;
  setActiveDosyaId: (id: number | null) => void;
  activeDosya: TeminDosyasi | undefined;
  dosyalar: TeminDosyasi[];
}

export function useTakipScreenActions({
  activeDosyaId,
  setActiveDosyaId,
  activeDosya,
  dosyalar,
}: UseTakipScreenActionsParams) {
  const queryClient = useQueryClient();
  const { hardDeleteDosya, deleteDosya, updateDosya } = useDosyalarHooks();
  const { activeFilePath, activeMeta } = useWorkspaceStore();

  const [openMenuId, setOpenMenuId] = useState<number | null>(null);

  useEffect(() => {
    const closeMenu = () => setOpenMenuId(null);
    document.addEventListener("click", closeMenu);
    return () => document.removeEventListener("click", closeMenu);
  }, []);

  // Yapay Zeka Danışmanı Modalı
  const [showAIModal, setShowAIModal] = useState(false);
  const [selectedFileForAI, setSelectedFileForAI] = useState<
    Partial<TeminDosyasi> | null
  >(null);

  const handleOpenAI = (dosya?: Partial<TeminDosyasi>) => {
    setSelectedFileForAI(
      dosya || activeDosya || {
        konu: "Genel Mevzuat Danışmanlığı",
        yaklasik_maliyet: 0,
        temin_no: "Belirtilmemiş",
      },
    );
    setShowAIModal(true);
  };

  // Yaklaşık Maliyet Ayarları Modalı
  const [selectedDosyaForMaliyet, setSelectedDosyaForMaliyet] = useState<
    any | null
  >(null);

  const handleOpenMaliyetAyarlari = (dosya: any) => {
    setSelectedDosyaForMaliyet({ ...dosya });
  };

  const handleSaveMaliyetAyarlari = async () => {
    if (!selectedDosyaForMaliyet) return;
    let finalMaliyet = Number(selectedDosyaForMaliyet.yaklasik_maliyet) || 0;
    const kdvRate = Number(selectedDosyaForMaliyet.kdv) || 0;
    const isKdvDahil =
      Number(selectedDosyaForMaliyet.yaklasik_maliyet_kdv_dahil_mi) === 1;

    if (isKdvDahil && kdvRate > 0) {
      finalMaliyet = Number((finalMaliyet / (1 + kdvRate / 100)).toFixed(2));
    }

    await updateDosya({
      id: selectedDosyaForMaliyet.id,
      yaklasik_maliyet: finalMaliyet,
      kdv: selectedDosyaForMaliyet.kdv,
      yaklasik_maliyet_hesaplamasi:
        selectedDosyaForMaliyet.yaklasik_maliyet_hesaplamasi,
      yaklasik_maliyet_kdv_dahil_mi: 0,
    });
    queryClient.invalidateQueries({ queryKey: ["temin_dosyalari"] });
    setSelectedDosyaForMaliyet(null);
  };

  // EKAP Gönder / İptal Modalı
  const [ekapModalOpen, setEkapModalOpen] = useState(false);
  const [ekapInputVal, setEkapInputVal] = useState("");
  const [ekapTargetId, setEkapTargetId] = useState<number | null>(null);

  const handleEkapGonder = (id: number) => {
    setEkapTargetId(id);
    setEkapInputVal("");
    setEkapModalOpen(true);
  };

  const handleEkapGonderSubmit = async () => {
    if (!ekapTargetId) return;
    await updateDosya({
      id: ekapTargetId,
      ekap_no: ekapInputVal,
      is_ekap_sent: 1,
    });
    await logActivity(
      "EKAP İptal / Kilit",
      `Dosya EKAP üzerinden kilitlendi (İKN: ${ekapInputVal})`,
      "info",
    );
    queryClient.invalidateQueries({ queryKey: ["temin_dosyalari"] });
    setEkapModalOpen(false);
    setEkapTargetId(null);
  };

  const handleKilidiAc = async (id: number) => {
    const ok = await dialogs.confirm({
      title: "Dosya Kilidini Aç",
      message: "Dosyanın EKAP kilidini açmak istediğinize emin misiniz?",
      variant: "warning",
      confirmText: "Evet, Kilidi Aç",
    });
    if (ok) {
      await updateDosya({ id, is_ekap_sent: 0 });
      queryClient.invalidateQueries({ queryKey: ["temin_dosyalari"] });
    }
  };

  const handleUpdateStatus = async (id: number, newStatus: string) => {
    await updateDosya({ id, status: newStatus });
    queryClient.invalidateQueries({ queryKey: ["temin_dosyalari"] });
  };

  const handleOpenInNewWindowCustom = (dosya: TeminDosyasi) => {
    if (!dosya) return;
    const wpParam = activeFilePath
      ? `&wp=${encodeURIComponent(activeFilePath)}`
      : "";
    window.electron?.ipcRenderer.send("window:open-secondary", {
      path: "/dosyalar",
      search: `?id=${dosya.id}&mode=window${wpParam}`,
      title: `DT: ${dosya.konu}`,
    });
  };

  const handleHardDelete = async (id: number) => {
    const ok = await dialogs.confirm({
      title: "Kalıcı Olarak Sil",
      message:
        "DİKKAT: Bu dosyayı veritabanından KALICI OLARAK SİLMEK istediğinize emin misiniz? Bu işlem geri alınamaz!",
      variant: "danger",
      confirmText: "Evet, Kalıcı Olarak Sil",
    });
    if (ok) {
      try {
        await hardDeleteDosya(id);
        if (activeDosyaId === id) setActiveDosyaId(null);
        queryClient.invalidateQueries({ queryKey: ["temin_dosyalari"] });
      } catch (error: any) {
        let errorMsg = error?.message || "Bilinmeyen bir hata oluştu.";
        if (
          errorMsg.includes("FOREIGN KEY") || errorMsg.includes("CONSTRAINT")
        ) {
          errorMsg =
            "Bu dosyayı silemezsiniz çünkü bu dosyaya bağlı alt kayıtlar (fatura, komisyon üyeleri, yüklenen evraklar vb.) mevcut. Dosyayı kalıcı olarak silebilmek için önce o kayıtları silmeniz gerekmektedir.\n\nTeknik Hata: " +
            errorMsg;
        }
        await dialogs.alert({
          title: "Silme İşlemi Başarısız",
          message: errorMsg,
          variant: "danger",
        });
      }
    }
  };

  const handleDeleteDosyaItem = async (id: number) => {
    const ok = await dialogs.confirm({
      title: "Dosyayı İptal Et",
      message:
        'Bu dosyayı iptal etmek istediğinize emin misiniz? Dosya listelerde "İptal Edildi" olarak işaretlenecektir.',
      variant: "warning",
      confirmText: "Evet, İptal Et",
    });
    if (ok) {
      await deleteDosya(id);
      if (activeDosyaId === id) setActiveDosyaId(null);
      queryClient.invalidateQueries({ queryKey: ["temin_dosyalari"] });
    }
  };

  // Ana Görünüm Modu
  const [viewMode, setViewModeState] = useState<TakipViewMode>(() => {
    try {
      const saved = localStorage.getItem(
        "temin_takip_view_mode",
      ) as TakipViewMode;
      if (
        saved && ["kanban", "grid", "list", "metrik", "detay"].includes(saved)
      ) {
        return saved;
      }
    } catch {
      // ignore
    }
    return "kanban";
  });

  const setViewMode = (mode: TakipViewMode) => {
    setViewModeState(mode);
    try {
      localStorage.setItem("temin_takip_view_mode", mode);
    } catch {
      // ignore
    }
  };

  const [activeTab, setActiveTab] = useState<TakipDetayTab>("ozet");
  const [showMevzuatGuide, setShowMevzuatGuide] = useState(false);

  useEffect(() => {
    if (viewMode === "detay" && !activeDosyaId && dosyalar.length > 0) {
      setActiveDosyaId(dosyalar[0].id);
    }
  }, [viewMode, activeDosyaId, dosyalar, setActiveDosyaId]);

  useEffect(() => {
    const handleViewModeChanged = (e: Event) => {
      const custom = e as CustomEvent<{
        mode?: TakipViewMode;
        dosyaId?: number;
        tab?:
          | "ozet"
          | "kunye"
          | "kalemler"
          | "komisyon"
          | "mevzuat"
          | "evraklar";
      }>;
      if (custom.detail?.dosyaId) {
        setActiveDosyaId(custom.detail.dosyaId);
      }
      if (custom.detail?.mode) {
        setViewMode(custom.detail.mode);
      }
      if (custom.detail?.tab) {
        const incoming = custom.detail.tab;
        if (incoming === "mevzuat") {
          setActiveTab("ozet");
          setShowMevzuatGuide(true);
        } else if (incoming === "kunye" || incoming === "komisyon") {
          setActiveTab("ozet");
        } else {
          setActiveTab(incoming);
        }
      } else if (custom.detail?.mode === "detay") {
        setActiveTab("ozet");
      }
    };
    window.addEventListener("takip:view-mode-changed", handleViewModeChanged);
    return () => {
      window.removeEventListener(
        "takip:view-mode-changed",
        handleViewModeChanged,
      );
    };
  }, [setActiveDosyaId]);

  // Detay Modalı
  const [selectedDetailDosya, setSelectedDetailDosya] = useState<
    TeminDosyasi | null
  >(null);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);

  const handleOpenDetailModal = (dosya: TeminDosyasi) => {
    setActiveDosyaId(dosya.id);
    setSelectedDetailDosya(dosya);
    setIsDetailModalOpen(true);
  };

  const handleCloseDetailModal = () => {
    setIsDetailModalOpen(false);
  };

  const handleDosyaUpdatedInModal = (
    updated: Partial<TeminDosyasi> & { id: number },
  ) => {
    queryClient.invalidateQueries({ queryKey: ["temin_dosyalari"] });
    if (selectedDetailDosya && selectedDetailDosya.id === updated.id) {
      setSelectedDetailDosya((prev) => (prev ? { ...prev, ...updated } : null));
    }
  };

  // Ortak Arama ve Filtreleme
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedYil, setSelectedYil] = useState("all");
  const [selectedTur, setSelectedTur] = useState("all");

  const uniqueYillar = useMemo(() => {
    const years = new Set<number>();
    dosyalar.forEach((d) => {
      const y = d.butce_yili ||
        (d.dosya_acilis_tarihi
          ? new Date(d.dosya_acilis_tarihi).getFullYear()
          : null);
      if (y) years.add(y);
    });
    return Array.from(years).sort((a, b) => b - a);
  }, [dosyalar]);

  const filteredDosyalar = useMemo(() => {
    return dosyalar.filter((d) => {
      if (d.is_deleted === 1) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchKonu = (d.konu || "").toLowerCase().includes(q);
        const matchNo = (d.temin_no || "").toLowerCase().includes(q);
        const matchBirim = (
          (d as { birim_adi?: string; birim?: string }).birim_adi ||
          (d as { birim?: string }).birim ||
          ""
        )
          .toLowerCase()
          .includes(q);
        if (!matchKonu && !matchNo && !matchBirim) return false;
      }

      if (selectedYil !== "all") {
        const dYear = d.butce_yili ||
          (d.dosya_acilis_tarihi
            ? new Date(d.dosya_acilis_tarihi).getFullYear()
            : null);
        if (String(dYear) !== selectedYil) return false;
      }

      if (selectedTur !== "all") {
        if (d.tur !== selectedTur) return false;
      }

      return true;
    });
  }, [dosyalar, searchQuery, selectedYil, selectedTur]);

  return {
    activeMeta,
    openMenuId,
    setOpenMenuId,
    showAIModal,
    setShowAIModal,
    selectedFileForAI,
    setSelectedFileForAI,
    handleOpenAI,
    selectedDosyaForMaliyet,
    setSelectedDosyaForMaliyet,
    handleOpenMaliyetAyarlari,
    handleSaveMaliyetAyarlari,
    ekapModalOpen,
    setEkapModalOpen,
    ekapInputVal,
    setEkapInputVal,
    handleEkapGonder,
    handleEkapGonderSubmit,
    handleKilidiAc,
    handleUpdateStatus,
    handleOpenInNewWindowCustom,
    handleHardDelete,
    handleDeleteDosyaItem,
    viewMode,
    setViewMode,
    activeTab,
    setActiveTab,
    showMevzuatGuide,
    setShowMevzuatGuide,
    selectedDetailDosya,
    isDetailModalOpen,
    handleOpenDetailModal,
    handleCloseDetailModal,
    handleDosyaUpdatedInModal,
    searchQuery,
    setSearchQuery,
    selectedYil,
    setSelectedYil,
    selectedTur,
    setSelectedTur,
    uniqueYillar,
    filteredDosyalar,
  };
}
