import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "@tanstack/react-router";

import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  ChevronRight,
  Coins,
  FilePlus2,
  FileText,
  FolderOpen,
  History,
  Info,
  Layers,
  Package,
  Pencil,
  Printer,
  Send,
  ShieldCheck,
  X,
  Zap,
} from "lucide-react";
import { useWorkspaceStore } from "../../../store/workspaceStore";
import { useTabStore } from "../../../store/tabStore";
import { useGlobalDocumentPreviewStore } from "../../../store/globalDocumentPreviewStore";
import { APP_ROUTES } from "../../../constants/routeConstants";
import { formatTRY } from "@renderer/utils/formatters";
import { hasAnyDocumentSnapshot } from "@temin360/direct-procurement-core";
import {
  type DosyaDetayTabId,
  getDosyaDetayMenu,
} from "./dosyaDetay.menu.config";
import { DosyaNotlariWidget } from "../../notlar/components/DosyaNotlariWidget";

interface DossierRow {
  tur?: string;
  temin_no?: string;
  konu?: string;
  status?: string;
  butce_yili?: number;
  yaklasik_maliyet?: number;
  hesaplama_esasi?: string;
  birim_id?: number | null;
  birim_adi?: string | null;
  kayit_kaynagi?: string | null;
  onay_personel_id?: number | null;
  kalem_sayisi?: number;
  ihtiyac_sayisi?: number;
}

const TAB_ICONS: Record<DosyaDetayTabId, React.ElementType> = {
  ozet: FileText,
  belgeler: FolderOpen,
  malzeme: Package,
  yazdirma: Printer,
  gecmis: History,
};

/**
 * Dosya Detayı & Denetim Merkezi — mockup (docs/design/dosya-detay-birlesik-mockup.html)
 * birebir uygulaması. Klasik takip ekranı (takip.screen.tsx) SİLİNMEZ; "Eski" anahtarıyla
 * klasik görünüme dönülür.
 */
export default function KlasikDosyaDetayScreen({
  onClose,
  onBackToNew,
}: {
  onClose?: () => void;
  onBackToNew?: () => void;
}): React.JSX.Element {
  const activeDosyaId = useWorkspaceStore((s) => s.activeDosyaId);
  const activeTeminNo = useWorkspaceStore((s) => s.activeTeminNo);
  const activeDosyaYili = useWorkspaceStore((s) => s.activeDosyaYili);
  const activeYaklasikMaliyet = useWorkspaceStore((s) =>
    s.activeYaklasikMaliyet
  );
  const { addTab } = useTabStore();
  const openDocument = useGlobalDocumentPreviewStore((s) => s.openDocument);
  const navigate = useNavigate();

  const [dosya, setDosya] = useState<DossierRow | null>(null);
  const [snapshots, setSnapshots] = useState<string[]>([]);
  const [activeTab, setActiveTab] = useState<DosyaDetayTabId>("belgeler");

  useEffect(() => {
    if (!activeDosyaId) return;
    let cancelled = false;
    Promise.all([
      window.electron.ipcRenderer.invoke(
        "db:query",
        `SELECT d.tur, d.temin_no, d.konu, d.status, d.butce_yili, d.yaklasik_maliyet,
                d.hesaplama_esasi, d.birim_id, d.kayit_kaynagi, d.onay_personel_id,
                b.ad AS birim_adi,
                (SELECT COUNT(*) FROM DATA_TeminKalem k
                  WHERE COALESCE(k.temin_dosya_id, k.dosya_id) = d.id
                    AND COALESCE(k.is_deleted, 0) = 0) AS kalem_sayisi,
                (SELECT COUNT(*) FROM DATA_IhtiyacRaporuKalem ik
                  JOIN DATA_IhtiyacRaporu ir ON ir.id = ik.rapor_id
                  WHERE ir.temin_dosya_id = d.id) AS ihtiyac_sayisi
         FROM DATA_TeminDosyasi d
         LEFT JOIN TANIM_Birim b ON b.id = d.birim_id
         WHERE d.id = ?`,
        [activeDosyaId],
      ),
      window.electron.ipcRenderer.invoke(
        "db:query",
        "SELECT sablon_kodu FROM DATA_TeminBelgeSnapshot WHERE dosya_id = ? AND (is_deleted = 0 OR is_deleted IS NULL)",
        [activeDosyaId],
      ),
    ])
      .then(([dRes, sRes]: any[]) => {
        if (cancelled) return;
        setDosya((dRes?.data?.[0] as DossierRow) || null);
        setSnapshots(
          Array.isArray(sRes?.data)
            ? sRes.data.map((r: any) => String(r.sablon_kodu || "")).filter(
              Boolean,
            )
            : [],
        );
      })
      .catch(() => {
        /* ekran yine açılır; belgeler "eksik" görünür */
      });
    return () => {
      cancelled = true;
    };
  }, [activeDosyaId]);

  const menu = useMemo(() => getDosyaDetayMenu(dosya?.tur), [dosya?.tur]);

  const documents = useMemo(() => {
    const seen = new Set<string>();
    const list: Array<{ code: string; stageLabel: string; stageId: number }> =
      [];
    for (const stage of menu.stages) {
      for (const code of stage.requiredDocuments) {
        if (seen.has(code)) continue;
        seen.add(code);
        list.push({ code, stageLabel: stage.label, stageId: stage.id });
      }
    }
    return list;
  }, [menu.stages]);

  const readyDocs = useMemo(
    () => documents.filter((d) => hasAnyDocumentSnapshot(snapshots, [d.code])),
    [documents, snapshots],
  );
  const missingDocs = useMemo(
    () => documents.filter((d) => !hasAnyDocumentSnapshot(snapshots, [d.code])),
    [documents, snapshots],
  );

  const go = (path: string): void => {
    addTab(path);
    navigate({ to: path as any });
  };

  // Eski ↔ Yeni anahtarı: ilgili sekmeye geçer (ayrı sayfa değil)

  if (!activeDosyaId) {
    return (
      <div className="p-8 text-sm text-slate-500 dark:text-slate-400">
        Aktif bir dosya seçili değil. Önce bir doğrudan temin dosyası açın.
      </div>
    );
  }

  const teminLabel = dosya?.temin_no ||
    activeTeminNo ||
    (activeDosyaYili ? `${activeDosyaYili}` : `#${activeDosyaId}`);
  const maliyet = Number(dosya?.yaklasik_maliyet ?? activeYaklasikMaliyet ?? 0);

  const statusLabel = dosya?.status === "tamamlandi"
    ? "Tamamlandı"
    : dosya?.status === "iptal"
    ? "İptal Edildi"
    : "Devam Ediyor";
  const statusClass = dosya?.status === "tamamlandi"
    ? "border-emerald-500/20 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300"
    : dosya?.status === "iptal"
    ? "border-rose-500/20 bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300"
    : "border-amber-500/20 bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300";
  const statusDot = dosya?.status === "tamamlandi"
    ? "bg-emerald-500"
    : dosya?.status === "iptal"
    ? "bg-rose-500"
    : "bg-amber-500 animate-pulse";

  const isLowestBasis = String(dosya?.hesaplama_esasi || "")
    .toLocaleLowerCase("tr-TR")
    .includes("düşük");
  const isMigrated = ["eski_sistem", "ice_aktarim"].includes(
    String(dosya?.kayit_kaynagi || ""),
  );
  const kalemSayisi = Number(dosya?.kalem_sayisi ?? 0);
  const ihtiyacSayisi = Number(dosya?.ihtiyac_sayisi ?? 0);

  // Belge durumları: Hazır / Eksik(ön koşul var) / Bekliyor(aşama kapalı)
  const waitingDocs = documents.filter(
    (d) => !hasAnyDocumentSnapshot(snapshots, [d.code]) && d.stageId > 1,
  );
  const missingActiveDocs = missingDocs.filter((d) => d.stageId === 1);

  const openDoc = (code: string, stageId: number): void => {
    // Doğru mekanizma: GlobalDocumentPreviewStore.openDocument — sekmeyi açar,
    // BelgeOnizleme.screen doc parametresinden şablonu yükler.
    openDocument({
      documentId: code,
      dosyaId: activeDosyaId,
      dosyaNo: teminLabel,
      documentTitle: code.replace(/-/g, " "),
      stage: stageId,
      source: { kind: "dosya", dosyaId: activeDosyaId },
    });
  };

  return (
    <div className="mx-auto flex w-full max-w-[1320px] flex-col gap-3 p-4 sm:p-5">
      {/* ÜST ÇUBUK — mockup breadcrumb + aktif dosya rozeti */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
          <span>Satın Alma Masası</span>
          <span>/</span>
          <span>Doğrudan Temin (4734)</span>
          <span>/</span>
          <span className="font-bold text-blue-600 dark:text-blue-400">
            {teminLabel}
          </span>
          <span>/</span>
          <span>Dosya Detayı &amp; Denetim Merkezi</span>
        </div>
        <span className="rounded-full border border-blue-500/20 bg-blue-50 px-3 py-1.5 text-[10px] font-bold text-blue-700 dark:bg-blue-950/40 dark:text-blue-300">
          ● AKTİF DOSYA: {teminLabel} ·{" "}
          {formatTRY(maliyet, { maximumFractionDigits: 0 })}
        </span>
      </div>

      {/* DOSYA BAŞLIĞI + SÜREÇ — mockup hero */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:p-5">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
          <div className="flex min-w-0 items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white shadow-md shadow-blue-500/20">
              <FileText className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="rounded-full border border-blue-500/20 bg-blue-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-blue-700 dark:bg-blue-950/40 dark:text-blue-300">
                  {teminLabel}
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ${statusClass}`}
                >
                  <span className={`h-1.5 w-1.5 rounded-full ${statusDot}`} />
                  {statusLabel}
                </span>
                {isMigrated && (
                  <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[10px] font-bold text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400">
                    Olduğu Gibi Aktarıldı
                  </span>
                )}
              </div>
              <h1 className="mt-2 text-lg font-extrabold leading-snug tracking-tight text-slate-850 dark:text-slate-100">
                {dosya?.konu || "Dosya Detayı & Denetim Merkezi"}
              </h1>
              <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                <span className="font-semibold text-slate-600 dark:text-slate-300">
                  {menu.alimTuruLabel}
                </span>
                <span>·</span>
                <span>
                  {dosya?.birim_adi || (dosya?.birim_id
                    ? `Birim #${dosya.birim_id}`
                    : "Birim atanmamış")}
                </span>
                <span>·</span>
                <span>{kalemSayisi} kalem</span>
                <span>·</span>
                <span>{ihtiyacSayisi} ihtiyaç</span>
              </div>
            </div>
          </div>

          <div className="flex flex-col items-stretch gap-2.5 xl:items-end">
            <div className="rounded-2xl border border-amber-200/70 bg-amber-50/60 px-4 py-2.5 text-right dark:border-amber-900/50 dark:bg-amber-950/20">
              <div className="flex items-center justify-end gap-1.5">
                <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
                  Yaklaşık Maliyet ·{" "}
                  {isLowestBasis ? "En Düşük Esası" : "Ortalama Esası"}
                </span>
              </div>
              <span className="font-mono text-xl font-extrabold text-slate-850 dark:text-slate-100">
                {formatTRY(maliyet, { maximumFractionDigits: 2 })}
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2">
              {/* Eski ↔ Yeni anahtarı */}
              <div className="flex h-9 items-center rounded-xl border border-slate-200 bg-slate-100 p-0.5 dark:border-slate-700 dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    if (onBackToNew) {
                      onBackToNew();
                    } else {
                      addTab(APP_ROUTES.DOSYA_DETAY_MERKEZI);
                    }
                  }}
                  title="Yeni dosya merkezi ekranına dön"
                  className="flex h-8 items-center rounded-lg px-2.5 text-[10px] font-bold text-slate-500 transition-colors hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 cursor-pointer"
                >
                  Yeni
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setActiveTab("belgeler")}
                  className="flex h-8 items-center rounded-lg bg-white px-2.5 text-[10px] font-bold text-blue-600 shadow-2xs dark:bg-slate-900 dark:text-blue-400 cursor-pointer"
                >
                  Eski
                </button>
              </div>
              <button
                type="button"
                onClick={() => go(APP_ROUTES.BKMYBS_MALI_YONETIM)}
                className="flex h-9 items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 text-xs font-bold text-emerald-700 hover:bg-emerald-600 hover:text-white dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-300 cursor-pointer"
              >
                <Coins className="h-3.5 w-3.5" /> Mali Masaya Aktar
              </button>
              <button
                type="button"
                onClick={() => go(APP_ROUTES.TAKIP)}
                className="flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700 hover:bg-slate-800 hover:text-white dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
              >
                <Pencil className="h-3.5 w-3.5" /> Dosya Bilgileri
              </button>
              <button
                type="button"
                onClick={() => go(APP_ROUTES.HAZIRLIK_VE_IHTIYAC)}
                className="flex h-9 items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 text-xs font-bold text-indigo-700 hover:bg-indigo-600 hover:text-white dark:border-indigo-800/60 dark:bg-indigo-950/40 dark:text-indigo-300 cursor-pointer"
              >
                <FolderOpen className="h-3.5 w-3.5" /> Belgeler
              </button>
              <button
                type="button"
                onClick={() => go(APP_ROUTES.HAZIRLIK_VE_IHTIYAC)}
                className="flex h-9 items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-600 px-3 text-xs font-bold text-white hover:bg-blue-700 cursor-pointer"
              >
                <FilePlus2 className="h-3.5 w-3.5" /> Yeni Belge
              </button>
              {onClose && (
                <button
                  type="button"
                  onClick={onClose}
                  title="Kapat"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:border-slate-700 dark:hover:bg-rose-950/40 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* SÜREÇ ADIMLARI — mockup steps */}
        <div className="mt-4 flex items-center gap-1 overflow-x-auto border-t border-slate-100 pt-3 dark:border-slate-800">
          {menu.stages.map((stage, idx) => (
            <React.Fragment key={stage.id}>
              <span
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-bold ${
                  idx === 0
                    ? "bg-blue-600 text-white shadow-sm shadow-blue-500/20"
                    : "text-slate-500 dark:text-slate-400"
                }`}
              >
                <span
                  className={`flex h-4 w-4 items-center justify-center rounded-full text-[9px] ${
                    idx === 0 ? "bg-white/25" : "bg-slate-100 dark:bg-slate-800"
                  }`}
                >
                  {stage.id}
                </span>
                {stage.label}
              </span>
              {idx < menu.stages.length - 1 && (
                <span className="h-px min-w-3 flex-1 bg-slate-200 dark:bg-slate-700" />
              )}
            </React.Fragment>
          ))}
        </div>
      </section>

      {/* SEKMELER + İÇERİK */}
      <section className="rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex gap-1 overflow-x-auto border-b border-slate-200 px-3 dark:border-slate-800">
          {menu.tabs.map((tab) => {
            const Icon = TAB_ICONS[tab.id];
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex shrink-0 items-center gap-1.5 border-b-2 px-3 py-3 text-xs font-bold transition-colors cursor-pointer ${
                  isActive
                    ? "border-blue-600 text-blue-600 dark:text-blue-400"
                    : "border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {tab.label}
                {tab.id === "belgeler" && (
                  <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[9px] text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                    {documents.length}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="p-4 sm:p-5">
          {/* ── BELGELER & EVRAK AKIŞI: mockup iki sütun ── */}
          {activeTab === "belgeler" && (
            <div className="grid grid-cols-1 gap-3 xl:grid-cols-[minmax(0,1fr)_360px]">
              <div className="min-w-0">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <h3 className="text-[13px] font-bold text-slate-700 dark:text-slate-200">
                    Belgeler &amp; Evrak Akışı
                  </h3>
                  <span className="text-[10px] font-semibold text-slate-400">
                    Şablona tıkla → önizleme &amp; çıktı
                  </span>
                </div>
                <div className="min-w-0 overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                  <table className="w-full border-collapse text-xs">
                    <thead>
                      <tr className="text-left text-[10px] uppercase tracking-wider text-slate-400">
                        <th className="border-b border-slate-100 px-3 py-2 dark:border-slate-800">
                          Belge
                        </th>
                        <th className="border-b border-slate-100 px-2 py-2 dark:border-slate-800">
                          Aşama
                        </th>
                        <th className="border-b border-slate-100 px-2 py-2 dark:border-slate-800">
                          Durum
                        </th>
                        <th className="border-b border-slate-100 px-2 py-2 text-right dark:border-slate-800">
                          İşlem
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {documents.map((doc) => {
                        const ready = hasAnyDocumentSnapshot(snapshots, [
                          doc.code,
                        ]);
                        const waiting = !ready && doc.stageId > 1;
                        return (
                          <tr
                            key={doc.code}
                            className="hover:bg-slate-50 dark:hover:bg-slate-800/40"
                          >
                            <td className="border-b border-slate-50 px-3 py-2.5 font-bold text-slate-700 dark:border-slate-800/60 dark:text-slate-200">
                              {doc.code.replace(/-/g, " ")}
                            </td>
                            <td className="border-b border-slate-50 px-2 py-2.5 text-slate-500 dark:border-slate-800/60 dark:text-slate-400">
                              {doc.stageId} · {doc.stageLabel}
                            </td>
                            <td className="border-b border-slate-50 px-2 py-2.5 dark:border-slate-800/60">
                              <span
                                className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                  ready
                                    ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300"
                                    : waiting
                                    ? "bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300"
                                    : "bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300"
                                }`}
                              >
                                {ready
                                  ? "Hazır"
                                  : waiting
                                  ? "Aşama kapalı"
                                  : "Eksik: harcama yetkilisi"}
                              </span>
                            </td>
                            <td className="border-b border-slate-50 px-2 py-2.5 text-right dark:border-slate-800/60">
                              {ready
                                ? (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      openDoc(doc.code, doc.stageId)}
                                    className="rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-bold text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 cursor-pointer"
                                  >
                                    Aç
                                  </button>
                                )
                                : waiting
                                ? (
                                  <button
                                    type="button"
                                    disabled
                                    className="rounded-md border border-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-300 dark:border-slate-800 dark:text-slate-600"
                                  >
                                    Bekliyor
                                  </button>
                                )
                                : (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      go(APP_ROUTES.HAZIRLIK_VE_IHTIYAC)}
                                    className="rounded-md border border-blue-500 bg-blue-600 px-2 py-0.5 text-[10px] font-bold text-white hover:bg-blue-700 cursor-pointer"
                                  >
                                    Oluştur
                                  </button>
                                )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <p className="mt-3 text-[10px] leading-relaxed text-slate-500 dark:text-slate-400">
                  Bu ekranın amacı: süreci izlerken belgeyi aynı yerde üretmek.
                  Üretim sırasında eksik ön koşullar sağdaki panelde gösterilir;
                  ilgili satıra gidip tamamlarsın.
                </p>
              </div>

              <aside className="space-y-3">
                {/* Belge Durumu — mockup KPI: Hazır / Eksik / Bekliyor */}
                <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
                  <h4 className="mb-2 flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-200">
                    Belge Durumu
                    <span className="text-[10px] font-semibold text-slate-400">
                      {readyDocs.length}/{documents.length} üretim
                    </span>
                  </h4>
                  <div className="grid grid-cols-3 gap-2">
                    <div className="rounded-lg bg-emerald-50 p-2 text-center dark:bg-emerald-950/30">
                      <b className="block text-lg text-emerald-600 dark:text-emerald-400">
                        {readyDocs.length}
                      </b>
                      <span className="text-[9px] font-bold uppercase text-slate-400">
                        Hazır
                      </span>
                    </div>
                    <div className="rounded-lg bg-amber-50 p-2 text-center dark:bg-amber-950/30">
                      <b className="block text-lg text-amber-600 dark:text-amber-400">
                        {missingActiveDocs.length}
                      </b>
                      <span className="text-[9px] font-bold uppercase text-slate-400">
                        Eksik
                      </span>
                    </div>
                    <div className="rounded-lg bg-rose-50 p-2 text-center dark:bg-rose-950/30">
                      <b className="block text-lg text-rose-600 dark:text-rose-400">
                        {waitingDocs.length}
                      </b>
                      <span className="text-[9px] font-bold uppercase text-slate-400">
                        Bekliyor
                      </span>
                    </div>
                  </div>
                  <p className="mt-2 text-[10px] leading-relaxed text-slate-500 dark:text-slate-400">
                    Belge üretimi tek tıkla: Onay Belgesi oluşunca süreç sonraki
                    aşamaya açılır.
                  </p>
                </div>

                {/* Beklenen / Eksik — mockup ön koşul kartları */}
                <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
                  <h4 className="mb-2 flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-200">
                    Beklenen / Eksik{" "}
                    <span className="text-[10px] font-semibold text-slate-400">
                      ön koşullar
                    </span>
                  </h4>
                  <div className="space-y-1.5">
                    {!dosya?.onay_personel_id
                      ? (
                        <div className="flex items-center gap-2 rounded-lg border border-slate-200 p-2 dark:border-slate-700">
                          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-600 dark:bg-amber-950/40">
                            <AlertTriangle className="h-3.5 w-3.5" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="text-[11px] font-bold text-slate-700 dark:text-slate-200">
                              Harcama yetkilisi tanımlı değil
                            </div>
                            <div className="text-[9px] text-slate-400">
                              Onay Belgesi imza sahibi için gerekli
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => go(APP_ROUTES.TAKIP)}
                            className="shrink-0 rounded-md border border-slate-200 px-1.5 py-0.5 text-[9px] font-bold text-slate-600 dark:border-slate-700 dark:text-slate-300 cursor-pointer"
                          >
                            Düzelt
                          </button>
                        </div>
                      )
                      : (
                        <div className="flex items-center gap-2 rounded-lg border border-slate-200 p-2 dark:border-slate-700">
                          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="text-[11px] font-bold text-slate-700 dark:text-slate-200">
                              Harcama yetkilisi tanımlı
                            </div>
                            <div className="text-[9px] text-slate-400">
                              Onay Belgesi imza sahibi hazır
                            </div>
                          </div>
                        </div>
                      )}
                    <div className="flex items-center gap-2 rounded-lg border border-slate-200 p-2 dark:border-slate-700">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-500 dark:bg-slate-800">
                        <Info className="h-3.5 w-3.5" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="text-[11px] font-bold text-slate-700 dark:text-slate-200">
                          Fiyat farkı dayanağı seçilmemiş
                        </div>
                        <div className="text-[9px] text-slate-400">
                          Opsiyonel · onay belgesinde kullanılır
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => go(APP_ROUTES.HAZIRLIK_VE_IHTIYAC)}
                        className="shrink-0 rounded-md border border-slate-200 px-1.5 py-0.5 text-[9px] font-bold text-slate-600 dark:border-slate-700 dark:text-slate-300 cursor-pointer"
                      >
                        Seç
                      </button>
                    </div>
                    <div className="flex items-center gap-2 rounded-lg border border-slate-200 p-2 dark:border-slate-700">
                      <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                          kalemSayisi > 0
                            ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40"
                            : "bg-rose-50 text-rose-600 dark:bg-rose-950/40"
                        }`}
                      >
                        {kalemSayisi > 0
                          ? <CheckCircle2 className="h-3.5 w-3.5" />
                          : <AlertTriangle className="h-3.5 w-3.5" />}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="text-[11px] font-bold text-slate-700 dark:text-slate-200">
                          En az bir ihtiyaç kalemi
                        </div>
                        <div className="text-[9px] text-slate-400">
                          {kalemSayisi} kalem mevcut
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Hızlı Üretim — mockup doc kartları */}
                <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
                  <h4 className="mb-2 flex items-center gap-1 text-xs font-bold text-slate-700 dark:text-slate-200">
                    <Zap className="h-3.5 w-3.5 text-amber-500" /> Hızlı Üretim
                  </h4>
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2 rounded-lg border border-slate-200 p-2 dark:border-slate-700">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600 dark:bg-blue-950/40">
                        <Package className="h-3.5 w-3.5" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="text-[11px] font-bold text-slate-700 dark:text-slate-200">
                          Aşama 1 Belge Paketi
                        </div>
                        <div className="text-[9px] text-slate-400">
                          İhtiyaç + talep + lüzum + onay
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => go(APP_ROUTES.HAZIRLIK_VE_IHTIYAC)}
                        className="shrink-0 rounded-md bg-blue-600 px-2 py-0.5 text-[9px] font-bold text-white cursor-pointer"
                      >
                        Üret
                      </button>
                    </div>
                    <div className="flex items-center gap-2 rounded-lg border border-slate-200 p-2 dark:border-slate-700">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-500 dark:bg-slate-800">
                        <Printer className="h-3.5 w-3.5" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="text-[11px] font-bold text-slate-700 dark:text-slate-200">
                          Yazdırma Merkezi
                        </div>
                        <div className="text-[9px] text-slate-400">
                          Seçili belgeleri toplu yazdır
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => go(APP_ROUTES.DENETIM_MASASI)}
                        className="shrink-0 rounded-md border border-slate-200 px-2 py-0.5 text-[9px] font-bold text-slate-600 dark:border-slate-700 dark:text-slate-300 cursor-pointer"
                      >
                        Aç
                      </button>
                    </div>
                    <div className="flex items-center gap-2 rounded-lg border border-slate-200 p-2 dark:border-slate-700">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-500 dark:bg-slate-800">
                        <Send className="h-3.5 w-3.5" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="text-[11px] font-bold text-slate-700 dark:text-slate-200">
                          Dağıtım Merkezi
                        </div>
                        <div className="text-[9px] text-slate-400">
                          İmza / havale / gönderim
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => go(APP_ROUTES.DENETIM_MASASI)}
                        className="shrink-0 rounded-md border border-slate-200 px-2 py-0.5 text-[9px] font-bold text-slate-600 dark:border-slate-700 dark:text-slate-300 cursor-pointer"
                      >
                        Aç
                      </button>
                    </div>
                  </div>
                </div>
              </aside>
            </div>
          )}

          {/* ── ÖZET & KÜNYE ── */}
          {activeTab === "ozet" && (
            <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
              <div className="space-y-2 text-xs text-slate-500 dark:text-slate-400">
                <p>
                  Bu dosyanın künyesi ve notları. Klasik detay görünümündeki
                  Genel Bakış bileşeniyle aynı veriyi kullanır.
                </p>
                <div className="grid grid-cols-2 gap-2 rounded-xl border border-slate-200 p-3 dark:border-slate-800">
                  <div>
                    <span className="text-[10px] font-bold uppercase text-slate-400">
                      Dosya No
                    </span>
                    <div className="font-mono font-bold text-slate-700 dark:text-slate-200">
                      {teminLabel}
                    </div>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold uppercase text-slate-400">
                      Alım Türü
                    </span>
                    <div className="font-bold text-slate-700 dark:text-slate-200">
                      {menu.alimTuruLabel}
                    </div>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold uppercase text-slate-400">
                      Birim
                    </span>
                    <div className="font-bold text-slate-700 dark:text-slate-200">
                      {dosya?.birim_adi || "—"}
                    </div>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold uppercase text-slate-400">
                      Bütçe Yılı
                    </span>
                    <div className="font-bold text-slate-700 dark:text-slate-200">
                      {dosya?.butce_yili || activeDosyaYili || "—"}
                    </div>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold uppercase text-slate-400">
                      Kalem
                    </span>
                    <div className="font-bold text-slate-700 dark:text-slate-200">
                      {kalemSayisi}
                    </div>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold uppercase text-slate-400">
                      Yaklaşık Maliyet
                    </span>
                    <div className="font-bold text-slate-700 dark:text-slate-200">
                      {formatTRY(maliyet, { maximumFractionDigits: 2 })}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => go(APP_ROUTES.TAKIP)}
                  className="mt-2 flex items-center gap-1 rounded-lg bg-blue-50 px-3 py-1.5 font-bold text-blue-700 dark:bg-blue-950/40 dark:text-blue-300 cursor-pointer"
                >
                  Klasik Genel Bakış <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
              <DosyaNotlariWidget
                dosyaId={activeDosyaId}
                dosyaNo={teminLabel}
              />
            </div>
          )}

          {/* ── MALZEME & FİRMALAR ── */}
          {activeTab === "malzeme" && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-[13px] font-bold text-slate-700 dark:text-slate-200">
                  Malzeme &amp; Firmalar
                </h3>
                <span className="text-[11px] text-slate-500">
                  {kalemSayisi} kalem · {ihtiyacSayisi} ihtiyaç
                </span>
              </div>
              <button
                type="button"
                onClick={() => go(APP_ROUTES.HAZIRLIK_VE_IHTIYAC)}
                className="flex items-center gap-1.5 rounded-lg bg-blue-50 px-3 py-2 text-xs font-bold text-blue-700 dark:bg-blue-950/40 dark:text-blue-300 cursor-pointer"
              >
                Malzeme &amp; Firmalar ekranına git{" "}
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {/* ── YAZDIRMA & DAĞITIM: kendi ekranlarına yönlendirme (gömme yok) ── */}
          {activeTab === "yazdirma" && (
            <div className="space-y-3">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Belge bazlı yazdırma ayarları (nüsha, yön, renk) bu dosya için
                tanımlıdır. Yazdırma ve dağıtım işlemleri ayrı Denetim Masası
                ekranında yürütülür.
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => go(APP_ROUTES.DENETIM_MASASI)}
                  className="flex items-center gap-1.5 rounded-lg bg-slate-100 px-3 py-2 text-xs font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
                >
                  <Printer className="h-3.5 w-3.5" /> Yazdırma Merkezi'ni Aç
                  {" "}
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => go(APP_ROUTES.DENETIM_MASASI)}
                  className="flex items-center gap-1.5 rounded-lg bg-slate-100 px-3 py-2 text-xs font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
                >
                  <Send className="h-3.5 w-3.5" /> Dağıtım Merkezi'ni Aç{" "}
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* ── GEÇMİŞ ── */}
          {activeTab === "gecmis" && (
            <button
              type="button"
              onClick={() => go(APP_ROUTES.DENETIM_MASASI)}
              className="flex items-center gap-1.5 rounded-lg bg-slate-100 px-3 py-2 text-xs font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
            >
              <History className="h-3.5 w-3.5" />{" "}
              Denetim Masası (Geçmiş) ekranına git{" "}
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
