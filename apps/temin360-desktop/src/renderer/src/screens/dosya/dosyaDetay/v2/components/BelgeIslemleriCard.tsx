import React from "react";
import {
  ChevronRight,
  CreditCard,
  FileCheck2,
  FileSignature,
  FileSpreadsheet,
  Hammer,
  ShieldCheck,
  Truck,
  Users,
} from "lucide-react";
import { cn } from "../../../../../utils/cn";

export interface BelgeIslemleriCardProps {
  firmalarCount: number;
  onOpenPiyasaSection: (section: "firms" | "matrix") => void;
  onOpenBelgeler: () => void;
  onOpenSozlesme: () => void;
  onOpenTutanaklar: () => void;
  onOpenHakedis: () => void;
  onOpenFatura: () => void;
}

export function BelgeIslemleriCard({
  firmalarCount,
  onOpenPiyasaSection,
  onOpenBelgeler,
  onOpenSozlesme,
  onOpenTutanaklar,
  onOpenHakedis,
  onOpenFatura,
}: BelgeIslemleriCardProps): React.JSX.Element {
  const actions = [
    {
      label:
        firmalarCount > 0
          ? `İstekli Firmalar (${firmalarCount})`
          : "İstekli Firmalar",
      sub: "Teklifler sekmesinde firma ve fiyat yönet",
      icon: Users,
      color: "bg-amber-500 text-white",
      onClick: () => onOpenPiyasaSection("firms"),
    },
    {
      label: "Sipariş Formu Oluştur",
      sub: "Belgeler sekmesinden sipariş belgesi üretin",
      icon: FileCheck2,
      color: "bg-blue-600 text-white",
      onClick: onOpenBelgeler,
    },
    {
      label: "Teslimat Kaydı Ekle",
      sub: "Tutanaklar sekmesinde teslim belgelerini açın",
      icon: Truck,
      color: "bg-sky-500 text-white",
      onClick: onOpenTutanaklar,
    },
    {
      label: "Muayene ve Kabul Tutanağı",
      sub: "Tutanaklar sekmesinde komisyon tutanağı açın",
      icon: ShieldCheck,
      color: "bg-indigo-600 text-white",
      onClick: onOpenTutanaklar,
    },
    {
      label: "Hakediş Ekle",
      sub: "Hakediş sekmesinde kayıt oluşturun",
      icon: Hammer,
      color: "bg-teal-600 text-white",
      onClick: onOpenHakedis,
    },
    {
      label: "Fatura Ekle",
      sub: "Fatura ve ödeme bilgilerini kaydedin",
      icon: CreditCard,
      color: "bg-emerald-600 text-white",
      onClick: onOpenFatura,
    },
    {
      label: "Sözleşme (Varsa)",
      sub: "Sözleşme sekmesinde belgeleri açın",
      icon: FileSignature,
      color: "bg-violet-600 text-white",
      onClick: onOpenSozlesme,
    },
  ];

  return (
    <section className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900 lg:col-span-3 flex flex-col">
      <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
        <FileSpreadsheet className="h-4 w-4 text-blue-600 dark:text-blue-400" />
        Belge İşlemleri
      </h2>

      <div className="flex flex-col gap-2">
        {actions.map((action) => {
          const ActionIcon = action.icon;
          return (
            <button
              key={action.label}
              type="button"
              onClick={action.onClick}
              className="group flex items-center justify-between gap-2.5 rounded-xl border border-slate-200/80 bg-slate-50/60 p-2.5 text-left hover:border-blue-300 hover:bg-blue-50/40 dark:border-slate-800 dark:bg-slate-850/60 dark:hover:border-blue-700 cursor-pointer transition-all"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className={cn(
                    "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg shadow-2xs",
                    action.color,
                  )}
                >
                  <ActionIcon className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <span className="block truncate text-xs font-bold text-slate-800 dark:text-slate-100">
                    {action.label}
                  </span>
                  <span className="block truncate text-[10px] text-slate-500 dark:text-slate-400">
                    {action.sub}
                  </span>
                </div>
              </div>
              <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-400 group-hover:text-blue-600" />
            </button>
          );
        })}
      </div>
    </section>
  );
}
