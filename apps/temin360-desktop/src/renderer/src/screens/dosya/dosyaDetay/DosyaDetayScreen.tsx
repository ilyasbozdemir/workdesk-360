import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from '@tanstack/react-router';
import {
  Building2,
  ChevronRight,
  Coins,
  FileText,
  FolderOpen,
  History,
  Layers,
  Package,
  Printer,
  ShieldCheck,
  X,
  Zap
} from 'lucide-react';
import { useWorkspaceStore } from '../../../store/workspaceStore';
import { useTabStore } from '../../../store/tabStore';
import { APP_ROUTES } from '../../../constants/routeConstants';
import { formatTRY } from '@renderer/utils/formatters';
import { hasAnyDocumentSnapshot } from '@temin360/direct-procurement-core';
import { getDosyaDetayMenu, type DosyaDetayTabId } from './dosyaDetay.menu.config';
import { getBelgeYazdirmaAyari } from './dosyaDetay.print.config';
import { DosyaNotlariWidget } from '../../notlar/components/DosyaNotlariWidget';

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
}

const TAB_ICONS: Record<DosyaDetayTabId, React.ElementType> = {
  ozet: FileText,
  belgeler: FolderOpen,
  malzeme: Package,
  yazdirma: Printer,
  gecmis: History
};

/**
 * Dosya Detayı & Denetim Merkezi — birleşik ekran (ikinci ekran).
 * Klasik takip ekranı (takip.screen.tsx) SİLİNMEZ; bu ekran onun yanında çalışır
 * ve "Eski" anahtarıyla klasik görünüme dönülebilir.
 */
export default function DosyaDetayScreen({
  onClose
}: {
  onClose?: () => void;
}): React.JSX.Element {
  const activeDosyaId = useWorkspaceStore((s) => s.activeDosyaId);
  const activeTeminNo = useWorkspaceStore((s) => s.activeTeminNo);
  const activeDosyaYili = useWorkspaceStore((s) => s.activeDosyaYili);
  const activeYaklasikMaliyet = useWorkspaceStore((s) => s.activeYaklasikMaliyet);
  const { addTab } = useTabStore();
  const navigate = useNavigate();

  const [dosya, setDosya] = useState<DossierRow | null>(null);
  const [snapshots, setSnapshots] = useState<string[]>([]);
  const [activeTab, setActiveTab] = useState<DosyaDetayTabId>('belgeler');

  useEffect(() => {
    if (!activeDosyaId) return;
    let cancelled = false;
    Promise.all([
      window.electron.ipcRenderer.invoke(
        'db:query',
        'SELECT tur, temin_no, konu, status, butce_yili, yaklasik_maliyet, hesaplama_esasi, birim_id FROM DATA_TeminDosyasi WHERE id = ?',
        [activeDosyaId]
      ),
      window.electron.ipcRenderer.invoke(
        'db:query',
        'SELECT sablon_kodu FROM DATA_TeminBelgeSnapshot WHERE dosya_id = ? AND (is_deleted = 0 OR is_deleted IS NULL)',
        [activeDosyaId]
      )
    ])
      .then(([dRes, sRes]: any[]) => {
        if (cancelled) return;
        setDosya((dRes?.data?.[0] as DossierRow) || null);
        setSnapshots(
          Array.isArray(sRes?.data)
            ? sRes.data.map((r: any) => String(r.sablon_kodu || '')).filter(Boolean)
            : []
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
    const list: Array<{ code: string; stageLabel: string; stageId: number }> = [];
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
    [documents, snapshots]
  );
  const missingDocs = useMemo(
    () => documents.filter((d) => !hasAnyDocumentSnapshot(snapshots, [d.code])),
    [documents, snapshots]
  );

  const go = (path: string): void => {
    addTab(path);
    navigate({ to: path as any });
  };

  const goClassicDetail = (): void => {
    onClose?.();
    try {
      localStorage.setItem('temin_takip_view_mode', 'detay');
    } catch {
      /* ignore */
    }
    addTab(APP_ROUTES.TAKIP);
    navigate({ to: APP_ROUTES.TAKIP });
  };

  if (!activeDosyaId) {
    return (
      <div className="p-8 text-sm text-slate-500 dark:text-slate-400">
        Aktif bir dosya seçili değil. Önce bir doğrudan temin dosyası açın.
      </div>
    );
  }

  const teminLabel =
    dosya?.temin_no ||
    activeTeminNo ||
    (activeDosyaYili ? `${activeDosyaYili}` : `#${activeDosyaId}`);
  const maliyet = Number(dosya?.yaklasik_maliyet ?? activeYaklasikMaliyet ?? 0);
  const statusLabel =
    dosya?.status === 'tamamlandi'
      ? 'Tamamlandı'
      : dosya?.status === 'iptal'
        ? 'İptal Edildi'
        : 'Devam Ediyor';
  const statusClass =
    dosya?.status === 'tamamlandi'
      ? 'border-emerald-500/20 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
      : dosya?.status === 'iptal'
        ? 'border-rose-500/20 bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300'
        : 'border-amber-500/20 bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300';
  const statusDot =
    dosya?.status === 'tamamlandi'
      ? 'bg-emerald-500'
      : dosya?.status === 'iptal'
        ? 'bg-rose-500'
        : 'bg-amber-500 animate-pulse';
  const isLowestBasis = String(dosya?.hesaplama_esasi || '')
    .toLocaleLowerCase('tr-TR')
    .includes('düşük');

  return (
    <div className="mx-auto flex w-full max-w-[1600px] flex-col gap-4 p-4 sm:p-6">
      {/* 1. DOSYA BAŞLIĞI + SÜREÇ ŞERİDİ */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900 sm:p-5">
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
                <span className="rounded-full border border-emerald-500/20 bg-emerald-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
                  {menu.alimTuruLabel}
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ${statusClass}`}
                >
                  <span className={`h-1.5 w-1.5 rounded-full ${statusDot}`} />
                  {statusLabel}
                </span>
              </div>
              <h1 className="mt-2 text-lg font-extrabold leading-snug tracking-tight text-slate-850 dark:text-slate-100">
                {dosya?.konu || 'Dosya Detayı & Denetim Merkezi'}
              </h1>
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px]">
                <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-1 font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  <Layers className="h-3 w-3 text-slate-400" />
                  {menu.stages.length} aşama
                </span>
                <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-1 font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  <Building2 className="h-3 w-3 text-slate-400" />
                  {dosya?.birim_id ? `Birim #${dosya.birim_id}` : 'Birim atanmamış'}
                </span>
                <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-1 font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  <ShieldCheck className="h-3 w-3 text-slate-400" />
                  {documents.length} belge tanımlı
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-col items-stretch gap-2.5 xl:items-end">
            <div className="flex items-center justify-between gap-3 rounded-2xl border border-amber-200/70 bg-amber-50/60 px-4 py-2.5 dark:border-amber-900/50 dark:bg-amber-950/20">
              <div className="text-right">
                <div className="flex items-center justify-end gap-1.5">
                  <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
                    Yaklaşık Maliyet
                  </span>
                  <span className="rounded bg-amber-100/80 px-1.5 py-0.5 text-[9px] font-bold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                    {isLowestBasis ? 'En Düşük Esası' : 'Ortalama Esası'}
                  </span>
                </div>
                <span className="font-mono text-xl font-extrabold text-slate-850 dark:text-slate-100">
                  {formatTRY(maliyet, { maximumFractionDigits: 0 })}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* Eski ↔ Yeni anahtarı */}
              <div className="flex h-9 items-center rounded-xl border border-slate-200 bg-slate-100 p-0.5 dark:border-slate-700 dark:bg-slate-800">
                <span className="flex h-8 items-center rounded-lg bg-white px-2.5 text-[10px] font-bold text-blue-600 shadow-2xs dark:bg-slate-900 dark:text-blue-400">
                  Yeni
                </span>
                <button
                  type="button"
                  onClick={goClassicDetail}
                  title="Eski dosya detay görünümüne geç"
                  className="flex h-8 items-center rounded-lg px-2.5 text-[10px] font-bold text-slate-500 transition-colors hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 cursor-pointer"
                >
                  Eski
                </button>
              </div>

              <button
                type="button"
                onClick={() => go(APP_ROUTES.DENETIM_MASASI)}
                className="flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-100 px-3 text-xs font-bold text-slate-700 transition-all hover:bg-slate-800 hover:text-white dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 sm:flex-none cursor-pointer"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                Denetim Masası
              </button>
              <button
                type="button"
                onClick={() => go(APP_ROUTES.HAZIRLIK_VE_IHTIYAC)}
                className="flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3 text-xs font-bold text-blue-700 transition-all hover:bg-blue-600 hover:text-white dark:border-blue-800/60 dark:bg-blue-950/40 dark:text-blue-300 sm:flex-none cursor-pointer"
              >
                <FolderOpen className="h-3.5 w-3.5" />
                İhtiyaç &amp; Belgeler
              </button>
              <button
                type="button"
                onClick={() => go(APP_ROUTES.BKMYBS_MALI_YONETIM)}
                className="flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 text-xs font-bold text-emerald-700 transition-all hover:bg-emerald-600 hover:text-white dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-300 sm:flex-none cursor-pointer"
              >
                <Coins className="h-3.5 w-3.5" />
                Mali Masaya Aktar
              </button>
              {onClose && (
                <button
                  type="button"
                  onClick={onClose}
                  title="Kapat"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600 dark:border-slate-700 dark:hover:bg-rose-950/40 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* SÜREÇ ŞERİDİ */}
        <div className="mt-4 flex items-center gap-1 overflow-x-auto border-t border-slate-100 pt-3 dark:border-slate-800">
          {menu.stages.map((stage, idx) => (
            <React.Fragment key={stage.id}>
              <span
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-bold ${
                  idx === 0
                    ? 'bg-blue-600 text-white shadow-sm shadow-blue-500/20'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <span
                  className={`flex h-4 w-4 items-center justify-center rounded-full text-[9px] ${
                    idx === 0 ? 'bg-white/25' : 'bg-slate-100 dark:bg-slate-800'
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

      {/* 2. SEKMELER */}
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
                    ? 'border-blue-600 text-blue-600 dark:text-blue-400'
                    : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {tab.label}
                {tab.id === 'belgeler' && (
                  <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[9px] text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                    {documents.length}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="p-4 sm:p-5">
          {/* ── BELGELER & EVRAK AKIŞI: mockup'taki iki sütunlu düzen ── */}
          {activeTab === 'belgeler' && (
            <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
              <div className="min-w-0 overflow-x-auto">
                <table className="w-full border-collapse text-xs">
                  <thead>
                    <tr className="text-left text-[10px] uppercase tracking-wider text-slate-400">
                      <th className="border-b border-slate-100 px-2 py-2 dark:border-slate-800">Belge</th>
                      <th className="border-b border-slate-100 px-2 py-2 dark:border-slate-800">Aşama</th>
                      <th className="border-b border-slate-100 px-2 py-2 dark:border-slate-800">Durum</th>
                      <th className="border-b border-slate-100 px-2 py-2 text-right dark:border-slate-800">Nüsha</th>
                    </tr>
                  </thead>
                  <tbody>
                    {documents.map((doc) => {
                      const ready = hasAnyDocumentSnapshot(snapshots, [doc.code]);
                      const print = getBelgeYazdirmaAyari(doc.code);
                      return (
                        <tr key={doc.code} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                          <td className="border-b border-slate-50 px-2 py-2.5 font-bold text-slate-700 dark:border-slate-800/60 dark:text-slate-200">
                            {doc.code.replace(/-/g, ' ')}
                          </td>
                          <td className="border-b border-slate-50 px-2 py-2.5 text-slate-500 dark:border-slate-800/60 dark:text-slate-400">
                            {doc.stageId} · {doc.stageLabel}
                          </td>
                          <td className="border-b border-slate-50 px-2 py-2.5 dark:border-slate-800/60">
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                ready
                                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                                  : 'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300'
                              }`}
                            >
                              {ready ? 'Hazır' : 'Eksik'}
                            </span>
                          </td>
                          <td className="border-b border-slate-50 px-2 py-2.5 text-right font-mono text-slate-500 dark:border-slate-800/60 dark:text-slate-400">
                            {print.copies}× {print.orientation === 'landscape' ? 'Yatay' : 'Dikey'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <aside className="space-y-3">
                <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
                  <h4 className="mb-2 flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-200">
                    Belge Durumu
                    <span className="text-[9px] font-semibold text-slate-400">
                      {readyDocs.length}/{documents.length} hazır
                    </span>
                  </h4>
                  <div className="grid grid-cols-3 gap-2">
                    <div className="rounded-lg bg-emerald-50 p-2 text-center dark:bg-emerald-950/30">
                      <b className="block text-base text-emerald-600 dark:text-emerald-400">{readyDocs.length}</b>
                      <span className="text-[8px] font-bold uppercase text-slate-400">Hazır</span>
                    </div>
                    <div className="rounded-lg bg-amber-50 p-2 text-center dark:bg-amber-950/30">
                      <b className="block text-base text-amber-600 dark:text-amber-400">{missingDocs.length}</b>
                      <span className="text-[8px] font-bold uppercase text-slate-400">Eksik</span>
                    </div>
                    <div className="rounded-lg bg-slate-50 p-2 text-center dark:bg-slate-800/50">
                      <b className="block text-base text-slate-600 dark:text-slate-300">{menu.stages.length}</b>
                      <span className="text-[8px] font-bold uppercase text-slate-400">Aşama</span>
                    </div>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
                  <h4 className="mb-2 text-xs font-bold text-slate-700 dark:text-slate-200">
                    Beklenen / Eksik
                  </h4>
                  {missingDocs.length === 0 ? (
                    <p className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                      Tüm belgeler hazır.
                    </p>
                  ) : (
                    missingDocs.slice(0, 6).map((doc) => (
                      <div
                        key={doc.code}
                        className="mb-1.5 flex items-center justify-between gap-2 rounded-lg bg-amber-50/70 px-2 py-1.5 dark:bg-amber-950/20"
                      >
                        <span className="min-w-0 truncate text-[11px] font-semibold text-amber-800 dark:text-amber-300">
                          {doc.code.replace(/-/g, ' ')}
                        </span>
                        <button
                          type="button"
                          onClick={() => go(APP_ROUTES.HAZIRLIK_VE_IHTIYAC)}
                          className="shrink-0 rounded-md border border-amber-200 bg-white px-1.5 py-0.5 text-[9px] font-bold text-amber-700 dark:border-amber-900/60 dark:bg-slate-900 dark:text-amber-300 cursor-pointer"
                        >
                          Düzelt
                        </button>
                      </div>
                    ))
                  )}
                </div>

                <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
                  <h4 className="mb-2 flex items-center gap-1 text-xs font-bold text-slate-700 dark:text-slate-200">
                    <Zap className="h-3.5 w-3.5 text-amber-500" /> Hızlı Üretim
                  </h4>
                  <button
                    type="button"
                    onClick={() => go(APP_ROUTES.HAZIRLIK_VE_IHTIYAC)}
                    className="mb-1.5 flex w-full items-center justify-between rounded-lg bg-blue-50 px-2.5 py-2 text-[11px] font-bold text-blue-700 dark:bg-blue-950/40 dark:text-blue-300"
                  >
                    Aşama 1 Belge Paketi
                    <span className="rounded-md bg-blue-600 px-1.5 py-0.5 text-[9px] text-white">Üret</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => go(APP_ROUTES.DENETIM_MASASI)}
                    className="mb-1.5 flex w-full items-center justify-between rounded-lg bg-slate-100 px-2.5 py-2 text-[11px] font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    Yazdırma Merkezi
                    <span className="rounded-md bg-white px-1.5 py-0.5 text-[9px] text-slate-600 dark:bg-slate-900 dark:text-slate-300">Aç</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => go(APP_ROUTES.DENETIM_MASASI)}
                    className="flex w-full items-center justify-between rounded-lg bg-slate-100 px-2.5 py-2 text-[11px] font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    Dağıtım Merkezi
                    <span className="rounded-md bg-white px-1.5 py-0.5 text-[9px] text-slate-600 dark:bg-slate-900 dark:text-slate-300">Aç</span>
                  </button>
                </div>
              </aside>
            </div>
          )}

          {/* ── ÖZET & KÜNYE ── */}
          {activeTab === 'ozet' && (
            <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Dosya künyesi burada gösterilecek. Şimdilik takip ekranındaki Genel Bakış
                bileşenine yönlendiriliyor.
                <button
                  type="button"
                  onClick={() => go(APP_ROUTES.TAKIP)}
                  className="mt-3 flex items-center gap-1 rounded-lg bg-blue-50 px-3 py-1.5 font-bold text-blue-700 dark:bg-blue-950/40 dark:text-blue-300"
                >
                  Takip Ekranına Git <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
              <DosyaNotlariWidget dosyaId={activeDosyaId} dosyaNo={teminLabel} />
            </div>
          )}

          {/* ── MALZEME & FİRMALAR ── */}
          {activeTab === 'malzeme' && (
            <button
              type="button"
              onClick={() => go(APP_ROUTES.HAZIRLIK_VE_IHTIYAC)}
              className="flex items-center gap-1.5 rounded-lg bg-blue-50 px-3 py-2 text-xs font-bold text-blue-700 dark:bg-blue-950/40 dark:text-blue-300"
            >
              Malzeme &amp; Firmalar ekranına git <ChevronRight className="h-3.5 w-3.5" />
            </button>
          )}

          {/* ── YAZDIRMA & DAĞITIM: ayrı ekranlara yönlendirme (gömme yok) ── */}
          {activeTab === 'yazdirma' && (
            <div className="space-y-3">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Belge bazlı yazdırma ayarları (nüsha, yön, renk) bu dosya için tanımlıdır.
                Yazdırma ve dağıtım işlemleri ayrı Denetim Masası ekranında yürütülür.
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => go(APP_ROUTES.DENETIM_MASASI)}
                  className="flex items-center gap-1.5 rounded-lg bg-slate-100 px-3 py-2 text-xs font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  Yazdırma Merkezi'ni Aç <ChevronRight className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => go(APP_ROUTES.DENETIM_MASASI)}
                  className="flex items-center gap-1.5 rounded-lg bg-slate-100 px-3 py-2 text-xs font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  Dağıtım Merkezi'ni Aç <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* ── GEÇMİŞ ── */}
          {activeTab === 'gecmis' && (
            <button
              type="button"
              onClick={() => go(APP_ROUTES.DENETIM_MASASI)}
              className="flex items-center gap-1.5 rounded-lg bg-slate-100 px-3 py-2 text-xs font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              Denetim Masası (Geçmiş) ekranına git <ChevronRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
