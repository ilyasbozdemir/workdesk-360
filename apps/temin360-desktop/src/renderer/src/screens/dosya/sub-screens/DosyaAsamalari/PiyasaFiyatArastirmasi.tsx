import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Edit3,
  FileSpreadsheet,
  FileText,
  Lock,
  PackageSearch,
  Plus,
  RotateCcw,
  Save,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Table,
  Trophy,
  Unlock,
  X,
} from "lucide-react";
import { cn } from "@renderer/utils/cn";
import { SubScreen } from "../../SubScreens.screen";
import { FirmaSecmeModali } from "./components/FirmaSecmeModali";
import { PiyasaFiyatArastirmasiForm } from "./components/PiyasaFiyatArastirmasiForm";
import { FiyatIstenenFirmalarınSecilmesi } from "./components/FiyatIstenenFirmalarınSecilmesi";
import { PricesSummaryDashboard } from "./components/PricesSummaryDashboard";
import { TeklifMatrisi } from "./components/TeklifMatrisi";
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

  // Tek birleşik sekme görünümü (Akordeon karmaşası yok: Fiyat Matrisi | İstekli Firmalar)
  const [activeSection, setActiveSection] = useState<"matrix" | "firms">(
    "matrix",
  );
  // Fiyat girişi düzenleme modu: kayıtlı fiyat varsa varsayılan olarak kibar özet gösterilir,
  // kullanıcı "Fiyatları Düzenle" veya "Kilidi Aç & Düzenle" demedikçe giriş matrisi açılmaz.
  const [isEditingPrices, setIsEditingPrices] = useState<boolean>(false);

  // Koruma / Değişiklik Önlem Modalı Durumu
  const [isWarningModalOpen, setIsWarningModalOpen] = useState(false);
  const [isResetConfirmOpen, setIsResetConfirmOpen] = useState(false);
  const [pendingAction, setPendingAction] = useState<(() => void) | null>(null);

  const isApproved = piyasaFiyatOnayDurumu === "onaylandi";
  const showEditableMatrix =
    !isApproved &&
    invitedFirms.length > 0 &&
    items.length > 0 &&
    (isEditingPrices || !hasPricesEntered);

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
          <div className="flex flex-col gap-3.5 animate-in fade-in duration-200 pb-16">
            {/* 1. BİRLEŞİK SADE KONTROL MERKEZİ (Durum + Belgeler + Sekmeler + Onaya Göre Aksiyon) */}
            <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs overflow-hidden">
              {/* Üst Satır: Kazanan / Onay Durumu (Sol) + Resmî Belgeler (Sağ) */}
              <div className="px-4 py-3 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800/80">
                <div className="flex flex-wrap items-center gap-2.5 min-w-0">
                  <div
                    className={cn(
                      "w-8 h-8 rounded-xl flex items-center justify-center shrink-0",
                      isApproved
                        ? "bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                        : "bg-amber-50 dark:bg-amber-500/15 text-amber-600 dark:text-amber-400",
                    )}
                  >
                    {isApproved ? (
                      <ShieldCheck className="w-4 h-4" />
                    ) : (
                      <Trophy className="w-4 h-4" />
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 min-w-0">
                    <span className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white truncate max-w-[340px]">
                      {activeWinnerFirma
                        ? activeWinnerFirma.unvan
                        : lowestBidFirm
                        ? `${lowestBidFirm.unvan} (${
                          isLowestBasis ? "En Düşük" : "En Uygun"
                        })`
                        : "Henüz teklif girilmedi"}
                    </span>

                    {isApproved ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-600 text-white shrink-0">
                        <Lock className="w-2.5 h-2.5" />
                        <span>
                          Onaylı
                          {piyasaFiyatOnayTarihi
                            ? ` · ${new Date(piyasaFiyatOnayTarihi).toLocaleDateString("tr-TR")}`
                            : ""}
                        </span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200/80 dark:border-blue-800 shrink-0">
                        <Unlock className="w-2.5 h-2.5" />
                        <span>Düzenleme Açık</span>
                      </span>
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
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-100 hover:bg-amber-200 dark:bg-amber-950/60 dark:hover:bg-amber-900/60 text-amber-900 dark:text-amber-200 font-bold text-[10px] transition-colors cursor-pointer border border-amber-200/80 dark:border-amber-800"
                        title="En uygun teklif sahibini kazanan olarak ata"
                      >
                        <Sparkles className="w-3 h-3" />
                        <span>En Uygunu Seç</span>
                      </button>
                    )}

                    {activeWinnerFirma && !isApproved && (
                      <button
                        type="button"
                        onClick={(): void => setIsResetConfirmOpen(true)}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-300 text-[10px] font-semibold transition-colors cursor-pointer border-0"
                        title="Kazanan seçimini sıfırla"
                      >
                        <RotateCcw className="w-2.5 h-2.5" />
                        <span>Sıfırla</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Sağ: Resmî Sonuç Belgeleri + Tablo & Belge İşlemleri */}
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={(): void =>
                      handleOpenSablonByDosyaAdi("yaklasik-maliyet-cetveli")}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 h-8 rounded-xl text-xs font-bold bg-emerald-50 hover:bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:hover:bg-emerald-900/60 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-800/80 transition-colors cursor-pointer"
                    title="Yaklaşık Maliyet Hesap Cetveli"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5 shrink-0" />
                    <span>Yaklaşık Maliyet</span>
                  </button>

                  <button
                    type="button"
                    onClick={(): void =>
                      handleOpenSablonByDosyaAdi(
                        "piyasa-fiyat-arastirma-tutanagi",
                      )}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 h-8 rounded-xl text-xs font-bold bg-indigo-50 hover:bg-indigo-100 text-indigo-700 dark:bg-indigo-950/50 dark:hover:bg-indigo-900/60 dark:text-indigo-300 border border-indigo-200/80 dark:border-indigo-800/80 transition-colors cursor-pointer"
                    title="Piyasa Fiyat Araştırma Tutanağı"
                  >
                    <FileText className="w-3.5 h-3.5 shrink-0" />
                    <span>Piyasa Tutanağı</span>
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

              {/* Alt Satır: Görünüm Sekmeleri (Sol) + Onay Durumuna Göre Net Aksiyonlar (Sağ) */}
              <div className="px-4 py-2 bg-slate-50/70 dark:bg-slate-950/35 flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  {/* Segmented Tab Switcher */}
                  <div className="inline-flex items-center p-0.5 rounded-xl bg-slate-200/70 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700/80">
                    <button
                      type="button"
                      onClick={(): void => setActiveSection("matrix")}
                      className={cn(
                        "inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer border-0",
                        activeSection === "matrix"
                          ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs"
                          : "bg-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200",
                      )}
                    >
                      <Table className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      <span>Fiyat Matrisi</span>
                      <span className="text-[10px] font-mono px-1.5 py-0.2 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                        {items.length}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={(): void => setActiveSection("firms")}
                      className={cn(
                        "inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer border-0",
                        activeSection === "firms"
                          ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs"
                          : "bg-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200",
                      )}
                    >
                      <Building2 className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                      <span>İstekli Firmalar</span>
                      <span className="text-[10px] font-mono px-1.5 py-0.2 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                        {invitedFirms.length}
                      </span>
                    </button>
                  </div>

                  {/* Hesaplama Esası */}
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
                      className="text-[11px] font-semibold px-2.5 py-1.5 rounded-xl bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 focus:outline-none cursor-pointer"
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
                </div>

                {/* Sağ: Onay ve Düzenleme Durumuna Göre Tek Net Aksiyon Grubu */}
                <div className="flex flex-wrap items-center gap-2">
                  {!isApproved ? (
                    showEditableMatrix ? (
                      <>
                        {hasPricesEntered && (
                          <button
                            type="button"
                            onClick={(): void => setIsEditingPrices(false)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 h-8 rounded-xl bg-white hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 font-semibold text-xs border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer"
                            title="Düzenlemeyi kapat ve özet görünüme dön"
                          >
                            <X className="w-3.5 h-3.5" />
                            <span>Özete Dön</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={async (): Promise<void> => {
                            await handleSaveToDosya("save_only");
                            setIsEditingPrices(false);
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 h-8 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs transition-colors cursor-pointer border-0 shadow-2xs"
                          title="Girilen teklif fiyatlarını kaydet ve özet görünüme dön"
                        >
                          <Save className="w-3.5 h-3.5" />
                          <span>Kaydet &amp; Bitir</span>
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={(): void => {
                            if (setIsFirmModalOpen) setIsFirmModalOpen(true);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 h-8 rounded-xl bg-white hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-xs border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer"
                          title="İstekli firma ekle"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Firma Ekle</span>
                        </button>

                        {invitedFirms.length > 0 && items.length > 0 && (
                          <button
                            type="button"
                            onClick={(): void => {
                              setActiveSection("matrix");
                              setIsEditingPrices(true);
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 h-8 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs transition-colors cursor-pointer border-0 shadow-2xs"
                            title="Teklif fiyat giriş matrisini aç"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span>Fiyatları Düzenle</span>
                          </button>
                        )}

                        {hasPricesEntered && (
                          <button
                            type="button"
                            onClick={async (): Promise<void> => {
                              setIsEditingPrices(false);
                              await togglePiyasaFiyatOnay();
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 h-8 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition-colors cursor-pointer border-0 shadow-2xs"
                            title="Araştırmayı onayla ve fiyat düzenlemeyi kilitle"
                          >
                            <ShieldCheck className="w-3.5 h-3.5" />
                            <span>Onayla &amp; Kilitle</span>
                          </button>
                        )}
                      </>
                    )
                  ) : (
                    <button
                      type="button"
                      onClick={(): void => {
                        setIsWarningModalOpen(true);
                        setPendingAction(() => () => {
                          setActiveSection("matrix");
                          setIsEditingPrices(true);
                        });
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 h-8 rounded-xl bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/50 dark:hover:bg-amber-900/50 text-amber-800 dark:text-amber-200 border border-amber-300/80 dark:border-amber-700 font-bold text-xs transition-colors cursor-pointer"
                      title="Onay kilidini kaldır ve fiyat düzenlemeyi aç"
                    >
                      <Unlock className="w-3.5 h-3.5" />
                      <span>Kilidi Aç &amp; Düzenle</span>
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* 2. ANA ÇALIŞMA ALANI (Tek Temiz Kart — Akordeon Yok) */}
            <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs p-4">
              {activeSection === "matrix" ? (
                invitedFirms.length === 0 ? (
                  <div className="py-12 flex flex-col items-center justify-center text-center gap-3">
                    <div className="w-12 h-12 rounded-2xl bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                      <Building2 className="w-6 h-6" />
                    </div>
                    <div>
                      <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                        Fiyat girişi için önce istekli firma ekleyin
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                        Teklif toplanacak firmaları seçtiğinizde fiyat matrisi burada doğrudan açılır.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={(): void => {
                        if (setIsFirmModalOpen) setIsFirmModalOpen(true);
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-colors cursor-pointer border-0"
                    >
                      <Plus className="w-4 h-4" />
                      <span>İstekli Firma Ekle</span>
                    </button>
                  </div>
                ) : showEditableMatrix ? (
                  <TeklifMatrisi
                    invitedFirms={invitedFirms}
                    items={items}
                    bids={bids}
                    getEstimatedCostTotal={getEstimatedCostTotal}
                    getLowestBidInfo={getLowestBidInfo}
                    getAverageBid={getAverageBid}
                    handlePriceChange={handlePriceChange}
                    hesaplamaEsasi={hesaplamaEsasi}
                    onSetHesaplamaEsasi={setHesaplamaEsasi}
                    handleSaveToDosya={handleSaveToDosya}
                  />
                ) : (
                  <div className="flex flex-col gap-3">
                    {isApproved && (
                      <div className="px-3.5 py-2 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-800/70 flex flex-wrap items-center justify-between gap-2 text-xs text-emerald-800 dark:text-emerald-200">
                        <span className="flex items-center gap-1.5 font-semibold">
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                          <span>
                            Araştırma onaylı ve kilitli. Fiyatları değiştirmek için üstten{" "}
                            <strong>Kilidi Aç &amp; Düzenle</strong> butonunu kullanın.
                          </span>
                        </span>
                      </div>
                    )}
                    <PricesSummaryDashboard
                      invitedFirms={invitedFirms}
                      items={items}
                      bids={bids}
                      manualWinnerFirmaId={manualWinnerFirmaId}
                      handleSetWinnerFirma={handleSetWinnerFirma}
                      hesaplamaEsasi={hesaplamaEsasi}
                      onManageFirmsClick={(): void => {
                        handleProtectedAction(() => {
                          setActiveSection("matrix");
                          setIsEditingPrices(true);
                        });
                      }}
                    />
                  </div>
                )
              ) : (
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
                      setActiveSection("matrix");
                      setIsEditingPrices(true);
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
