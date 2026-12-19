import React, { useCallback, useEffect, useState } from "react";
import {
  Files,
  History,
  Layers,
  LayoutDashboard,
  Printer,
  Receipt,
  Send,
  SlidersHorizontal,
} from "lucide-react";
import { useWorkspaceStore } from "../../store/workspaceStore";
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
import { GenelBakisTab } from "./tabs/GenelBakisTab";
import { MerkeziBelgelerTab } from "./tabs/MerkeziBelgelerTab";
import { DagitmaMerkeziTab } from "./tabs/DagitmaMerkeziTab";
import { GelenFaturalarTab } from "./tabs/GelenFaturalarTab";
import { CiktiProfilleriTab } from "./tabs/CiktiProfilleriTab";
import { YazdirmaMerkeziTab } from "./tabs/YazdirmaMerkeziTab";
import { GecmisTab } from "./tabs/GecmisTab";

type DenetimTabId =
  | "genel"
  | "belgeler"
  | "taslaklar"
  | "dagitim"
  | "faturalar"
  | "profiller"
  | "yazdirma"
  | "gecmis";

export default function DenetimMasasiScreen(): React.JSX.Element {
  const { activeDosyaId } = useWorkspaceStore();
  const { sablons, handleOpenPreviewForSablon, quickPrint } =
    useDosyaAsamasiSablons();
  const openGlobalPreview = useGlobalDocumentPreviewStore((s) =>
    s.openDocument
  );
  const queueItems = usePrintQueueStore((s) => s.items);

  const [activeTab, setActiveTab] = useState<DenetimTabId>("genel");
  const [activeDosya, setActiveDosya] = useState<any | null>(null);
  const [snapshots, setSnapshots] = useState<any[]>([]);
  const [faturalar, setFaturalar] = useState<any[]>([]);
  const [attachments, setAttachments] = useState<any[]>([]);
  const [invitedFirms, setInvitedFirms] = useState<any[]>([]);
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
      const countsRes = await ipc.invoke(
        "db:query",
        `SELECT
           COUNT(*) as total,
           SUM(CASE WHEN durum_asama_id = 5 OR status = 'tamamlandi' THEN 1 ELSE 0 END) as completed
         FROM DATA_TeminDosyasi WHERE (is_deleted = 0 OR is_deleted IS NULL)`,
      );
      const total = Number(countsRes?.data?.[0]?.total || 0);
      const completed = Number(countsRes?.data?.[0]?.completed || 0);
      setDossierStats({
        activeDossiersCount: total,
        pendingDossiersCount: Math.max(0, total - completed),
        completedDossiersCount: completed,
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
            `SELECT tf.id, tf.firma_id, tf.unvan, COALESCE(NULLIF(tf.email, ''), f.email, '') AS email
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
    { id: "taslaklar", label: "3. Süreç Taslakları & Paketler", icon: Layers },
    { id: "dagitim", label: "4. Dağıtım Merkezi", icon: Send },
    { id: "faturalar", label: "5. Gelen Faturalar", icon: Receipt },
    { id: "profiller", label: "6. Çıktı Profilleri", icon: SlidersHorizontal },
    { id: "yazdirma", label: "7. Yazdırma Merkezi", icon: Printer },
    { id: "gecmis", label: "8. Geçmiş", icon: History },
  ];

  const readyDocsCount = snapshots.length;
  const missingDocsCount = Math.max(0, sablons.length - readyDocsCount);
  const queueArr = Object.values(queueItems || {});
  const printQueuePendingCount =
    queueArr.filter((q) => q.status === "ready_to_print").length +
    jobHistory.filter((j) => j.durum === "pending").length;
  const printQueueFailedCount =
    jobHistory.filter((j) => j.durum === "failed").length;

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

      {/* 8 Çalışma Alanı Sekmesi */}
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
          stats={{
            ...dossierStats,
            readyDocsCount,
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
          jobHistory={jobHistory}
          onSelectTab={(tab) => setActiveTab(tab as DenetimTabId)}
        />
      )}

      {activeTab === "belgeler" && (
        <MerkeziBelgelerTab
          activeDosya={activeDosya}
          sablons={sablons}
          snapshots={snapshots}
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
          onQuickPrintSablon={(s) => void quickPrint(s)}
        />
      )}

      {activeTab === "taslaklar" && <TaslakYoneticisi />}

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
          attachments={attachments}
          onRefresh={() => void loadData()}
        />
      )}

      {activeTab === "profiller" && (
        <CiktiProfilleriTab
          outputConfig={outputConfig}
          sablons={sablons}
          onSaveConfig={async (next) => {
            await outputProfileService.save(next);
            setOutputConfig(next);
          }}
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
        <GecmisTab jobHistory={jobHistory} distributions={distributions} />
      )}
    </div>
  );
}
