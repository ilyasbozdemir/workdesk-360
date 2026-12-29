import React from "react";
import {
  ArrowRight,
  Calculator,
  FileSearch,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import { cn } from "../../../../../utils/cn";
import { DosyaDetayPiyasaPanel, DosyaHakedisPanel } from "../../components";
import type { Doc } from "../../merkez/types";
import { PIYASA_SUB_TABS } from "../index.constants";
import type {
  DosyaDetayV2Firma,
  DosyaDetayV2Kalem,
  PiyasaSubTab,
} from "../index.types";
import { FaturaTabView } from "./FaturaTabView";
import { SozlesmeTabView } from "./SozlesmeTabView";
import { TutanaklarTabView } from "./TutanaklarTabView";

export interface TekliflerTabViewProps {
  activeSubTab: PiyasaSubTab;
  onSelectSubTab: (subTab: PiyasaSubTab) => void;
  dosyaId?: number | null;
  dosyaNo: string;
  tur: "Mal" | "Hizmet" | "Yapım";
  winnerFirma: DosyaDetayV2Firma | null;
  firmalar: DosyaDetayV2Firma[];
  kalemler: DosyaDetayV2Kalem[];
  allDocs?: Doc[];
  sozlesmeDocs: Doc[];
  tutanakDocs: Doc[];
  yaklasikMaliyet: number;
  alimBedeli: number;
  tasarruf: number;
  tasarrufOrani: number | null;
  onOpenDoc: (doc: Doc) => void;
  onOpenStage: (stageNo: number) => void;
  onOpenMaliIslemler: () => void;
  onOpenFatura: () => void;
}

const KABUL_LABELS: Record<
  "Mal" | "Hizmet" | "Yapım",
  { title: string; desc: string }
> = {
  Mal: {
    title: "Mal Alımı Kabul ve Teslim Belgeleri",
    desc: "Teslim-tesellüm tutanağı (Taşınır Kayıt Yetkilisi), muayene ve kabul komisyonu tutanağı.",
  },
  Hizmet: {
    title: "Hizmet Alımı Kabul Belgeleri",
    desc: "Hizmet işleri kabul tutanağı ve puantaj cetveli (Hizmet alımlarında teslim-tesellüm düzenlenmez).",
  },
  Yapım: {
    title: "Yapım İşi Kabul Belgeleri",
    desc: "KİK048-KİK051 geçici ve kesin kabul tutanakları.",
  },
};

export function TekliflerTabView({
  activeSubTab,
  onSelectSubTab,
  dosyaId,
  dosyaNo,
  tur,
  winnerFirma,
  firmalar,
  kalemler,
  allDocs = [],
  sozlesmeDocs,
  tutanakDocs,
  yaklasikMaliyet,
  alimBedeli,
  tasarruf,
  tasarrufOrani,
  onOpenDoc,
  onOpenStage,
  onOpenMaliIslemler,
  onOpenFatura,
}: TekliflerTabViewProps): React.JSX.Element {
  const kabulMeta = KABUL_LABELS[tur];
  const researchTabs = PIYASA_SUB_TABS.filter((t) => !t.requiresWinner);
  const winnerTabs = PIYASA_SUB_TABS.filter((t) => t.requiresWinner);

  const openDocByExactName = (exactName: string): void => {
    const matched = allDocs.find((d) => d.n === exactName);
    onOpenDoc(matched ?? { id: 0, n: exactName, s: 2, st: 0 });
  };

  const renderTabButton = (tab: (typeof PIYASA_SUB_TABS)[number]) => {
    const TabIcon = tab.icon;
    const isActive = activeSubTab === tab.id;
    const showCount =
      tab.id === "firms"
        ? firmalar.length
        : tab.id === "matrix"
          ? kalemler.length
          : null;

    return (
      <button
        key={tab.id}
        type="button"
        role="tab"
        aria-selected={isActive}
        onClick={() => onSelectSubTab(tab.id)}
        className={cn(
          "inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-2 text-[11.5px] font-bold transition-all cursor-pointer",
          isActive
            ? tab.requiresWinner
              ? "bg-indigo-600 text-white shadow-2xs"
              : "bg-blue-600 text-white shadow-2xs"
            : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100",
        )}
      >
        <TabIcon className="h-3.5 w-3.5 shrink-0" />
        <span>{tab.label}</span>
        {showCount !== null && (
          <span
            className={cn(
              "rounded-full px-1.5 py-0.5 font-mono text-[10px] leading-none",
              isActive
                ? "bg-white/20 text-white"
                : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
            )}
          >
            {showCount}
          </span>
        )}
        {tab.requiresWinner && !winnerFirma && (
          <span
            title="Önce kazanan yüklenici belirlenmelidir"
            className={cn(
              "h-1.5 w-1.5 rounded-full",
              isActive ? "bg-amber-300" : "bg-amber-400",
            )}
          />
        )}
      </button>
    );
  };

  return (
    <div className="flex flex-col gap-3.5">
      {/* İki gruplu alt sekme çubuğu: Araştırma & Teklif | Yüklenici Sonrası */}
      <div className="w-full min-w-0 overflow-hidden rounded-2xl border border-slate-200/90 bg-white p-1.5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div
          role="tablist"
          aria-label="Teklif ve kazanan firma işlemleri"
          className="flex flex-nowrap items-center gap-2 overflow-x-auto overscroll-x-contain scroll-smooth [scrollbar-width:thin]"
        >
          <div className="flex shrink-0 items-center gap-1">
            {researchTabs.map(renderTabButton)}
          </div>

          <div
            aria-hidden="true"
            className="h-6 w-px shrink-0 bg-slate-200 dark:bg-slate-700"
          />

          <div className="flex shrink-0 items-center gap-1">
            <span className="hidden sm:inline-block shrink-0 px-1.5 text-[9.5px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              Yüklenici Sonrası
            </span>
            {winnerTabs.map(renderTabButton)}
          </div>
        </div>
      </div>

      <div
        key={activeSubTab}
        role="tabpanel"
        className="flex flex-col gap-3 animate-in fade-in duration-150"
      >
        {activeSubTab === "firms" && (
          <div className="grid grid-cols-1 gap-2.5 md:grid-cols-3">
            <button
              type="button"
              onClick={() => openDocByExactName("Yaklaşık Maliyet Cetveli")}
              className="group flex items-center justify-between gap-3 rounded-2xl border border-emerald-200/80 bg-gradient-to-r from-emerald-50/70 to-white p-3.5 text-left shadow-xs transition-all hover:border-emerald-300 hover:shadow-sm dark:border-emerald-900/60 dark:from-emerald-950/30 dark:to-slate-900 cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-xs shadow-emerald-600/20">
                  <Calculator className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <span className="block text-xs font-extrabold text-slate-900 dark:text-white">
                    Yaklaşık Maliyet Cetveli
                  </span>
                  <span className="block truncate text-[11px] text-slate-500 dark:text-slate-400">
                    Yaklaşık maliyet hesap belgesini aç
                  </span>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 shrink-0 text-emerald-600 transition-transform group-hover:translate-x-0.5 dark:text-emerald-400" />
            </button>

            <button
              type="button"
              onClick={() => openDocByExactName("Araştırma Mektubu")}
              className="group flex items-center justify-between gap-3 rounded-2xl border border-blue-200/80 bg-gradient-to-r from-blue-50/70 to-white p-3.5 text-left shadow-xs transition-all hover:border-blue-300 hover:shadow-sm dark:border-blue-900/60 dark:from-blue-950/30 dark:to-slate-900 cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white shadow-xs shadow-blue-600/20">
                  <FileSearch className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <span className="block text-xs font-extrabold text-slate-900 dark:text-white">
                    Fiyat Araştırması
                  </span>
                  <span className="block truncate text-[11px] text-slate-500 dark:text-slate-400">
                    Firmalara gönderilecek araştırma belgesi
                  </span>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 shrink-0 text-blue-600 transition-transform group-hover:translate-x-0.5 dark:text-blue-400" />
            </button>

            <button
              type="button"
              onClick={() =>
                openDocByExactName("Piyasa Araştırma Görevlendirmesi")
              }
              className="group flex items-center justify-between gap-3 rounded-2xl border border-indigo-200/80 bg-gradient-to-r from-indigo-50/70 to-white p-3.5 text-left shadow-xs transition-all hover:border-indigo-300 hover:shadow-sm dark:border-indigo-900/60 dark:from-indigo-950/30 dark:to-slate-900 cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-xs shadow-indigo-600/20">
                  <UserCheck className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <span className="block text-xs font-extrabold text-slate-900 dark:text-white">
                    Komisyon Atamaları
                  </span>
                  <span className="block truncate text-[11px] text-slate-500 dark:text-slate-400">
                    Piyasa araştırma görevlendirmesini aç
                  </span>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 shrink-0 text-indigo-600 transition-transform group-hover:translate-x-0.5 dark:text-indigo-400" />
            </button>
          </div>
        )}

        {(activeSubTab === "firms" || activeSubTab === "matrix") && (
          <DosyaDetayPiyasaPanel
            initialSection={activeSubTab}
            hideSectionTabs
          />
        )}

        {activeSubTab === "sozlesme" && (
          <SozlesmeTabView
            winnerFirma={winnerFirma}
            sozlesmeDocs={sozlesmeDocs}
            onOpenDoc={onOpenDoc}
            onOpenStage={onOpenStage}
          />
        )}

        {activeSubTab === "kabul" && (
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 ring-1 ring-indigo-200/70 dark:bg-indigo-950/50 dark:text-indigo-400 dark:ring-indigo-800/60">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                    {kabulMeta.title}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {kabulMeta.desc}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  openDocByExactName("Muayene Kabul Komisyonu Görevlendirmesi")
                }
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-bold text-indigo-700 transition-colors hover:bg-indigo-100 dark:border-indigo-800/60 dark:bg-indigo-950/50 dark:text-indigo-300 cursor-pointer"
              >
                <UserCheck className="h-3.5 w-3.5" />
                <span>Muayene Komisyonu Atama</span>
              </button>
            </div>
            <TutanaklarTabView tutanakDocs={tutanakDocs} onOpenDoc={onOpenDoc} />
          </div>
        )}

        {activeSubTab === "odeme" && (
          <div className="flex flex-col gap-4">
            <FaturaTabView
              dosyaId={dosyaId}
              yaklasikMaliyet={yaklasikMaliyet}
              alimBedeli={alimBedeli}
              tasarruf={tasarruf}
              tasarrufOrani={tasarrufOrani}
              onOpenMaliIslemler={onOpenMaliIslemler}
              onOpenFatura={onOpenFatura}
            />
            <DosyaHakedisPanel
              dosyaId={dosyaId}
              dosyaNo={dosyaNo}
              tur={tur}
              winnerFirma={winnerFirma}
              firmalar={firmalar}
              kalemler={kalemler}
            />
          </div>
        )}
      </div>
    </div>
  );
}
