import React, { useEffect } from "react";
import { useNavigate, useSearch } from "@tanstack/react-router";
import {
  ArrowLeft,
  ArrowUpRight,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  FolderOpen,
  Layers,
  SearchCheck,
  Truck,
} from "lucide-react";
import { APP_ROUTES } from "../../../../constants/routeConstants";
import { useTabStore } from "../../../../store/tabStore";
import { useWorkspaceStore } from "../../../../store/workspaceStore";

interface StepColumnConfig {
  step: number;
  badge: string;
  title: string;
  subtitle: string;
  route: string;
  accentClasses: string;
  badgeClasses: string;
  icon: React.ComponentType<{ className?: string }>;
}

const FOUR_STEP_COLUMNS: StepColumnConfig[] = [
  {
    step: 1,
    badge: "1. AŞAMA",
    title: "İhtiyaç & Hazırlık",
    subtitle: "İhtiyaç Listesi, Talep Formu, Lüzum Müzekkeresi & Başlangıç Onayı",
    route: APP_ROUTES.HAZIRLIK_VE_IHTIYAC,
    accentClasses:
      "border-blue-200/80 dark:border-blue-800/60 bg-blue-50/40 dark:bg-blue-950/20",
    badgeClasses:
      "bg-blue-100 text-blue-700 dark:bg-blue-900/50 dark:text-blue-300",
    icon: FileText,
  },
  {
    step: 2,
    badge: "2. AŞAMA",
    title: "Piyasa Fiyat Araştırması",
    subtitle: "Araştırma Görevlendirmesi, Teklif Mektubu, Yaklaşık Maliyet & PFA Tutanağı",
    route: APP_ROUTES.PIYASA_FIYAT_ARASTIRMASI,
    accentClasses:
      "border-emerald-200/80 dark:border-emerald-800/60 bg-emerald-50/40 dark:bg-emerald-950/20",
    badgeClasses:
      "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300",
    icon: SearchCheck,
  },
  {
    step: 3,
    badge: "3. AŞAMA",
    title: "Yüklenici & Sipariş İşlemleri",
    subtitle: "Onay Belgesi, Sözleşme / Sipariş Yazısı, Tebligat & Teminat Evrakları",
    route: APP_ROUTES.SIPARIS_VE_SOZLESME,
    accentClasses:
      "border-amber-200/80 dark:border-amber-800/60 bg-amber-50/40 dark:bg-amber-950/20",
    badgeClasses:
      "bg-amber-100 text-amber-700 dark:bg-amber-900/50 dark:text-amber-300",
    icon: Truck,
  },
  {
    step: 4,
    badge: "4. AŞAMA",
    title: "Muayene, Kabul & Ödeme",
    subtitle: "Teslim Tesellüm / Kabul Tutanağı, TİF, Harcama Pusulası & MİF / ÖEB",
    route: APP_ROUTES.KABUL_VE_ODEME,
    accentClasses:
      "border-purple-200/80 dark:border-purple-800/60 bg-purple-50/40 dark:bg-purple-950/20",
    badgeClasses:
      "bg-purple-100 text-purple-700 dark:bg-purple-900/50 dark:text-purple-300",
    icon: ClipboardCheck,
  },
];

export function DosyaBelgeYonetimiScreen(): React.JSX.Element {
  const navigate = useNavigate();
  const search = useSearch({ strict: false }) as { dosyaId?: number | string };
  const { addTab } = useTabStore();
  const activeDosyaId = useWorkspaceStore((s) => s.activeDosyaId);
  const setActiveDosyaId = useWorkspaceStore((s) => s.setActiveDosyaId);

  const queryDosyaId = search?.dosyaId ? Number(search.dosyaId) : null;
  const resolvedDosyaId =
    queryDosyaId && !Number.isNaN(queryDosyaId) ? queryDosyaId : activeDosyaId;

  useEffect(() => {
    if (resolvedDosyaId && resolvedDosyaId !== activeDosyaId) {
      setActiveDosyaId(resolvedDosyaId);
    }
  }, [resolvedDosyaId, activeDosyaId, setActiveDosyaId]);

  const handleNavigate = (route: string): void => {
    addTab(route);
    navigate({ to: route });
  };

  return (
    <div className="w-full max-w-[1600px] mx-auto px-4 sm:px-6 py-5 space-y-5">
      {/* Üst Başlık & Geri Dönüş */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-xs">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => handleNavigate(APP_ROUTES.TAKIP)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Dosya Detayına Dön</span>
          </button>

          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <FolderOpen className="w-4.5 h-4.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
                <span>Belgeleri Düzenle &amp; Yönet</span>
              </h1>
              {resolvedDosyaId && (
                <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 border border-indigo-200/80 dark:border-indigo-800/60">
                  Aktif Dosya #{resolvedDosyaId}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Doğrudan temin sürecindeki 4 temel aşamaya ait belgeleri üretmek ve yönetmek için tanımlanan çalışma alanı.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 border border-slate-200/80 dark:border-slate-700">
            <Layers className="w-3.5 h-3.5 text-indigo-500" />
            <span>4 Adımlı Belge Görünümü</span>
          </span>
        </div>
      </div>

      {/* 4 Adımlı Ekran İskeleti */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        {FOUR_STEP_COLUMNS.map((col) => {
          const Icon = col.icon;
          return (
            <section
              key={col.step}
              className={`rounded-2xl border p-4 flex flex-col justify-between gap-4 min-h-[340px] ${col.accentClasses}`}
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-md ${col.badgeClasses}`}
                  >
                    {col.badge}
                  </span>
                  <Icon className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
                </div>

                <div>
                  <h2 className="text-sm font-extrabold text-slate-900 dark:text-slate-100">
                    {col.title}
                  </h2>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                    {col.subtitle}
                  </p>
                </div>

                {/* Belge üretim/yönetim kartları için ayrılmış içerik alanı */}
                <div className="rounded-xl border border-dashed border-slate-300/90 dark:border-slate-700 bg-white/80 dark:bg-slate-900/70 p-4 text-xs text-slate-500 dark:text-slate-400 flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                  <span>
                    {col.step}. adım belgeleri ve toplu üretim kontrolleri bu alanın içinde yapılandırılabilir.
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => handleNavigate(col.route)}
                className="w-full inline-flex items-center justify-between px-3 py-2 rounded-xl text-xs font-bold bg-white hover:bg-slate-50 text-slate-700 dark:bg-slate-900 dark:hover:bg-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer"
              >
                <span>{col.step}. Aşamaya Git</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </section>
          );
        })}
      </div>
    </div>
  );
}

export default DosyaBelgeYonetimiScreen;
