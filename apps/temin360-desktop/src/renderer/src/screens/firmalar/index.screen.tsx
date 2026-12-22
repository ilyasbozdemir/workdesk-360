import React, { useEffect, useMemo, useState } from "react";
import { useSearch } from "@tanstack/react-router";
import { matchesTurkishSearch } from "../../../../shared/utils/turkishSearch";
import { useTabStore } from "../../store/tabStore";
import { FirmaInput, useFirmalarHooks } from "./firmalar.hooks";
import { useFirmaAksiyonlari } from "./useFirmaAksiyonlari";
import { Button } from "../../components/ui/Button";
import { Input } from "../../components/ui/Input";
import {
  Building2,
  CheckCircle2,
  ChevronDown,
  Download,
  Eye,
  Layers,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
  Tag,
} from "lucide-react";
import { DataViewMode, ViewToggle } from "../../components/ui/ViewToggle";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "../../components/ui/DropdownMenu";

// Sub-components
import { FirmaDetail, type FirmaDetailTab } from "./components/FirmaDetail";
import { FirmaGrid } from "./components/FirmaGrid";
import { FirmaList } from "./components/FirmaList";
import { FirmaFormScreen } from "./components/FirmaFormScreen";
import { FirmaEslestirmeModal } from "./components/FirmaEslestirmeModal";
import { FirmaExportViewModal } from "./components/FirmaExportViewModal";
import { ExcelActions } from "../../components/ui/ExcelActions";
import { exportService } from "../../services/export/exportPlatform";
import { firmaOdsMapper, firmVCardMapper } from "../../services/export/mappers/TeminExportMappers";
import { useQueryClient } from "@tanstack/react-query";
import { useAlert } from "../../components/ui/alertDialogContext";

const emptyFirma: FirmaInput = {
  firma_kodu: "",
  firma_tipi: "TUZEL",
  unvan: "",
  uyrugu: "T.C.",
  istigal_konusu: "",
  sirket_turu: "",
  mersis_no: "",
  ticaret_sicil_no: "",
  oda_sicil_no: "",
  kep_adresi: "",
  imza_yetkilisi: "",
  imza_sirkuleri_bitis_tarihi: "",
  adres: "",
  ilce: "",
  posta_kodu: "",
  il: "",
  telefon: "",
  faks: "",
  email: "",
  web_adresi: "",
  e_fatura_mukellefi_mi: 0,
  tc_kimlik_no: "",
  dogum_tarihi: "",
  vergi_dairesi: "",
  vergi_no: "",
  deneyim_skoru: 0,
  kalite_skoru: 0,
  odeme_disiplini: 1,
  kara_liste: 0,
  kara_liste_neden: "",
  son_iletisim_tarihi: "",
  sorumlu_personel_id: null,
};

const VALID_DETAIL_TABS: ReadonlySet<string> = new Set<FirmaDetailTab>([
  "info",
  "kisiler",
  "banka",
  "notlar",
  "teminler",
  "faturalar",
]);

function readFirmaDeepLinkFromLocation(): { firmaId: number | null; tab: FirmaDetailTab } {
  if (typeof window === "undefined") return { firmaId: null, tab: "info" };
  try {
    const hashQuery = window.location.hash.includes("?")
      ? window.location.hash.split("?").slice(1).join("?")
      : "";
    const params = new URLSearchParams(hashQuery || window.location.search);
    const rawId = params.get("firmaId");
    const parsedId = rawId ? Number(rawId) : NaN;
    const rawTab = params.get("tab") || "";
    const tab = VALID_DETAIL_TABS.has(rawTab) ? (rawTab as FirmaDetailTab) : "info";
    return {
      firmaId: Number.isFinite(parsedId) && parsedId > 0 ? parsedId : null,
      tab,
    };
  } catch {
    return { firmaId: null, tab: "info" };
  }
}

export default function FirmalarScreen(): React.JSX.Element {
  const queryClient = useQueryClient();
  const alert = useAlert();
  const {
    firmalar,
    isLoadingFirmalar,
    isFirmalarError,
    firmalarError,
    refetchFirmalar,
    addFirma,
    updateFirma,
  } = useFirmalarHooks();
  const { requestDelete, toggleAktiflik, busyFirmaId } = useFirmaAksiyonlari();
  const [form, setForm] = useState<FirmaInput>({ ...emptyFirma });
  const [searchQuery, setSearchQuery] = useState("");
  const [firmaTipiFilter, setFirmaTipiFilter] = useState<"ALL" | "TUZEL" | "GERCEK">("ALL");
  const [showExtraFields, setShowExtraFields] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isEslestirmeModalOpen, setIsEslestirmeModalOpen] = useState(false);
  const [isExportViewOpen, setIsExportViewOpen] = useState(false);
  const [selectedExportFormat, setSelectedExportFormat] = useState<"vcard" | "csv" | "json" | "ods">("vcard");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [dataViewMode, setDataViewMode] = useState<DataViewMode>("grid");
  const routeSearch = useSearch({ strict: false }) as {
    firmaId?: number | string;
    tab?: string;
    firmaAdi?: string;
  };
  const parsedRouteFirmaId = useMemo(() => {
    const raw = routeSearch?.firmaId;
    const n = raw !== undefined && raw !== null && raw !== "" ? Number(raw) : NaN;
    return Number.isFinite(n) && n > 0 ? n : null;
  }, [routeSearch?.firmaId]);
  const parsedRouteTab: FirmaDetailTab = useMemo(() => {
    const raw = typeof routeSearch?.tab === "string" ? routeSearch.tab : "";
    return VALID_DETAIL_TABS.has(raw) ? (raw as FirmaDetailTab) : "info";
  }, [routeSearch?.tab]);

  const [viewingFirmaId, setViewingFirmaId] = useState<number | null>(
    () => parsedRouteFirmaId ?? readFirmaDeepLinkFromLocation().firmaId,
  );
  const [detailInitialTab, setDetailInitialTab] = useState<FirmaDetailTab>(
    () =>
      parsedRouteFirmaId !== null
        ? parsedRouteTab
        : readFirmaDeepLinkFromLocation().tab,
  );

  useEffect(() => {
    if (parsedRouteFirmaId !== null) {
      setViewingFirmaId(parsedRouteFirmaId);
      setDetailInitialTab(parsedRouteTab);
    }
  }, [parsedRouteFirmaId, parsedRouteTab]);

  useEffect(() => {
    const syncFromUrl = (): void => {
      const link = readFirmaDeepLinkFromLocation();
      if (link.firmaId !== null) {
        setViewingFirmaId(link.firmaId);
        setDetailInitialTab(link.tab);
      }
    };
    window.addEventListener("popstate", syncFromUrl);
    window.addEventListener("hashchange", syncFromUrl);
    return () => {
      window.removeEventListener("popstate", syncFromUrl);
      window.removeEventListener("hashchange", syncFromUrl);
    };
  }, []);

  const viewingFirma = useMemo(
    () => (viewingFirmaId != null ? firmalar.find((f: any) => f.id === viewingFirmaId) ?? null : null),
    [firmalar, viewingFirmaId],
  );

  useEffect(() => {
    if (!viewingFirma?.id || !viewingFirma?.unvan) return;
    const { activeTabPath, updateTabLabel } = useTabStore.getState();
    if (activeTabPath.includes(`firmaId=${viewingFirma.id}`)) {
      updateTabLabel(activeTabPath, viewingFirma.unvan);
    }
  }, [viewingFirma?.id, viewingFirma?.unvan]);

  const candidateCount = firmalar.filter(
    (f: any) =>
      !f.firma_kodu || String(f.firma_kodu).trim() === "" ||
      String(f.firma_kodu).trim() === "0000",
  ).length;

  const openAddModal = () => {
    setForm({ ...emptyFirma });
    setEditingId(null);
    setShowExtraFields(false);
    setIsModalOpen(true);
  };

  const openEditForFirma = (firma: any) => {
    const {
      id,
      aktif_mi,
      created_at,
      updated_at,
      birincil_kisi_adi,
      birincil_kisi_telefon,
      varsayilan_iban,
      ...editableData
    } = firma;
    setForm({ ...emptyFirma, ...editableData });
    setEditingId(id);
    setShowExtraFields(false);
    setIsModalOpen(true);
  };

  const openEditModal = (e: React.MouseEvent, firma: any) => {
    e.stopPropagation();
    openEditForFirma(firma);
  };

  const handleViewClick = (firma: any) => {
    setDetailInitialTab("info");
    setViewingFirmaId(firma.id);
  };

  const handleChange = (key: keyof FirmaInput, value: string): void => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleSubmit = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault();
    if (!form.unvan.trim()) return;

    try {
      if (editingId) {
        await updateFirma({ id: editingId, data: form });
      } else {
        await addFirma(form);
      }
      setForm({ ...emptyFirma });
      setEditingId(null);
      setShowExtraFields(false);
      setIsModalOpen(false);
    } catch (err: any) {
      await alert({
        title: "Firma Kayıt Hatası",
        message: err.message || "İşlem sırasında hata oluştu!",
        variant: "warning",
      });
    }
  };

  const handleDelete = async (
    e: React.MouseEvent,
    id: number,
  ): Promise<void> => {
    e.stopPropagation();
    const target = firmalar.find((f: any) => f.id === id) ?? { id };
    const result = await requestDelete(target);
    if (result === "deleted" && viewingFirmaId === id) {
      setViewingFirmaId(null);
    }
  };

  const handleDetailDelete = async (firma: any): Promise<void> => {
    const result = await requestDelete(firma);
    if (result === "deleted") {
      setViewingFirmaId(null);
    }
  };

  const handleDetailToggleAktiflik = async (firma: any): Promise<void> => {
    await toggleAktiflik(firma);
  };

  const handleAutoAssignCodes = async () => {
    try {
      const existingCodesRes = await window.electron.ipcRenderer.invoke(
        "db:query",
        "SELECT firma_kodu FROM TANIM_Firma WHERE firma_kodu GLOB '[0-9][0-9][0-9][0-9]'",
      );
      let maxNum = 0;
      for (const row of existingCodesRes.data || []) {
        const n = parseInt(row.firma_kodu, 10);
        if (!isNaN(n) && n > maxNum) maxNum = n;
      }

      const stubsRes = await window.electron.ipcRenderer.invoke(
        "db:query",
        "SELECT id, unvan FROM TANIM_Firma WHERE firma_kodu IS NULL OR TRIM(firma_kodu) = '' OR TRIM(firma_kodu) = '0000' ORDER BY id ASC",
      );
      const stubs = stubsRes.data || [];
      if (stubs.length === 0) {
        await alert({
          title: "Bilgi",
          message: "Tüm firmaların geçerli firma kodları mevcut.",
          variant: "info",
        });
        return;
      }

      for (const s of stubs) {
        maxNum++;
        const newCode = maxNum.toString().padStart(4, "0");
        const updRes = await window.electron.ipcRenderer.invoke(
          "db:run",
          "UPDATE TANIM_Firma SET firma_kodu = ? WHERE id = ?",
          [newCode, s.id],
        );
        if (!updRes?.success) {
          throw new Error(updRes?.error || "Firma kodu güncellenemedi.");
        }
      }
      queryClient.invalidateQueries({ queryKey: ["firmalar"] });
      await alert({
        title: "Başarılı",
        message: `${stubs.length} adet firmaya sıralı firma kodu başarıyla tanımlandı!`,
        variant: "success",
      });
    } catch (err: any) {
      await alert({
        title: "Hata",
        message: "Kod atama hatası: " + (err.message || err),
        variant: "danger",
      });
    }
  };

  const handleSyncOrphanBids = async () => {
    try {
      await window.electron.ipcRenderer.invoke(
        "db:run",
        `UPDATE DATA_TeminFirma
         SET firma_id = (
           SELECT f.id FROM TANIM_Firma f
           WHERE LOWER(TRIM(f.unvan)) = LOWER(TRIM(DATA_TeminFirma.unvan))
           LIMIT 1
         )
         WHERE (firma_id IS NULL OR firma_id = 0)
         AND EXISTS (
           SELECT 1 FROM TANIM_Firma f
           WHERE LOWER(TRIM(f.unvan)) = LOWER(TRIM(DATA_TeminFirma.unvan))
         )`,
      );
      queryClient.invalidateQueries({ queryKey: ["firmalar"] });
      await alert({
        title: "Başarılı",
        message: "Firma ve dosya teklif ilişkileri başarıyla senkronize edildi!",
        variant: "success",
      });
    } catch (err: any) {
      await alert({
        title: "Hata",
        message: "Senkronizasyon hatası: " + (err.message || err),
        variant: "danger",
      });
    }
  };

  const [procurementFilter, setProcurementFilter] = useState<
    "all" | "dogrudan_temin" | "ihale"
  >(
    () => {
      const saved = localStorage.getItem("temin_procurement_mode");
      return (saved as "dogrudan_temin" | "ihale") || "dogrudan_temin";
    },
  );

  React.useEffect(() => {
    const handleMode = (e: any) => {
      if (e.detail?.mode) {
        setProcurementFilter(e.detail.mode);
      }
    };
    window.addEventListener("procurement-mode-change", handleMode);
    return () =>
      window.removeEventListener("procurement-mode-change", handleMode);
  }, []);

  const filtered = firmalar.filter((f: any) => {
    if (searchQuery.trim()) {
      const matches = matchesTurkishSearch(
        [f.unvan, f.firma_kodu, f.vergi_no, f.il, f.istigal_konusu],
        searchQuery
      );
      if (!matches) return false;
    }

    if (procurementFilter === "all") return true;
    const text = `${f.istigal_konusu || ""} ${f.unvan || ""}`.toLowerCase();

    if (procurementFilter === "dogrudan_temin") {
      // Doğrudan Temin Tedarikçileri / Esnaf / Hizmet
      return (
        text.includes("kırtasiye") ||
        text.includes("gıda") ||
        text.includes("temizlik") ||
        text.includes("medikal") ||
        text.includes("onarım") ||
        text.includes("servis") ||
        text.includes("ticaret") ||
        text.includes("ltd") ||
        text.includes("hizmet") ||
        !text.includes("inşaat")
      );
    }
    return firmaTipiFilter === "ALL"
      ? true
      : (f.firma_tipi || "TUZEL") === firmaTipiFilter;
  });

  if (viewingFirmaId !== null) {
    if (isModalOpen) {
      return (
        <FirmaFormScreen
          isOpen={isModalOpen}
          inline
          onClose={() => setIsModalOpen(false)}
          editingId={editingId}
          form={form}
          handleChange={handleChange}
          handleSubmit={handleSubmit}
          showExtraFields={showExtraFields}
          setShowExtraFields={setShowExtraFields}
        />
      );
    }
    return (
      <FirmaDetail
        firmaId={viewingFirmaId}
        firma={viewingFirma as any}
        initialTab={detailInitialTab}
        isLoading={isLoadingFirmalar}
        isError={isFirmalarError}
        errorMessage={firmalarError instanceof Error ? firmalarError.message : null}
        onRetry={() => {
          void refetchFirmalar();
        }}
        onBack={() => {
          setViewingFirmaId(null);
          setDetailInitialTab("info");
        }}
        onEdit={openEditForFirma}
        onDelete={handleDetailDelete}
        onToggleAktiflik={handleDetailToggleAktiflik}
        isBusy={busyFirmaId === viewingFirmaId}
      />
    );
  }

  const blacklistCount = firmalar.filter((f: any) => f.kara_liste === 1).length;
  const activeCount = firmalar.length - blacklistCount;

  return (
    <div className="p-4 sm:p-6 flex flex-col gap-4 w-full h-full animate-in fade-in slide-in-from-bottom-4 duration-500 overflow-y-auto max-h-full">
      {/* COMPACT STICKY HEADER CARD */}
      <div className="sticky top-0 z-20 flex flex-col xl:flex-row xl:items-center justify-between gap-3 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 shadow-2xs">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-lg sm:text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                  Kayıtlı Firmalar &amp; Tedarikçi Yönetimi
                </h1>
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-mono">
                  {filtered.length} / {firmalar.length} Kayıt
                </span>
                <div className="inline-flex items-center gap-0.5 bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg">
                  {(["ALL", "TUZEL", "GERCEK"] as const).map((tip) => (
                    <button
                      key={tip}
                      type="button"
                      onClick={() => setFirmaTipiFilter(tip)}
                      className={`px-2 py-0.5 rounded-md text-[10px] font-bold transition-colors cursor-pointer ${
                        firmaTipiFilter === tip
                          ? "bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-2xs"
                          : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                      }`}
                    >
                      {tip === "ALL" ? "Tümü" : tip === "TUZEL" ? "Tüzel" : "Gerçek"}
                    </button>
                  ))}
                </div>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Kurum genelinde kayıtlı firmaların iletişim, vergi, fatura serisi, performans skoru ve temin geçmişini yönetin
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 justify-end shrink-0">
          {/* GELİŞMİŞ SEÇENEKLER DROPDOWN */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="outline"
                className="h-8 gap-1.5 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center px-2.5 text-xs font-semibold rounded-xl cursor-pointer relative"
              >
                <SlidersHorizontal className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                <span>Gelişmiş</span>
                {candidateCount > 0 && (
                  <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse absolute -top-0.5 -right-0.5 ring-2 ring-white dark:ring-slate-900" />
                )}
                <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
              </Button>
            </DropdownMenuTrigger>

            <DropdownMenuContent
              align="end"
              className="w-80 p-1.5 shadow-xl border-slate-200 dark:border-slate-800"
            >
              <DropdownMenuLabel className="text-[11px] font-bold text-slate-400 uppercase tracking-wider px-2 py-1.5">
                Firma & Veri Yönetimi
              </DropdownMenuLabel>

              <DropdownMenuItem
                onClick={() => setIsEslestirmeModalOpen(true)}
                className="cursor-pointer py-2.5 px-2.5 rounded-xl flex items-start gap-2.5 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <Sparkles className="w-4 h-4 text-amber-500 mt-0.5 shrink-0" />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-800 dark:text-slate-100 text-xs">
                      Akıllı Eşleştirme & Birleştirme
                    </span>
                    {candidateCount > 0 && (
                      <span className="px-1.5 py-0.5 rounded-full text-[10px] font-black bg-amber-500 text-white">
                        {candidateCount} Bekleyen
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                    Taslak/kısa unvanlı firmaları ana havuza bağlar ve geçmiş
                    temin ilişkilerini birleştirir.
                  </p>
                </div>
              </DropdownMenuItem>

              <DropdownMenuSeparator className="my-1 border-slate-100 dark:border-slate-800" />

              <div
                className="p-2.5 rounded-xl bg-slate-50/80 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-800 space-y-2"
                onClick={(e) => e.stopPropagation()}
                onKeyDown={(e) => e.stopPropagation()}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-slate-800 dark:text-slate-100 text-xs flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                    <span>Dışa Aktar</span>
                  </span>
                  <span className="text-[10px] font-mono text-slate-400">
                    {filtered.length} firma
                  </span>
                </div>

                <select
                  value={selectedExportFormat}
                  onChange={(e) =>
                    setSelectedExportFormat(e.target.value as "vcard" | "csv" | "json" | "ods")
                  }
                  className="w-full h-8 px-2.5 rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer"
                >
                  <option value="vcard">vCard 4.0 (.vcf)</option>
                  <option value="csv">CSV Tablo (.csv)</option>
                  <option value="json">JSON Veri (.json)</option>
                  <option value="ods">OpenDocument Tablo (.ods)</option>
                </select>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setIsExportViewOpen(true)}
                    className="flex-1 h-7 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-[11px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer transition-colors"
                  >
                    <Eye className="w-3 h-3 text-blue-600" />
                    <span>Önizle</span>
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const rows = filtered.map((f: any) => ({
                        firma_kodu: f.firma_kodu || "",
                        unvan: f.unvan || "",
                        vergi_no: f.vergi_no || "",
                        vergi_dairesi: f.vergi_dairesi || "",
                        ilgili_adi: f.ilgili_adi || "",
                        telefon: f.telefon || "",
                        email: f.email || "",
                        il: f.il || "",
                        ilce: f.ilce || "",
                        adres: f.adres || "",
                      }));
                      const req =
                        selectedExportFormat === "vcard"
                          ? {
                              format: "vcard" as const,
                              data: filtered.map((f: any) => firmVCardMapper.map(f)),
                              options: {
                                version: "4.0" as const,
                                fileNameBase: "firmalar-iletisim",
                                sourceModule: "temin360.firmalar",
                              },
                            }
                          : selectedExportFormat === "ods"
                            ? {
                                format: "ods" as const,
                                data: firmaOdsMapper.map(filtered as any),
                                options: {
                                  fileNameBase: "firmalar-listesi",
                                  sourceModule: "temin360.firmalar",
                                },
                              }
                            : {
                                format: selectedExportFormat,
                                data: rows,
                                options: {
                                  fileNameBase: "firmalar-listesi",
                                  sourceModule: "temin360.firmalar",
                                },
                              };
                      const res = await exportService.exportAndDeliver(req as any);
                      if (!res.success) {
                        await alert(res.error.message);
                      }
                    }}
                    className="flex-1 h-7 px-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer border-0 transition-colors"
                  >
                    <Download className="w-3 h-3" />
                    <span>İndir</span>
                  </button>
                </div>
              </div>

              <DropdownMenuSeparator className="my-1 border-slate-100 dark:border-slate-800" />

              <DropdownMenuItem
                onClick={handleAutoAssignCodes}
                className="cursor-pointer py-2.5 px-2.5 rounded-xl flex items-start gap-2.5 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <Tag className="w-4 h-4 text-blue-500 mt-0.5 shrink-0" />
                <div className="flex-1 min-w-0">
                  <span className="font-bold text-slate-800 dark:text-slate-100 text-xs">
                    Kodsuz Firmalara Otomatik Kod Ata
                  </span>
                  <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                    Firma kodu boş olan tüm firmalara 0001 formatında sıralı kod
                    tanımlar.
                  </p>
                </div>
              </DropdownMenuItem>

              <DropdownMenuItem
                onClick={handleSyncOrphanBids}
                className="cursor-pointer py-2.5 px-2.5 rounded-xl flex items-start gap-2.5 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <RefreshCw className="w-4 h-4 text-emerald-500 mt-0.5 shrink-0" />
                <div className="flex-1 min-w-0">
                  <span className="font-bold text-slate-800 dark:text-slate-100 text-xs">
                    Dosya Teklif İlişkilerini Senkronize Et
                  </span>
                  <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                    Veritabanındaki yetim veya eksik teklif kayıtlarını
                    unvan/vergi no ile onarır.
                  </p>
                </div>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <ExcelActions
            tableName="TANIM_Firma"
            title="Firmalar"
            uniqueCol="id"
          />
          <Button
            onClick={openAddModal}
            className="h-8 gap-1.5 bg-blue-600 hover:bg-blue-700 shadow-xs flex items-center px-3 text-xs font-semibold text-white rounded-xl"
          >
            <Plus className="w-3.5 h-3.5" /> Yeni Firma Ekle
          </Button>
        </div>
      </div>

      {/* COMPACT STATS CARDS */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 shrink-0">
        <button
          type="button"
          onClick={() => setProcurementFilter("all")}
          className={`px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border text-left shadow-2xs flex items-center gap-3 transition-all hover:border-blue-400 cursor-pointer ${
            procurementFilter === "all"
              ? "border-blue-500 ring-1 ring-blue-500/30 bg-blue-50/30 dark:bg-blue-950/20"
              : "border-slate-200/80 dark:border-slate-800"
          }`}
        >
          <div className="w-9 h-9 rounded-lg bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
            <Building2 className="w-4 h-4" />
          </div>
          <div className="flex-1 min-w-0 flex items-center justify-between gap-2">
            <div>
              <div className="text-xs font-bold text-slate-800 dark:text-slate-100">Tüm Firmalar</div>
              <div className="text-[10px] text-slate-400">Kayıtlı Havuz</div>
            </div>
            <div className="text-base font-extrabold text-slate-900 dark:text-white font-mono">
              {firmalar.length}
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() =>
            setProcurementFilter(procurementFilter === "dogrudan_temin" ? "all" : "dogrudan_temin")
          }
          className={`px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border text-left shadow-2xs flex items-center gap-3 transition-all hover:border-emerald-400 cursor-pointer ${
            procurementFilter === "dogrudan_temin"
              ? "border-emerald-500 ring-1 ring-emerald-500/30 bg-emerald-50/30 dark:bg-emerald-950/20"
              : "border-slate-200/80 dark:border-slate-800"
          }`}
        >
          <div className="w-9 h-9 rounded-lg bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-4 h-4" />
          </div>
          <div className="flex-1 min-w-0 flex items-center justify-between gap-2">
            <div>
              <div className="text-xs font-bold text-slate-800 dark:text-slate-100">
                Aktif / Güvenilir
              </div>
              <div className="text-[10px] text-slate-400">Doğrudan Temin</div>
            </div>
            <div className="text-base font-extrabold text-slate-900 dark:text-white font-mono">
              {activeCount}
            </div>
          </div>
        </button>

        <div className="px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-left shadow-2xs flex items-center gap-3">
          <div
            className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
              blacklistCount > 0
                ? "bg-rose-50 dark:bg-rose-900/30 text-rose-600 dark:text-rose-400"
                : "bg-slate-100 dark:bg-slate-800 text-slate-400"
            }`}
          >
            <ShieldAlert className="w-4 h-4" />
          </div>
          <div className="flex-1 min-w-0 flex items-center justify-between gap-2">
            <div>
              <div className="text-xs font-bold text-slate-800 dark:text-slate-100">Kara Liste</div>
              <div className="text-[10px] text-slate-400">Yasaklı / Riskli</div>
            </div>
            <div className="text-base font-extrabold text-slate-900 dark:text-white font-mono">
              {blacklistCount}
            </div>
          </div>
        </div>
      </div>

      {/* MAIN CONTAINER */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm flex flex-col flex-1 overflow-hidden min-h-[400px]">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 px-4 py-3 border-b border-slate-200/80 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-950/30">
          <div className="flex bg-slate-100 dark:bg-slate-800/50 p-1 rounded-lg overflow-x-auto max-w-full">
            <button
              type="button"
              onClick={() => setProcurementFilter("all")}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-all whitespace-nowrap cursor-pointer ${
                procurementFilter === "all"
                  ? "bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-400 shadow-sm"
                  : "text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              }`}
            >
              Tüm Firmalar ({firmalar.length})
            </button>
            <button
              type="button"
              onClick={() => setProcurementFilter("dogrudan_temin")}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-all whitespace-nowrap cursor-pointer ${
                procurementFilter === "dogrudan_temin"
                  ? "bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-400 shadow-sm"
                  : "text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              }`}
            >
              Doğrudan Temin İsteklileri
            </button>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-2.5 w-full lg:w-auto">
            <ViewToggle viewMode={dataViewMode} onChange={setDataViewMode} />
            <div className="relative w-full sm:w-72">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Ünvan, vergi no, kod veya şehir ara..."
                className="pl-9 bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-xs py-1.5 h-8 rounded-full"
              />
            </div>
          </div>
        </div>

        <div className="flex-1 overflow-auto p-4">
          {isLoadingFirmalar
            ? (
              <div className="text-center text-slate-450 dark:text-slate-500 animate-pulse italic py-8">
                Firmalar yükleniyor...
              </div>
            )
            : filtered.length === 0
            ? (
              <div className="col-span-full p-16 flex flex-col items-center justify-center text-slate-450 bg-slate-50 dark:bg-slate-950 rounded-xl">
                <Building2 className="w-12 h-12 mb-3 text-slate-300 dark:text-slate-700" />
                <h3 className="text-base font-semibold text-slate-700 dark:text-slate-300">
                  Firma Bulunamadı
                </h3>
                <p className="text-xs mt-1 text-slate-500">
                  {searchQuery
                    ? "Arama kriterlerinize uygun firma yok."
                    : "Henüz sisteme eklenmiş bir firma bulunmuyor."}
                </p>
              </div>
            )
            : dataViewMode === "grid"
            ? (
              <FirmaGrid
                filtered={filtered}
                handleViewClick={handleViewClick}
                openEditModal={openEditModal}
                handleDelete={handleDelete}
              />
            )
            : (
              <FirmaList
                filtered={filtered}
                dataViewMode={dataViewMode}
                handleViewClick={handleViewClick}
                openEditModal={openEditModal}
                handleDelete={handleDelete}
              />
            )}
        </div>
      </div>

      <FirmaFormScreen
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        editingId={editingId}
        form={form}
        handleChange={handleChange}
        handleSubmit={handleSubmit}
        showExtraFields={showExtraFields}
        setShowExtraFields={setShowExtraFields}
      />

      <FirmaEslestirmeModal
        isOpen={isEslestirmeModalOpen}
        onClose={() => setIsEslestirmeModalOpen(false)}
      />

      <FirmaExportViewModal
        isOpen={isExportViewOpen}
        onClose={() => setIsExportViewOpen(false)}
        firms={filtered}
      />
    </div>
  );
}
