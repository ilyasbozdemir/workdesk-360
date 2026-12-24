import React from "react";
import {
  DosyaDetayMalzemePanel,
  DosyaDetayPiyasaPanel,
  DosyaDetayV2FormPanel,
  DosyaHakedisPanel,
} from "../components";
import { V2Header, V2KpiStrip, V2TabBar } from "./components";
import { useDosyaDetayV2 } from "./index.hooks";
import type { DosyaDetayV2Props, V2Tab } from "./index.types";
import {
  FaturaTabView,
  SozlesmeTabView,
  SurecTabView,
  TutanaklarTabView,
} from "./views";

export function DosyaDetayV2(props: DosyaDetayV2Props): React.JSX.Element {
  const {
    dosyaId,
    baslik,
    dosyaNo,
    ihaleUsulu,
    idareAdi,
    birimAdi,
    tur,
    yaklasikMaliyet,
    acilisTarihi,
    currentStageNo,
    winnerFirma,
    firmalar = [],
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
    surec: () => (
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
        historyItems={historyItems}
        notlarSlot={notlarSlot}
        onCopy={handleCopy}
        onOpenPiyasaSection={handleOpenPiyasaSection}
        onOpenFirmaDetay={handleOpenFirmaDetay}
        onOpenStage={onOpenStage}
        onOpenHakedis={() => setActiveTab("hakedis")}
        onOpenFatura={onOpenFatura}
        onOpenBelgeler={() => setActiveTab("belgeler")}
        onOpenSozlesme={() => setActiveTab("sozlesme")}
        onOpenTutanaklar={() => setActiveTab("tutanaklar")}
        onOpenNotlar={() => setActiveTab("notlar")}
        onOpenDenetim={onOpenDenetim}
        onAddKalem={onAddKalem}
      />
    ),
    malzeme: () => <DosyaDetayMalzemePanel />,
    piyasa: () => <DosyaDetayPiyasaPanel initialSection={piyasaSection} />,
    belgeler: () => (
      <div className="rounded-2xl border border-slate-200 bg-white p-2 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        {belgelerSlot}
      </div>
    ),
    sozlesme: () => (
      <SozlesmeTabView
        winnerFirma={winnerFirma}
        sozlesmeDocs={sozlesmeDocs}
        onOpenDoc={onOpenDoc}
        onOpenStage={onOpenStage}
      />
    ),
    tutanaklar: () => (
      <TutanaklarTabView tutanakDocs={tutanakDocs} onOpenDoc={onOpenDoc} />
    ),
    hakedis: () => (
      <DosyaHakedisPanel
        dosyaId={dosyaId}
        dosyaNo={dosyaNo}
        tur={tur}
        winnerFirma={winnerFirma}
        firmalar={firmalar}
        kalemler={kalemler}
      />
    ),
    fatura: () => (
      <FaturaTabView
        dosyaId={dosyaId}
        yaklasikMaliyet={yaklasikMaliyet}
        alimBedeli={alimBedeli}
        tasarruf={tasarruf}
        tasarrufOrani={tasarrufOrani}
        onOpenMaliIslemler={onOpenMaliIslemler}
        onOpenFatura={onOpenFatura}
      />
    ),
    notlar: () => (
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        {notlarSlot || (
          <p className="text-xs text-slate-500">Notlar bileşeni yüklenemedi.</p>
        )}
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

        <V2KpiStrip
          winnerFirma={winnerFirma}
          alimBedeli={alimBedeli}
          kdvDahilTutar={kdvDahilTutar}
          acilisTarihi={acilisTarihi}
          dosyaNo={dosyaNo}
        />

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
