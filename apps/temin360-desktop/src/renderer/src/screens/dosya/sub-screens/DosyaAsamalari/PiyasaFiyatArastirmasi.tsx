import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  Building2,
  Calculator,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FileSpreadsheet,
  FileText,
  Lock,
  PackageSearch,
  Plus,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Table,
  Trophy,
  Unlock,
} from "lucide-react";
import { cn } from "@renderer/utils/cn";
import { SubScreen } from "../../SubScreens.screen";
import { FirmaSecmeModali } from "./components/FirmaSecmeModali";
import { PiyasaFiyatArastirmasiForm } from "./components/PiyasaFiyatArastirmasiForm";
import { FiyatIstenenFirmalarınSecilmesi } from "./components/FiyatIstenenFirmalarınSecilmesi";
import { PricesSummaryDashboard } from "./components/PricesSummaryDashboard";
import { MalzemeTabloPopover } from "../components/MalzemeListesi/components/MalzemeTabloPopover";
import { usePiyasaFiyatArastirmasiDashboard } from "./components/PiyasaFiyatArastirmasi/usePiyasaFiyatArastirmasiDashboard";
import { usePiyasaFiyatArastirmasiLogic } from "./hooks/usePiyasaFiyatArastirmasi";
import { useSettingsStore } from "../../../../store/settingsStore";
import {
  normalizeHesaplamaEsasi,
  HESAPLAMA_ESASI_ORTALAMA,
  HESAPLAMA_ESASI_EN_DUSUK,
} from "../../../../services/dossier/dossierPriceSyncService";

export function PiyasaFiyatArastirmasi(): React.JSX.Element {
  const logic = usePiyasaFiyatArastirmasiLogic();
  const {
    sablonsContext: {
      previewModalOpen,
      setPreviewModalOpen,
      previewData,
      quickPrint,
      quickExport,
      quickOpenExternal,
      activeStarredDocs,
      handleOpenPreviewForSablon,
      sablons,
      ciktiLoading,
      isSablonDisabled,
    },
    invitedFirms,
    allPoolFirms,
    isFormOpen,
    setIsFormOpen,
    items,
    bids,
    hesaplamaEsasi,
    setHesaplamaEsasi,
    isFirmModalOpen,
    setIsFirmModalOpen,
    selectedFirmIds,
    setSelectedFirmIds,
    modalSearchQuery,
    setModalSearchQuery,
    handleBulkAddFirms,
    handleAddSingleFirm,
    handleRemoveFirm,
    handlePriceChange,
    getLowestBidInfo,
    getAverageBid,
    getEstimatedCostTotal,
    handleSaveToDosya,
    handleNewDocument,
    lowestTotalFirmaId,
    isEditingFirms,
    setIsEditingFirms,
    setMaliyetCetveliTarihi,
    tutanakTarihi,
    setTutanakTarihi,
    savedDocuments,
    stageSablons,
    formMode,
    syncTutanak,
    setSyncTutanak,
    setLowestFirmAsWinner,
    setSetLowestFirmAsWinner,
    manualWinnerFirmaId,
    setManualWinnerFirmaId,
    maliyetCetveliTarihi,
    belgeleriKaydet,
    setBelgeleriKaydet,
    handleUpdateDocumentDate,
    handleDeleteDocument,
    handleSetWinnerFirma,
    piyasaFiyatOnayDurumu,
    piyasaFiyatOnayTarihi,
    togglePiyasaFiyatOnay,
  } = logic;

  const [activeFormTab, setActiveFormTab] = useState<
    "firms" | "matrix" | "comparison"
  >(() => {
    return invitedFirms.length > 0 ? "matrix" : "firms";
  });
  const [activeActionDropdown, setActiveActionDropdown] = useState<
    string | null
  >(null);
  const [isFormFullscreen, setIsFormFullscreen] = useState<boolean>(false);
  const [dashboardViewMode, setDashboardViewMode] = useState<
    "documents" | "prices"
  >("documents");
  const [docViewMode, setDocViewMode] = useState<"grid" | "list" | "table">(
    () => {
      try {
        return (localStorage.getItem("dta_doc_view_mode") as any) || "grid";
      } catch {
        return "grid";
      }
    },
  );

  const changeDocViewMode = (mode: "grid" | "list" | "table"): void => {
    setDocViewMode(mode);
    try {
      localStorage.setItem("dta_doc_view_mode", mode);
    } catch (e) {
      console.error(e);
    }
  };

  const stageDocs = savedDocuments;
  const { disableDocumentGuidance } = useSettingsStore();

  // Fiyat girilip girilmediğini tespit et
  const hasPricesEntered = useMemo(() => {
    if (!invitedFirms || invitedFirms.length === 0) return false;
    return invitedFirms.some(
      (f: any) =>
        (f.teklif_toplami && Number(f.teklif_toplami) > 0) ||
        (f.kalem_sayisi && Number(f.kalem_sayisi) > 0),
    );
  }, [invitedFirms]);

  // AKILLI GÖSTER/GİZLE DURUMLARI (UX Sadeleştirme)
  const [isFirmsExpanded, setIsFirmsExpanded] = useState<boolean>(
    () => !hasPricesEntered && !manualWinnerFirmaId,
  );
  const [isMatrixExpanded, setIsMatrixExpanded] = useState<boolean>(
    () => hasPricesEntered,
  );

  // Koruma / Değişiklik Önlem Modalı Durumu
  const [isWarningModalOpen, setIsWarningModalOpen] = useState(false);
  const [isResetConfirmOpen, setIsResetConfirmOpen] = useState(false);
  const [pendingAction, setPendingAction] = useState<(() => void) | null>(null);

  const isApproved = piyasaFiyatOnayDurumu === "onaylandi";

  // Onaylı durumdayken fiyat veya kazanan değiştirilmek istendiğinde güvenlik kontrolü
  const handleProtectedAction = (action: () => void): void => {
    if (isApproved) {
      setPendingAction(() => action);
      setIsWarningModalOpen(true);
    } else {
      action();
    }
  };

  const handleConfirmWarning = async (): Promise<void> => {
    if (togglePiyasaFiyatOnay) {
      await togglePiyasaFiyatOnay();
    }
    setIsWarningModalOpen(false);
    if (pendingAction) {
      pendingAction();
      setPendingAction(null);
    }
  };

  // Dashboard verilerini ve yardımcı fonksiyonlarını hazırla
  const dashboardHelpers = usePiyasaFiyatArastirmasiDashboard({
    stageDocs,
    stageSablons,
    sablons,
    activeStarredDocs,
    ciktiLoading,
    handleOpenPreviewForSablon,
    quickPrint,
    quickExport,
    quickOpenExternal,
    isSablonDisabled,
    disableDocumentGuidance,
    invitedFirms,
    allPoolFirms,
    handleAddSingleFirm,
    handleCreateNewFirm: logic.handleCreateNewFirm,
    handleRemoveFirm,
    items,
    bids,
    setActiveFormTab,
    activeActionDropdown,
    setActiveActionDropdown,
    handleUpdateDocumentDate,
    handleDeleteDocument,
    setIsFirmModalOpen,
    handleSaveToDosya,
    getEstimatedCostTotal,
    manualWinnerFirmaId,
    handleSetWinnerFirma,
    lowestTotalFirmaId,
    hesaplamaEsasi,
    setHesaplamaEsasi,
    setIsFormOpen,
    handleNewDocument,
    dashboardViewMode,
    setDashboardViewMode,
    docViewMode,
    changeDocViewMode,
  });

  const {
    handleOpenSablonByDosyaAdi,
    handleOpenEkapSorgu,
    firmaColumns,
    formattedFirms,
    activeWinnerFirma,
    lowestBidFirm,
  } = dashboardHelpers;

  const normalizedEsas = useMemo(() => {
    return normalizeHesaplamaEsasi(hesaplamaEsasi);
  }, [hesaplamaEsasi]);
  const isLowestBasis = normalizedEsas === HESAPLAMA_ESASI_EN_DUSUK;

  // En uygun teklif veren isteklinin halihazırda kazanan olup olmadığını kontrol et
  const isLowestAlreadyWinner = useMemo(() => {
    if (!activeWinnerFirma || !lowestBidFirm) return false;
    const activeId = activeWinnerFirma.firma_id ?? activeWinnerFirma.id;
    const lowestId = lowestBidFirm.firma_id ?? lowestBidFirm.id;
    if (activeId && lowestId && activeId === lowestId) return true;
    if (
      activeWinnerFirma.unvan &&
      lowestBidFirm.unvan &&
      activeWinnerFirma.unvan.trim().toLowerCase() ===
        lowestBidFirm.unvan.trim().toLowerCase()
    ) {
      return true;
    }
    return false;
  }, [activeWinnerFirma, lowestBidFirm]);

  return (
    <SubScreen
      title="Teklifler & Piyasa Fiyat Araştırması"
      icon={PackageSearch}
      description="Tedarikçi teklif mektupları hazırlayabilir, toplanan teklifleri fiyat araştırma tablosuna girerek en uygun teklifleri ve yaklaşık maliyeti belirleyebilirsiniz."
      previewDocumentId={previewModalOpen && previewData?.dosyaAdi
        ? previewData.dosyaAdi
        : null}
      selectedFirma={previewData?.selectedFirma}
      invitedFirms={logic.invitedFirms}
      onClosePreview={(): void => setPreviewModalOpen(false)}
    >
      {!isFormOpen
        ? (
          <div className="flex flex-col gap-3 animate-in fade-in duration-200 pb-16">
            {/* 1. TEK SATIRLIK SADE KONTROL & BELGE ÇUBUĞU */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 shadow-2xs">
              {/* Sol: Fiyat & Firma İşlemleri */}
              <div className="flex flex-wrap items-center gap-2">
                {invitedFirms.length === 0 ? (
                  <button
                    type="button"
                    onClick={(): void => {
                      handleProtectedAction(() => {
                        if (setIsFirmModalOpen) setIsFirmModalOpen(true);
                      });
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 h-8.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs transition-all shadow-2xs cursor-pointer border-0 active:scale-98"
                    title="Teklif almak için istekli firma ekleyin"
                  >
                    <Plus className="w-3.5 h-3.5 shrink-0" />
                    <span>Firma Ekle</span>
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={(): void => {
                        handleProtectedAction(() => {
                          setIsFormOpen(true);
                          setActiveFormTab("matrix");
                        });
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 h-8.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs transition-all shadow-2xs cursor-pointer border-0 active:scale-98"
                      title="Teklif fiyatlarını girin veya güncelleyin"
                    >
                      <Calculator className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {hasPricesEntered ? "Fiyatları Güncelle" : "Fiyatları Gir"}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={(): void => {
                        handleProtectedAction(() => {
                          if (setIsFirmModalOpen) setIsFirmModalOpen(true);
                        });
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 h-8.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold text-xs transition-all cursor-pointer border border-slate-200/80 dark:border-slate-700"
                      title="İstekli firma ekle"
                    >
                      <Plus className="w-3.5 h-3.5 shrink-0" />
                      <span>Firma</span>
                    </button>
                  </>
                )}

                {togglePiyasaFiyatOnay && hasPricesEntered && (
                  <button
                    type="button"
                    onClick={async (): Promise<void> => {
                      if (isApproved) {
                        setIsWarningModalOpen(true);
                        setPendingAction(null);
                      } else {
                        await togglePiyasaFiyatOnay();
                      }
                    }}
                    className={cn(
                      "inline-flex items-center gap-1.5 px-3 py-1.5 h-8.5 rounded-xl font-bold text-xs transition-all shadow-2xs cursor-pointer border",
                      isApproved
                        ? "bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700"
                        : "bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-600",
                    )}
                    title={
                      isApproved
                        ? "Onay kilidini aç"
                        : "Araştırmayı onayla ve kilitle"
                    }
                  >
                    {isApproved ? (
                      <>
                        <Unlock className="w-3.5 h-3.5 shrink-0" />
                        <span>Kilidi Aç</span>
                      </>
                    ) : (
                      <>
                        <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                        <span>Onayla &amp; Kilitle</span>
                      </>
                    )}
                  </button>
                )}
              </div>

              {/* Sağ: Sonuç Belgeleri + Tablo & Belge İşlemleri */}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={(): void =>
                    handleOpenSablonByDosyaAdi("yaklasik-maliyet-cetveli")}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 h-8.5 rounded-xl text-xs font-bold bg-emerald-50 hover:bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:hover:bg-emerald-900/60 dark:text-emerald-300 border border-emerald-200/90 dark:border-emerald-800/80 transition-all shadow-2xs cursor-pointer active:scale-98"
                  title="Yaklaşık Maliyet Hesap Cetveli Önizle / Yazdır"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 shrink-0" />
                  <span>Yaklaşık Maliyet Cetveli</span>
                </button>

                <button
                  type="button"
                  onClick={(): void =>
                    handleOpenSablonByDosyaAdi(
                      "piyasa-fiyat-arastirma-tutanagi",
                    )}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 h-8.5 rounded-xl text-xs font-bold bg-indigo-50 hover:bg-indigo-100 text-indigo-700 dark:bg-indigo-950/50 dark:hover:bg-indigo-900/60 dark:text-indigo-300 border border-indigo-200/90 dark:border-indigo-800/80 transition-all shadow-2xs cursor-pointer active:scale-98"
                  title="Piyasa Fiyat Araştırma Tutanağı Önizle / Yazdır"
                >
                  <FileText className="w-3.5 h-3.5 shrink-0" />
                  <span>Piyasa Araştırma Tutanağı</span>
                </button>

                <MalzemeTabloPopover
                  step={2}
                  buttonLabel="Tablo & Belge İşlemleri"
                  disableDocumentGuidance={disableDocumentGuidance}
                  onYaklasikMaliyetHesapCetveli={(): void =>
                    handleOpenSablonByDosyaAdi("yaklasik-maliyet-cetveli")}
                  onPiyasaArastirmaTutanagi={(): void =>
                    handleOpenSablonByDosyaAdi(
                      "piyasa-fiyat-arastirma-tutanagi",
                    )}
                  onSonAlimCetveli={(): void =>
                    handleOpenSablonByDosyaAdi("son-alim-fiyat-cetveli")}
                  onPiyasaSonucCetveli={(): void =>
                    handleOpenSablonByDosyaAdi(
                      "dogrudan-temin-sonuc-onay-belgesi",
                    )}
                  onTeklifIstemeMektubu={(): void =>
                    handleOpenSablonByDosyaAdi("arastirma-mektubu")}
                  onTeklifMektubuDagitim={(): void =>
                    handleOpenSablonByDosyaAdi("fiyat-arastirma-mektubu")}
                  onTeklifMektubuKarma={(): void =>
                    handleOpenSablonByDosyaAdi("birim-fiyat-teklif-mektubu")}
                  onFirmalarTeklifCetveli={(): void =>
                    handleOpenSablonByDosyaAdi("firmalar-teklif-cetveli")}
                  onYasaklilikSorgulama={(): void => handleOpenEkapSorgu()}
                  onOnayBelgesi={(): void =>
                    handleOpenSablonByDosyaAdi("dogrudan-temin-onay-belgesi")}
                  onPiyasaArastirmaGorevlendirmesi={(): void =>
                    handleOpenSablonByDosyaAdi(
                      "piyasa-fiyat-arastirma-gorevlendirmesi",
                    )}
                  onMuayeneKabulKomisyonu={(): void =>
                    handleOpenSablonByDosyaAdi("muayene-kabul-komisyonu")}
                  onGorevlendirmeOnayi={(): void =>
                    handleOpenSablonByDosyaAdi("komisyon-gorevlendirme-onayi")}
                  onGorevlendirmeOnayEki={(): void =>
                    handleOpenSablonByDosyaAdi(
                      "komisyon-gorevlendirme-onayi-eki",
                    )}
                />
              </div>
            </div>

            {/* 2. KOMPAKT KAZANAN & DURUM ŞERİDİ */}
            <div
              className={cn(
                "px-4 py-2.5 rounded-2xl border transition-all flex flex-wrap items-center justify-between gap-3",
                isApproved
                  ? "border-emerald-200 dark:border-emerald-800/80 bg-emerald-50/50 dark:bg-emerald-950/20"
                  : "border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60",
              )}
            >
              <div className="flex flex-wrap items-center gap-2.5 min-w-0">
                <div
                  className={cn(
                    "w-7 h-7 rounded-lg flex items-center justify-center shrink-0",
                    isApproved
                      ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                      : "bg-amber-500/15 text-amber-600 dark:text-amber-400",
                  )}
                >
                  {isApproved ? (
                    <ShieldCheck className="w-4 h-4" />
                  ) : (
                    <Trophy className="w-4 h-4" />
                  )}
                </div>

                <span className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
                  {activeWinnerFirma
                    ? activeWinnerFirma.unvan
                    : lowestBidFirm
                    ? `${lowestBidFirm.unvan} (${
                      isLowestBasis ? "En Düşük" : "En Uygun"
                    })`
                    : "Henüz teklif girilmedi"}
                </span>

                {isApproved ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-600 text-white">
                    <Lock className="w-2.5 h-2.5" />
                    <span>
                      Onaylı
                      {piyasaFiyatOnayTarihi
                        ? ` · ${new Date(piyasaFiyatOnayTarihi).toLocaleDateString("tr-TR")}`
                        : ""}
                    </span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-100/80 dark:bg-amber-950/70 text-amber-800 dark:text-amber-200 border border-amber-200/80 dark:border-amber-800">
                    <Unlock className="w-2.5 h-2.5" />
                    <span>Taslak</span>
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {setHesaplamaEsasi && (
                  <select
                    value={normalizedEsas}
                    onChange={(e): void => {
                      const val = e.target.value;
                      handleProtectedAction(() => {
                        if (setHesaplamaEsasi) {
                          setHesaplamaEsasi(val);
                        }
                      });
                    }}
                    className="text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 focus:outline-none cursor-pointer"
                    title="Hesaplama Esası"
                  >
                    <option value={HESAPLAMA_ESASI_ORTALAMA}>
                      Ortalama Fiyat Esası
                    </option>
                    <option value={HESAPLAMA_ESASI_EN_DUSUK}>
                      En Düşük Fiyat Esası
                    </option>
                  </select>
                )}

                {lowestBidFirm && !isApproved && !isLowestAlreadyWinner && (
                  <button
                    type="button"
                    onClick={(): void => {
                      if (handleSetWinnerFirma) {
                        handleSetWinnerFirma(
                          lowestBidFirm.firma_id || lowestBidFirm.id,
                        );
                      }
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-[11px] transition-all cursor-pointer border-0"
                    title="En uygun teklif sahibini kazanan olarak ata"
                  >
                    <Sparkles className="w-3 h-3" />
                    <span>En Uygunu Seç</span>
                  </button>
                )}

                {activeWinnerFirma && !isApproved && (
                  <button
                    type="button"
                    onClick={(): void => {
                      setIsResetConfirmOpen(true);
                    }}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-300 text-[11px] font-semibold border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer"
                    title="Kazanan seçimini sıfırla"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Sıfırla</span>
                  </button>
                )}
              </div>
            </div>

            {/* 3. İSTEKLİ FİRMALAR (Sade Katlanabilir Kart) */}
            <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs overflow-hidden">
              <div
                onClick={(): void => setIsFirmsExpanded((prev) => !prev)}
                className="flex items-center justify-between px-4 py-2.5 cursor-pointer select-none hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Building2 className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                  <h3 className="text-xs font-bold text-slate-800 dark:text-slate-100">
                    İstekli Firmalar
                  </h3>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200/70 dark:border-blue-800">
                    {invitedFirms.length} Firma
                  </span>
                  {activeWinnerFirma && (
                    <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-800">
                      <CheckCircle2 className="w-3 h-3" />
                      <span>{activeWinnerFirma.unvan}</span>
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={(e): void => {
                      e.stopPropagation();
                      handleProtectedAction(() => {
                        if (setIsFirmModalOpen) setIsFirmModalOpen(true);
                      });
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-[11px] font-bold transition-colors cursor-pointer border-0"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Ekle</span>
                  </button>
                  <span className="text-slate-400">
                    {isFirmsExpanded ? (
                      <ChevronUp className="w-4 h-4" />
                    ) : (
                      <ChevronDown className="w-4 h-4" />
                    )}
                  </span>
                </div>
              </div>

              {/* Genişletilmiş İstekli Firmalar Tablosu */}
              {isFirmsExpanded && (
                <div className="p-4 border-t border-slate-100 dark:border-slate-800/80 bg-slate-50/30 dark:bg-slate-950/30 animate-in fade-in duration-150">
                  <FiyatIstenenFirmalarınSecilmesi
                    title="Fiyat İstenen İstekli Firmalar"
                    firms={formattedFirms}
                    columns={firmaColumns}
                    winnerFirmaId={manualWinnerFirmaId}
                    onSetWinnerFirma={(f): void => {
                      handleProtectedAction(() => {
                        if (handleSetWinnerFirma) {
                          const targetId = (f.firma_id as number) || f.id;
                          handleSetWinnerFirma(
                            manualWinnerFirmaId === targetId ? null : targetId,
                          );
                        }
                      });
                    }}
                    onCreateNewFirm={logic.handleCreateNewFirm}
                    onFiyatGir={(): void => {
                      handleProtectedAction(() => {
                        setIsFormOpen(true);
                        setActiveFormTab("matrix");
                      });
                    }}
                    onEkapSorgula={handleOpenEkapSorgu}
                    onOpenFirmaSecmeModali={(): void => {
                      handleProtectedAction(() => {
                        if (setIsFirmModalOpen) setIsFirmModalOpen(true);
                      });
                    }}
                    onFirmaCikar={(f): void => {
                      handleProtectedAction(() => {
                        if (handleRemoveFirm) handleRemoveFirm(f.id);
                      });
                    }}
                    onFirmaEkle={(f): void => {
                      handleProtectedAction(() => {
                        if (handleAddSingleFirm) handleAddSingleFirm(f);
                      });
                    }}
                  />
                </div>
              )}
            </div>

            {/* 4. TEKLİF VE FİYAT MATRİSİ (Sade Katlanabilir Kart) */}
            <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs overflow-hidden">
              <div
                onClick={(): void => setIsMatrixExpanded((prev) => !prev)}
                className="flex items-center justify-between px-4 py-2.5 cursor-pointer select-none hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Table className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <h3 className="text-xs font-bold text-slate-800 dark:text-slate-100">
                    Teklif Fiyat Matrisi
                  </h3>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-800">
                    {items.length} Kalem · {invitedFirms.length} Firma
                  </span>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    {isMatrixExpanded ? "Gizle" : "Göster"}
                  </span>
                  <span className="text-slate-400">
                    {isMatrixExpanded ? (
                      <ChevronUp className="w-4 h-4" />
                    ) : (
                      <ChevronDown className="w-4 h-4" />
                    )}
                  </span>
                </div>
              </div>

              {/* Genişletilmiş Matris */}
              {isMatrixExpanded && (
                <div className="p-4 border-t border-slate-100 dark:border-slate-800/80 bg-slate-50/20 dark:bg-slate-950/20 animate-in fade-in duration-150">
                  <PricesSummaryDashboard
                    invitedFirms={invitedFirms}
                    items={items}
                    bids={bids}
                    manualWinnerFirmaId={manualWinnerFirmaId}
                    handleSetWinnerFirma={handleSetWinnerFirma}
                    hesaplamaEsasi={hesaplamaEsasi}
                    onManageFirmsClick={(): void => {
                      handleProtectedAction(() => {
                        setIsFormOpen(true);
                        setActiveFormTab("matrix");
                      });
                    }}
                  />
                </div>
              )}
            </div>

            {/* GÜVENLİK / DEĞİŞİKLİK ÖNLEM VE UYARI MODALI */}
            {isWarningModalOpen && (
              <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
                <div className="w-full max-w-md p-6 bg-white dark:bg-slate-900 rounded-3xl border border-amber-300 dark:border-amber-800 shadow-2xl flex flex-col gap-4">
                  <div className="flex items-start gap-3.5">
                    <div className="p-3 rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400 shrink-0">
                      <ShieldAlert className="w-7 h-7" />
                    </div>
                    <div>
                      <h3 className="text-base font-extrabold text-slate-900 dark:text-slate-100">
                        Piyasa Araştırması Onaylanmış Durumda!
                      </h3>
                      <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                        Bu dosyaya ait piyasa fiyat araştırması ve yaklaşık
                        maliyet tutanakları onaylanmıştır. Fiyatlar üzerinde
                        oynama yapmak veya kazanan firmayı değiştirmek
                        düzenlenmiş resmî evrakları doğrudan etkileyecektir.
                      </p>
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-[11px] text-amber-900 dark:text-amber-200">
                    <span className="font-bold">Önlem Uyarısı:</span>{" "}
                    Düzenlemeye devam etmek için araştırmanın onay kilidini
                    kaldırmanız gerekmektedir.
                  </div>

                  <div className="flex items-center justify-end gap-2.5 mt-2">
                    <button
                      type="button"
                      onClick={(): void => {
                        setIsWarningModalOpen(false);
                        setPendingAction(null);
                      }}
                      className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-all cursor-pointer border border-slate-200 dark:border-slate-700"
                    >
                      Vazgeç
                    </button>
                    <button
                      type="button"
                      onClick={handleConfirmWarning}
                      className="px-4 py-2 rounded-xl text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white transition-all shadow-sm cursor-pointer flex items-center gap-1.5"
                    >
                      <Unlock className="w-3.5 h-3.5" />
                      <span>Onayı Kaldır ve Düzenle</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* KAZANAN FİRMA SIFIRLAMA GÜVENLİK VE RESMÎ BELGE ETKİ UYARI MODALI */}
            {isResetConfirmOpen && (
              <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
                <div className="w-full max-w-md p-6 bg-white dark:bg-slate-900 rounded-3xl border border-amber-300 dark:border-amber-800 shadow-2xl flex flex-col gap-4">
                  <div className="flex items-start gap-3.5">
                    <div className="p-3 rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400 shrink-0">
                      <AlertTriangle className="w-7 h-7" />
                    </div>
                    <div>
                      <h3 className="text-base font-extrabold text-slate-900 dark:text-slate-100">
                        Kazanan Firma Seçimi Sıfırlansın Mı?
                      </h3>
                      <p className="text-xs text-slate-600 dark:text-slate-300 mt-1.5 leading-relaxed">
                        Seçili kazanan firmanın sıfırlanması;{" "}
                        <strong>Piyasa Fiyat Araştırması Tutanağı</strong>,{" "}
                        <strong>Yaklaşık Maliyet Hesap Cetveli</strong>{" "}
                        ve ilgili resmî karar belgelerindeki kazanan istekli ve
                        onaylanan teklif tutarı atamalarını doğrudan
                        etkileyecektir.
                      </p>
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-[11px] text-amber-900 dark:text-amber-200 space-y-1">
                    <div className="font-bold flex items-center gap-1.5 text-amber-800 dark:text-amber-300">
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Belge Güvenliği Hatırlatması</span>
                    </div>
                    <p>
                      Teklif matrisindeki birim fiyat verileriniz silinmez;
                      yalnızca belirlenen kazanan firma seçimi kaldırılarak
                      dosya &quot;Taslak / İncelemede&quot; durumuna geri
                      alınır.
                    </p>
                  </div>

                  <div className="flex items-center justify-end gap-2.5 mt-2">
                    <button
                      type="button"
                      onClick={(): void => setIsResetConfirmOpen(false)}
                      className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-all cursor-pointer border border-slate-200 dark:border-slate-700"
                    >
                      Vazgeç
                    </button>
                    <button
                      type="button"
                      onClick={(): void => {
                        handleProtectedAction(() => {
                          if (handleSetWinnerFirma) {
                            handleSetWinnerFirma(null);
                          }
                        });
                        setIsResetConfirmOpen(false);
                      }}
                      className="px-4 py-2 rounded-xl text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white transition-all shadow-sm cursor-pointer flex items-center gap-1.5"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Evet, Sıfırla</span>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )
        : (
          /* DÜZENLEME & MATRİS FORMU (Alt+Arrow, Enter tuşları ve Excel navigasyonu) */
          <PiyasaFiyatArastirmasiForm
            formMode={formMode}
            setIsFormOpen={setIsFormOpen}
            activeFormTab={activeFormTab}
            setActiveFormTab={setActiveFormTab}
            hesaplamaEsasi={hesaplamaEsasi}
            setHesaplamaEsasi={setHesaplamaEsasi}
            invitedFirms={invitedFirms}
            items={items}
            bids={bids}
            getEstimatedCostTotal={getEstimatedCostTotal}
            handleSaveToDosya={handleSaveToDosya}
            maliyetCetveliTarihi={maliyetCetveliTarihi}
            setMaliyetCetveliTarihi={setMaliyetCetveliTarihi}
            tutanakTarihi={tutanakTarihi}
            setTutanakTarihi={setTutanakTarihi}
            syncTutanak={syncTutanak}
            setSyncTutanak={setSyncTutanak}
            setLowestFirmAsWinner={setLowestFirmAsWinner}
            setSetLowestFirmAsWinner={setSetLowestFirmAsWinner}
            manualWinnerFirmaId={manualWinnerFirmaId}
            setManualWinnerFirmaId={setManualWinnerFirmaId}
            belgeleriKaydet={belgeleriKaydet}
            setBelgeleriKaydet={setBelgeleriKaydet}
            isEditingFirms={isEditingFirms}
            setIsEditingFirms={setIsEditingFirms}
            setIsFirmModalOpen={setIsFirmModalOpen}
            lowestTotalFirmaId={lowestTotalFirmaId}
            handleRemoveFirm={handleRemoveFirm}
            getLowestBidInfo={getLowestBidInfo}
            getAverageBid={getAverageBid}
            handlePriceChange={handlePriceChange}
            isFormFullscreen={isFormFullscreen}
          />
        )}

      {/* İSTEKLİ FİRMALARDAN SEÇ MODALI */}
      <FirmaSecmeModali
        isOpen={isFirmModalOpen}
        onClose={(): void => setIsFirmModalOpen(false)}
        allPoolFirms={allPoolFirms}
        invitedFirms={invitedFirms}
        selectedFirmIds={selectedFirmIds}
        setSelectedFirmIds={setSelectedFirmIds}
        modalSearchQuery={modalSearchQuery}
        setModalSearchQuery={setModalSearchQuery}
        onAddFirms={handleBulkAddFirms}
      />
    </SubScreen>
  );
}

export default PiyasaFiyatArastirmasi;
