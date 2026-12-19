import React, { useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useTabStore } from "../../../../store/tabStore";
import { useWorkspaceStore } from "../../../../store/workspaceStore";
import { APP_ROUTES } from "../../../../constants/routeConstants";
import { formatActiveDosyaLabel } from "../../../../utils/formatDosyaNo";
import { STEP_LABELS } from "../../../../constants/stepLabels";
import { teminLabel } from '@renderer/constants/teminTurleri';
import { AktarimDurumBadge } from "@renderer/screens/dosyalar/components/Badges";
import { IcsExportModal } from "@renderer/components/ui/IcsExportModal";
import {
  BookOpen,
  Building2,
  Calculator,
  Calendar,
  CheckSquare,
  ChevronRight,
  ClipboardList,
  Coins,
  Edit,
  ExternalLink,
  FileCheck,
  Files,
  FileSpreadsheet,
  FileText,
  Layers,
  LayoutDashboard,
  MoreVertical,
  Printer,
  Trash2,
  Workflow,
  Zap,
} from "lucide-react";

interface TakipActiveDosyaSummaryProps {
  activeDosya: any;
  kalemler: any[];
  firmalar: any[];
  formatCurrency: (val: number) => string;
  onEditClick: () => void;
  onSurecAkisiClick: () => void;
  onOpenNewWindowClick: () => void;
  onDeleteClick: () => void;
}

export function TakipActiveDosyaSummary({
  activeDosya,
  kalemler,
  firmalar,
  formatCurrency,
  onEditClick,
  onSurecAkisiClick,
  onOpenNewWindowClick,
  onDeleteClick,
}: TakipActiveDosyaSummaryProps): React.JSX.Element {
  const navigate = useNavigate();
  const { addTab } = useTabStore();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isCalendarModalOpen, setIsCalendarModalOpen] = useState(false);

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-xs space-y-6">
      {/* Dossier Basic Info */}
      <div className="flex flex-col gap-4 pb-5 border-b border-slate-100 dark:border-slate-800 xl:flex-row xl:items-start xl:justify-between">
        <div className="space-y-2 flex-1 min-w-[260px]">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[10px] font-bold text-blue-700 dark:text-blue-300 uppercase tracking-widest bg-blue-50 dark:bg-blue-950/40 px-2.5 py-1 rounded-full border border-blue-500/20">
              {formatActiveDosyaLabel({
                teminNo: activeDosya.temin_no,
                butceYili: activeDosya.butce_yili,
                dosyaId: activeDosya.id
              }) || "Dosya No Belirtilmedi"}
            </span>
            <span
              className={`inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest px-2.5 py-1 rounded-full border ${
                activeDosya.status === "tamamlandi"
                  ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-500/20"
                  : activeDosya.status === "iptal"
                  ? "bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border-rose-500/20"
                  : "bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border-amber-500/20"
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  activeDosya.status === "tamamlandi"
                    ? "bg-emerald-500"
                    : activeDosya.status === "iptal"
                    ? "bg-rose-500"
                    : "bg-amber-500 animate-pulse"
                }`}
              />
              {activeDosya.status === "tamamlandi"
                ? "Tamamlandı"
                : activeDosya.status === "iptal"
                ? "İptal Edildi"
                : "Devam Ediyor"}
            </span>
            <AktarimDurumBadge
              kayitKaynagi={activeDosya.kayit_kaynagi}
              kaynakKayitId={activeDosya.kaynak_kayit_id}
              isLocked={activeDosya.is_locked}
              lockReason={activeDosya.lock_reason}
            />
          </div>
          <h2 className="text-lg font-extrabold leading-snug tracking-tight text-slate-850 dark:text-slate-100">
            {activeDosya.konu}
          </h2>
          <div className="flex items-center gap-1.5 flex-wrap text-[11px]">
            <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 px-2 py-1 font-semibold text-slate-600 dark:text-slate-300">
              <Layers className="w-3 h-3 text-slate-400" />
              {teminLabel(activeDosya.tur)}
            </span>
            <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 px-2 py-1 font-semibold text-slate-600 dark:text-slate-300">
              <Building2 className="w-3 h-3 text-slate-400" />
              {activeDosya.birim_adi || "Birim Belirtilmedi"}
            </span>
          </div>
        </div>

        <div className="flex w-full flex-col items-stretch gap-3 xl:w-auto xl:items-end">
          <div className="flex w-full items-center justify-between gap-3 rounded-2xl border border-amber-200/70 dark:border-amber-900/50 bg-amber-50/60 dark:bg-amber-950/20 px-4 py-2.5 sm:w-auto sm:justify-start">
            <div className="text-right">
              <div className="flex items-center justify-end gap-1.5">
                <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wider">
                  Yaklaşık Maliyet
                </span>
                <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-amber-100/80 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-300/40">
                  {activeDosya.hesaplama_esasi?.toLowerCase().includes("düşük") ||
                  activeDosya.hesaplama_esasi?.toLowerCase().includes("dusuk")
                    ? "En Düşük Esası"
                    : "Ortalama Esası"}
                </span>
              </div>
              <span className="text-xl font-mono font-extrabold text-slate-855 dark:text-slate-100">
                {formatCurrency(activeDosya.yaklasik_maliyet || 0)}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-start gap-2 select-none xl:justify-end">
            <button
              onClick={() => {
                const route =
                  `${APP_ROUTES.BKMYBS_MALI_YONETIM}?tab=mif&dosyaId=${activeDosya.id}`;
                addTab(route);
                navigate({ to: route });
              }}
              className="flex flex-1 sm:flex-none items-center justify-center gap-1.5 h-9 px-3 rounded-xl border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50 dark:bg-emerald-950/40 text-xs font-bold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 transition-all cursor-pointer shadow-xs"
              title="5018 BKMYBS Mali Masasına Aktar & MİF / Ödeme Emri Üret"
            >
              <Coins className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              Mali Masaya Aktar
            </button>

            <button
              onClick={onEditClick}
              className="flex flex-1 sm:flex-none items-center justify-center gap-1.5 h-9 px-3 rounded-xl bg-blue-50 hover:bg-blue-600 text-blue-600 hover:text-white dark:bg-blue-950/40 dark:text-blue-300 dark:hover:bg-blue-600 dark:hover:text-white border border-blue-200 dark:border-blue-800/60 text-xs font-bold transition-all cursor-pointer shadow-xs"
              title="Dosya konusu, alım türü, birim ve temel künye bilgilerini düzenle"
            >
              <Edit size={14} />
              Dosya Bilgileri
            </button>

            <button
              onClick={() => {
                const route =
                  `${APP_ROUTES.DOSYA_BELGE_YONETIMI}?dosyaId=${activeDosya.id}`;
                addTab(route);
                navigate({ to: route });
              }}
              className="flex flex-1 sm:flex-none items-center justify-center gap-1.5 h-9 px-3 rounded-xl bg-indigo-50 hover:bg-indigo-600 text-indigo-700 hover:text-white dark:bg-indigo-950/40 dark:text-indigo-300 dark:hover:bg-indigo-600 dark:hover:text-white border border-indigo-200 dark:border-indigo-800/60 text-xs font-bold transition-all cursor-pointer shadow-xs"
              title="Bu dosyanın 4 aşamadaki resmî belgelerini üretin ve yönetin"
            >
              <Files size={14} />
              Dosya &amp; Evrak Hazırlama
            </button>

            <button
              onClick={() => {
                useWorkspaceStore.getState().setActiveDosyaId(activeDosya.id);
                addTab(APP_ROUTES.DENETIM_MASASI);
                navigate({ to: APP_ROUTES.DENETIM_MASASI as any });
              }}
              className="flex flex-1 sm:flex-none items-center justify-center gap-1.5 h-9 px-3 rounded-xl bg-slate-100 hover:bg-slate-800 text-slate-700 hover:text-white dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-blue-600 border border-slate-200 dark:border-slate-700 text-xs font-bold transition-all cursor-pointer shadow-xs"
              title="Bu dosya için Denetim Masası (belgeler, paketler, dağıtım ve yazdırma merkezi) ekranını aç"
            >
              <LayoutDashboard size={14} />
              Denetim Masası
            </button>

            <div className="relative dosya-menu-container">
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setIsMenuOpen(!isMenuOpen);
                }}
                className="h-9 w-9 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer border border-slate-200 dark:border-slate-800 flex items-center justify-center"
                title="Dosya İşlemleri"
              >
                <MoreVertical size={16} />
              </button>

            {isMenuOpen && (
              <div className="absolute right-0 top-full mt-2 w-56 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl z-50 py-2 flex flex-col text-xs font-semibold animate-in fade-in slide-in-from-top-2 duration-200">
                <button
                  onClick={() => {
                    setIsMenuOpen(false);
                    onEditClick();
                  }}
                  className="w-full text-left px-4 py-2.5 hover:bg-slate-50 dark:hover:bg-slate-800/50 text-slate-700 dark:text-slate-200 flex items-center gap-2 transition-colors cursor-pointer border-0 bg-transparent font-semibold"
                >
                  <Edit size={14} className="text-slate-400" />
                  Dosya Bilgilerini Düzenle
                </button>

                <button
                  onClick={() => {
                    setIsMenuOpen(false);
                    onOpenNewWindowClick();
                  }}
                  className="w-full text-left px-4 py-2.5 hover:bg-slate-50 dark:hover:bg-slate-800/50 text-slate-700 dark:text-slate-200 flex items-center gap-2 transition-colors cursor-pointer border-0 bg-transparent font-semibold"
                >
                  <ExternalLink size={14} className="text-slate-400" />
                  Yeni Pencerede Aç
                </button>

                <button
                  onClick={() => {
                    setIsMenuOpen(false);
                    const route =
                      `${APP_ROUTES.DOSYA_BELGE_YONETIMI}?dosyaId=${activeDosya.id}`;
                    addTab(route);
                    navigate({ to: route });
                  }}
                  className="w-full text-left px-4 py-2.5 hover:bg-indigo-50 dark:hover:bg-indigo-950/20 text-indigo-700 dark:text-indigo-300 flex items-center gap-2 transition-colors cursor-pointer border-0 bg-transparent font-semibold"
                >
                  <Files size={14} className="text-indigo-500" />
                  Dosya &amp; Evrak Hazırlama
                </button>

                <button
                  onClick={() => {
                    setIsMenuOpen(false);
                    setIsCalendarModalOpen(true);
                  }}
                  className="w-full text-left px-4 py-2.5 hover:bg-blue-50 dark:hover:bg-blue-950/20 text-blue-700 dark:text-blue-300 flex items-center gap-2 transition-colors cursor-pointer border-0 bg-transparent font-semibold"
                >
                  <Calendar size={14} className="text-blue-500" />
                  Takvime Aktar (.ics)
                </button>
                <div className="border-t border-slate-100 dark:border-slate-800 my-1" />

                <button
                  onClick={() => {
                    setIsMenuOpen(false);
                    onDeleteClick();
                  }}
                  className="w-full text-left px-4 py-2.5 hover:bg-red-50 dark:hover:bg-red-955/20 text-red-600 dark:text-red-400 flex items-center gap-2 transition-colors cursor-pointer border-0 bg-transparent font-semibold"
                >
                  <Trash2
                    size={14}
                    className="text-red-400 dark:text-red-500"
                  />
                  Dosyayı İptal Et (Sil)
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>

      {/* 4 Ana Süreç Aşaması Kartları */}
      <div>
        <div className="flex items-center justify-between mb-3 select-none">
          <h4 className="text-[11px] font-extrabold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-2">
            <Layers className="w-3.5 h-3.5 text-blue-500" />
            Doğrudan Temin Süreç Aşamaları
          </h4>
          <span className="text-[10px] text-slate-450 dark:text-slate-500 font-semibold bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-md">
            4 Temel Aşama
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
          {/* 1. Aşama */}
          <Link
            to="/dosya/hazirlik-ve-ihtiyac"
            className="group relative p-4 bg-white dark:bg-slate-900/90 hover:bg-blue-50/50 dark:hover:bg-blue-950/20 border border-slate-200/80 hover:border-blue-400/60 dark:border-slate-800 dark:hover:border-blue-500/40 rounded-2xl transition-all duration-200 flex flex-col justify-between min-h-[120px] cursor-pointer shadow-xs hover:shadow-md hover:-translate-y-0.5"
          >
            <div>
              <div className="flex items-center justify-between mb-2.5">
                <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded-md bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300 border border-blue-200/60 dark:border-blue-800/40">
                  1. Aşama
                </span>
                <div className="w-7 h-7 rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center group-hover:scale-110 transition-transform">
                  <FileText className="w-3.5 h-3.5" />
                </div>
              </div>
              <span className="text-xs font-extrabold text-slate-800 dark:text-slate-100 block group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                {STEP_LABELS.STEP_1}
              </span>
              <span className="text-[10px] text-slate-500 dark:text-slate-400 block leading-tight mt-1">
                Malzeme Kalemleri, Lüzum Müzekkeresi & Başlangıç Onayı
              </span>
              <div className="mt-2.5 flex items-center gap-1.5 flex-wrap">
                <span
                  className={`text-[9.5px] font-bold px-2 py-0.5 rounded-md border ${
                    kalemler.length > 0
                      ? "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-900/50"
                      : "bg-slate-100 text-slate-500 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700"
                  }`}
                >
                  📦 {kalemler.length > 0
                    ? `${kalemler.length} Kalem Eklendi`
                    : "Kalem Eklenmedi"}
                </span>
              </div>
            </div>
            <div className="flex items-center justify-between pt-2 mt-2 border-t border-slate-100 dark:border-slate-800/60 text-[10px] font-bold text-blue-600 dark:text-blue-400">
              <span>Aşamaya Git</span>
              <ChevronRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
            </div>
          </Link>

          {/* 2. Aşama */}
          <Link
            to="/dosya/piyasa-fiyat-arastirmasi"
            className="group relative p-4 bg-white dark:bg-slate-900/90 hover:bg-emerald-50/50 dark:hover:bg-emerald-950/20 border border-slate-200/80 hover:border-emerald-400/60 dark:border-slate-800 dark:hover:border-emerald-500/40 rounded-2xl transition-all duration-200 flex flex-col justify-between min-h-[120px] cursor-pointer shadow-xs hover:shadow-md hover:-translate-y-0.5"
          >
            <div>
              <div className="flex items-center justify-between mb-2.5">
                <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300 border border-emerald-200/60 dark:border-emerald-800/40">
                  2. Aşama
                </span>
                <div className="w-7 h-7 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center group-hover:scale-110 transition-transform">
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                </div>
              </div>
              <span className="text-xs font-extrabold text-slate-800 dark:text-slate-100 block group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                Piyasa Fiyat Araştırması
              </span>
              <span className="text-[10px] text-slate-500 dark:text-slate-400 block leading-tight mt-1">
                Firma Teklifleri, Teklif Cetveli & Fiyat Tutanağı
              </span>
              <div className="mt-2.5 flex items-center gap-1.5 flex-wrap">
                <span
                  className={`text-[9.5px] font-bold px-2 py-0.5 rounded-md border ${
                    firmalar.length > 0
                      ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-900/50"
                      : "bg-slate-100 text-slate-500 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700"
                  }`}
                >
                  💼 {firmalar.length > 0
                    ? `${firmalar.length} Firma Teklifi`
                    : "Teklif Bekleniyor"}
                </span>
              </div>
            </div>
            <div className="flex items-center justify-between pt-2 mt-2 border-t border-slate-100 dark:border-slate-800/60 text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
              <span>Aşamaya Git</span>
              <ChevronRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
            </div>
          </Link>

          {/* 3. Aşama */}
          <Link
            to="/dosya/siparis-ve-sozlesme"
            className="group relative p-4 bg-white dark:bg-slate-900/90 hover:bg-amber-50/50 dark:hover:bg-amber-950/20 border border-slate-200/80 hover:border-amber-400/60 dark:border-slate-800 dark:hover:border-amber-500/40 rounded-2xl transition-all duration-200 flex flex-col justify-between min-h-[120px] cursor-pointer shadow-xs hover:shadow-md hover:-translate-y-0.5"
          >
            <div>
              <div className="flex items-center justify-between mb-2.5">
                <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded-md bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300 border border-amber-200/60 dark:border-amber-800/40">
                  3. Aşama
                </span>
                <div className="w-7 h-7 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center group-hover:scale-110 transition-transform">
                  <FileCheck className="w-3.5 h-3.5" />
                </div>
              </div>
              <span className="text-xs font-extrabold text-slate-800 dark:text-slate-100 block group-hover:text-amber-600 dark:group-hover:text-amber-400 transition-colors">
                Yüklenici & Sipariş İşlemleri
              </span>
              <span className="text-[10px] text-slate-500 dark:text-slate-400 block leading-tight mt-1">
                Temin Sonuç Onayı, Tebligat & Sipariş Mektubu
              </span>
              <div className="mt-2.5 flex items-center gap-1.5 flex-wrap">
                <span
                  className={`text-[9.5px] font-bold px-2 py-0.5 rounded-md border ${
                    activeDosya.firma_id || firmalar.some((f: any) =>
                        f.kazandi_mi || f.kazanan_mi
                      )
                      ? "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-900/50"
                      : "bg-slate-100 text-slate-500 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700"
                  }`}
                >
                  📝 {activeDosya.firma_id || firmalar.some((f: any) =>
                      f.kazandi_mi || f.kazanan_mi
                    )
                    ? "Yüklenici Belirlendi"
                    : "Sonuç Onayı & Sipariş"}
                </span>
              </div>
            </div>
            <div className="flex items-center justify-between pt-2 mt-2 border-t border-slate-100 dark:border-slate-800/60 text-[10px] font-bold text-amber-600 dark:text-amber-400">
              <span>Aşamaya Git</span>
              <ChevronRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
            </div>
          </Link>

          {/* 4. Aşama */}
          <Link
            to="/dosya/kabul-ve-odeme"
            className="group relative p-4 bg-white dark:bg-slate-900/90 hover:bg-purple-50/50 dark:hover:bg-purple-950/20 border border-slate-200/80 hover:border-purple-400/60 dark:border-slate-800 dark:hover:border-purple-500/40 rounded-2xl transition-all duration-200 flex flex-col justify-between min-h-[120px] cursor-pointer shadow-xs hover:shadow-md hover:-translate-y-0.5"
          >
            <div>
              <div className="flex items-center justify-between mb-2.5">
                <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded-md bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300 border border-purple-200/60 dark:border-purple-800/40">
                  4. Aşama
                </span>
                <div className="w-7 h-7 rounded-lg bg-purple-500/10 text-purple-650 dark:text-purple-400 flex items-center justify-center group-hover:scale-110 transition-transform">
                  <Coins className="w-3.5 h-3.5" />
                </div>
              </div>
              <span className="text-xs font-extrabold text-slate-800 dark:text-slate-100 block group-hover:text-purple-600 dark:group-hover:text-purple-400 transition-colors">
                {STEP_LABELS.STEP_4}
              </span>
              <span className="text-[10px] text-slate-500 dark:text-slate-400 block leading-tight mt-1">
                Muayene Kabul Tutanağı, TİF & Ödeme Emri Belgesi
              </span>
              <div className="mt-2.5 flex items-center gap-1.5 flex-wrap">
                <span
                  className={`text-[9.5px] font-bold px-2 py-0.5 rounded-md border ${
                    activeDosya.status === "tamamlandi"
                      ? "bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/50 dark:text-purple-300 dark:border-purple-900/50"
                      : "bg-slate-100 text-slate-500 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700"
                  }`}
                >
                  🏁 {activeDosya.status === "tamamlandi"
                    ? "Süreç Tamamlandı"
                    : "Kabul & Ödeme"}
                </span>
              </div>
            </div>
            <div className="flex items-center justify-between pt-2 mt-2 border-t border-slate-100 dark:border-slate-800/60 text-[10px] font-bold text-purple-600 dark:text-purple-400">
              <span>Aşamaya Git</span>
              <ChevronRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
            </div>
          </Link>
        </div>

        {/* Hızlı İşlemler & Ek Modüller */}

        <div className="mt-3 border-t border-slate-100 pt-3 dark:border-slate-800/60">
          <div className="mb-3 flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-50 dark:bg-blue-950/40">
              <Zap className="h-4 w-4 text-blue-600 dark:text-blue-400" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">
                Hızlı Araçlar
              </h3>
              <p className="text-[11px] text-slate-400 dark:text-slate-500">
                Sık kullanılan işlemlere hızlı erişim
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            <Link
              to="/dosya/cikti-merkezi"
              className="group flex min-w-0 items-start gap-3 rounded-xl border border-slate-200/80 bg-white p-3 transition-colors duration-200 hover:border-blue-300 hover:bg-blue-50/60 dark:border-slate-700/70 dark:bg-slate-900/40 dark:hover:border-blue-800 dark:hover:bg-blue-950/20"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 transition-colors group-hover:bg-blue-100 dark:bg-blue-950/40 dark:group-hover:bg-blue-900/40">
                <Printer className="h-5 w-5 text-blue-600 dark:text-blue-400" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-xs font-bold text-slate-800 dark:text-slate-100">
                  Dosya Çıktı Merkezi
                </div>
                <p className="mt-1 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                  Belge çıktıları ve yazdırma işlemleri
                </p>
              </div>
              <ChevronRight className="mt-1 h-4 w-4 shrink-0 text-slate-300 transition-transform group-hover:translate-x-0.5 group-hover:text-blue-500 dark:text-slate-600" />
            </Link>

            <Link
              to="/dosya/klasor-ve-kapaklar"
              className="group flex min-w-0 items-start gap-3 rounded-xl border border-slate-200/80 bg-white p-3 transition-colors duration-200 hover:border-amber-300 hover:bg-amber-50/60 dark:border-slate-700/70 dark:bg-slate-900/40 dark:hover:border-amber-800 dark:hover:bg-amber-950/20"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 transition-colors group-hover:bg-amber-100 dark:bg-amber-950/40 dark:group-hover:bg-amber-900/40">
                <BookOpen className="h-5 w-5 text-amber-600 dark:text-amber-400" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-xs font-bold text-slate-800 dark:text-slate-100">
                  Klasör & Kapaklar
                </div>
                <p className="mt-1 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                  Dosyalama ve kapak düzenleme işlemleri
                </p>
              </div>
              <ChevronRight className="mt-1 h-4 w-4 shrink-0 text-slate-300 transition-transform group-hover:translate-x-0.5 group-hover:text-amber-500 dark:text-slate-600" />
            </Link>

            <Link
              to="/dosya/firmalar-maliyet/yaklasik"
              className="group flex min-w-0 items-start gap-3 rounded-xl border border-slate-200/80 bg-white p-3 transition-colors duration-200 hover:border-indigo-300 hover:bg-indigo-50/60 dark:border-slate-700/70 dark:bg-slate-900/40 dark:hover:border-indigo-800 dark:hover:bg-indigo-950/20"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 transition-colors group-hover:bg-indigo-100 dark:bg-indigo-950/40 dark:group-hover:bg-indigo-900/40">
                <Calculator className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-xs font-bold text-slate-800 dark:text-slate-100">
                  Yaklaşık Maliyet Cetveli
                </div>
                <p className="mt-1 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                  Yaklaşık maliyet hesaplama ve inceleme
                </p>
              </div>
              <ChevronRight className="mt-1 h-4 w-4 shrink-0 text-slate-300 transition-transform group-hover:translate-x-0.5 group-hover:text-indigo-500 dark:text-slate-600" />
            </Link>

            <Link
              to="/dosya/fatura-ve-irsaliye"
              className="group flex min-w-0 items-start gap-3 rounded-xl border border-slate-200/80 bg-white p-3 transition-colors duration-200 hover:border-emerald-300 hover:bg-emerald-50/60 dark:border-slate-700/70 dark:bg-slate-900/40 dark:hover:border-emerald-800 dark:hover:bg-emerald-950/20"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 transition-colors group-hover:bg-emerald-100 dark:bg-emerald-950/40 dark:group-hover:bg-emerald-900/40">
                <ClipboardList className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-xs font-bold text-slate-800 dark:text-slate-100">
                  Fatura & İrsaliye
                </div>
                <p className="mt-1 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                  Fatura ve irsaliye kayıtlarına erişim
                </p>
              </div>
              <ChevronRight className="mt-1 h-4 w-4 shrink-0 text-slate-300 transition-transform group-hover:translate-x-0.5 group-hover:text-emerald-500 dark:text-slate-600" />
            </Link>

            <Link
              to="/dosya/imzali-belgeler"
              className="group flex min-w-0 items-start gap-3 rounded-xl border border-slate-200/80 bg-white p-3 transition-colors duration-200 hover:border-purple-300 hover:bg-purple-50/60 dark:border-slate-700/70 dark:bg-slate-900/40 dark:hover:border-purple-800 dark:hover:bg-purple-950/20"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-purple-50 transition-colors group-hover:bg-purple-100 dark:bg-purple-950/40 dark:group-hover:bg-purple-900/40">
                <FileCheck className="h-5 w-5 text-purple-600 dark:text-purple-400" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-xs font-bold text-slate-800 dark:text-slate-100">
                  İmzalı Belgeler
                </div>
                <p className="mt-1 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                  İmzalanmış belgelere hızlı erişim
                </p>
              </div>
              <ChevronRight className="mt-1 h-4 w-4 shrink-0 text-slate-300 transition-transform group-hover:translate-x-0.5 group-hover:text-purple-500 dark:text-slate-600" />
            </Link>

            <Link
              to="/dosya/evrak-akisi"
              className="group flex min-w-0 items-start gap-3 rounded-xl border border-slate-200/80 bg-white p-3 transition-colors duration-200 hover:border-blue-300 hover:bg-blue-50/60 dark:border-slate-700/70 dark:bg-slate-900/40 dark:hover:border-blue-800 dark:hover:bg-blue-950/20"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 transition-colors group-hover:bg-blue-100 dark:bg-blue-950/40 dark:group-hover:bg-blue-900/40">
                <Files className="h-5 w-5 text-blue-600 dark:text-blue-400" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-xs font-bold text-slate-800 dark:text-slate-100">
                  Evrak Akışı & İnceleme
                </div>
                <p className="mt-1 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                  Dosyadaki tüm belgeleri ve imzalı evrakları tek ekranda
                  inceleyin
                </p>
              </div>
              <ChevronRight className="mt-1 h-4 w-4 shrink-0 text-slate-300 transition-transform group-hover:translate-x-0.5 group-hover:text-blue-500 dark:text-slate-600" />
            </Link>

            <Link
              to="/notlar"
              className="group flex min-w-0 items-start gap-3 rounded-xl border border-slate-200/80 bg-white p-3 transition-colors duration-200 hover:border-blue-300 hover:bg-blue-50/60 dark:border-slate-700/70 dark:bg-slate-900/40 dark:hover:border-blue-800 dark:hover:bg-blue-950/20"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 transition-colors group-hover:bg-blue-100 dark:bg-blue-950/40 dark:group-hover:bg-blue-900/40">
                <CheckSquare className="h-5 w-5 text-blue-600 dark:text-blue-400" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-xs font-bold text-slate-800 dark:text-slate-100">
                  Notlar & To-Do
                </div>
                <p className="mt-1 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                  Notlarını ve görevlerini takip et
                </p>
              </div>
              <ChevronRight className="mt-1 h-4 w-4 shrink-0 text-slate-300 transition-transform group-hover:translate-x-0.5 group-hover:text-blue-500 dark:text-slate-600" />
            </Link>
          </div>
        </div>
      </div>

      <IcsExportModal
        isOpen={isCalendarModalOpen}
        onClose={() => setIsCalendarModalOpen(false)}
        initialDosyaId={activeDosya?.id ?? null}
        initialDosyaLabel={activeDosya?.temin_no || activeDosya?.konu}
      />
    </div>
  );
}
