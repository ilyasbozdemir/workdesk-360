import React, { useState } from "react";
import { FolderOpen, LayoutDashboard } from "lucide-react";
import { AITextGeneratorModal } from "../../components/ui/AITextGeneratorModal";
import { persist2886ActiveDosya } from "../../components/layout/temin-selector/teminSelector.storage";
import { AiMissingModal } from "./components/AiMissingModal";
import { useHomeLogic } from "./components/useHomeLogic";
import { ActiveDosyaHomeView, GeneralOverviewView } from "./views";
import { APP_ROUTES } from "../../constants/routeConstants";
import { formatTRY } from "@renderer/utils/formatters";
import { formatDosyaNo } from "../../utils/formatDosyaNo";
import { cn } from "../../utils/cn";

const formatCurrency = (value: number): string => formatTRY(value || 0);

type HomeViewMode = "dosya" | "genel";

export default function HomeScreen(): React.JSX.Element {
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

  // Aktif dosya bazlı görünüm seçimi (effect olmadan türetilmiş state)
  const activeKey = activeDosya
    ? String(
        (activeDosya as any)?.ihaleKayitNo ||
          (activeDosya as any)?.id ||
          activeDosyaId ||
          "",
      )
    : "";

  const [selectedViewByKey, setSelectedViewByKey] = useState<{
    key: string;
    mode: HomeViewMode;
  } | null>(null);

  const effectiveView: HomeViewMode = !activeKey
    ? "genel"
    : selectedViewByKey?.key === activeKey
    ? selectedViewByKey.mode
    : "dosya";

  const setViewMode = (mode: HomeViewMode): void => {
    setSelectedViewByKey(activeKey ? { key: activeKey, mode } : null);
  };

  const handleOpenAiForDosya = (dosya: any): void => {
    setSelectedFileForAI(dosya);
    if (isAiConfigured) {
      setShowAIModal(true);
    } else {
      setShowAiMissingModal(true);
    }
  };

  const handleCloseActiveDosya = (): void => {
    if ((activeDosya as any)?.ihaleKayitNo) {
      persist2886ActiveDosya(null);
    } else {
      setActiveDosyaId(null);
    }
    setViewMode("genel");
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
              aria-selected={effectiveView === "dosya"}
              onClick={() => setViewMode("dosya")}
              className={cn(
                "inline-flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-bold transition-all cursor-pointer",
                effectiveView === "dosya"
                  ? "bg-blue-600 text-white shadow-xs"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white",
              )}
            >
              <FolderOpen className="h-3.5 w-3.5" />
              <span>Aktif Dosya</span>
              {activeDosyaLabel && (
                <span
                  className={cn(
                    "rounded-md px-1.5 py-0.5 font-mono text-[10px] font-bold",
                    effectiveView === "dosya"
                      ? "bg-white/20 text-white"
                      : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
                  )}
                >
                  {activeDosyaLabel}
                </span>
              )}
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={effectiveView === "genel"}
              onClick={() => setViewMode("genel")}
              className={cn(
                "inline-flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-bold transition-all cursor-pointer",
                effectiveView === "genel"
                  ? "bg-blue-600 text-white shadow-xs"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white",
              )}
            >
              <LayoutDashboard className="h-3.5 w-3.5" />
              <span>Genel Bakış</span>
            </button>
          </div>

          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            {effectiveView === "dosya"
              ? "Aktif dosyaya özel gösterge paneli ve hızlı eylemler"
              : "Kurum geneli özet metrikler, grafikler ve dosya listesi"}
          </span>
        </div>
      )}

      {/* GÖRÜNÜM YÖNLENDİRME (views/) */}
      {effectiveView === "dosya" && activeDosya ? (
        <ActiveDosyaHomeView
          activeDosya={activeDosya}
          activeDosyaId={activeDosyaId}
          institutionName={institutionName}
          kurumTuruLabel={kurumTuruLabel}
          harcamaBirimAdi={harcamaBirimAdi}
          smartAlerts={smartAlerts}
          kikLimit={kikLimit}
          resolveAsamaDetails={resolveAsamaDetails}
          formatCurrency={formatCurrency}
          navigate={navigate}
          onOpenAi={handleOpenAiForDosya}
          onCloseActiveDosya={handleCloseActiveDosya}
          onSwitchToGeneral={() => setViewMode("genel")}
        />
      ) : (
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
      )}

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
