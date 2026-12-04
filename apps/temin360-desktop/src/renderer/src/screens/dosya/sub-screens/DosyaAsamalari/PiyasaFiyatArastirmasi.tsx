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
  Printer,
  RotateCcw,
  Send,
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
import { DagitimBelgeleriKartlari } from "./components/PiyasaFiyatArastirmasi/DagitimBelgeleriKartlari";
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
  // Fiyatlar girilmişse veya kazanan belirlenmişse dağıtım ve firmalar tablosu varsayılan olarak kapalıdır (sakin mod)
  const [isDagitimExpanded, setIsDagitimExpanded] = useState<boolean>(
    () => !hasPricesEntered,
  );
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
          <div className="flex flex-col gap-4 animate-in fade-in duration-200 pb-16">
            {/* ÜST SONUÇ & BELGE İŞLEM ÇUBUĞU (Sade, tek satır, doğrudan erişim) */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 shadow-2xs">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={(): void =>
                    handleOpenSablonByDosyaAdi("yaklasik-maliyet-cetveli")}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 h-8.5 rounded-xl text-xs font-bold bg-emerald-50 hover:bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:hover:bg-emerald-900/60 dark:text-emerald-300 border border-emerald-200/90 dark:border-emerald-800/80 transition-all shadow-2xs cursor-pointer active:scale-98"
                  title="Yaklaşık Maliyet Hesap Cetveli Önizle / Yazdır"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 shrink-0" />
                  <span>Yaklaşık Maliyet Hesap Cetveli</span>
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
                  <span>Piyasa Fiyat Araştırma Tutanağı</span>
                </button>
              </div>

              <MalzemeTabloPopover
                step={2}
                buttonLabel="Tablo & Belge İşlemleri"
                disableDocumentGuidance={disableDocumentGuidance}
                onYaklasikMaliyetHesapCetveli={(): void =>
                  handleOpenSablonByDosyaAdi("yaklasik-maliyet-cetveli")}
                onPiyasaArastirmaTutanagi={(): void =>
                  handleOpenSablonByDosyaAdi("piyasa-fiyat-arastirma-tutanagi")}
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

            {/* 1. ÜST KART: KAZANAN / YÜKLENİCİ VE ONAY KARTI */}
            <div
              className={cn(
                "p-4 rounded-2xl border transition-all shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4",
                isApproved
                  ? "border-emerald-300 dark:border-emerald-800 bg-gradient-to-r from-emerald-500/10 via-emerald-500/5 to-transparent"
                  : "border-amber-200/90 dark:border-amber-900/50 bg-gradient-to-r from-amber-500/10 via-amber-500/5 to-transparent",
              )}
            >
              {/* Sol: Kazanan Bilgileri & Onay Durumu Rozeti */}
              <div className="flex items-start gap-3.5">
                <div
                  className={cn(
                    "p-3 rounded-xl shrink-0 shadow-2xs",
                    isApproved
                      ? "bg-emerald-500/20 text-emerald-600 dark:text-emerald-400"
                      : "bg-amber-500/20 text-amber-600 dark:text-amber-400",
                  )}
                >
                  {isApproved
                    ? <ShieldCheck className="w-6 h-6" />
                    : <Trophy className="w-6 h-6" />}
                </div>

                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                      <span>Kazanan / En Uygun İstekli Firma</span>
                    </h4>

                    {/* Onay Durumu Rozeti */}
                    {isApproved
                      ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-emerald-600 text-white shadow-2xs">
                          <Lock className="w-3 h-3" />
                          <span>ONAYLANDI (KİLİTLİ)</span>
                        </span>
                      )
                      : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-200 border border-amber-300 dark:border-amber-700">
                          <Unlock className="w-3 h-3" />
                          <span>Taslak / İncelemede</span>
                        </span>
                      )}

                    {/* Hesaplama Esası Değiştirici */}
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
                        className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-white/90 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-300/80 dark:border-slate-700 focus:outline-none cursor-pointer"
                        title="Dosya Hesaplama Esasını Değiştir"
                      >
                        <option value={HESAPLAMA_ESASI_ORTALAMA}>
                          ⚙️ Ortalama Fiyat Esası
                        </option>
                        <option value={HESAPLAMA_ESASI_EN_DUSUK}>
                          ⚙️ En Düşük Fiyat Esası
                        </option>
                      </select>
                    )}
                  </div>

                  {/* Kazanan Firma Adı */}
                  <div className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white mt-1">
                    {activeWinnerFirma
                      ? activeWinnerFirma.unvan
                      : lowestBidFirm
                      ? `${lowestBidFirm.unvan} (${
                        isLowestBasis
                          ? "En Düşük Teklif Sahibi"
                          : "En Uygun Teklif Sahibi"
                      })`
                      : "Henüz teklif girilmedi veya kazanan seçilmedi"}
                  </div>

                  {/* Onay Tarihi veya Detay Açıklaması */}
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    {isApproved
                      ? `Bu araştırma ${
                        piyasaFiyatOnayTarihi
                          ? new Date(piyasaFiyatOnayTarihi).toLocaleDateString(
                            "tr-TR",
                          )
                          : "tarihinde"
                      } onaylanmıştır. Fiyatlar ve kazanan kilit altındadır.`
                      : "Fiyatları girip en uygun teklifi belirledikten sonra araştırmayı onaylayıp kilitleyebilirsiniz."}
                  </p>
                </div>
              </div>

              {/* Sağ: Hızlı Aksiyon Butonları (Düzenle + Onayla) */}
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {/* Dinamik Eylem Butonu (Firma Yoksa: Firma Ekle, Fiyat Yoksa: Fiyat Gir, Fiyat Varsa: Düzenle) */}
                {invitedFirms.length === 0
                  ? (
                    <button
                      type="button"
                      onClick={(): void => {
                        handleProtectedAction(() => {
                          if (setIsFirmModalOpen) setIsFirmModalOpen(true);
                        });
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs transition-all shadow-xs cursor-pointer border-0"
                      title="Teklif almak için istekli firma ekleyin"
                    >
                      <Building2 className="w-3.5 h-3.5" />
                      <span>İstekli Firma Seç / Ekle</span>
                    </button>
                  )
                  : !hasPricesEntered
                  ? (
                    <button
                      type="button"
                      onClick={(): void => {
                        handleProtectedAction(() => {
                          setIsFormOpen(true);
                          setActiveFormTab("matrix");
                        });
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs transition-all shadow-xs cursor-pointer border-0"
                      title="İstekli firmaların teklif fiyatlarını girin"
                    >
                      <Calculator className="w-3.5 h-3.5" />
                      <span>Teklif Fiyatlarını Gir</span>
                    </button>
                  )
                  : (
                    <button
                      type="button"
                      onClick={(): void => {
                        handleProtectedAction(() => {
                          setIsFormOpen(true);
                          setActiveFormTab("matrix");
                        });
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs transition-all shadow-xs cursor-pointer border-0"
                      title="Teklif fiyatlarını ve matrisi düzenleyin"
                    >
                      <Calculator className="w-3.5 h-3.5" />
                      <span>Teklif Fiyatlarını Düzenle</span>
                    </button>
                  )}

                {/* Onayla / Kilidi Aç Butonu */}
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
                      "inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl font-bold text-xs transition-all shadow-xs cursor-pointer border-0",
                      isApproved
                        ? "bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200"
                        : "bg-emerald-600 hover:bg-emerald-700 text-white",
                    )}
                    title={isApproved
                      ? "Kilidi Aç"
                      : "Piyasa Araştırmasını Onayla & Kilitle"}
                  >
                    {isApproved
                      ? (
                        <>
                          <Unlock className="w-3.5 h-3.5" />
                          <span>Kilidi Aç / Taslağa Al</span>
                        </>
                      )
                      : (
                        <>
                          <ShieldCheck className="w-3.5 h-3.5" />
                          <span>Araştırmayı Onayla &amp; Kilitle</span>
                        </>
                      )}
                  </button>
                )}

                {/* En Uygun Teklifi Kazanan Yap Butonu (Kazanan zaten en uygun istekli ise gizlenir) */}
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
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-black text-xs transition-all shadow-xs cursor-pointer border-0 active:scale-95"
                    title="En uygun teklif sahibini kazanan olarak ata"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-slate-950" />
                    <span>En Uygunu Kazanan Yap</span>
                  </button>
                )}

                {/* Seçimi Sıfırla (Resmî Evrak Güvenlik Uyarısı ile Korumalı) */}
                {activeWinnerFirma && !isApproved && (
                  <button
                    type="button"
                    onClick={(): void => {
                      setIsResetConfirmOpen(true);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 text-xs font-bold transition-colors cursor-pointer border-0"
                    title="Kazanan Seçimini Sıfırla"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Sıfırla</span>
                  </button>
                )}
              </div>
            </div>

            {/* 2. TEKLİF İSTEME & DAĞITIM BELGELERİ (Akıllı ve Sakin Katlanabilir Çubuk) */}
            <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 shadow-xs overflow-hidden transition-all">
              <div
                onClick={(): void => setIsDagitimExpanded((prev) => !prev)}
                className="flex items-center justify-between p-3.5 bg-gradient-to-r from-slate-50 via-white to-indigo-50/20 dark:from-slate-900 dark:via-slate-900 dark:to-indigo-950/20 cursor-pointer select-none hover:bg-slate-100/50 dark:hover:bg-slate-800/50 transition-colors"
              >
                <div className="flex items-center gap-2.5">
                  {/* Solda Gizle / Göster Butonu */}
                  <button
                    type="button"
                    onClick={(e): void => {
                      e.stopPropagation();
                      setIsDagitimExpanded((prev) => !prev);
                    }}
                    className={cn(
                      "flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-bold transition-all cursor-pointer shadow-2xs border shrink-0",
                      isDagitimExpanded
                        ? "bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700"
                        : "bg-indigo-600 hover:bg-indigo-700 text-white border-indigo-600 shadow-indigo-500/20"
                    )}
                    title={isDagitimExpanded ? "Bölümü gizle" : "Belgeleri göster"}
                  >
                    <span>{isDagitimExpanded ? "Gizle" : "Göster"}</span>
                    {isDagitimExpanded ? (
                      <ChevronUp className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5" />
                    )}
                  </button>

                  <div
                    className={cn(
                      "w-8 h-8 rounded-xl flex items-center justify-center shrink-0 shadow-xs",
                      hasPricesEntered
                        ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                        : "bg-indigo-500/10 text-indigo-600 dark:text-indigo-400",
                    )}
                  >
                    {hasPricesEntered
                      ? <CheckCircle2 className="w-4 h-4" />
                      : <Send className="w-4 h-4" />}
                  </div>

                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-xs font-bold text-slate-800 dark:text-slate-100">
                        Teklif İsteme &amp; Dağıtım Belgeleri
                      </h3>
                      {hasPricesEntered
                        ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                            ✓ Hazır ({invitedFirms.length} İstekli)
                          </span>
                        )
                        : (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                            {invitedFirms.length} Firma Kayıtlı
                          </span>
                        )}
                      <span className="text-[10px] text-slate-400 dark:text-slate-500 font-medium hidden sm:inline">
                        (Genel ve İstekliye Özel Formlar)
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {hasPricesEntered
                        ? "Teklif mektupları ve çizelgeleri hazır. İhtiyaç halinde açıp yazdırabilirsiniz."
                        : "Firmalara gönderilecek teklif isteme mektuplarını ve dağıtım çizelgesini buradan hazırlayıp yazdırabilirsiniz."}
                    </p>
                  </div>
                </div>

                {/* Sağ Taraf: Belge Sayısı Rozeti */}
                <div className="hidden sm:flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 font-medium">
                  <Printer className="w-3.5 h-3.5 text-slate-400" />
                  <span>4 Hazır Şablon</span>
                </div>
              </div>

              {/* Genişletilmiş Dağıtım Kartları (Tekilleştirilmiş / Tek Başlık) */}
              {isDagitimExpanded && (
                <div className="p-4 border-t border-slate-100 dark:border-slate-800/80 bg-slate-50/50 dark:bg-slate-950/50 animate-in fade-in duration-150">
                  <DagitimBelgeleriKartlari
                    handleOpenSablonByDosyaAdi={handleOpenSablonByDosyaAdi}
                    hideHeader={true}
                  />
                </div>
              )}
            </div>

            {/* 3. FİYAT İSTENEN İSTEKLİ FİRMALAR (UX Katlanabilir / Sakin ve Düzenli Çubuk) */}
            <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 shadow-xs overflow-hidden transition-all">
              <div
                onClick={(): void => setIsFirmsExpanded((prev) => !prev)}
                className="flex items-center justify-between p-3.5 bg-gradient-to-r from-slate-50 via-white to-blue-50/20 dark:from-slate-900 dark:via-slate-900 dark:to-blue-950/20 cursor-pointer select-none hover:bg-slate-100/50 dark:hover:bg-slate-800/50 transition-colors"
              >
                <div className="flex items-center gap-2.5">
                  {/* Solda Gizle / Göster Butonu */}
                  <button
                    type="button"
                    onClick={(e): void => {
                      e.stopPropagation();
                      setIsFirmsExpanded((prev) => !prev);
                    }}
                    className={cn(
                      "flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-bold transition-all cursor-pointer shadow-2xs border shrink-0",
                      isFirmsExpanded
                        ? "bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700"
                        : "bg-blue-600 hover:bg-blue-700 text-white border-blue-600 shadow-blue-500/20"
                    )}
                    title={isFirmsExpanded ? "Listeyi gizle" : "Firmaları göster"}
                  >
                    <span>{isFirmsExpanded ? "Gizle" : "Göster"}</span>
                    {isFirmsExpanded ? (
                      <ChevronUp className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5" />
                    )}
                  </button>

                  <div className="w-8 h-8 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0 shadow-xs">
                    <Building2 className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-xs font-bold text-slate-800 dark:text-slate-100">
                        Fiyat İstenen İstekli Firmalar
                      </h3>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                        {invitedFirms.length} İstekli Firma
                      </span>

                      {/* Kazanan veya En Uygun İstekli Rozeti */}
                      {activeWinnerFirma
                        ? (
                          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-200 border border-emerald-300 dark:border-emerald-700 flex items-center gap-1 shadow-2xs">
                            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                            <span>
                              Değerlendirme Tamamlandı:{" "}
                              {activeWinnerFirma.unvan}
                            </span>
                          </span>
                        )
                        : lowestBidFirm
                        ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-200 border border-amber-300 dark:border-amber-700 flex items-center gap-1 shadow-2xs">
                            <Trophy className="w-3 h-3 text-amber-600" />
                            <span>En Uygun: {lowestBidFirm.unvan}</span>
                          </span>
                        )
                        : null}
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {activeWinnerFirma
                        ? "İstekli firmaların teklifleri değerlendirildi ve kazanan firma belirlendi. İstekli listesini veya teklif mektubu katılımcılarını incelemek için genişletebilirsiniz."
                        : hasPricesEntered
                        ? "İstekli firmalar ve teklifleri kayıtlı. Firma listesini düzenlemek veya yeni istekli eklemek için tıklayın."
                        : "Teklif toplanacak istekli firmaları ekleyin ve yönetin."}
                    </p>
                  </div>
                </div>

                {/* Sağ Aksiyon: Hızlı Ekle Butonu */}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={(e): void => {
                      e.stopPropagation();
                      if (setIsFirmModalOpen) setIsFirmModalOpen(true);
                    }}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition-all cursor-pointer shadow-2xs border-0"
                  >
                    <Building2 className="w-3.5 h-3.5" />
                    <span>Firma Ekle</span>
                  </button>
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

            {/* 4. TEKLİF VE FİYAT MATRİSİ (Katlanabilir Kart) */}
            <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 shadow-xs overflow-hidden transition-all">
              <div
                onClick={(): void => setIsMatrixExpanded((prev) => !prev)}
                className="flex items-center justify-between p-3.5 bg-gradient-to-r from-slate-50 via-white to-emerald-50/20 dark:from-slate-900 dark:via-slate-900 dark:to-emerald-950/20 cursor-pointer select-none hover:bg-slate-100/50 dark:hover:bg-slate-800/50 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 shadow-xs">
                    <Table className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-xs font-bold text-slate-800 dark:text-slate-100">
                        Teklif Fiyat Matrisi &amp; Karşılaştırma
                      </h3>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                        {items.length} Kalem &bull; {invitedFirms.length}{" "}
                        İstekli
                      </span>
                      {hasPricesEntered && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                          {isMatrixExpanded
                            ? "Aktif Görüntüleniyor"
                            : "Özeti Görmek İçin Tıklayın"}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      Tüm kalemler için firmalardan toplanan birim fiyatlar ve
                      toplam teklifler.
                    </p>
                  </div>
                </div>

                {/* Matris Aç / Kapa Butonu */}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={(e): void => {
                      e.stopPropagation();
                      setIsMatrixExpanded((prev) => !prev);
                    }}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-bold transition-all cursor-pointer shadow-2xs"
                  >
                    <Table className="w-3.5 h-3.5 text-slate-500" />
                    <span>
                      {isMatrixExpanded ? "Tabloyu Gizle" : "Tabloyu Göster"}
                    </span>
                    {isMatrixExpanded
                      ? <ChevronUp className="w-3.5 h-3.5 text-slate-400" />
                      : <ChevronDown className="w-3.5 h-3.5 text-slate-400" />}
                  </button>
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
