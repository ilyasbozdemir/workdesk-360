import React from "react";
import { outputProfileService } from "../../services/print/OutputProfileService";
import { printerPreferenceService } from "../../services/print/PrinterPreferenceService";
import TaslakYoneticisi from "../system/taslak-yoneticisi/taslak-yoneticisi.screen";
import { DosyaEvrakAkisiScreen } from "../dosya/sub-screens/DosyaEvrakAkisi";
import { GenelBakisTab } from "./tabs/GenelBakisTab";
import { MerkeziBelgelerTab } from "./tabs/MerkeziBelgelerTab";
import { DagitmaMerkeziTab } from "./tabs/DagitmaMerkeziTab";
import { GelenFaturalarTab } from "./tabs/GelenFaturalarTab";
import { CiktiProfilleriTab } from "./tabs/CiktiProfilleriTab";
import { YazdirmaMerkeziTab } from "./tabs/YazdirmaMerkeziTab";
import { GecmisTab } from "./tabs/GecmisTab";
import { useDenetimMasasiScreen } from "./index.hooks";
import { DENETIM_TABS, DenetimTabId } from "./index.utils";

export default function DenetimMasasiScreen(): React.JSX.Element {
  const {
    activeDosyaId,
    setActiveDosyaId,
    sablons,
    handleOpenPreviewForSablon,
    quickPrint,
    openGlobalPreview,
    queueItems,
    activeTab,
    setActiveTab,
    belgelerView,
    setBelgelerView,
    paketlerView,
    setPaketlerView,
    activeDosya,
    allDossiers,
    snapshots,
    faturalar,
    attachments,
    invitedFirms,
    auditReport,
    dossierStats,
    outputConfig,
    setOutputConfig,
    packages,
    distributions,
    setDistributions,
    jobHistory,
    setJobHistory,
    activeQueueItems,
    activeJobHistory,
    readyDocsCount,
    missingDocsCount,
    printedDocsCount,
    printQueuePendingCount,
    printQueueFailedCount,
    loadData,
    handleToggleManualPrinted,
    handleToggleDossierCompleted,
  } = useDenetimMasasiScreen();

  return (
    <div className="p-4 sm:p-6 space-y-5 h-full overflow-y-auto">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-slate-100">
              Denetim Masası
            </h1>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold tracking-wider uppercase bg-amber-100 text-amber-800 border border-amber-300/80 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-700/70">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
              BETA
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Bu alan, aktif dosya için gelişmiş ayarları tutan denetim masasıdır;
            belge üretimi, süreç paketleri, dağıtım, gelen faturalar, kurumsal
            çıktı profilleri ve toplu yazdırma işlemlerini tek noktadan
            yönetmenizi sağlar.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5 p-1.5 rounded-2xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
        {DENETIM_TABS.map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition-all ${
                active
                  ? "bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-xs border border-slate-200 dark:border-slate-700"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {activeTab === "genel" && (
        <GenelBakisTab
          activeDosya={activeDosya}
          allDossiers={allDossiers}
          queueItems={queueItems}
          totalTemplatesCount={sablons.length}
          stats={{
            ...dossierStats,
            readyDocsCount,
            printedDocsCount,
            missingDocsCount,
            invoicesCount: faturalar.length,
            distributionsPendingCount: distributions.filter((d) =>
              d.durum === "hazirlandi"
            ).length,
            printQueuePendingCount,
            printQueueFailedCount,
          }}
          distributions={distributions}
          jobHistory={activeJobHistory}
          auditReport={auditReport}
          onSelectDosya={(id) => setActiveDosyaId(id)}
          onToggleDosyaCompleted={(d) => void handleToggleDossierCompleted(d)}
          onSelectTab={(tab) => setActiveTab(tab as DenetimTabId)}
        />
      )}

      {activeTab === "belgeler" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setBelgelerView("tablo")}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-all ${
                  belgelerView === "tablo"
                    ? "bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-xs"
                    : "text-slate-600 dark:text-slate-400"
                }`}
              >
                Belge &amp; Takip Listesi
              </button>
              <button
                type="button"
                onClick={() => setBelgelerView("akis")}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-all ${
                  belgelerView === "akis"
                    ? "bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-xs"
                    : "text-slate-600 dark:text-slate-400"
                }`}
              >
                Dosya Evrak Akışı
              </button>
            </div>
          </div>

          {belgelerView === "tablo"
            ? (
              <MerkeziBelgelerTab
                activeDosya={activeDosya}
                sablons={sablons}
                snapshots={snapshots}
                queueItems={activeQueueItems}
                faturalar={faturalar}
                attachments={attachments}
                outputConfig={outputConfig}
                onPreviewSablon={(s) => {
                  if (activeDosyaId) {
                    openGlobalPreview({
                      documentId: s.dosya_adi || s.kod,
                      dosyaId: activeDosyaId,
                      dosyaNo: activeDosya?.dosya_no || null,
                      documentTitle: s.ad || s.dosya_adi,
                    });
                  } else {
                    void handleOpenPreviewForSablon(
                      s,
                      s.ad || s.dosya_adi || "Belge",
                    );
                  }
                }}
                onQuickPrintSablon={async (s) => {
                  await quickPrint(s);
                  setJobHistory(printerPreferenceService.getJobHistory());
                }}
                onToggleManualPrinted={handleToggleManualPrinted}
              />
            )
            : (
              <div className="h-[72vh] min-h-[520px] rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-white dark:bg-slate-900">
                <DosyaEvrakAkisiScreen
                  embedded
                  initialDosyaId={activeDosyaId ?? undefined}
                />
              </div>
            )}
        </div>
      )}

      {activeTab === "profiller" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setPaketlerView("duzenle")}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-all ${
                  paketlerView === "duzenle"
                    ? "bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-xs"
                    : "text-slate-600 dark:text-slate-400"
                }`}
              >
                Kurumsal Çıktı Profilleri
              </button>
              <button
                type="button"
                onClick={() => setPaketlerView("profiller")}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-all ${
                  paketlerView === "profiller"
                    ? "bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-xs"
                    : "text-slate-600 dark:text-slate-400"
                }`}
              >
                Paket Özeti
              </button>
              <button
                type="button"
                onClick={() => setPaketlerView("taslaklar")}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-all ${
                  paketlerView === "taslaklar"
                    ? "bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-xs"
                    : "text-slate-600 dark:text-slate-400"
                }`}
              >
                Çıktı Paketleri &amp; Hızlı Erişim
              </button>
            </div>
          </div>

          {paketlerView === "duzenle"
            ? (
              <CiktiProfilleriTab
                outputConfig={outputConfig}
                sablons={sablons}
                onSaveConfig={async (next) => {
                  await outputProfileService.save(next);
                  setOutputConfig(next);
                }}
              />
            )
            : paketlerView === "profiller"
            ? (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {packages.map((pkg) => {
                  const includedEntries = Object.entries(pkg.items || {})
                    .filter(
                      ([, cfg]) => cfg?.included,
                    );
                  return (
                    <div
                      key={pkg.id}
                      className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-2.5">
                        <div>
                          <div className="text-sm font-extrabold text-slate-800 dark:text-slate-100">
                            {pkg.name}
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            {pkg.description ||
                              `${includedEntries.length} belge dahil`}
                          </div>
                        </div>
                        <span className="px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 text-[10px] font-bold shrink-0">
                          {includedEntries.length} belge
                        </span>
                      </div>

                      {includedEntries.length === 0
                        ? (
                          <p className="text-xs text-slate-400 italic">
                            Bu pakette seçili belge yok.
                          </p>
                        )
                        : (
                          <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                            {includedEntries.map(([code, cfg]) => {
                              const profile = outputProfileService
                                .resolveProfileForTemplate(
                                  code,
                                  null,
                                  outputConfig,
                                );
                              const sablonMatch = sablons.find(
                                (s) =>
                                  String(s.dosya_adi || "").replace(
                                    /\.html$/,
                                    "",
                                  ) === code,
                              );
                              return (
                                <div
                                  key={code}
                                  className="flex items-center justify-between gap-2 text-xs py-1.5 border-b border-slate-100 dark:border-slate-800 last:border-0"
                                >
                                  <span className="font-semibold text-slate-700 dark:text-slate-200 truncate">
                                    {sablonMatch?.ad || code}
                                  </span>
                                  <div className="flex items-center gap-1.5 shrink-0">
                                    <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px] font-bold text-slate-600 dark:text-slate-300">
                                      {profile.name}
                                    </span>
                                    <span className="text-[10px] font-mono text-slate-400">
                                      {cfg.printCopies || 1}×
                                    </span>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                    </div>
                  );
                })}
              </div>
            )
            : <TaslakYoneticisi />}
        </div>
      )}

      {activeTab === "dagitim" && (
        <DagitmaMerkeziTab
          activeDosyaId={activeDosyaId}
          activeDosya={activeDosya}
          sablons={sablons}
          invitedFirms={invitedFirms}
          distributions={distributions}
          onDistributionsChange={setDistributions}
        />
      )}

      {activeTab === "faturalar" && (
        <GelenFaturalarTab
          activeDosya={activeDosya}
          faturalar={faturalar}
          invitedFirms={invitedFirms}
          attachments={attachments}
          onRefresh={() => void loadData()}
        />
      )}

      {activeTab === "yazdirma" && (
        <YazdirmaMerkeziTab
          activeDosyaId={activeDosyaId}
          sablons={sablons}
          packages={packages}
          invitedFirmsCount={invitedFirms.length}
          renderSablonHtml={(s) =>
            String(s?.icerik || `<h1>${s?.ad || "Belge"}</h1>`)}
          onPreviewSablon={(s) => {
            if (activeDosyaId) {
              openGlobalPreview({
                documentId: s.dosya_adi || s.kod,
                dosyaId: activeDosyaId,
                dosyaNo: activeDosya?.dosya_no || null,
                documentTitle: s.ad || s.dosya_adi,
              });
            }
          }}
          onJobHistoryChange={setJobHistory}
        />
      )}

      {activeTab === "gecmis" && (
        <GecmisTab
          activeDosyaId={activeDosyaId}
          jobHistory={jobHistory}
          distributions={distributions}
        />
      )}
    </div>
  );
}
