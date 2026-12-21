import type { ReactNode } from "react";

/** Belge durumu: 0 Üretilmedi → 1 Taslak → 2 İmzada → 3 İmzalı */
export type DocStatus = 0 | 1 | 2 | 3;

/** Belgenin ihtiyaç duyabileceği ön koşul anahtarları */
export type ReqKey = "yetkili";

export interface Stage {
  n: string;
  short: string;
}

export interface StageColor {
  ring: string;
  circle: string;
  bar: string;
  glow: string;
}

export interface Firm {
  n: string;
  v: string;
  t: number;
}

export interface Doc {
  id: number;
  n: string;
  s: number;
  st: DocStatus;
  req?: ReqKey;
}

export interface Requirement {
  t: string;
  why: string;
  ok: boolean;
  optional: boolean;
  label: string;
  opts: string[];
}

export interface Todo {
  t: string;
  done: boolean;
}

export interface ToastMsg {
  m: string;
  u?: () => void;
}

export type Durum = "devam" | "tamamlandi";

export interface Kalem {
  ad: string;
  tur: string;
  miktar: string;
  kdv: number;
}

export type BtnVariant = "default" | "primary" | "success" | "ghost";

export const PATHS = {
  check: "M20 6 9 17l-5-5",
  plus: "M12 5v14M5 12h14",
  x: "M18 6 6 18M6 6l12 12",
  alert:
    "M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0zM12 9v4M12 17h.01",
  info: "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 16v-4M12 8h.01",
  file:
    "M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M9 13h6M9 17h6",
  printer:
    "M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2M6 14h12v8H6z",
  send: "m22 2-7 20-4-9-9-4zM22 2 11 13",
  wallet:
    "M20 12V8H6a2 2 0 0 1 0-4h12v4M4 6v12a2 2 0 0 0 2 2h14v-4M18 12a2 2 0 0 0 0 4h4v-4z",
  external:
    "M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6",
  layers: "m12 2 10 5-10 5L2 7zM2 17l10 5 10-5M2 12l10 5 10-5",
  trophy:
    "M6 9H4.5a2.5 2.5 0 0 1 0-5H6M18 9h1.5a2.5 2.5 0 0 0 0-5H18M4 22h16M10 14.7V17c0 .6-.5 1-1.2 1.2C7.8 18.8 7 20.2 7 22M14 14.7V17c0 .6.5 1 1.2 1.2 1 .6 1.8 2 1.8 3.8M18 2H6v7a6 6 0 0 0 12 0z",
  trend: "m22 7-8.5 8.5-5-5L2 17M16 7h6v6",
  chevron: "m9 18 6-6-6-6",
  bolt: "M13 2 3 14h9l-1 8 10-12h-9z",
  search: "m21 21-4.3-4.3M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16z",
  upload: "M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12",
  lock: "M7 11V7a5 5 0 0 1 10 0v4M5 11h14v10H5z",
  unlock: "M7 11V7a5 5 0 0 1 9.9-1M5 11h14v10H5z",
} as const;

export type IconName = keyof typeof PATHS;

export interface Aksiyon {
  id: string;
  label: string;
  icon?: IconName;
  v?: BtnVariant;
}

export interface QuickTool {
  id: string;
  title: string;
  subtitle: string;
  to: string;
  tone?: "blue" | "amber" | "indigo" | "emerald" | "purple";
}

export interface DosyaViewModel {
  baslik: string;
  dosyaNo: string;
  birim: string;
  tur: "Mal" | "Hizmet" | "Yapım";
  durum: Durum;
  tarihler: { acilis: string; sonTeklif: string; teslim: string };
  yaklasikMaliyet: number;
  kalemler: Kalem[];
  asamalar: Stage[];
  firmalar: Firm[];
  kazananIndex: number;
  belgeler: Doc[];
  onKosullar: Record<ReqKey, Requirement>;
  yapilacaklar: Todo[];
  aksiyonlar?: Aksiyon[];
}

export interface DosyaMerkeziProps {
  vm: DosyaViewModel;
  onChange?: (vm: DosyaViewModel) => void;
  onBelgeAc?: (d: Doc) => void;
  onBelgeYazdir?: (d: Doc) => void;
  onAksiyon?: (id: string) => void;
  onKaydet?: (vm: DosyaViewModel) => void;
  onOpenStage?: (stageNo: number) => void;
  onManageBelgeler?: () => void;
  belgeYonetimSlot?: ReactNode;
  quickTools?: QuickTool[];
  onQuickTool?: (tool: QuickTool) => void;
  renderBelgeOnizleme?: (d: Doc) => ReactNode;
  belgelerSlot?: ReactNode;
  notlarSlot?: ReactNode;
}

export const STAGES: Stage[] = [
  { n: "İhtiyaç, Maliyet ve Onay", short: "İhtiyaç & Onay" },
  { n: "Piyasa Fiyat Araştırması", short: "Fiyat Araştırması" },
  { n: "Yüklenici ve Sipariş", short: "Yüklenici & Sipariş" },
  { n: "Muayene, Kabul ve Ödeme", short: "Kabul & Ödeme" },
  { n: "Klasör ve Kapaklar", short: "Klasör & Kapak" },
];

export const FLOW: {
  label: string;
  dot: string;
  badge: string;
  icon: IconName;
}[] = [
  {
    label: "Üretilmedi",
    dot: "bg-slate-400",
    badge:
      "bg-slate-100 text-slate-600 ring-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700",
    icon: "file",
  },
  {
    label: "İmzalı Değil",
    dot: "bg-amber-500",
    badge:
      "bg-amber-50 text-amber-800 ring-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:ring-amber-900",
    icon: "file",
  },
  {
    label: "İmzada",
    dot: "bg-indigo-500",
    badge:
      "bg-indigo-50 text-indigo-700 ring-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:ring-indigo-900",
    icon: "send",
  },
  {
    label: "İmzalı",
    dot: "bg-emerald-500",
    badge:
      "bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-900",
    icon: "check",
  },
];

export const STAGE_C: StageColor[] = [
  {
    ring: "ring-blue-500",
    circle: "bg-blue-600",
    bar: "bg-blue-500",
    glow: "shadow-blue-500/15",
  },
  {
    ring: "ring-violet-500",
    circle: "bg-violet-600",
    bar: "bg-violet-500",
    glow: "shadow-violet-500/15",
  },
  {
    ring: "ring-cyan-500",
    circle: "bg-cyan-600",
    bar: "bg-cyan-500",
    glow: "shadow-cyan-500/15",
  },
  {
    ring: "ring-emerald-500",
    circle: "bg-emerald-600",
    bar: "bg-emerald-500",
    glow: "shadow-emerald-500/15",
  },
  {
    ring: "ring-slate-500",
    circle: "bg-slate-600",
    bar: "bg-slate-500",
    glow: "shadow-slate-500/15",
  },
];

const RAW_DOCS: [string, number, DocStatus, ReqKey?][] = [
  ["İhtiyaç Listesi", 1, 0],
  ["İhtiyaç Talep Formu", 1, 0],
  ["Lüzum Müzekkeresi", 1, 0],
  ["Lüzum Onay Eki", 1, 0],
  ["Harcama Talimatı", 1, 0, "yetkili"],
  ["Doğrudan Temin Onay Belgesi", 1, 0, "yetkili"],
  ["Araştırma Mektubu", 2, 0],
  ["Yaklaşık Maliyet Cetveli", 2, 0],
  ["Piyasa Fiyat Tutanağı", 2, 0],
  ["Sonuç Onay Belgesi", 3, 0, "yetkili"],
  ["Kabul ve Sipariş Formu", 3, 0],
  ["Muayene Kabul Tutanağı", 4, 0],
  ["TİF", 4, 0],
  ["Ödeme Emri", 4, 0, "yetkili"],
  ["Klasör Kapağı", 5, 0],
  ["Dosya Kapağı", 5, 0],
];

export const INITIAL_DOCS: Doc[] = RAW_DOCS.map(([n, s, st, req], id) => ({
  id,
  n,
  s,
  st,
  req,
}));

export const INITIAL_REQ: Record<ReqKey, Requirement> = {
  yetkili: {
    t: "Harcama yetkilisi tanımlı değil",
    why: "Onay, talimat ve ödeme belgelerinin imza sahibi",
    ok: false,
    optional: false,
    label: "Harcama yetkilisi",
    opts: ["Harcama Yetkilisi"],
  },
};

export const SABLONLAR: Record<number, string[]> = {
  1: ["İhtiyaç Talep Formu", "Lüzum Müzekkeresi", "Harcama Talimatı"],
  2: ["Araştırma Mektubu", "Piyasa Fiyat Tutanağı", "Yaklaşık Maliyet Cetveli"],
  3: ["Sonuç Onay Belgesi", "Kabul ve Sipariş Formu", "Sözleşme"],
  4: ["Muayene Kabul Tutanağı", "TİF", "Ödeme Emri"],
  5: ["Klasör Kapağı", "Dosya Kapağı", "İçindekiler"],
};

export const DEFAULT_AKSIYONLAR: Aksiyon[] = [
  { id: "mali", label: "Mali İşlemler & Ödeme", icon: "wallet", v: "success" },
  { id: "yazdir", label: "Yazdır", icon: "printer" },
];

export const fmt = (n: number): string =>
  n.toLocaleString("tr-TR", { minimumFractionDigits: 2 }) + " ₺";
