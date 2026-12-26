import React, { useCallback, useEffect, useState } from "react";
import {
  Files,
  History,
  LayoutDashboard,
  Printer,
  Receipt,
  Send,
  SlidersHorizontal,
} from "lucide-react";
import { useWorkspaceStore } from "../../store/workspaceStore";
import { useTabStore } from "../../store/tabStore";
import { useDosyaAsamasiSablons } from "../dosya/sub-screens/DosyaAsamalari/useDosyaAsamasiSablons";
import { useGlobalDocumentPreviewStore } from "../../store/globalDocumentPreviewStore";
import {
  type OutputProfileConfigState,
  outputProfileService,
} from "../../services/print/OutputProfileService";
import {
  documentPackageService,
  type DocumentPresetV2,
} from "../../services/print/DocumentPackageService";
import {
  printerPreferenceService,
  type PrintJobRecord,
} from "../../services/print/PrinterPreferenceService";
import {
  type DistributionRecord,
  distributionService,
} from "../../services/print/DistributionService";
import { usePrintQueueStore } from "../../store/printQueueStore";
import TaslakYoneticisi from "../system/taslak-yoneticisi/taslak-yoneticisi.screen";
import { DosyaEvrakAkisiScreen } from "../dosya/sub-screens/DosyaEvrakAkisi";
import { GenelBakisTab } from "./tabs/GenelBakisTab";
import { MerkeziBelgelerTab } from "./tabs/MerkeziBelgelerTab";
import { DagitmaMerkeziTab } from "./tabs/DagitmaMerkeziTab";
import { GelenFaturalarTab } from "./tabs/GelenFaturalarTab";
import { CiktiProfilleriTab } from "./tabs/CiktiProfilleriTab";
import { YazdirmaMerkeziTab } from "./tabs/YazdirmaMerkeziTab";
import { GecmisTab } from "./tabs/GecmisTab";
import type { DenetimRaporData } from "./components/DenetimRaporOzetSection";

type DenetimTabId =
  | "genel"
  | "belgeler"
  | "profiller"
  | "dagitim"
  | "faturalar"
  | "yazdirma"
  | "gecmis";

const VALID_DENETIM_TABS: readonly DenetimTabId[] = [
  "genel",
  "belgeler",
  "profiller",
  "dagitim",
  "faturalar",
  "yazdirma",
  "gecmis",
];

function readInitialDenetimTab(activeTabPath: string): DenetimTabId {
  const sources = [
    activeTabPath.split("?")[1] || "",
    typeof window !== "undefined" ? window.location.hash.split("?")[1] || "" : "",
    typeof window !== "undefined" ? window.location.search.replace(/^\?/, "") : "",
  ];
  for (const query of sources) {
    if (!query) continue;
    const raw = new URLSearchParams(query).get("tab");
    if (raw && (VALID_DENETIM_TABS as readonly string[]).includes(raw)) {
      return raw as DenetimTabId;
    }
  }
  return "genel";
}

export default function DenetimMasasiScreen(): React.JSX.Element {
  const { activeDosyaId, setActiveDosyaId } = useWorkspaceStore();
  const activeTabPath = useTabStore((s) => s.activeTabPath);
  const { sablons, handleOpenPreviewForSablon, quickPrint } =
    useDosyaAsamasiSablons();
  const openGlobalPreview = useGlobalDocumentPreviewStore((s) =>
    s.openDocument
  );
  const queueItems = usePrintQueueStore((s) => s.items);

  const [activeTab, setActiveTab] = useState<DenetimTabId>(() =>
    readInitialDenetimTab(activeTabPath)
  );

  useEffect(() => {
    const requested = readInitialDenetimTab(activeTabPath);
    if (requested !== "genel") {
      setActiveTab(requested);
    }
  }, [activeTabPath]);
  const [belgelerView, setBelgelerView] = useState<"tablo" | "akis">("tablo");
  const [paketlerView, setPaketlerView] = useState<
    "duzenle" | "profiller" | "taslaklar"
  >("duzenle");
  const [activeDosya, setActiveDosya] = useState<any | null>(null);
  const [allDossiers, setAllDossiers] = useState<any[]>([]);
  const [snapshots, setSnapshots] = useState<any[]>([]);
  const [faturalar, setFaturalar] = useState<any[]>([]);
  const [attachments, setAttachments] = useState<any[]>([]);
  const [invitedFirms, setInvitedFirms] = useState<any[]>([]);
  const [auditReport, setAuditReport] = useState<DenetimRaporData>({
    recurringBidders: [],
    typeBreakdown: [],
    lowCompetitionDossiers: [],
    totalMissingYasaklilikCount: 0,
    totalZeroSnapshotDossiers: 0,
  });
  const [dossierStats, setDossierStats] = useState({
    activeDossiersCount: 0,
    pendingDossiersCount: 0,
    completedDossiersCount: 0,
  });
  const [outputConfig, setOutputConfig] = useState<OutputProfileConfigState>({
    profiles: [],
    templateDefaults: {},
  });
  const [packages, setPackages] = useState<DocumentPresetV2[]>(() =>
    documentPackageService.loadPackages()
  );
  const [distributions, setDistributions] = useState<DistributionRecord[]>(() =>
    distributionService.list(activeDosyaId)
  );
  const [jobHistory, setJobHistory] = useState<PrintJobRecord[]>(() =>
    printerPreferenceService.getJobHistory()
  );

  const loadData = useCallback(async () => {
    const ipc = (window as any).electron?.ipcRenderer;
    const loadedOut = await outputProfileService.load();
    setOutputConfig(loadedOut);
    setPackages(documentPackageService.loadPackages());
    setDistributions(distributionService.list(activeDosyaId));
    setJobHistory(printerPreferenceService.getJobHistory());

    if (!ipc) return;

    try {
      const [countsRes, allDossiersRes, biddersRes, typeRes, competitionRes] =
        await Promise.all([
          ipc.invoke(
            "db:query",
            `SELECT
             COUNT(*) as total,
             SUM(CASE WHEN durum_asama_id = 5 OR status = 'tamamlandi' THEN 1 ELSE 0 END) as completed
           FROM DATA_TeminDosyasi WHERE (is_deleted = 0 OR is_deleted IS NULL)`,
          ),
          ipc.invoke(
            "db:query",
            `SELECT
             d.id,
             d.temin_no,
             d.konu,
             d.tur,
             d.durum_asama_id,
             d.status,
             d.updated_at,
             COUNT(s.id) AS ready_count
           FROM DATA_TeminDosyasi d
           LEFT JOIN DATA_TeminBelgeSnapshot s
             ON s.dosya_id = d.id AND (s.is_deleted = 0 OR s.is_deleted IS NULL)
           WHERE (d.is_deleted = 0 OR d.is_deleted IS NULL)
           GROUP BY d.id
           ORDER BY d.updated_at DESC, d.id DESC`,
          ),
          ipc
            .invoke(
              "db:query",
              `SELECT
               tf.firma_id,
               COALESCE(NULLIF(MAX(f.unvan), ''), NULLIF(MAX(tf.unvan), ''), 'İsimsiz Firma') AS unvan,
               COALESCE(NULLIF(MAX(f.vergi_no), ''), '') AS vergi_no,
               COUNT(DISTINCT tf.temin_dosya_id) AS dosya_sayisi,
               SUM(CASE WHEN tf.teklif_durumu IN ('Teklif Verdi', 'Kazandı', 'Elendi') THEN 1 ELSE 0 END) AS teklif_sayisi,
               SUM(CASE WHEN tf.teklif_durumu = 'Kazandı' THEN 1 ELSE 0 END) AS kazanma_sayisi,
               SUM(CASE WHEN COALESCE(tf.yasaklilik_durumu, 'Sorgulanmadı') = 'Sorgulanmadı' THEN 1 ELSE 0 END) AS yasaklilik_eksik_sayisi,
               ROUND(SUM(CASE WHEN tf.teklif_durumu = 'Kazandı' THEN COALESCE(tf.teklif_toplami_kurus, 0) ELSE 0 END) / 100.0, 2) AS toplam_kazanilan_tutar
             FROM DATA_TeminFirma tf
             INNER JOIN DATA_TeminDosyasi d
               ON d.id = tf.temin_dosya_id AND (d.is_deleted = 0 OR d.is_deleted IS NULL)
             LEFT JOIN TANIM_Firma f ON tf.firma_id = f.id
             WHERE COALESCE(tf.aktif_mi, 1) = 1 AND (tf.is_deleted = 0 OR tf.is_deleted IS NULL)
             GROUP BY COALESCE(tf.firma_id, LOWER(TRIM(tf.unvan)))
             ORDER BY dosya_sayisi DESC, kazanma_sayisi DESC, toplam_kazanilan_tutar DESC`,
            )
            .catch(() => ({ success: false, data: [] })),
          ipc
            .invoke(
              "db:query",
              `SELECT
               COALESCE(NULLIF(LOWER(TRIM(d.tur)), ''), 'mal') AS tur,
               COUNT(DISTINCT d.id) AS dosya_sayisi,
               ROUND(SUM(COALESCE(w.kazanan_kurus, 0)) / 100.0, 2) AS toplam_tutar
             FROM DATA_TeminDosyasi d
             LEFT JOIN (
               SELECT temin_dosya_id, SUM(COALESCE(teklif_toplami_kurus, 0)) AS kazanan_kurus
               FROM DATA_TeminFirma
               WHERE teklif_durumu = 'Kazandı' AND COALESCE(aktif_mi, 1) = 1
                 AND (is_deleted = 0 OR is_deleted IS NULL)
               GROUP BY temin_dosya_id
             ) w ON w.temin_dosya_id = d.id
             WHERE (d.is_deleted = 0 OR d.is_deleted IS NULL)
             GROUP BY COALESCE(NULLIF(LOWER(TRIM(d.tur)), ''), 'mal')
             ORDER BY dosya_sayisi DESC`,
            )
            .catch(() => ({ success: false, data: [] })),
          ipc
            .invoke(
              "db:query",
              `SELECT
               d.id,
               d.temin_no,
               d.konu,
               d.status,
               d.durum_asama_id,
               COUNT(DISTINCT tf.id) AS istekli_sayisi,
               SUM(CASE WHEN tf.teklif_durumu IN ('Teklif Verdi', 'Kazandı', 'Elendi') THEN 1 ELSE 0 END) AS teklif_veren_sayisi
             FROM DATA_TeminDosyasi d
             LEFT JOIN DATA_TeminFirma tf
               ON tf.temin_dosya_id = d.id
               AND COALESCE(tf.aktif_mi, 1) = 1
               AND (tf.is_deleted = 0 OR tf.is_deleted IS NULL)
             WHERE (d.is_deleted = 0 OR d.is_deleted IS NULL)
             GROUP BY d.id
             HAVING istekli_sayisi < 3
             ORDER BY istekli_sayisi ASC, d.updated_at DESC`,
            )
            .catch(() => ({ success: false, data: [] })),
        ]);
      const total = Number(countsRes?.data?.[0]?.total || 0);
      const completed = Number(countsRes?.data?.[0]?.completed || 0);
      setDossierStats({
        activeDossiersCount: total,
        pendingDossiersCount: Math.max(0, total - completed),
        completedDossiersCount: completed,
      });
      const loadedDossiers =
        allDossiersRes?.success && Array.isArray(allDossiersRes.data)
          ? allDossiersRes.data
          : [];
      setAllDossiers(loadedDossiers);
      const recurringBidders =
        biddersRes?.success && Array.isArray(biddersRes.data)
          ? biddersRes.data.map((r: any) => ({
              firma_id: r.firma_id ?? null,
              unvan: String(r.unvan || "İsimsiz Firma"),
              vergi_no: String(r.vergi_no || ""),
              dosya_sayisi: Number(r.dosya_sayisi || 0),
              teklif_sayisi: Number(r.teklif_sayisi || 0),
              kazanma_sayisi: Number(r.kazanma_sayisi || 0),
              yasaklilik_eksik_sayisi: Number(r.yasaklilik_eksik_sayisi || 0),
              toplam_kazanilan_tutar: Number(r.toplam_kazanilan_tutar || 0),
            }))
          : [];
      const typeBreakdown =
        typeRes?.success && Array.isArray(typeRes.data)
          ? typeRes.data.map((r: any) => ({
              tur: String(r.tur || "mal"),
              dosya_sayisi: Number(r.dosya_sayisi || 0),
              toplam_tutar: Number(r.toplam_tutar || 0),
            }))
          : [];
      const lowCompetitionDossiers =
        competitionRes?.success && Array.isArray(competitionRes.data)
          ? competitionRes.data.map((r: any) => ({
              id: Number(r.id),
              temin_no: r.temin_no,
              konu: r.konu,
              status: r.status,
              durum_asama_id: r.durum_asama_id,
              istekli_sayisi: Number(r.istekli_sayisi || 0),
              teklif_veren_sayisi: Number(r.teklif_veren_sayisi || 0),
            }))
          : [];
      const totalMissingYasaklilikCount = recurringBidders.reduce(
        (sum, b) => sum + b.yasaklilik_eksik_sayisi,
        0,
      );
      const totalZeroSnapshotDossiers = loadedDossiers.filter(
        (d: any) => Number(d.ready_count || 0) === 0,
      ).length;
      setAuditReport({
        recurringBidders,
        typeBreakdown,
        lowCompetitionDossiers,
        totalMissingYasaklilikCount,
        totalZeroSnapshotDossiers,
      });

      if (activeDosyaId) {
        const [dRes, snapRes, fatRes, attRes, firmRes] = await Promise.all([
          ipc.invoke(
            "db:query",
            "SELECT * FROM DATA_TeminDosyasi WHERE id = ?",
            [activeDosyaId],
          ),
          ipc.invoke(
            "db:query",
            "SELECT id, sablon_kodu, updated_at FROM DATA_TeminBelgeSnapshot WHERE dosya_id = ? AND (is_deleted = 0 OR is_deleted IS NULL)",
            [activeDosyaId],
          ),
          ipc.invoke("fatura:list", { temin_dosya_id: activeDosyaId }),
          ipc.invoke(
            "db:query",
            "SELECT id, belge_adi AS dosya_adi, dosya_yolu, sablon_id, created_at FROM DATA_TeminBelge WHERE temin_dosya_id = ? ORDER BY id DESC",
            [activeDosyaId],
          ),
          ipc.invoke(
            "db:query",
            `SELECT tf.id, tf.firma_id, tf.unvan, tf.teklif_durumu, tf.teklif_toplami_kurus,
                    COALESCE(NULLIF(tf.ilgili_kisi, ''), NULLIF(f.ilgili_adi, ''), NULLIF(f.imza_yetkilisi, ''), '') AS ilgili_kisi,
                    COALESCE(NULLIF(tf.email, ''), f.email, '') AS email,
                    COALESCE(f.vergi_no, '') AS vergi_no
             FROM DATA_TeminFirma tf
             LEFT JOIN TANIM_Firma f ON tf.firma_id = f.id
             WHERE tf.temin_dosya_id = ?`,
            [activeDosyaId],
          ),
        ]);
        setActiveDosya(dRes?.data?.[0] || null);
        setSnapshots(
          snapRes?.success && Array.isArray(snapRes.data) ? snapRes.data : [],
        );
        setFaturalar(
          fatRes?.success && Array.isArray(fatRes.data) ? fatRes.data : [],
        );
        console.info("[DenetimMasasi] fatura:list yüklendi", {
          activeDosyaId,
          success: fatRes?.success,
          count: Array.isArray(fatRes?.data) ? fatRes.data.length : -1,
          error: fatRes?.error,
          invitedFirmsCount: Array.isArray(firmRes?.data) ? firmRes.data.length : -1,
        });
        setAttachments(
          attRes?.success && Array.isArray(attRes.data) ? attRes.data : [],
        );
        setInvitedFirms(
          firmRes?.success && Array.isArray(firmRes.data) ? firmRes.data : [],
        );
      } else {
        setActiveDosya(null);
        setSnapshots([]);
        const fatRes = await ipc.invoke("fatura:list");
        setFaturalar(
          fatRes?.success && Array.isArray(fatRes.data) ? fatRes.data : [],
        );
        console.info("[DenetimMasasi] fatura:list (tüm dosyalar) yüklendi", {
          activeDosyaId: null,
          success: fatRes?.success,
          count: Array.isArray(fatRes?.data) ? fatRes.data.length : -1,
          error: fatRes?.error,
        });
        setAttachments([]);
        setInvitedFirms([]);
      }
    } catch (err) {
      console.warn("DenetimMasasi veri yükleme hatası:", err);
    }
  }, [activeDosyaId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const tabs: Array<
    { id: DenetimTabId; label: string; icon: React.ElementType }
  > = [
    { id: "genel", label: "1. Genel Bakış", icon: LayoutDashboard },
    { id: "belgeler", label: "2. Merkezi Belgeler", icon: Files },
    { id: "profiller", label: "3. Çıktı Profilleri", icon: SlidersHorizontal },
    { id: "dagitim", label: "4. Dağıtım Merkezi", icon: Send },
    { id: "faturalar", label: "5. Gelen Faturalar", icon: Receipt },
    { id: "yazdirma", label: "6. Yazdırma Merkezi", icon: Printer },
    { id: "gecmis", label: "7. Geçmiş", icon: History },
  ];

  const readyDocsCount = snapshots.length;
  const missingDocsCount = Math.max(0, sablons.length - readyDocsCount);
  const activeQueueItems = activeDosyaId
    ? queueItems.filter((q) => q.dosyaId === activeDosyaId)
    : queueItems;
  const printedDocsCount = activeQueueItems.filter((q) =>
    q.status === "printed"
  ).length;
  const activeJobHistory = activeDosyaId
    ? jobHistory.filter((j) => j.dosyaId === activeDosyaId)
    : jobHistory;
  const printQueuePendingCount =
    activeQueueItems.filter((q) => q.status === "ready_to_print").length +
    activeJobHistory.filter((j) => j.durum === "pending").length;
  const printQueueFailedCount =
    activeJobHistory.filter((j) => j.durum === "failed").length;

  const handleToggleManualPrinted = useCallback(
    (sablon: any) => {
      if (!activeDosyaId) return;
      const code = String(sablon?.dosya_adi || sablon?.kod || "").replace(
        /\.html$/,
        "",
      );
      if (!code) return;
      const store = usePrintQueueStore.getState();
      const isPrinted = store.getDocumentStatus(activeDosyaId, code) ===
        "printed";
      if (isPrinted) {
        store.removeFromQueue(activeDosyaId, code);
      } else {
        store.markAsPrinted(activeDosyaId, code);
      }
    },
    [activeDosyaId],
  );

  const handleToggleDossierCompleted = useCallback(
    async (dosya: any) => {
      const ipc = (window as any).electron?.ipcRenderer;
      if (!ipc || !dosya?.id) return;
      const stage = Number(dosya.durum_asama_id || 1);
      const isDone = stage >= 5 || dosya.status === "tamamlandi";
      if (isDone) {
        await ipc.invoke(
          "db:run",
          "UPDATE DATA_TeminDosyasi SET durum_asama_id = 4, status = 'devam_ediyor', updated_at = ? WHERE id = ?",
          [new Date().toISOString(), dosya.id],
        );
      } else {
        await ipc.invoke(
          "db:run",
          "UPDATE DATA_TeminDosyasi SET durum_asama_id = 5, status = 'tamamlandi', updated_at = ? WHERE id = ?",
          [new Date().toISOString(), dosya.id],
        );
      }
      await loadData();
    },
    [loadData],
  );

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

      {/* 7 Çalışma Alanı Sekmesi */}
      <div className="flex flex-wrap gap-1.5 p-1.5 rounded-2xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
        {tabs.map((t) => {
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
            )
              .length,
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

          {belgelerView === "tablo" ? (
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
          ) : (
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

          {paketlerView === "duzenle" ? (
            <CiktiProfilleriTab
              outputConfig={outputConfig}
              sablons={sablons}
              onSaveConfig={async (next) => {
                await outputProfileService.save(next);
                setOutputConfig(next);
              }}
            />
          ) : paketlerView === "profiller" ? (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {packages.map((pkg) => {
                const includedEntries = Object.entries(pkg.items || {}).filter(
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
                          {pkg.description || `${includedEntries.length} belge dahil`}
                        </div>
                      </div>
                      <span className="px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 text-[10px] font-bold shrink-0">
                        {includedEntries.length} belge
                      </span>
                    </div>

                    {includedEntries.length === 0 ? (
                      <p className="text-xs text-slate-400 italic">
                        Bu pakette seçili belge yok.
                      </p>
                    ) : (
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
                              String(s.dosya_adi || "").replace(/\.html$/, "") ===
                                code,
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
          ) : (
            <TaslakYoneticisi />
          )}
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
