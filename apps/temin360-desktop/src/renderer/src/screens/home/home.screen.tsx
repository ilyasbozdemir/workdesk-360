import React from "react";
import { FolderOpen, LayoutDashboard } from "lucide-react";
import { AITextGeneratorModal } from "../../components/ui/AITextGeneratorModal";
import { AiMissingModal } from "./components/AiMissingModal";
import { useHomeLogic } from "./components/useHomeLogic";
import { GeneralOverviewView } from "./views";
import { APP_ROUTES } from "../../constants/routeConstants";
import { useTabStore } from "../../store/tabStore";
import { formatTRY } from "@renderer/utils/formatters";
import { formatDosyaNo } from "../../utils/formatDosyaNo";

const formatCurrency = (value: number): string => formatTRY(value || 0);

export default function HomeScreen(): React.JSX.Element {
  const addTab = useTabStore((s) => s.addTab);
  const {
    navigate,
    institutionName,
    limitType,
    kurumsalKod,
    fonksiyonelKod,
    muhasebeBirimAdi,
    harcamaBirimAdi,
    adminName,
    adminTitle,
    adminUsername,
    activeDosyaId,
    setActiveDosyaId,
    procurementMode,
    isIhale,
    switchProcurementMode,
    stats,
    isLoading,
    announcements,
    isAiConfigured,
    showAIModal,
    setShowAIModal,
    showAiMissingModal,
    setShowAiMissingModal,
    selectedFileForAI,
    setSelectedFileForAI,
    searchTerm,
    setSearchTerm,
    greeting,
    currentDate,
    kurumTuruLabel,
    kikLimit,
    totalCat,
    malPct,
    hizmetPct,
    yapimPct,
    danismanlikPct,
    harcamaYetkilisi,
    smartAlerts,
    filteredDosyalar,
    activeDosya,
    resolveAsamaDetails,
  } = useHomeLogic();

  const handleOpenAiForDosya = (dosya: any): void => {
    setSelectedFileForAI(dosya);
    if (isAiConfigured) {
      setShowAIModal(true);
    } else {
      setShowAiMissingModal(true);
    }
  };

  const handleOpenActiveDosyaTab = (): void => {
    const is2886 = Boolean(
      (activeDosya as any)?.ihaleKayitNo ||
        (activeDosya as any)?.islemTuru ||
        (activeDosya as any)?.tasinmaz,
    );
    const targetRoute = is2886
      ? APP_ROUTES.DEVLET_IHALE_2886
      : APP_ROUTES.DOSYA_DETAY;
    addTab(targetRoute);
    navigate({ to: targetRoute });
  };

  const activeDosyaLabel = activeDosya
    ? (activeDosya as any)?.ihaleKayitNo || formatDosyaNo(activeDosya)
    : "";

  return (
    <div className="flex flex-col gap-5 w-full max-w-412.5 mx-auto pb-12 animate-in fade-in slide-in-from-bottom-3 duration-500 text-slate-800 dark:text-slate-100">
      {/* ÜST GÖRÜNÜM GEÇİŞİ (Yalnızca aktif dosya varken gösterilir) */}
      {activeDosya && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div
            role="tablist"
            aria-label="Ana ekran görünüm seçici"
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-1 shadow-2xs dark:border-slate-800 dark:bg-slate-900"
          >
            <button
              type="button"
              role="tab"
              aria-selected={true}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-bold text-white shadow-xs transition-all cursor-default"
            >
              <LayoutDashboard className="h-3.5 w-3.5" />
              <span>Genel Bakış</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={false}
              onClick={handleOpenActiveDosyaTab}
              className="inline-flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-bold text-slate-600 transition-all hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white cursor-pointer"
            >
              <FolderOpen className="h-3.5 w-3.5" />
              <span>Aktif Dosya</span>
              {activeDosyaLabel && (
                <span className="rounded-md bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  {activeDosyaLabel}
                </span>
              )}
            </button>
          </div>

          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Kurum geneli özet metrikler, grafikler ve dosya listesi
          </span>
        </div>
      )}

      {/* GENEL BAKIŞ (Home her zaman Genel Bakış gösterir) */}
      <GeneralOverviewView
        navigate={navigate}
        procurementMode={procurementMode}
        switchProcurementMode={switchProcurementMode}
        isIhale={isIhale}
        currentDate={currentDate}
        greeting={greeting}
        adminName={adminName}
        adminUsername={adminUsername}
        adminTitle={adminTitle}
        institutionName={institutionName}
        kurumTuruLabel={kurumTuruLabel}
        limitType={limitType}
        kurumsalKod={kurumsalKod}
        fonksiyonelKod={fonksiyonelKod}
        muhasebeBirimAdi={muhasebeBirimAdi}
        harcamaBirimAdi={harcamaBirimAdi}
        harcamaYetkilisi={harcamaYetkilisi}
        isAiConfigured={isAiConfigured}
        stats={stats}
        isLoading={isLoading}
        kikLimit={kikLimit}
        totalCat={totalCat}
        malPct={malPct}
        hizmetPct={hizmetPct}
        yapimPct={yapimPct}
        danismanlikPct={danismanlikPct}
        announcements={announcements}
        smartAlerts={smartAlerts}
        filteredDosyalar={filteredDosyalar}
        searchTerm={searchTerm}
        setSearchTerm={setSearchTerm}
        resolveAsamaDetails={resolveAsamaDetails}
        formatCurrency={formatCurrency}
        setActiveDosyaId={setActiveDosyaId}
        onOpenAi={handleOpenAiForDosya}
        onShowAiMissing={() => setShowAiMissingModal(true)}
      />

      {/* TEMİN 360 AI ASİSTAN MODALI */}
      {showAIModal && selectedFileForAI && (
        <AITextGeneratorModal
          isOpen={true}
          isAdvisorMode={true}
          fieldName="TEMİN 360 AI Karar Desteği"
          title={`TEMİN 360 AI Asistanı - ${
            selectedFileForAI.temin_no ||
            selectedFileForAI.ihaleKayitNo ||
            "Mevzuat Rehberi"
          }`}
          initialPrompt={`Aşağıdaki konu ve bütçe detaylarına sahip kamu satın alma süreci için çalışıyorum:\n- Dosya/Konu: ${
            selectedFileForAI.konu || selectedFileForAI.ihaleAdi
          }\n- Tutar/Bedel: ${formatCurrency(
            selectedFileForAI.yaklasik_maliyet ||
              selectedFileForAI.muhammenBedel ||
              0,
          )}\n\nLütfen mevzuata uygun dikkat edilmesi gereken hususlar ve adımlar hakkında uzman tavsiyesi sun.`}
          placeholderMappings={{
            "[DOSYA_NO]":
              selectedFileForAI.temin_no ||
              selectedFileForAI.ihaleKayitNo ||
              "Belirtilmemiş",
            "[DOSYA_KONU]":
              selectedFileForAI.konu ||
              selectedFileForAI.ihaleAdi ||
              "Belirtilmemiş",
            "[DOSYA_MALIYET]": formatCurrency(
              selectedFileForAI.yaklasik_maliyet ||
                selectedFileForAI.muhammenBedel ||
                0,
            ),
          }}
          onClose={() => setShowAIModal(false)}
          onApply={() => {
            setShowAIModal(false);
          }}
          systemInstruction="Sen yetkin bir TEMİN 360 Kamu Satın Alma, Doğrudan Temin, 2886 Devlet İhale ve Hakediş mevzuat uzmanı ve karar destek asistanısın. Kullanıcıya net, Sayıştay denetim standartlarına uygun, pratik ve yasal tavsiyeler ver."
        />
      )}

      {/* AI YAPILANDIRILMAMIŞ / API KEY EKSİK BİLGİLENDİRME MODALI */}
      <AiMissingModal
        isOpen={showAiMissingModal}
        onClose={() => setShowAiMissingModal(false)}
        onGoToSettings={() => {
          setShowAiMissingModal(false);
          navigate({ to: APP_ROUTES.AYARLAR, search: { tab: "ai" } as any });
        }}
      />
    </div>
  );
}
