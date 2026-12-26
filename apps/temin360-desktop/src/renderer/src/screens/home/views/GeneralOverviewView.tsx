import React from "react";
import { HomeHero } from "../components/HomeHero";
import { HomeKpiCards } from "../components/HomeKpiCards";
import { HomeChartsSection } from "../components/HomeChartsSection";
import { CostDistributionSection } from "../components/CostDistributionSection";
import { LivePipelineSection } from "../components/LivePipelineSection";
import { InstitutionCardV2 } from "../components/InstitutionCardV2";
import { AnnouncementsCardV2 } from "../components/AnnouncementsCardV2";
import { KikLimitVeBirimAnalizSection } from "../components/KikLimitVeBirimAnalizSection";
import { getDtFileColor, getDtFileText } from "../components/home.helpers";
import { persist2886ActiveDosya } from "../../../components/layout/temin-selector/teminSelector.storage";
import { APP_ROUTES } from "../../../constants/routeConstants";
import type { Announcement, DashboardStats, SmartAlert } from "../home.hooks/types";

interface GeneralOverviewViewProps {
  navigate: (opts: any) => void;
  procurementMode: "dogrudan_temin" | "ihale" | "devlet_ihale_2886" | "all";
  switchProcurementMode: (
    mode: "dogrudan_temin" | "ihale" | "devlet_ihale_2886" | "all",
  ) => void;
  isIhale: boolean;
  currentDate: string;
  greeting: string;
  adminName: string;
  adminUsername: string;
  adminTitle: string;
  institutionName: string;
  kurumTuruLabel: string;
  limitType: string;
  kurumsalKod: string;
  fonksiyonelKod: string;
  muhasebeBirimAdi: string;
  harcamaBirimAdi: string;
  harcamaYetkilisi: { ad_soyad: string; unvan: string | null } | null;
  isAiConfigured: boolean;
  stats: DashboardStats;
  isLoading: boolean;
  kikLimit: number;
  totalCat: number;
  malPct: number;
  hizmetPct: number;
  yapimPct: number;
  danismanlikPct: number;
  announcements: Announcement[];
  smartAlerts: SmartAlert[];
  filteredDosyalar: any[];
  searchTerm: string;
  setSearchTerm: (value: string) => void;
  resolveAsamaDetails: (asamaSira: number) => { name: string; color: string };
  formatCurrency: (value: number) => string;
  setActiveDosyaId: (id: any) => void;
  onOpenAi: (dosya: any) => void;
  onShowAiMissing: () => void;
}

export const GeneralOverviewView: React.FC<GeneralOverviewViewProps> = ({
  navigate,
  procurementMode,
  switchProcurementMode,
  isIhale,
  currentDate,
  greeting,
  adminName,
  adminUsername,
  adminTitle,
  institutionName,
  kurumTuruLabel,
  limitType,
  kurumsalKod,
  fonksiyonelKod,
  muhasebeBirimAdi,
  harcamaBirimAdi,
  harcamaYetkilisi,
  isAiConfigured,
  stats,
  isLoading,
  kikLimit,
  totalCat,
  malPct,
  hizmetPct,
  yapimPct,
  danismanlikPct,
  announcements,
  smartAlerts,
  filteredDosyalar,
  searchTerm,
  setSearchTerm,
  resolveAsamaDetails,
  formatCurrency,
  setActiveDosyaId,
  onOpenAi,
  onShowAiMissing,
}) => {
  return (
    <div className="flex flex-col gap-6 animate-in fade-in duration-300">
      {/* TEMİN 360 HERO HEADER (Dinamik Modül & Komuta Merkezi) */}
      <HomeHero
        procurementMode={procurementMode}
        onSwitchMode={switchProcurementMode}
        isIhale={isIhale || procurementMode === "devlet_ihale_2886"}
        currentDate={currentDate}
        greeting={greeting}
        adminName={adminName}
        adminUsername={adminUsername}
        adminTitle={adminTitle}
        institutionName={institutionName}
        isAiConfigured={isAiConfigured}
        stats={stats}
        onOpenAi={() => {
          onOpenAi({
            temin_no:
              procurementMode === "devlet_ihale_2886"
                ? "2886-ASISTAN"
                : isIhale
                ? "İHALE-ASISTAN"
                : "TEMIN-ASISTAN",
            konu:
              procurementMode === "devlet_ihale_2886"
                ? "2886 Devlet İhale Kanunu (Satış, Kiralama, Takdir & Açık Artırma) Mevzuat Desteği"
                : isIhale
                ? "Kamu İhale Mevzuatı (KİK 19/21), Şartname ve Hakediş Karar Desteği"
                : "Doğrudan Temin (KİK 22/d), Piyasa Araştırması ve Harcama Karar Desteği",
            yaklasik_maliyet: stats.toplamYaklasikMaliyet,
          });
        }}
        onShowAiMissing={onShowAiMissing}
        smartAlerts={smartAlerts}
      />

      {/* ANA KPI & METRİK KARTLARI */}
      <HomeKpiCards
        stats={stats}
        isLoading={isLoading}
        kikLimit={kikLimit}
        formatCurrency={formatCurrency}
      />

      {/* İNTERAKTİF GRAFİKLER (Aylık Trend & Birim Bazlı Harcamalar) */}
      <HomeChartsSection
        stats={stats}
        isLoading={isLoading}
        formatCurrency={formatCurrency}
      />

      {/* K.İ.K 22/d YILLIK LİMİT & BİRİM HARCAMA ANALİZİ */}
      <KikLimitVeBirimAnalizSection
        stats={stats}
        isLoading={isLoading}
        formatCurrency={formatCurrency}
      />

      {/* İKİ SÜTUNLU ANALİTİK & OPERASYON PANELİ */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* SOL TARAF: AKTİF DOSYALAR & ALIM TÜRÜ DAĞILIMI (8 Kolon) */}
        <div className="lg:col-span-8 flex flex-col gap-6">
          <LivePipelineSection
            filteredDosyalar={filteredDosyalar}
            searchTerm={searchTerm}
            setSearchTerm={setSearchTerm}
            harcamaBirimAdi={harcamaBirimAdi}
            getAsamaDetails={resolveAsamaDetails}
            getDtFileColor={getDtFileColor}
            getDtFileText={getDtFileText}
            formatCurrency={formatCurrency}
            isAiConfigured={isAiConfigured}
            onOpenDosya={(id, dosya) => {
              if (dosya?.ihaleKayitNo || dosya?.islemTuru) {
                persist2886ActiveDosya(dosya);
                navigate({ to: APP_ROUTES.DEVLET_IHALE_2886 });
              } else {
                setActiveDosyaId(id as any);
                navigate({ to: APP_ROUTES.DOSYA_DETAY });
              }
            }}
            onAiConsult={(dosya) => {
              if (!isAiConfigured) {
                onShowAiMissing();
                return;
              }
              onOpenAi(dosya);
            }}
          />

          <CostDistributionSection
            stats={stats}
            totalCat={totalCat}
            malPct={malPct}
            hizmetPct={hizmetPct}
            yapimPct={yapimPct}
            danismanlikPct={danismanlikPct}
            formatCurrency={formatCurrency}
          />
        </div>

        {/* SAĞ TARAF: KURUM KİMLİK KARTI & DUYURULAR (4 Kolon) */}
        <div className="lg:col-span-4 flex flex-col gap-6">
          <InstitutionCardV2
            institutionName={institutionName}
            kurumTuruLabel={kurumTuruLabel}
            limitType={limitType}
            harcamaBirimAdi={harcamaBirimAdi}
            kurumsalKod={kurumsalKod}
            fonksiyonelKod={fonksiyonelKod}
            muhasebeBirimAdi={muhasebeBirimAdi}
            harcamaYetkilisi={harcamaYetkilisi}
          />

          <AnnouncementsCardV2 announcements={announcements} />
        </div>
      </div>
    </div>
  );
};
