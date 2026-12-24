import React from "react";
import { Trophy, Users } from "lucide-react";
import type { Doc } from "../../../merkez/types";
import type { DosyaDetayV2Firma } from "../../index.types";
import { WinnerFirmaEmptyContent } from "./WinnerFirmaEmptyContent";
import { WinnerFirmaSelectedContent } from "./WinnerFirmaSelectedContent";

export interface WinnerFirmaCardProps {
  winnerFirma: DosyaDetayV2Firma | null;
  firmalarCount: number;
  kalemlerCount?: number;
  docs?: Doc[];
  alimBedeli: number;
  tasarruf: number;
  tasarrufOrani: number | null;
  copiedField: string | null;
  onCopy: (field: string, value?: string | null) => void;
  onOpenDoc?: (doc: Doc) => void;
  onOpenPiyasaSection: (section: "firms" | "matrix") => void;
  onOpenHakedis: () => void;
  onOpenFirmaDetay: () => void;
  onOpenStage: (stageNo: number) => void;
}

export function WinnerFirmaCard({
  winnerFirma,
  firmalarCount,
  kalemlerCount = 0,
  docs = [],
  alimBedeli,
  tasarruf,
  tasarrufOrani,
  copiedField,
  onCopy,
  onOpenDoc,
  onOpenPiyasaSection,
  onOpenHakedis,
  onOpenFirmaDetay,
}: WinnerFirmaCardProps): React.JSX.Element {
  return (
    <section className="flex flex-col rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900 lg:col-span-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
          <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-amber-50 text-amber-600 ring-1 ring-amber-200/70 dark:bg-amber-950/50 dark:text-amber-400 dark:ring-amber-800/60">
            <Trophy className="h-3.5 w-3.5" />
          </span>
          Kazanan Firma
        </h2>
        <button
          type="button"
          onClick={() => onOpenPiyasaSection("firms")}
          className="inline-flex shrink-0 items-center gap-1 rounded-full border border-blue-200/80 bg-blue-50/80 px-2.5 py-1 text-[11px] font-semibold text-blue-700 transition-colors hover:bg-blue-100 dark:border-blue-800/60 dark:bg-blue-950/40 dark:text-blue-300 dark:hover:bg-blue-950/70 cursor-pointer"
        >
          <Users className="h-3 w-3" />
          <span>
            İstekliler{firmalarCount > 0 ? ` (${firmalarCount})` : ""}
          </span>
        </button>
      </div>

      {winnerFirma
        ? (
          <WinnerFirmaSelectedContent
            winnerFirma={winnerFirma}
            alimBedeli={alimBedeli}
            tasarruf={tasarruf}
            tasarrufOrani={tasarrufOrani}
            copiedField={copiedField}
            onCopy={onCopy}
            onOpenHakedis={onOpenHakedis}
            onOpenFirmaDetay={onOpenFirmaDetay}
          />
        )
        : (
          <WinnerFirmaEmptyContent
            firmalarCount={firmalarCount}
            kalemlerCount={kalemlerCount}
            docs={docs}
            onOpenDoc={onOpenDoc}
            onOpenPiyasaSection={onOpenPiyasaSection}
          />
        )}
    </section>
  );
}
