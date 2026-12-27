import React from "react";
import {
  DosyaDetayKomisyonPanel,
  DosyaDetayMalzemePanel,
  DosyaDetayV2FormPanel,
} from "../components";
import { DossierPendingCommissionProposalHost } from "../../sub-screens/components/MalzemeListesi/components/komisyon-atama/PendingCommissionProposalBanner";
import { V2Header, V2KpiStrip, V2TabBar } from "./components";
import { useDosyaDetayV2 } from "./index.hooks";
import type { DosyaDetayV2Props, V2Tab } from "./index.types";
import { OzetDashboardView, SurecTabView, TekliflerTabView } from "./views";
import RotaYonetimiScreen from "../../../rota-yonetimi/index.screen";
import { ButceSorgusuTakipCard } from "../../sub-screens/DosyaAsamalari/HazirlikVeIhtiyac/components/ButceSorgusuTakipCard";

export function DosyaDetayV2(props: DosyaDetayV2Props): React.JSX.Element {
  const {
    dosyaId,
    activeDosya,
    baslik,
    dosyaNo,
    ihaleUsulu,
    idareAdi,
    birimAdi,
    tur,
    yaklasikMaliyet,
    kararTarihi,
    acilisTarihi,
    durum,
    currentStageNo,
    winnerFirma,
    firmalar = [],
    docs,
    kalemler,
    onOpenDoc,
    onOpenStage,
    onAddKalem,
    onEditDosya,
    onOpenCiktiMerkezi,
    onOpenEvrakAkisi,
    onOpenMaliIslemler,
    onOpenFatura,
    onOpenDenetim,
    belgelerSlot,
    notlarSlot,
    viewSwitcher,
  } = props;

  const {
    activeTab,
    setActiveTab,
    piyasaSection,
    setPiyasaSection,
    handleOpenPiyasaSection,
    copiedField,
    handleCopy,
    handleOpenFirmaDetay,
    handleGoDosyalar,
    isCompleted,
    alimBedeli,
    kdvDahilTutar,
    tasarruf,
    tasarrufOrani,
    kalemlerToplam,
    docStats,
    timelineItems,
    sozlesmeDocs,
    tutanakDocs,
    historyItems,
  } = useDosyaDetayV2(props);

  const tabRenderers: Record<V2Tab, () => React.JSX.Element> = {
    ozet: () => (
      <div className="flex flex-col gap-5">
        <OzetDashboardView
          dosyaId={dosyaId}
          activeDosya={activeDosya}
          idareAdi={idareAdi}
          birimAdi={birimAdi}
          ihaleUsulu={ihaleUsulu}
          tur={tur}
          durum={durum}
          yaklasikMaliyet={yaklasikMaliyet}
          acilisTarihi={acilisTarihi}
          kararTarihi={kararTarihi}
          currentStageNo={currentStageNo}
          winnerFirma={winnerFirma}
          firmalarCount={firmalar.length}
          kalemler={kalemler}
          docs={docs}
          docStats={docStats}
          onSelectTab={setActiveTab}
          onOpenStage={onOpenStage}
          onEditDosya={onEditDosya}
          onOpenCiktiMerkezi={onOpenCiktiMerkezi}
          onOpenEvrakAkisi={onOpenEvrakAkisi}
          onOpenFatura={onOpenFatura}
          onOpenDenetim={onOpenDenetim}
        />
        <div id="dosya-surec-analiz" className="flex flex-col gap-3 scroll-mt-4">
          <SurecTabView
            timelineItems={timelineItems}
            currentStageNo={currentStageNo}
            winnerFirma={winnerFirma}
            firmalarCount={firmalar.length}
            alimBedeli={alimBedeli}
            tasarruf={tasarruf}
            tasarrufOrani={tasarrufOrani}
            yaklasikMaliyet={yaklasikMaliyet}
            copiedField={copiedField}
            docStats={docStats}
            kalemler={kalemler}
            kalemlerToplam={kalemlerToplam}
            docs={docs}
            historyItems={historyItems}
            notlarSlot={notlarSlot}
            onCopy={handleCopy}
            onOpenDoc={onOpenDoc}
            onOpenPiyasaSection={handleOpenPiyasaSection}
            onOpenFirmaDetay={handleOpenFirmaDetay}
            onOpenStage={onOpenStage}
            onOpenHakedis={() => handleOpenPiyasaSection("odeme")}
            onOpenFatura={() => handleOpenPiyasaSection("odeme")}
            onOpenBelgeler={() => setActiveTab("belgeler")}
            onOpenSozlesme={() => handleOpenPiyasaSection("sozlesme")}
            onOpenTutanaklar={() => handleOpenPiyasaSection("kabul")}
            onOpenNotlar={() => setActiveTab("notlar")}
            onOpenDenetim={onOpenDenetim}
            onAddKalem={onAddKalem}
          />
          <ButceSorgusuTakipCard activeDosyaId={dosyaId} />
        </div>
      </div>
    ),
    malzeme: () => <DosyaDetayMalzemePanel />,
    piyasa: () => (
      <TekliflerTabView
        activeSubTab={piyasaSection}
        onSelectSubTab={setPiyasaSection}
        dosyaId={dosyaId}
        dosyaNo={dosyaNo}
        tur={tur}
        winnerFirma={winnerFirma}
        firmalar={firmalar}
        kalemler={kalemler}
        allDocs={docs}
        sozlesmeDocs={sozlesmeDocs}
        tutanakDocs={tutanakDocs}
        yaklasikMaliyet={yaklasikMaliyet}
        alimBedeli={alimBedeli}
        tasarruf={tasarruf}
        tasarrufOrani={tasarrufOrani}
        onOpenDoc={onOpenDoc}
        onOpenStage={onOpenStage}
        onOpenMaliIslemler={onOpenMaliIslemler}
        onOpenFatura={onOpenFatura}
      />
    ),
    komisyon: () => (
      <DosyaDetayKomisyonPanel dosyaId={dosyaId} onOpenDoc={onOpenDoc} />
    ),
    rota: () => (
      <div className="relative flex h-[calc(100vh-220px)] min-h-[600px] w-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex shrink-0 items-center gap-2 border-b border-amber-200/80 bg-amber-50/70 px-4 py-1.5 text-[11px] font-semibold text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
          <span className="rounded-full bg-amber-500 px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wider text-white dark:bg-amber-400 dark:text-slate-950">
            Beta
          </span>
          <span>
            Dosya bazlı rota ayarları geliştirme aşamasındadır; yaptığınız değişiklikler
            bu dosya kapsamıyla kaydedilir.
          </span>
        </div>
        <div className="min-h-0 flex-1 overflow-hidden">
          <RotaYonetimiScreen />
        </div>
      </div>
    ),
    notlar: () => (
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        {notlarSlot || (
          <p className="text-xs text-slate-500">Notlar bileşeni yüklenemedi.</p>
        )}
      </div>
    ),
    belgeler: () => (
      <div className="rounded-2xl border border-slate-200 bg-white p-2 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        {belgelerSlot}
      </div>
    ),
    detay: () =>
      dosyaId ? (
        <DosyaDetayV2FormPanel dosyaId={dosyaId} mode="all" />
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-xs text-slate-500 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          Dosya bilgileri yüklenemedi.
        </div>
      ),
  };

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-slate-50/90 px-3 pb-8 pt-3 text-sm text-slate-800 antialiased dark:bg-slate-950 dark:text-slate-100 md:px-5">
      <div className="mx-auto flex w-full max-w-[1600px] flex-col gap-3.5">
        <V2Header
          dosyaId={dosyaId}
          baslik={baslik}
          dosyaNo={dosyaNo}
          ihaleUsulu={ihaleUsulu}
          idareAdi={idareAdi}
          birimAdi={birimAdi}
          acilisTarihi={acilisTarihi}
          currentStageNo={currentStageNo}
          isCompleted={isCompleted}
          activeTab={activeTab}
          viewSwitcher={viewSwitcher}
          onGoDosyalar={handleGoDosyalar}
          onSelectDetayTab={() => setActiveTab("detay")}
          onEditDosya={onEditDosya}
          onOpenCiktiMerkezi={onOpenCiktiMerkezi}
          onOpenEvrakAkisi={onOpenEvrakAkisi}
          onOpenDenetim={onOpenDenetim}
        />

        {activeTab === "ozet" && (
          <V2KpiStrip
            winnerFirma={winnerFirma}
            alimBedeli={alimBedeli}
            kdvDahilTutar={kdvDahilTutar}
            yaklasikMaliyet={yaklasikMaliyet}
            onOpenFirmaDetay={handleOpenFirmaDetay}
            onStartPiyasaArastirmasi={() => handleOpenPiyasaSection("firms")}
          />
        )}

        {activeTab !== "komisyon" && (
          <DossierPendingCommissionProposalHost dosyaId={dosyaId} />
        )}

        <V2TabBar activeTab={activeTab} onSelectTab={setActiveTab} />

        <div
          key={activeTab}
          role="tabpanel"
          className="animate-in fade-in duration-150"
        >
          {tabRenderers[activeTab]()}
        </div>
      </div>
    </div>
  );
}

export default DosyaDetayV2;
