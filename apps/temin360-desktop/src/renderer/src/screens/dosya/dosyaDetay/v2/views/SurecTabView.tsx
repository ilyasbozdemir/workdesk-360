import React from "react";
import {
  BelgeIslemleriCard,
  ImzaTakibiChartCard,
  IslemGecmisiCard,
  MalzemeListesiCard,
  NotlarOzetCard,
  SurecTimelineCard,
  WinnerFirmaCard,
} from "../components";
import type { Doc } from "../../merkez/types";
import type {
  DocStats,
  DosyaDetayV2Firma,
  DosyaDetayV2Kalem,
  HistoryItem,
  TimelineItem,
} from "../index.types";

export interface SurecTabViewProps {
  timelineItems: TimelineItem[];
  currentStageNo: number;
  winnerFirma: DosyaDetayV2Firma | null;
  firmalarCount: number;
  alimBedeli: number;
  tasarruf: number;
  tasarrufOrani: number | null;
  yaklasikMaliyet: number;
  copiedField: string | null;
  docStats: DocStats;
  kalemler: DosyaDetayV2Kalem[];
  kalemlerToplam: number;
  docs?: Doc[];
  historyItems: HistoryItem[];
  notlarSlot?: React.ReactNode;
  onCopy: (field: string, value?: string | null) => void;
  onOpenDoc?: (doc: Doc) => void;
  onOpenPiyasaSection: (section: "firms" | "matrix") => void;
  onOpenFirmaDetay: () => void;
  onOpenStage: (stageNo: number) => void;
  onOpenHakedis: () => void;
  onOpenFatura: () => void;
  onOpenBelgeler: () => void;
  onOpenSozlesme: () => void;
  onOpenTutanaklar: () => void;
  onOpenNotlar: () => void;
  onOpenDenetim: () => void;
  onAddKalem?: () => void;
}

export function SurecTabView({
  timelineItems,
  currentStageNo,
  winnerFirma,
  firmalarCount,
  alimBedeli,
  tasarruf,
  tasarrufOrani,
  yaklasikMaliyet,
  copiedField,
  docStats,
  kalemler,
  kalemlerToplam,
  docs = [],
  historyItems,
  notlarSlot,
  onCopy,
  onOpenDoc,
  onOpenPiyasaSection,
  onOpenFirmaDetay,
  onOpenStage,
  onOpenHakedis,
  onOpenFatura,
  onOpenBelgeler,
  onOpenSozlesme,
  onOpenTutanaklar,
  onOpenNotlar,
  onOpenDenetim,
  onAddKalem,
}: SurecTabViewProps): React.JSX.Element {
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 items-stretch">
        <SurecTimelineCard
          timelineItems={timelineItems}
          currentStageNo={currentStageNo}
          onOpenStage={onOpenStage}
        />
        <WinnerFirmaCard
          winnerFirma={winnerFirma}
          firmalarCount={firmalarCount}
          kalemlerCount={kalemler.length}
          docs={docs}
          alimBedeli={alimBedeli}
          tasarruf={tasarruf}
          tasarrufOrani={tasarrufOrani}
          copiedField={copiedField}
          onCopy={onCopy}
          onOpenDoc={onOpenDoc}
          onOpenPiyasaSection={onOpenPiyasaSection}
          onOpenHakedis={onOpenHakedis}
          onOpenFirmaDetay={onOpenFirmaDetay}
          onOpenStage={onOpenStage}
        />
        <BelgeIslemleriCard
          firmalarCount={firmalarCount}
          onOpenPiyasaSection={onOpenPiyasaSection}
          onOpenSozlesme={onOpenSozlesme}
          onOpenTutanaklar={onOpenTutanaklar}
          onOpenHakedis={onOpenHakedis}
          onOpenFatura={onOpenFatura}
        />
      </div>

      <ImzaTakibiChartCard
        docStats={docStats}
        onOpenBelgeler={onOpenBelgeler}
        onOpenStage={onOpenStage}
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 items-stretch">
        <MalzemeListesiCard
          kalemler={kalemler}
          kalemlerToplam={kalemlerToplam}
          yaklasikMaliyet={yaklasikMaliyet}
          onAddKalem={onAddKalem}
          onOpenStage={onOpenStage}
        />
        <NotlarOzetCard notlarSlot={notlarSlot} onOpenNotlar={onOpenNotlar} />
        <IslemGecmisiCard
          historyItems={historyItems}
          onOpenDenetim={onOpenDenetim}
        />
      </div>
    </div>
  );
}
