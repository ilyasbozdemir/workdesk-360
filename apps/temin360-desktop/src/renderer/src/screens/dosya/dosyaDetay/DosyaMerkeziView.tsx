import {
  type ButtonHTMLAttributes,
  Fragment,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from "react";

/* ═════════════════════════ TİPLER ═════════════════════════ */

/** Belge durumu: 0 Üretilmedi → 1 Taslak → 2 İmzada → 3 İmzalı */
export type DocStatus = 0 | 1 | 2 | 3;
/** Belgenin ihtiyaç duyabileceği ön koşul anahtarları */
export type ReqKey = "yetkili";

export interface Stage {
  n: string;
  short: string;
}
interface StageColor {
  ring: string;
  circle: string;
  bar: string;
  glow: string;
}
export interface Firm {
  n: string;
  v: string;
  t: number;
} // ad, vergi no, teklif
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
/** Alt bildirim: u (undo) varsa "Geri al" butonu çıkar */
interface ToastMsg {
  m: string;
  u?: () => void;
}

/** Dosya durumu: Yönetim panelindeki "Durum" select'ine bağlanır */
export type Durum = "devam" | "tamamlandi";
/** 1. aşamadaki kalem tablosunun bir satırı */
export interface Kalem {
  ad: string;
  tur: string;
  miktar: string;
  kdv: number;
}
/** Başlıktaki aksiyon düğmesi (Mali Masaya Aktar, Yazdır…). Liste vm'den gelir; tıklanınca onAksiyon(id) çağrılır */
export interface Aksiyon {
  id: string;
  label: string;
  icon?: IconName;
  v?: BtnVariant;
}

/** Bileşenin TEK veri kaynağı: ekranda görünen her şey buradan okunur */
export interface DosyaViewModel {
  baslik: string;
  dosyaNo: string;
  birim: string;
  tur: "Mal" | "Hizmet" | "Yapım";
  durum: Durum; // Durum select'i
  tarihler: { acilis: string; sonTeklif: string; teslim: string }; // "YYYY-AA-GG" (date input biçimi)
  yaklasikMaliyet: number;
  kalemler: Kalem[];
  asamalar: Stage[];
  firmalar: Firm[];
  kazananIndex: number;
  belgeler: Doc[];
  onKosullar: Record<ReqKey, Requirement>;
  yapilacaklar: Todo[];
  aksiyonlar?: Aksiyon[]; // verilmezse DEFAULT_AKSIYONLAR kullanılır
}
export interface QuickTool {
  id: string;
  title: string;
  subtitle: string;
  to: string;
  tone?: "blue" | "amber" | "indigo" | "emerald" | "purple";
}

/** Bileşenin dış sözleşmesi */
export interface DosyaMerkeziProps {
  vm: DosyaViewModel; // gösterilecek veri
  onChange?: (vm: DosyaViewModel) => void; // her değişiklikte YENİ vm (kontrollü bileşen)
  onBelgeAc?: (d: Doc) => void; // belge satırındaki "Aç"
  onBelgeYazdir?: (d: Doc) => void; // Belgeler sayfasındaki "Yazdır"
  onAksiyon?: (id: string) => void; // başlıktaki düğmeler
  onKaydet?: (vm: DosyaViewModel) => void; // Yönetim → "Kaydet"
  onOpenStage?: (stageNo: number) => void; // Seçili aşamanın gerçek çalışma ekranına git
  quickTools?: QuickTool[]; // Klasik Takip'ten birleştirilen Hızlı Araçlar
  onQuickTool?: (tool: QuickTool) => void;
  renderBelgeOnizleme?: (d: Doc) => ReactNode; // Gerçek DocumentEngine önizleme bileşeni
}

/* ═════════════════════════ VERİ (tek kaynak) ═════════════════════════ */

// 5 aşamalı süreç
export const STAGES: Stage[] = [
  { n: "İhtiyaç, Maliyet ve Onay", short: "İhtiyaç & Onay" },
  { n: "Piyasa Fiyat Araştırması", short: "Fiyat Araştırması" },
  { n: "Yüklenici ve Sipariş", short: "Yüklenici & Sipariş" },
  { n: "Muayene, Kabul ve Ödeme", short: "Kabul & Ödeme" },
  { n: "Klasör ve Kapaklar", short: "Klasör & Kapak" },
];

// İkon yolları (SVG path). IconName tipi buradan türetilir.
const PATHS = {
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
} as const;
type IconName = keyof typeof PATHS;

// Durum akışı: her durumun etiketi, nokta rengi, rozet sınıfı ve ikonu
const FLOW: { label: string; dot: string; badge: string; icon: IconName }[] = [
  {
    label: "Üretilmedi",
    dot: "bg-slate-400",
    badge:
      "bg-slate-100 text-slate-600 ring-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700",
    icon: "file",
  },
  {
    label: "Taslak",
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

// Aşama renk paleti (aşama sırasıyla eşleşir)
const STAGE_C: StageColor[] = [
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
    ring: "ring-amber-500",
    circle: "bg-amber-600",
    bar: "bg-amber-500",
    glow: "shadow-amber-500/15",
  },
  {
    ring: "ring-slate-500",
    circle: "bg-slate-600",
    bar: "bg-slate-500",
    glow: "shadow-slate-500/15",
  },
];

const YM = 75000; // Yaklaşık maliyet (₺)

// Piyasa araştırmasındaki firma teklifleri
const FIRMS: Firm[] = [
  { n: "Firma A Reklam", v: "2956395292", t: 68500 },
  { n: "Firma B Ajans", v: "2833699413", t: 71200 },
  { n: "Firma C Yapı Ticaret A.Ş.", v: "1231025356", t: 64900 },
];

// [belge adı, aşama, başlangıç durumu, (varsa) ön koşul]
const RAW_DOCS: [string, number, DocStatus, ReqKey?][] = [
  ["İhtiyaç Listesi Cetveli", 1, 3],
  ["İhtiyaç Talep Formu", 1, 2],
  ["Lüzum Müzekkeresi", 1, 1],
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

// Ön koşullar: ok=false ise ilgili belgeler "Eksik" olarak kilitlenir
export const INITIAL_REQ: Record<ReqKey, Requirement> = {
  yetkili: {
    t: "Harcama yetkilisi tanımlı değil",
    why: "Onay, talimat ve ödeme belgelerinin imza sahibi",
    ok: false,
    optional: false,
    label: "Harcama yetkilisi",
    opts: ["Ahmet ARI — Belediye Başkanı", "Ali VELİ — Fen İşleri Müdürü"],
  },
};

// Para birimi biçimlendirici (TR yerel ayarı)
const fmt = (n: number): string =>
  n.toLocaleString("tr-TR", { minimumFractionDigits: 2 }) + " ₺";

/* ═════════════════════════ UI TEMEL PARÇALAR ═════════════════════════ */

/** SVG ikon — PATHS içindeki isimle çağrılır */
const Icon = (
  { name, className = "size-4" }: { name: IconName; className?: string },
) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={`shrink-0 ${className}`}
    aria-hidden="true"
  >
    <path d={PATHS[name]} />
  </svg>
);

type BtnVariant = "default" | "primary" | "success" | "ghost";
const BTN: Record<BtnVariant, string> = {
  default:
    "bg-white text-slate-700 ring-1 ring-inset ring-slate-300 hover:bg-slate-50 dark:bg-slate-800 dark:text-slate-100 dark:ring-slate-600 dark:hover:bg-slate-700",
  primary:
    "bg-gradient-to-b from-blue-500 to-blue-600 text-white shadow-sm shadow-blue-600/30 hover:from-blue-400 hover:to-blue-500",
  success:
    "bg-gradient-to-b from-emerald-500 to-emerald-600 text-white shadow-sm shadow-emerald-600/30 hover:from-emerald-400 hover:to-emerald-500",
  ghost:
    "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-700",
};

/** Düğme: v=varyant, icon=baştaki ikon */
interface BtnProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  v?: BtnVariant;
  icon?: IconName;
}
const Btn = (
  { v = "default", icon, children, className = "", ...p }: BtnProps,
) => (
  <button
    type="button"
    {...p}
    className={`inline-flex min-h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 md:min-h-8 ${
      BTN[v]
    } ${className}`}
  >
    {icon && <Icon name={icon} className="size-3.5" />}
    {children}
  </button>
);

/** Küçük durum rozeti (isteğe bağlı renkli nokta ile) */
const Badge = (
  { cls, dot, children }: { cls: string; dot?: string; children: ReactNode },
) => (
  <span
    className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${cls}`}
  >
    {dot && <i className={`size-1.5 rounded-full ${dot}`} />}
    {children}
  </span>
);

/** Başlıklı kart kabuğu; aside başlığın sağındaki alan */
const Card = (
  { title, aside, children, className = "" }: {
    title?: string;
    aside?: ReactNode;
    children: ReactNode;
    className?: string;
  },
) => (
  <section
    className={`overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_1px_3px_rgba(15,23,42,0.05),0_4px_12px_rgba(15,23,42,0.03)] transition-shadow hover:shadow-[0_2px_6px_rgba(15,23,42,0.06),0_8px_20px_rgba(15,23,42,0.04)] dark:border-slate-700/70 dark:bg-slate-800/95 dark:shadow-none ${className}`}
  >
    {title && (
      <header className="flex items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/70 px-3.5 py-2.5 dark:border-slate-700/70 dark:bg-slate-800/80">
        <h2 className="flex items-center gap-2 text-[13px] font-bold tracking-tight text-slate-900 dark:text-white">
          <i className="h-4 w-1 rounded-full bg-gradient-to-b from-blue-500 to-indigo-600" />
          {title}
        </h2>
        <div className="text-xs text-slate-500 dark:text-slate-400">
          {aside}
        </div>
      </header>
    )}
    <div className="p-3.5">{children}</div>
  </section>
);

/** Bilgi / uyarı kutusu (warn = sarı, info = mavi) */
const Callout = (
  { tone = "warn", icon = "alert", children, action }: {
    tone?: "warn" | "info";
    icon?: IconName;
    children: ReactNode;
    action?: ReactNode;
  },
) => (
  <div
    className={`flex items-start gap-2.5 rounded-lg px-3 py-2 text-xs ${
      tone === "warn"
        ? "bg-amber-50 text-amber-900 ring-1 ring-amber-200 dark:bg-amber-950/50 dark:text-amber-200 dark:ring-amber-900"
        : "bg-blue-50 text-blue-900 ring-1 ring-blue-200 dark:bg-blue-950/50 dark:text-blue-200 dark:ring-blue-900"
    }`}
  >
    <Icon name={icon} className="mt-px size-4" />
    <div className="flex-1">{children}</div>
    {action}
  </div>
);

/** Etiketli form alanı sarmalayıcısı */
const Field = ({ label, children }: { label: string; children: ReactNode }) => (
  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
    {label}
    {children}
  </label>
);
const INPUT =
  "mt-1 block w-full rounded-lg border-0 bg-white px-2.5 py-1.5 text-base text-slate-900 sm:text-sm ring-1 ring-inset ring-slate-300 placeholder:text-slate-400 focus:ring-2 focus:ring-blue-500 dark:bg-slate-900 dark:text-slate-100 dark:ring-slate-600";

/** Yatay kaydırmalı basit tablo; "Teklif"/"Tutar" sütunları sağa yaslanır */
const Table = ({ head, children }: { head: string[]; children: ReactNode }) => (
  <div className="-mx-4 overflow-x-auto px-4">
    <table className="w-full min-w-[420px] text-left text-xs">
      <thead>
        <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-700 dark:text-slate-400">
          {head.map((h, i) => (
            <th
              key={h + i}
              className={`py-2 pr-3 font-medium ${
                h === "Teklif" || h === "Tutar" ? "text-right" : ""
              }`}
            >
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-100 dark:divide-slate-700/60 [&_td]:py-2.5 [&_td]:pr-3 [&_tr]:hover:bg-slate-50 dark:[&_tr]:hover:bg-slate-700/30">
        {children}
      </tbody>
    </table>
  </div>
);

/* ═════════════════════════ KONTROL ALANI ═════════════════════════ */

/** Dosya kontrol çubuğu: ön koşul durumu, canlı özet ve tetiklendikçe açılan araç paneli */
function ControlBar({
  req,
  kalemCount,
  firmCount,
  signedCount,
  totalDocs,
  onFix,
  quickTools,
  onQuickTool,
}: {
  req: Record<ReqKey, Requirement>;
  kalemCount: number;
  firmCount: number;
  signedCount: number;
  totalDocs: number;
  onFix: (k: ReqKey) => void;
  quickTools?: QuickTool[];
  onQuickTool?: (tool: QuickTool) => void;
}) {
  const [toolsOpen, setToolsOpen] = useState(false);
  const missingReq = (Object.entries(req) as [ReqKey, Requirement][]).filter(
    ([, r]) => !r.ok && !r.optional,
  );

  return (
    <div className="mb-2.5 rounded-2xl border border-slate-200/80 bg-white px-3.5 py-2 shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:border-slate-700/70 dark:bg-slate-800/95">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 font-bold tracking-tight text-slate-800 dark:text-slate-100">
            <span className="grid size-6 place-items-center rounded-lg bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400">
              <Icon name="layers" className="size-3.5" />
            </span>
            Kontrol Alanı
          </span>
          <span className="h-4 w-px bg-slate-200 dark:bg-slate-700" />
          {missingReq.length > 0
            ? (
              missingReq.map(([key, r]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => onFix(key)}
                  className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 text-[11px] font-semibold text-rose-700 ring-1 ring-rose-200 transition hover:bg-rose-100 cursor-pointer dark:bg-rose-950/50 dark:text-rose-300 dark:ring-rose-900"
                >
                  <Icon name="alert" className="size-3" />
                  Eksik: {r.t}
                </button>
              ))
            )
            : (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:ring-emerald-900">
                <Icon name="check" className="size-3" />
                Ön koşullar tamam
              </span>
            )}
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600 tabular-nums dark:bg-slate-700/70 dark:text-slate-300">
            {kalemCount} kalem · {firmCount} teklif · {signedCount}/{totalDocs}
            {" "}
            imzalı
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {quickTools && quickTools.length > 0 && (
            <Btn
              v={toolsOpen ? "primary" : "default"}
              icon="bolt"
              onClick={() => setToolsOpen((o) => !o)}
              aria-expanded={toolsOpen}
            >
              Araçlar &amp; Modüller
            </Btn>
          )}
        </div>
      </div>

      {/* Tetiklendikçe açılan araç paneli */}
      {toolsOpen && quickTools && quickTools.length > 0 && (
        <div className="mt-3 grid grid-cols-1 gap-2 border-t border-slate-100 pt-3 sm:grid-cols-2 lg:grid-cols-3 dark:border-slate-700/70">
          {quickTools.map((tool) => (
            <button
              key={tool.id}
              type="button"
              onClick={() => {
                setToolsOpen(false);
                onQuickTool?.(tool);
              }}
              className="group flex min-w-0 items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 py-2 text-left transition-colors hover:border-blue-300 hover:bg-blue-50/60 cursor-pointer dark:border-slate-700 dark:bg-slate-900/50 dark:hover:border-blue-700 dark:hover:bg-blue-950/30"
            >
              <div className="min-w-0">
                <div className="truncate text-xs font-semibold text-slate-800 dark:text-slate-100">
                  {tool.title}
                </div>
                <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                  {tool.subtitle}
                </div>
              </div>
              <Icon
                name="chevron"
                className="size-3.5 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-blue-500"
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/* ═════════════════════════ AŞAMA ÇUBUĞU ═════════════════════════ */

/** Üstte yapışkan 5 aşama sekmesi; her aşamada imzalı/toplam ilerleme çubuğu */
function StageStepper(
  { stages, docs, sel, onSelect }: {
    stages: Stage[];
    docs: Doc[];
    sel: number;
    onSelect: (n: number) => void;
  },
) {
  return (
    <nav
      aria-label="Süreç aşamaları"
      title="← → tuşlarıyla aşama değiştir"
      className="sticky top-0 z-10 -mx-2 mb-3 flex snap-x gap-2 overflow-x-auto bg-slate-100/80 px-2 py-2 backdrop-blur-md dark:bg-slate-900/80 md:mx-0 md:px-0"
    >
      {stages.map((s, i) => {
        const no = i + 1;
        const list = docs.filter((d) => d.s === no);
        const done = list.filter((d) => d.st === 3).length;
        const complete = done === list.length; // tüm belgeler imzalı mı?
        const active = sel === no;
        const c = STAGE_C[i % STAGE_C.length];
        return (
          <button
            key={no}
            type="button"
            onClick={() => onSelect(no)}
            aria-current={active ? "step" : undefined}
            className={`group min-w-[160px] shrink-0 snap-start sm:min-w-[180px] rounded-xl px-3 py-2.5 text-left transition md:min-w-0 md:flex-1 ${
              active
                ? `bg-white shadow-lg ${c.glow} ring-2 ${c.ring} dark:bg-slate-800`
                : "bg-white/60 ring-1 ring-slate-900/5 hover:bg-white dark:bg-slate-800/50 dark:ring-white/10 dark:hover:bg-slate-800"
            }`}
          >
            <div className="flex items-center gap-2.5">
              <span
                className={`grid size-6 shrink-0 place-items-center rounded-full text-[11px] font-bold ${
                  complete
                    ? "bg-emerald-500 text-white"
                    : active
                    ? `${c.circle} text-white`
                    : "bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-300"
                }`}
              >
                {complete ? <Icon name="check" className="size-3.5" /> : no}
              </span>
              <div className="min-w-0">
                <div className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                  {s.short}
                </div>
                <div className="text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                  {done}/{list.length} imzalı
                </div>
              </div>
            </div>
            <div className="mt-2 h-1 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
              <i
                className={`block h-full rounded-full transition-all ${
                  complete ? "bg-emerald-500" : c.bar
                }`}
                style={{ width: `${(done / list.length) * 100}%` }}
              />
            </div>
          </button>
        );
      })}
    </nav>
  );
}

/* ═════════════════════════ SOL: AŞAMA ÇALIŞMA ALANI ═════════════════════════ */

interface WorkAreaProps {
  stages: Stage[];
  firms: Firm[];
  ym: number;
  kalemler: Kalem[];
  sel: number;
  win: number;
  setWin: (i: number) => void;
  toast: (m: string, u?: () => void) => void;
  onOpenStage?: (stageNo: number) => void;
}

/** Seçili aşamaya göre içerik değişir: kalemler, teklifler, sipariş, kabul, kapaklar */
function WorkArea(
  { stages, firms, ym, kalemler, sel, win, setWin, toast, onOpenStage }:
    WorkAreaProps,
) {
  const w = firms[win] ?? firms[0] ?? null; // kazanan firma
  return (
    <Card
      title={`${sel}. ${stages[sel - 1].n}`}
      aside={onOpenStage
        ? (
          <Btn
            v="primary"
            icon="external"
            onClick={() => onOpenStage(sel)}
          >
            Aşamaya Git
          </Btn>
        )
        : sel === 1 && (
          <Btn
            v="primary"
            icon="plus"
            onClick={() => toast("Kalem ekleme açıldı")}
          >
            Kalem ekle
          </Btn>
        )}
    >
      {/* 1) İhtiyaç: kalem listesi + yaklaşık maliyet */}
      {sel === 1 && (
        <div className="space-y-3">
          <Table head={["#", "Kalem", "Tür", "Miktar", "KDV"]}>
            {kalemler.map((k, i) => (
              <tr key={k.ad + i}>
                <td className="text-slate-400">{i + 1}</td>
                <td className="font-medium">{k.ad}</td>
                <td>{k.tur}</td>
                <td className="tabular-nums">{k.miktar}</td>
                <td className="tabular-nums">%{k.kdv}</td>
              </tr>
            ))}
          </Table>
          <Callout tone="info" icon="info">
            Yaklaşık maliyet <b className="tabular-nums">{fmt(ym)}</b>{" "}
            · en düşük esası
          </Callout>
        </div>
      )}

      {/* 2) Fiyat araştırması: teklifler ve kazanan seçimi */}
      {sel === 2 && (
        <Table head={["Firma", "VKN", "Teklif", ""]}>
          {firms.map((f, i) => (
            <tr key={f.v}>
              <td className="font-medium">
                {f.n}{" "}
                {i === win && (
                  <Badge cls="bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-900">
                    <Icon name="trophy" className="size-3" />Kazanan
                  </Badge>
                )}
              </td>
              <td className="tabular-nums text-slate-500">{f.v}</td>
              <td className="text-right tabular-nums font-medium">
                {fmt(f.t)}
              </td>
              <td className="text-right">
                {i !== win && (
                  <Btn
                    onClick={() => {
                      setWin(i);
                      toast(`${f.n} kazanan yapıldı`);
                    }}
                  >
                    Kazanan yap
                  </Btn>
                )}
              </td>
            </tr>
          ))}
        </Table>
      )}

      {/* 3) Yüklenici ve sipariş: kazanan özeti + ödenek bilgileri */}
      {sel === 3 && (
        <div className="space-y-4">
          <div className="flex items-center gap-3 rounded-lg bg-emerald-50 p-3 ring-1 ring-emerald-200 dark:bg-emerald-950/40 dark:ring-emerald-900">
            <span className="grid size-9 place-items-center rounded-lg bg-emerald-600 text-white">
              <Icon name="trophy" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-semibold">
                {w ? w.n : "Henüz kazanan firma seçilmedi"}
              </div>
              <div className="text-xs text-slate-600 dark:text-slate-300">
                <span className="tabular-nums">{fmt(w?.t ?? 0)}</span>{" "}
                · teslim 7 gün
              </div>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Bütçe yılı">
              <input className={INPUT} defaultValue="2026" />
            </Field>
            <Field label="Ödenek tertibi">
              <input className={INPUT} placeholder="03.2.1.01" />
            </Field>
            <div className="sm:col-span-2">
              <Field label="Kullanılabilir ödenek (₺)">
                <input className={INPUT} placeholder="150.000,00" />
              </Field>
            </div>
          </div>
        </div>
      )}

      {/* 4) Muayene ve kabul: komisyon uyarısı + tutanak tablosu */}
      {sel === 4 && (
        <div className="space-y-3">
          <Callout
            action={
              <Btn onClick={() => toast("Komisyon atama açıldı")}>
                Komisyon ata
              </Btn>
            }
          >
            Muayene ve kabul komisyonu henüz atanmadı.
          </Callout>
          <Table head={["Tutanak", "Tarih", "Karar", "Tutar"]}>
            <tr>
              <td className="tabular-nums">1</td>
              <td className="tabular-nums">12.12.2026</td>
              <td>
                <Badge cls={FLOW[3].badge} dot={FLOW[3].dot}>
                  Kabul edildi
                </Badge>
              </td>
              <td className="text-right tabular-nums font-medium">
                {fmt(w?.t ?? 0)}
              </td>
            </tr>
          </Table>
        </div>
      )}

      {/* 5) Klasör ve kapaklar: önizleme satırları */}
      {sel === 5 && (
        <div className="space-y-2">
          {["Klasör kapağı", "Dosya içindekiler"].map((n) => (
            <div
              key={n}
              className="flex items-center justify-between rounded-xl border border-slate-200/80 bg-slate-50/60 px-3 py-2.5 transition-colors hover:border-blue-300 hover:bg-blue-50/40 dark:border-slate-700/70 dark:bg-slate-900/40"
            >
              <span className="flex items-center gap-2.5 text-xs font-semibold text-slate-800 dark:text-slate-100">
                <span className="grid size-7 place-items-center rounded-lg bg-white text-slate-500 ring-1 ring-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700">
                  <Icon name="file" className="size-3.5" />
                </span>
                {n}
              </span>
              <Btn onClick={() => toast("Önizleme açıldı")}>Önizle</Btn>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

/* ═════════════════════════ ORTA: BELGE ÜRETİMİ ═════════════════════════ */

interface DocumentListProps {
  stages: Stage[];
  docs: Doc[];
  req: Record<ReqKey, Requirement>;
  sel: number;
  all: boolean;
  setAll: (v: boolean) => void;
  onAdvance: (id: number) => void;
  onFix: (k: ReqKey) => void;
  onPack: () => void;
  onOpen: (d: Doc) => void;
  picked: number[];
  setPicked: (ids: number[]) => void;
  onBulk: () => void;
  onPrint: () => void;
}

/** Belge listesi: arama, durum filtresi, toplu seçim, tek tek durum ilerletme */
function DocumentList(
  {
    stages,
    docs,
    req,
    sel,
    all,
    setAll,
    onAdvance,
    onFix,
    onPack,
    onOpen,
    picked,
    setPicked,
    onBulk,
    onPrint,
  }: DocumentListProps,
) {
  const [q, setQ] = useState(""); // arama metni
  const [flt, setFlt] = useState("all"); // durum filtresi: all | blocked | 0..3

  const blocked = (d: Doc) => !!d.req && !req[d.req].ok; // ön koşulu eksik mi?
  const scope = docs.filter((d) => all || d.s === sel); // "Tümü" ya da yalnız seçili aşama
  const match = (d: Doc) =>
    flt === "all" ||
    (flt === "blocked" ? blocked(d) : !blocked(d) && String(d.st) === flt);
  const rows = scope.filter((d) =>
    match(d) &&
    d.n.toLocaleLowerCase("tr").includes(q.trim().toLocaleLowerCase("tr"))
  );

  // Filtre çipleri: [anahtar, etiket, adet]
  const chips: [string, string, number][] = [
    ["all", "Tümü", scope.length],
    ["blocked", "Eksik", scope.filter(blocked).length],
    ...FLOW.map((
      f,
      i,
    ): [string, string, number] => [
      String(i),
      f.label,
      scope.filter((d) => !blocked(d) && d.st === i).length,
    ]),
  ];
  const allPicked = rows.length > 0 && rows.every((d) => picked.includes(d.id));

  // Satır sağındaki işlem düğmesi duruma göre değişir
  const action = (d: Doc) => {
    if (blocked(d)) return <Btn onClick={() => onFix(d.req!)}>Düzelt</Btn>;
    return (
      <>
        {d.st > 0 && (
          <Btn v="ghost" icon="external" onClick={() => onOpen(d)}>Aç</Btn>
        )}
        {d.st === 0 && (
          <Btn v="primary" onClick={() => onAdvance(d.id)}>Oluştur</Btn>
        )}
        {d.st === 1 && (
          <Btn icon="send" onClick={() => onAdvance(d.id)}>İmzaya gönder</Btn>
        )}
        {d.st === 2 && (
          <Btn
            v="success"
            icon="check"
            onClick={() => onAdvance(d.id)}
          >
            İmzalı yap
          </Btn>
        )}
      </>
    );
  };

  const scopes: [boolean, string][] = [[false, `Aşama ${sel}`], [true, "Tümü"]];
  return (
    <Card
      title="Belgeler"
      aside={
        <div
          className="inline-flex rounded-lg bg-slate-100 p-0.5 dark:bg-slate-900"
          role="group"
          aria-label="Kapsam"
        >
          {scopes.map(([v, l]) => (
            <button
              key={l}
              type="button"
              onClick={() => setAll(v)}
              aria-pressed={all === v}
              className={`rounded-md px-2.5 py-1 text-xs font-semibold ${
                all === v
                  ? "bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-white"
                  : "text-slate-500"
              }`}
            >
              {l}
            </button>
          ))}
        </div>
      }
    >
      {/* Arama + toplu seçim + filtre çipleri */}
      <div className="mb-3 space-y-2">
        <div className="flex items-center gap-3">
          <div className="relative flex-1">
            <Icon
              name="search"
              className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-slate-400"
            />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Belge ara…"
              aria-label="Belge ara"
              className="block w-full rounded-lg border-0 bg-white py-1.5 pl-8 pr-2.5 text-base sm:text-sm ring-1 ring-inset ring-slate-300 placeholder:text-slate-400 focus:ring-2 focus:ring-blue-500 dark:bg-slate-900 dark:ring-slate-600"
            />
          </div>
          <label className="flex shrink-0 cursor-pointer items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
            <input
              type="checkbox"
              checked={allPicked}
              className="size-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
              onChange={(e) =>
                setPicked(
                  e.target.checked
                    ? [
                      ...new Set([
                        ...picked,
                        ...rows.map((d) => d.id),
                      ]),
                    ]
                    : picked.filter((id) => !rows.some((d) => d.id === id)),
                )}
            />
            Görünenleri seç
          </label>
        </div>
        <div
          className="flex flex-wrap gap-1.5"
          role="group"
          aria-label="Durum filtresi"
        >
          {chips.map(([k, l, n]) => (
            <button
              key={k}
              type="button"
              onClick={() => setFlt(k)}
              aria-pressed={flt === k}
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset transition-colors cursor-pointer ${
                flt === k
                  ? "bg-slate-900 text-white ring-slate-900 dark:bg-white dark:text-slate-900 dark:ring-white"
                  : "bg-slate-50 text-slate-600 ring-slate-200 hover:bg-slate-100 dark:bg-slate-900/60 dark:text-slate-300 dark:ring-slate-700"
              }`}
            >
              {l} <span className="tabular-nums opacity-75">{n}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Belge satırları ("Tümü" modunda aşama başlıklarıyla gruplanır) */}
      <ul className="-my-1 divide-y divide-slate-100 dark:divide-slate-700">
        {rows.length === 0 && (
          <li className="py-8 text-center text-xs text-slate-500">
            Bu filtreyle eşleşen belge yok.
          </li>
        )}
        {rows.map((d, i) => {
          const f = FLOW[d.st], b = blocked(d);
          return (
            <Fragment key={d.id}>
              {all && (i === 0 || rows[i - 1].s !== d.s) && (
                <li className="-mx-4 flex items-center justify-between bg-slate-50 px-4 py-1.5 text-[11px] font-semibold text-slate-500 dark:bg-slate-900/50 dark:text-slate-400">
                  <span className="flex items-center gap-2">
                    <i
                      className={`size-2 rounded-full ${
                        STAGE_C[(d.s - 1) % STAGE_C.length].bar
                      }`}
                    />
                    {d.s}. {stages[d.s - 1].n}
                  </span>
                  <span className="tabular-nums">
                    {rows.filter((x) => x.s === d.s && x.st === 3).length}/{rows
                      .filter((x) => x.s === d.s).length}
                  </span>
                </li>
              )}
              <li className="-mx-4 grid grid-cols-1 gap-2 px-4 py-3 transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-700/30 sm:grid-cols-[1fr_auto] sm:items-center">
                <div className="flex min-w-0 items-start gap-3">
                  <input
                    type="checkbox"
                    checked={picked.includes(d.id)}
                    aria-label={`${d.n} seç`}
                    onChange={(e) =>
                      setPicked(
                        e.target.checked
                          ? [...picked, d.id]
                          : picked.filter((x) => x !== d.id),
                      )}
                    className="mt-2 size-5 shrink-0 rounded border-slate-300 md:mt-2.5 md:size-4 text-blue-600 focus:ring-blue-500"
                  />
                  <span
                    className={`mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg ${
                      b
                        ? "bg-rose-50 text-rose-600 dark:bg-rose-950/60"
                        : f.badge.split(" ").slice(0, 2).join(" ")
                    }`}
                  >
                    <Icon name={b ? "alert" : f.icon} />
                  </span>
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium text-slate-900 dark:text-white">
                      {d.n}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-2">
                      {b
                        ? (
                          <Badge cls="bg-rose-50 text-rose-700 ring-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:ring-rose-900">
                            Eksik: harcama yetkilisi
                          </Badge>
                        )
                        : <Badge cls={f.badge} dot={f.dot}>{f.label}</Badge>}
                      {/* 3 parçalı mini ilerleme göstergesi */}
                      <span
                        className="inline-flex gap-0.5"
                        title={`Akış: Üretilmedi → Taslak → İmzada → İmzalı (şu an: ${f.label})`}
                      >
                        {[0, 1, 2].map((k) => (
                          <i
                            key={k}
                            className={`h-1 w-5 rounded-full ${
                              d.st > k
                                ? "bg-emerald-500"
                                : "bg-slate-200 dark:bg-slate-700"
                            }`}
                          />
                        ))}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5 pl-[4.25rem] sm:justify-end sm:pl-0">
                  {action(d)}
                </div>
              </li>
            </Fragment>
          );
        })}
      </ul>

      {/* Seçim varsa alta yapışan toplu işlem çubuğu */}
      {picked.length > 0 && (
        <div className="sticky bottom-14 z-10 mt-3 flex flex-wrap items-center gap-2 rounded-xl bg-slate-900 px-3 py-2 text-xs text-white shadow-xl dark:bg-slate-100 dark:text-slate-900">
          <b className="tabular-nums">{picked.length} belge seçili</b>
          <span className="ml-auto flex flex-wrap gap-1.5">
            <Btn v="primary" onClick={onBulk}>Sonraki adıma ilerlet</Btn>
            <Btn icon="printer" onClick={onPrint}>Yazdır</Btn>
            <Btn onClick={() => setPicked([])}>Temizle</Btn>
          </span>
        </div>
      )}
      <div className="mt-3 border-t border-slate-100 pt-3 dark:border-slate-700">
        <Btn
          v="primary"
          icon="layers"
          onClick={onPack}
          className="w-full sm:w-auto"
        >
          Aşama {sel} paketini üret
        </Btn>
      </div>
    </Card>
  );
}

/* ═════════════════════════ SAĞ ÜST: ANALİZ ═════════════════════════ */

/** Halka grafik, KPI kutuları, teklif çubukları ve tasarruf oranı */
function AnalyticsPanel(
  { firms, ym, docs, req, win }: {
    firms: Firm[];
    ym: number;
    docs: Doc[];
    req: Record<ReqKey, Requirement>;
    win: number;
  },
) {
  const blocked = (d: Doc) => !!d.req && !req[d.req].ok;
  const signed = docs.filter((d) => d.st === 3 && !blocked(d)).length;
  const mid =
    docs.filter((d) => (d.st === 1 || d.st === 2) && !blocked(d)).length; // taslak + imzada
  const wait = docs.filter(blocked).length; // ön koşul bekleyen
  const max = Math.max(1, ym, ...firms.map((f) => f.t)); // çubuk ölçeği
  const w = firms[win] ?? firms[0] ?? null;
  const hasSavings = w !== null && ym > 0 && w.t > 0;
  const pct = hasSavings ? ((ym - w.t) / ym) * 100 : 0; // tasarruf yüzdesi
  const totalDocs = docs.length || 1;

  // Yatay çubuk: değer / max oranında dolar
  const Bar = (
    { label, value, cls }: { label: string; value: number; cls: string },
  ) => (
    <div className="grid grid-cols-[72px_1fr_auto] sm:grid-cols-[84px_1fr_auto] items-center gap-2 text-xs">
      <span className="truncate text-slate-600 dark:text-slate-300">
        {label}
      </span>
      <div className="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-700">
        <i
          className={`block h-full rounded-full transition-all ${cls}`}
          style={{ width: `${(value / max) * 100}%` }}
        />
      </div>
      <b className="w-20 text-right font-semibold sm:w-24 tabular-nums">
        {fmt(value)}
      </b>
    </div>
  );
  const kpis: [string | number, string, string, string][] = [
    [
      `${signed}/${docs.length}`,
      "İmzalı",
      "text-emerald-700 dark:text-emerald-300",
      "bg-emerald-50 ring-emerald-200 dark:bg-emerald-950/40 dark:ring-emerald-900",
    ],
    [
      mid,
      "Taslak / imzada",
      "text-indigo-700 dark:text-indigo-300",
      "bg-indigo-50 ring-indigo-200 dark:bg-indigo-950/40 dark:ring-indigo-900",
    ],
    [
      wait,
      "Ön koşul bekliyor",
      wait ? "text-rose-700 dark:text-rose-300" : "text-slate-400",
      wait
        ? "bg-rose-50 ring-rose-200 dark:bg-rose-950/40 dark:ring-rose-900"
        : "bg-slate-50 ring-slate-200 dark:bg-slate-900/40 dark:ring-slate-700",
    ],
  ];
  const legend: [(typeof FLOW)[number], number][] = [
    [FLOW[3], signed],
    [FLOW[2], docs.filter((d) => d.st === 2 && !blocked(d)).length],
    [FLOW[1], docs.filter((d) => d.st === 1 && !blocked(d)).length],
    [FLOW[0], docs.filter((d) => d.st === 0 && !blocked(d)).length],
  ];
  return (
    <Card
      title="Analiz"
      aside={<span className="tabular-nums">{docs.length} belge</span>}
    >
      {/* Halka grafik (r=36 → çevre ≈ 226,2) + durum göstergesi */}
      <div className="mb-4 flex items-center gap-4">
        <div className="relative size-24 shrink-0">
          <svg
            viewBox="0 0 88 88"
            className="size-full -rotate-90"
            aria-hidden="true"
          >
            <circle
              cx="44"
              cy="44"
              r="36"
              fill="none"
              strokeWidth="9"
              className="stroke-slate-100 dark:stroke-slate-700"
            />
            <circle
              cx="44"
              cy="44"
              r="36"
              fill="none"
              strokeWidth="9"
              strokeLinecap="round"
              className="stroke-emerald-500 transition-all"
              strokeDasharray={`${(signed / totalDocs) * 226.2} 226.2`}
            />
          </svg>
          <div className="absolute inset-0 grid place-items-center text-center">
            <div>
              <div className="text-xl font-bold tabular-nums">
                %{Math.round((signed / totalDocs) * 100)}
              </div>
              <div className="text-[10px] text-slate-500">imzalı</div>
            </div>
          </div>
        </div>
        <div className="space-y-1.5 text-xs">
          {legend.map(([f, n]) => (
            <div key={f.label} className="flex items-center gap-2">
              <i className={`size-2 rounded-full ${f.dot}`} />
              <span className="text-slate-600 dark:text-slate-300">
                {f.label}
              </span>
              <b className="ml-auto pl-4 tabular-nums">{n}</b>
            </div>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {kpis.map(([v, l, c, bg]) => (
          <div
            key={l}
            className={`rounded-xl px-2 py-3 text-center ring-1 ${bg}`}
          >
            <div className={`text-xl font-bold tabular-nums ${c}`}>{v}</div>
            <div className="text-[11px] leading-tight text-slate-500 dark:text-slate-400">
              {l}
            </div>
          </div>
        ))}
      </div>
      {/* Yaklaşık maliyet ile tekliflerin karşılaştırması */}
      <div className="mt-4 space-y-2">
        <div className="text-xs font-semibold text-slate-900 dark:text-white">
          Yaklaşık maliyet ve teklifler
        </div>
        <Bar label="Yaklaşık" value={ym} cls="bg-amber-400" />
        {firms.map((f, i) => (
          <Bar
            key={f.v}
            label={f.n.split(" ").slice(0, 2).join(" ")}
            value={f.t}
            cls={i === win
              ? "bg-emerald-500"
              : "bg-slate-300 dark:bg-slate-500"}
          />
        ))}
      </div>
      <div className="mt-4 flex items-center gap-3 rounded-lg bg-emerald-50 px-3 py-2.5 ring-1 ring-emerald-200 dark:bg-emerald-950/40 dark:ring-emerald-900">
        <Icon name="trend" className="size-5 text-emerald-600" />
        <div className="text-xs text-slate-600 dark:text-slate-300">
          Tasarruf
          <div className="text-base font-bold tabular-nums text-emerald-700 dark:text-emerald-300">
            {hasSavings && w
              ? (
                <>
                  %{pct.toFixed(1).replace(".", ",")}{" "}
                  <span className="text-xs font-medium">· {fmt(ym - w.t)}</span>
                </>
              )
              : (
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Teklif bekleniyor
                </span>
              )}
          </div>
        </div>
      </div>
    </Card>
  );
}

/* ═════════════════════════ SAĞ ALT: YÖNETİM ═════════════════════════ */

interface ManagementProps {
  docs: Doc[];
  req: Record<ReqKey, Requirement>;
  onFix: (k: ReqKey) => void;
  todo: Todo[];
  setTodo: (t: Todo[]) => void;
  toast: (m: string, u?: () => void) => void;
  vm: DosyaViewModel;
  patch: (p: Partial<DosyaViewModel>) => void;
  onKaydet: () => void;
}

/** Tarihler, eksik ön koşullar ve yapılacaklar listesi */
function ManagementPanel(
  { docs, req, onFix, todo, setTodo, vm, patch, onKaydet }: ManagementProps,
) {
  const missing = (Object.entries(req) as [ReqKey, Requirement][]).filter((
    [, r],
  ) => !r.ok);
  const done = todo.filter((t) => t.done).length;
  return (
    <Card title="Yönetim">
      <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2">
        <Field label="Durum">
          <select
            className={INPUT}
            value={vm.durum}
            onChange={(e) => patch({ durum: e.target.value as Durum })}
          >
            <option value="devam">Devam ediyor</option>
            <option value="tamamlandi">Tamamlandı</option>
          </select>
        </Field>
        <Field label="Açılış">
          <input
            type="date"
            className={INPUT}
            value={vm.tarihler.acilis}
            onChange={(e) =>
              patch({ tarihler: { ...vm.tarihler, acilis: e.target.value } })}
          />
        </Field>
        <Field label="Son teklif">
          <input
            type="date"
            className={INPUT}
            value={vm.tarihler.sonTeklif}
            onChange={(e) =>
              patch({
                tarihler: { ...vm.tarihler, sonTeklif: e.target.value },
              })}
          />
        </Field>
        <Field label="Teslim">
          <input
            type="date"
            className={INPUT}
            value={vm.tarihler.teslim}
            onChange={(e) =>
              patch({ tarihler: { ...vm.tarihler, teslim: e.target.value } })}
          />
        </Field>
      </div>
      <div className="mt-3">
        <Btn v="primary" onClick={onKaydet}>Kaydet</Btn>
      </div>

      {/* Eksik ön koşullar; kaç belgeyi engellediği de gösterilir */}
      <div className="mt-5 text-xs font-semibold text-slate-900 dark:text-white">
        Eksikler
      </div>
      <div className="mt-2 space-y-2">
        {missing.length === 0 && (
          <div className="flex items-center gap-2 text-xs text-emerald-600">
            <Icon name="check" />Bekleyen ön koşul yok.
          </div>
        )}
        {missing.map(([k, r]) => (
          <div
            key={k}
            className="flex items-center gap-3 rounded-lg px-3 py-2 ring-1 ring-slate-200 dark:ring-slate-700"
          >
            <Icon
              name={r.optional ? "info" : "alert"}
              className={`size-4 ${
                r.optional ? "text-blue-500" : "text-amber-500"
              }`}
            />
            <div className="min-w-0 flex-1">
              <div className="text-xs font-medium">{r.t}</div>
              <div className="text-[11px] text-slate-500">
                {r.why}
                {((n: number) => (n ? ` · ${n} belgeyi engelliyor` : ""))(
                  docs.filter((d) => d.req === k && d.st === 0).length,
                )}
              </div>
            </div>
            <Btn onClick={() => onFix(k)}>{r.optional ? "Seç" : "Düzelt"}</Btn>
          </div>
        ))}
      </div>

      {/* Yapılacaklar */}
      <div className="mt-5 flex items-center justify-between text-xs font-semibold text-slate-900 dark:text-white">
        Yapılacaklar{" "}
        <span className="font-medium tabular-nums text-slate-500">
          {done}/{todo.length}
        </span>
      </div>
      <ul className="mt-1">
        {todo.map((t, i) => (
          <li key={t.t}>
            <label className="flex cursor-pointer items-center gap-2.5 py-1.5 text-sm">
              <input
                type="checkbox"
                checked={t.done}
                className="size-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                onChange={() =>
                  setTodo(
                    todo.map((x, j) => (j === i ? { ...x, done: !x.done } : x)),
                  )}
              />
              <span className={t.done ? "text-slate-400 line-through" : ""}>
                {t.t}
              </span>
            </label>
          </li>
        ))}
      </ul>
    </Card>
  );
}

/* ═════════════════════════ ÇEKMECE (DÜZELT) ═════════════════════════ */

/** Sağdan açılan panel: eksik ön koşulu seçip kaydeder. Odak yönetimi: açılınca select'e, kapanınca eski elemana döner */
function FixDrawer(
  { k, req, onSave, onClose }: {
    k: ReqKey | null;
    req: Record<ReqKey, Requirement>;
    onSave: (k: ReqKey) => void;
    onClose: () => void;
  },
) {
  const r = k ? req[k] : null;
  const ref = useRef<HTMLSelectElement>(null);
  const last = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (k) {
      last.current = document.activeElement as HTMLElement;
      setTimeout(() => ref.current?.focus(), 60);
    } else last.current?.focus?.();
  }, [k]);
  return (
    <>
      <div
        onClick={onClose}
        className={`fixed inset-0 z-20 bg-slate-900/40 transition-opacity ${
          k ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-hidden={!k}
        aria-label="Eksik tamamlama"
        className={`fixed inset-y-0 right-0 z-30 flex w-full flex-col bg-white shadow-2xl ring-1 ring-slate-900/10 transition-transform dark:bg-slate-800 sm:w-[380px] ${
          k ? "translate-x-0" : "translate-x-full"
        }`}
      >
        {r && k && (
          <>
            <header className="flex items-start justify-between gap-3 border-b border-slate-100 p-5 dark:border-slate-700">
              <div>
                <h2 className="text-base font-semibold">{r.t}</h2>
                <p className="mt-0.5 text-xs text-slate-500">{r.why}</p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Kapat"
                className="rounded-md p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700"
              >
                <Icon name="x" />
              </button>
            </header>
            <div className="flex-1 p-5">
              <Field label={r.label}>
                <select ref={ref} className={INPUT}>
                  {r.opts.map((o) => <option key={o}>{o}</option>)}
                </select>
              </Field>
            </div>
            <footer className="flex gap-2 border-t border-slate-100 p-4 dark:border-slate-700">
              <Btn v="primary" onClick={() => onSave(k)} className="flex-1">
                Kaydet ve devam et
              </Btn>
              <Btn onClick={onClose}>Vazgeç</Btn>
            </footer>
          </>
        )}
      </aside>
    </>
  );
}

/* ═════════════════════════ BELGELER SAYFASI ═════════════════════════ */

/** Yeni belge eklerken seçilebilecek şablonlar (aşama numarası → belge adları) */
export const SABLONLAR: Record<number, string[]> = {
  1: ["İhtiyaç Talep Formu", "Lüzum Müzekkeresi", "Harcama Talimatı"],
  2: ["Araştırma Mektubu", "Piyasa Fiyat Tutanağı", "Yaklaşık Maliyet Cetveli"],
  3: ["Sonuç Onay Belgesi", "Kabul ve Sipariş Formu", "Sözleşme"],
  4: ["Muayene Kabul Tutanağı", "TİF", "Ödeme Emri"],
  5: ["Klasör Kapağı", "Dosya Kapağı", "İçindekiler"],
};

interface BelgelerProps {
  vm: DosyaViewModel;
  docs: Doc[];
  req: Record<ReqKey, Requirement>;
  onAdvance: (id: number) => void;
  onSetStatus: (id: number, nextSt: DocStatus) => void;
  onFix: (k: ReqKey) => void;
  onEkle: (s: number, n: string) => void;
  onAc: (d: Doc) => void;
  onYazdir: (d: Doc) => void;
  renderBelgeOnizleme?: (d: Doc) => ReactNode;
}

/**
 * Dosyanın belgelerini gösteren ekran.
 * Sol: aranabilir, aşamaya göre gruplu liste + "Yeni belge". Sağ: seçili belgenin kâğıt önizlemesi ve işlemleri.
 * Telefonda liste ve önizleme ayrı görünür ("← Belgeler" ile geri dönülür).
 */
function BelgelerSayfasi(
  {
    vm,
    docs,
    req,
    onAdvance,
    onSetStatus,
    onFix,
    onEkle,
    onAc,
    onYazdir,
    renderBelgeOnizleme,
  }: BelgelerProps,
) {
  const [acik, setAcik] = useState<number | null>(null); // önizlenen belge id'si
  const [q, setQ] = useState("");
  const [yeni, setYeni] = useState(false); // "Yeni belge" paneli açık mı
  const [ys, setYs] = useState(1); // yeni belge: aşama
  const [yn, setYn] = useState(SABLONLAR[1][0]); // yeni belge: tür

  const blocked = (d: Doc) => !!d.req && !req[d.req].ok;
  const sec = docs.find((d) => d.id === acik) ?? null;
  const norm = (t: string) => t.toLocaleLowerCase("tr");
  const rows = docs.filter((d) => norm(d.n).includes(norm(q.trim())));
  const kazanan = vm.firmalar[vm.kazananIndex];
  const tarih = (iso: string) => iso.split("-").reverse().join(".");

  return (
    <div className="grid grid-cols-1 items-start gap-3 md:grid-cols-[340px_1fr]">
      {/* SOL: belge listesi */}
      <Card
        title="Belgeler"
        className={sec ? "hidden md:block" : ""}
        aside={
          <Btn
            v="primary"
            icon="plus"
            onClick={() => setYeni(!yeni)}
          >
            Yeni belge
          </Btn>
        }
      >
        {yeni && (
          <div className="mb-3 space-y-2 rounded-lg bg-slate-50 p-3 ring-1 ring-slate-200 dark:bg-slate-900/50 dark:ring-slate-700">
            <Field label="Aşama">
              <select
                className={INPUT}
                value={ys}
                onChange={(e) => {
                  const n = +e.target.value;
                  setYs(n);
                  setYn(SABLONLAR[n]?.[0] ?? "");
                }}
              >
                {vm.asamalar.map((a, i) => (
                  <option key={a.n} value={i + 1}>{i + 1}. {a.short}</option>
                ))}
              </select>
            </Field>
            <Field label="Belge türü">
              <select
                className={INPUT}
                value={yn}
                onChange={(e) => setYn(e.target.value)}
              >
                {(SABLONLAR[ys] ?? []).map((n) => <option key={n}>{n}</option>)}
              </select>
            </Field>
            <div className="flex gap-2">
              <Btn
                v="primary"
                onClick={() => {
                  if (yn) {
                    onEkle(ys, yn);
                    setYeni(false);
                  }
                }}
              >
                Ekle
              </Btn>
              <Btn onClick={() => setYeni(false)}>Vazgeç</Btn>
            </div>
          </div>
        )}
        <div className="relative mb-2">
          <Icon
            name="search"
            className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-slate-400"
          />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Belge ara…"
            aria-label="Belge ara"
            className="block w-full rounded-lg border-0 bg-white py-1.5 pl-8 pr-2.5 text-base ring-1 ring-inset ring-slate-300 placeholder:text-slate-400 focus:ring-2 focus:ring-blue-500 dark:bg-slate-900 dark:ring-slate-600 sm:text-sm"
          />
        </div>
        {rows.length === 0 && (
          <p className="py-6 text-center text-xs text-slate-500">
            Belge bulunamadı.
          </p>
        )}
        {vm.asamalar.map((a, i) => {
          const g = rows.filter((d) => d.s === i + 1);
          if (!g.length) return null;
          return (
            <div key={a.n} className="mt-2">
              <div className="flex items-center gap-2 py-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                <i
                  className={`size-2 rounded-full ${
                    STAGE_C[i % STAGE_C.length].bar
                  }`}
                />
                {i + 1}. {a.n}
              </div>
              <ul className="space-y-1">
                {g.map((d) => {
                  const f = FLOW[d.st], b = blocked(d);
                  return (
                    <li key={d.id}>
                      <button
                        type="button"
                        onClick={() => setAcik(d.id)}
                        aria-current={acik === d.id}
                        className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors ${
                          acik === d.id
                            ? "bg-blue-50 ring-1 ring-blue-300 dark:bg-blue-950/40 dark:ring-blue-800"
                            : "hover:bg-slate-50 dark:hover:bg-slate-700/40"
                        }`}
                      >
                        <Icon
                          name={b ? "alert" : f.icon}
                          className={`size-4 ${
                            b ? "text-rose-500" : "text-slate-400"
                          }`}
                        />
                        <span className="min-w-0 flex-1 truncate text-sm font-medium">
                          {d.n}
                        </span>
                        {b
                          ? (
                            <Badge cls="bg-rose-50 text-rose-700 ring-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:ring-rose-900">
                              Eksik
                            </Badge>
                          )
                          : <Badge cls={f.badge} dot={f.dot}>{f.label}</Badge>}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </Card>

      {/* SAĞ: seçili belgenin önizlemesi */}
      <div className={sec ? "" : "hidden md:block"}>
        {!sec
          ? (
            <Card>
              <p className="py-16 text-center text-sm text-slate-500">
                Önizlemek için soldan bir belge seç.
              </p>
            </Card>
          )
          : (
            <Card
              title={sec.n}
              aside={
                <Btn
                  v="ghost"
                  onClick={() => setAcik(null)}
                  className="md:hidden"
                >
                  ← Belgeler
                </Btn>
              }
            >
              {/* Durum Akışı & İşlem Çubuğu */}
              <div className="mb-4 space-y-2.5 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-900/60">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  {/* 4 Aşamalı Etkileşimli Durum Adımları */}
                  <div className="flex flex-wrap items-center gap-1 rounded-lg bg-white p-1 ring-1 ring-slate-200 dark:bg-slate-950 dark:ring-slate-800">
                    {FLOW.map((step, idx) => {
                      const stepSt = idx as DocStatus;
                      const isCurrent = sec.st === stepSt;
                      const isDone = sec.st > stepSt;
                      const disabled = blocked(sec) && stepSt > 0;
                      return (
                        <button
                          key={step.label}
                          type="button"
                          disabled={disabled}
                          onClick={() => onSetStatus(sec.id, stepSt)}
                          className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[11px] font-semibold transition-all cursor-pointer disabled:cursor-not-allowed disabled:opacity-45 ${
                            isCurrent
                              ? "bg-slate-900 text-white shadow-xs dark:bg-white dark:text-slate-900"
                              : isDone
                              ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/50 dark:text-emerald-300"
                              : "text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
                          }`}
                          title={disabled
                            ? `Ön koşul eksik: ${req[sec.req!].t}`
                            : `Durumu "${step.label}" yap`}
                        >
                          <span
                            className={`size-1.5 rounded-full ${
                              isCurrent ? "bg-current" : step.dot
                            }`}
                          />
                          <span>{step.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Hızlı Aksiyon Düğmeleri */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    {blocked(sec)
                      ? (
                        <>
                          <Badge cls="bg-rose-50 text-rose-700 ring-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:ring-rose-900">
                            Eksik: {req[sec.req!].t}
                          </Badge>
                          <Btn
                            v="primary"
                            onClick={() => onFix(sec.req!)}
                          >
                            Düzelt
                          </Btn>
                        </>
                      )
                      : (
                        <>
                          {sec.st === 0 && (
                            <Btn
                              v="primary"
                              onClick={() => onAdvance(sec.id)}
                            >
                              Taslak Oluştur
                            </Btn>
                          )}
                          {sec.st === 1 && (
                            <Btn
                              v="primary"
                              icon="send"
                              onClick={() => onAdvance(sec.id)}
                            >
                              İmzaya Gönder
                            </Btn>
                          )}
                          {sec.st === 2 && (
                            <Btn
                              v="success"
                              icon="check"
                              onClick={() => onAdvance(sec.id)}
                            >
                              İmzalı Yap
                            </Btn>
                          )}
                          {sec.st === 3 && (
                            <Btn
                              v="ghost"
                              onClick={() => onSetStatus(sec.id, 2)}
                            >
                              İmzayı Geri Al
                            </Btn>
                          )}
                        </>
                      )}
                    {!renderBelgeOnizleme && (
                      <>
                        <Btn
                          icon="printer"
                          onClick={() => onYazdir(sec)}
                        >
                          Yazdır
                        </Btn>
                        <Btn
                          v="ghost"
                          icon="external"
                          onClick={() => onAc(sec)}
                        >
                          Aç
                        </Btn>
                      </>
                    )}
                  </div>
                </div>
              </div>

              {/* Gerçek DocumentEngine Önizleme (varsa) veya Varsayılan Kâğıt Önizleme */}
              {renderBelgeOnizleme
                ? (
                  renderBelgeOnizleme(sec)
                )
                : (
                  <div
                    className="relative mx-auto max-w-[640px] overflow-hidden bg-white p-5 text-slate-900 shadow-lg ring-1 ring-slate-900/10 sm:p-9"
                    style={{ fontFamily: "Georgia, serif" }}
                  >
                    {sec.st < 3 && (
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 grid -rotate-12 select-none place-items-center text-5xl font-bold text-slate-900/5 sm:text-7xl"
                      >
                        {FLOW[sec.st].label.toUpperCase()}
                      </div>
                    )}
                    <div className="relative text-center">
                      <div className="text-[11px] tracking-[.3em]">T.C.</div>
                      <div className="text-sm font-bold">
                        {vm.birim.toUpperCase()}
                      </div>
                      <h3 className="mt-3 text-base font-bold underline">
                        {sec.n.toUpperCase()}
                      </h3>
                      <div className="mt-1 text-xs text-slate-500">
                        Dosya No: {vm.dosyaNo} · Tarih:{" "}
                        {tarih(vm.tarihler.acilis)}
                      </div>
                    </div>
                    <table className="relative mt-5 w-full border-collapse text-xs">
                      <tbody>
                        {([
                          ["İşin adı", vm.baslik],
                          [
                            "İşin türü",
                            `${vm.tur} (4734 s. Kanun, doğrudan temin)`,
                          ],
                          ["Yaklaşık maliyet", fmt(vm.yaklasikMaliyet)],
                          ...(kazanan
                            ? [["Yüklenici", kazanan.n], [
                              "Teklif tutarı",
                              fmt(kazanan.t),
                            ]]
                            : []),
                          ["Teslim tarihi", tarih(vm.tarihler.teslim)],
                        ] as [string, string][]).map(([k, v]) => (
                          <tr key={k}>
                            <th className="w-2/5 border border-slate-400 bg-slate-50 p-1.5 text-left font-semibold">
                              {k}
                            </th>
                            <td className="border border-slate-400 p-1.5">
                              {v}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    <p className="relative mt-4 text-xs leading-relaxed">
                      Yukarıda bilgileri yer alan işe ilişkin{" "}
                      {sec.n.toLocaleLowerCase("tr")}{" "}
                      ilgili mevzuat hükümlerine uygun olarak düzenlenmiştir.
                    </p>
                    <div className="relative mt-10 grid grid-cols-3 gap-2 text-center text-[11px]">
                      {["Hazırlayan", "Kontrol", "Harcama Yetkilisi"].map((
                        r,
                      ) => (
                        <div key={r}>
                          <div className="mb-8 font-semibold">{r}</div>
                          <div className="border-t border-slate-400 pt-1 text-slate-500">
                            {sec.st === 3 ? "İmzalandı" : "Ad Soyad"}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
            </Card>
          )}
      </div>
    </div>
  );
}

/* ═════════════════════════ SAYFA ═════════════════════════ */

/** Kontrollü görünüm: vm ZORUNLU, değişiklikleri onChange ile bildirir (state'i dışarıda tutulur) */
export function DosyaMerkeziView(
  {
    vm,
    onChange,
    onBelgeAc,
    onBelgeYazdir,
    onAksiyon,
    onKaydet,
    onOpenStage,
    quickTools,
    onQuickTool,
    renderBelgeOnizleme,
  }: DosyaMerkeziProps,
) {
  // — vm'den okunanlar (dışarıdan gelen view model tek kaynak) —
  const vmRef = useRef(vm);
  vmRef.current = vm; // geri al (undo) kapanışlarında bayat vm kullanılmasın diye
  /** vm'in bir kısmını değiştirir ve yeni vm'i onChange ile yukarı bildirir */
  const patch = (p: Partial<DosyaViewModel>) => {
    const next = { ...vmRef.current, ...p };
    vmRef.current = next;
    onChange?.(next);
  };
  const docs = vm.belgeler,
    req = vm.onKosullar,
    win = vm.kazananIndex,
    todo = vm.yapilacaklar;
  const setDocs = (u: Doc[] | ((d: Doc[]) => Doc[])) =>
    patch({
      belgeler: typeof u === "function" ? u(vmRef.current.belgeler) : u,
    });
  const setReq = (
    u: (r: Record<ReqKey, Requirement>) => Record<ReqKey, Requirement>,
  ) => patch({ onKosullar: u(vmRef.current.onKosullar) });
  const setWin = (i: number) => patch({ kazananIndex: i });
  const setTodo = (t: Todo[]) => patch({ yapilacaklar: t });

  // — Yalnızca arayüze ait yerel durum (vm'e yazılmaz) —
  const [sel, setSel] = useState(1); // seçili aşama (1–5)
  const [all, setAll] = useState(false); // belge listesi: tüm aşamalar mı?
  const [sayfa, setSayfa] = useState<"merkez" | "belgeler">("merkez"); // açık sayfa
  const [fixKey, setFixKey] = useState<ReqKey | null>(null); // açık çekmece
  const [msg, setMsg] = useState<ToastMsg | null>(null); // alt bildirim
  const [picked, setPicked] = useState<number[]>([]); // toplu seçilen belge id'leri

  const toast = (m: string, u?: () => void) => setMsg({ m, u });

  // Bildirim otomatik kapanır (geri alınabilirse 6 sn, değilse 2,2 sn)
  useEffect(() => {
    if (!msg) return;
    const t = setTimeout(() => setMsg(null), msg.u ? 6000 : 2200);
    return () => clearTimeout(t);
  }, [msg]);

  // Klavye: ← → aşama değiştirir, Esc çekmeceyi kapatır (form alanlarında devre dışı)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") return setFixKey(null);
      if (
        /INPUT|SELECT|TEXTAREA/.test((e.target as HTMLElement).tagName) ||
        e.altKey || e.ctrlKey || e.metaKey
      ) return;
      if (e.key === "ArrowRight") {
        setSel((x) => Math.min(vmRef.current.asamalar.length, x + 1));
      }
      if (e.key === "ArrowLeft") setSel((x) => Math.max(1, x - 1));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // — Türetilmiş değerler —
  const pct = Math.round(
    (docs.filter((d) => d.st === 3).length / docs.length) * 100,
  );
  const blocked = (d: Doc) => !!d.req && !req[d.req].ok;

  // — İşlemler —
  /** Tek belgeyi bir sonraki duruma geçirir (geri alınabilir) */
  const advance = (id: number) => {
    const d = docs.find((x) => x.id === id)!;
    setDocs((ds) =>
      ds.map((x) => (x.id === id ? { ...x, st: (d.st + 1) as DocStatus } : x))
    );
    toast(
      `${d.n}: ${FLOW[d.st + 1].label}`,
      () =>
        setDocs((ds) => ds.map((x) => (x.id === id ? { ...x, st: d.st } : x))),
    );
  };

  /** Tek belgenin durumunu doğrudan seçilen adıma ayarlar (geri alınabilir) */
  const setDocStatus = (id: number, nextSt: DocStatus) => {
    const d = docs.find((x) => x.id === id);
    if (!d || d.st === nextSt) return;
    const prevSt = d.st;
    setDocs((ds) => ds.map((x) => (x.id === id ? { ...x, st: nextSt } : x)));
    toast(
      `${d.n}: ${FLOW[nextSt].label}`,
      () =>
        setDocs((ds) =>
          ds.map((x) => (x.id === id ? { ...x, st: prevSt } : x))
        ),
    );
  };
  /** Seçili belgeleri toplu ilerletir; eksik ön koşullu veya tamamlanmışları atlar */
  const bulk = () => {
    const prev = docs;
    const ids = docs.filter((d) =>
      picked.includes(d.id) && !blocked(d) && d.st < 3
    ).map((d) => d.id);
    const skipped = picked.length - ids.length;
    setDocs((ds) =>
      ds.map((
        d,
      ) => (ids.includes(d.id) ? { ...d, st: (d.st + 1) as DocStatus } : d))
    );
    setPicked([]);
    toast(
      `${ids.length} belge ilerletildi${
        skipped
          ? `, ${skipped} belge atlandı (eksik ön koşul veya tamamlanmış)`
          : ""
      }`,
      () => setDocs(prev),
    );
  };
  /** Seçili aşamadaki üretilmemiş belgelerin hepsini taslak yapar */
  const pack = () => {
    const n =
      docs.filter((d) => d.s === sel && d.st === 0 && !blocked(d)).length;
    const prev = docs;
    setDocs((ds) =>
      ds.map((
        d,
      ) => (d.s === sel && d.st === 0 && !blocked(d)
        ? { ...d, st: 1 as DocStatus }
        : d)
      )
    );
    toast(
      n
        ? `${n} belge taslak oldu`
        : "Üretilecek belge yok (eksik ön koşul olabilir)",
      n ? () => setDocs(prev) : undefined,
    );
  };
  /** Ön koşulu tamamlandı işaretler → kilitli belgeler açılır */
  const saveFix = (k: ReqKey) => {
    setReq((r) => ({ ...r, [k]: { ...r[k], ok: true } }));
    setFixKey(null);
    toast("Kaydedildi");
  };

  /** Belgeler sayfasından yeni belge ekler (taslak öncesi: "Üretilmedi") */
  const belgeEkle = (s: number, n: string) => {
    const id = Math.max(-1, ...docs.map((d) => d.id)) + 1;
    setDocs((ds) => [...ds, { id, n, s, st: 0 as DocStatus }]);
    toast(`${n} eklendi`);
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-200/70 via-slate-50 to-slate-50 px-2 pb-6 text-sm text-slate-800 antialiased dark:from-slate-950 dark:via-slate-900 dark:to-slate-900 dark:text-slate-100 md:px-4">
      <div className="mx-auto max-w-[1500px]">
        {/* Üst başlık: dosya adı, yaklaşık maliyet, ilerleme ve hızlı işlemler */}
        <header className="relative mb-4 mt-4 overflow-hidden rounded-2xl bg-gradient-to-br from-slate-900 via-slate-800 to-indigo-900 p-5 text-white shadow-xl shadow-slate-900/25 md:p-6">
          <div className="pointer-events-none absolute -right-20 -top-24 size-72 rounded-full bg-blue-500/25 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 left-1/3 size-64 rounded-full bg-indigo-500/20 blur-3xl" />
          <div className="relative flex flex-wrap items-start justify-between gap-5">
            <div className="min-w-0 max-w-2xl">
              <nav
                aria-label="Konum"
                className="flex flex-wrap items-center gap-1 text-xs text-slate-300"
              >
                Satın Alma Masası <Icon name="chevron" className="size-3" />
                {" "}
                Doğrudan Temin (4734) <Icon name="chevron" className="size-3" />
                <span className="font-semibold text-white">
                  Dosya {vm.dosyaNo}
                </span>
              </nav>
              <h1 className="mt-2 text-xl font-bold leading-snug tracking-tight md:text-2xl">
                {vm.baslik}
              </h1>
              <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-slate-300">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-semibold ring-1 ring-inset ${
                    vm.durum === "devam"
                      ? "bg-amber-400/15 text-amber-200 ring-amber-300/30"
                      : "bg-emerald-400/15 text-emerald-200 ring-emerald-300/30"
                  }`}
                >
                  <i
                    className={`size-1.5 rounded-full ${
                      vm.durum === "devam" ? "bg-amber-300" : "bg-emerald-300"
                    }`}
                  />
                  {vm.durum === "devam" ? "Devam ediyor" : "Tamamlandı"}
                </span>
                <span>
                  {vm.tur} işi · {vm.birim} · {vm.kalemler.length} kalem
                </span>
              </div>
            </div>
            <div className="flex w-full flex-col gap-3 md:w-auto md:items-end">
              <div className="rounded-xl bg-white/10 px-4 py-3 ring-1 ring-inset ring-white/15 backdrop-blur md:min-w-[280px] md:text-right">
                <div className="text-[11px] text-slate-300">
                  Yaklaşık maliyet · en düşük esası
                </div>
                <div className="text-2xl font-bold tabular-nums">
                  {fmt(vm.yaklasikMaliyet)}
                </div>
                <div className="mt-2.5 flex items-center gap-2 text-[11px] text-slate-300">
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/15">
                    <i
                      className="block h-full rounded-full bg-gradient-to-r from-emerald-400 to-emerald-300 transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className="tabular-nums">%{pct} imzalı</span>
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5 [&>button]:flex-1 md:[&>button]:flex-none">
                {(vm.aksiyonlar ?? DEFAULT_AKSIYONLAR).map((a) => (
                  <Btn
                    key={a.id}
                    v={a.v}
                    icon={a.icon}
                    onClick={() => {
                      if (onAksiyon) {
                        onAksiyon(a.id);
                      } else {
                        toast(`${a.label} tetiklendi`);
                      }
                    }}
                  >
                    {a.label}
                  </Btn>
                ))}
              </div>
            </div>
          </div>
        </header>

        {/* Sayfa sekmeleri */}
        <div
          role="tablist"
          className="mb-3 inline-flex rounded-xl bg-white p-1 shadow-sm ring-1 ring-slate-900/5 dark:bg-slate-800 dark:ring-white/10"
        >
          {([["merkez", "Dosya Merkezi"], [
            "belgeler",
            `Belgeler (${docs.length})`,
          ]] as const).map(([k, l]) => (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={sayfa === k}
              onClick={() => setSayfa(k)}
              className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition-colors ${
                sayfa === k
                  ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900"
                  : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-700"
              }`}
            >
              {l}
            </button>
          ))}
        </div>

        {sayfa === "merkez"
          ? (
            <>
              <ControlBar
                req={req}
                kalemCount={vm.kalemler.length}
                firmCount={vm.firmalar.length}
                signedCount={docs.filter((d) => d.st === 3).length}
                totalDocs={docs.length}
                onFix={setFixKey}
                quickTools={quickTools}
                onQuickTool={onQuickTool}
              />
              <StageStepper
                stages={vm.asamalar}
                docs={docs}
                sel={sel}
                onSelect={setSel}
              />

              {/* 3 sütunlu dengeli düzen: çalışma alanı + yönetim | belgeler | analiz */}
              <main className="grid grid-cols-1 items-start gap-3 md:grid-cols-2 xl:grid-cols-[1.15fr_1.15fr_.9fr]">
                <div className="space-y-3">
                  <WorkArea
                    stages={vm.asamalar}
                    firms={vm.firmalar}
                    ym={vm.yaklasikMaliyet}
                    kalemler={vm.kalemler}
                    sel={sel}
                    win={win}
                    setWin={setWin}
                    toast={toast}
                    onOpenStage={onOpenStage}
                  />
                  <ManagementPanel
                    docs={docs}
                    req={req}
                    onFix={setFixKey}
                    todo={todo}
                    setTodo={setTodo}
                    toast={toast}
                    vm={vm}
                    patch={patch}
                    onKaydet={() => {
                      onKaydet?.(vmRef.current);
                      toast("Kaydedildi");
                    }}
                  />
                </div>
                <DocumentList
                  stages={vm.asamalar}
                  docs={docs}
                  req={req}
                  sel={sel}
                  all={all}
                  setAll={setAll}
                  onAdvance={advance}
                  onFix={setFixKey}
                  onPack={pack}
                  picked={picked}
                  setPicked={setPicked}
                  onBulk={bulk}
                  onPrint={() =>
                    toast(`${picked.length} belge yazdırma kuyruğuna eklendi`)}
                  onOpen={(d) => {
                    onBelgeAc?.(d);
                    toast(`Açıldı: ${d.n}`);
                  }}
                />
                <div className="md:col-span-2 xl:col-span-1">
                  <AnalyticsPanel
                    firms={vm.firmalar}
                    ym={vm.yaklasikMaliyet}
                    docs={docs}
                    req={req}
                    win={win}
                  />
                </div>
              </main>
            </>
          )
          : (
            <BelgelerSayfasi
              vm={vm}
              docs={docs}
              req={req}
              onAdvance={advance}
              onSetStatus={setDocStatus}
              onFix={setFixKey}
              onEkle={belgeEkle}
              onAc={(d) => {
                onBelgeAc?.(d);
                toast(`Açıldı: ${d.n}`);
              }}
              onYazdir={(d) => {
                onBelgeYazdir?.(d);
                toast(`Yazdırma kuyruğuna eklendi: ${d.n}`);
              }}
              renderBelgeOnizleme={renderBelgeOnizleme}
            />
          )}
      </div>

      <FixDrawer
        k={fixKey}
        req={req}
        onSave={saveFix}
        onClose={() => setFixKey(null)}
      />

      {/* Alt bildirim (toast); "Geri al" yalnız geri alınabilir işlemlerde çıkar */}
      <div
        role="status"
        aria-live="polite"
        className={`fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-1/2 z-40 flex w-max max-w-[92vw] -translate-x-1/2 items-center gap-2 rounded-full bg-slate-900 px-4 py-2 text-xs font-medium text-white shadow-lg transition-all dark:bg-white dark:text-slate-900 ${
          msg
            ? "translate-y-0 opacity-100"
            : "pointer-events-none translate-y-2 opacity-0"
        }`}
      >
        <Icon name="check" className="size-3.5 text-emerald-400" />
        {msg?.m}
        {msg?.u && (
          <button
            type="button"
            onClick={() => {
              msg.u!();
              setMsg(null);
            }}
            className="ml-1 rounded-md bg-white/15 px-2 py-0.5 font-bold hover:bg-white/25 dark:bg-slate-900/10"
          >
            Geri al
          </button>
        )}
      </div>
    </div>
  );
}

/* ═════════════════════════ VARSAYILAN / DEMO ═════════════════════════ */

/** vm.aksiyonlar verilmezse başlıkta bu düğmeler çıkar */
export const DEFAULT_AKSIYONLAR: Aksiyon[] = [
  { id: "mali", label: "Mali Masaya Aktar", icon: "wallet", v: "success" },
  { id: "yazdir", label: "Yazdır", icon: "printer" },
  { id: "dagit", label: "Dağıt", icon: "send" },
];

/** Örnek view model — gerçekte API/ViewModel katmanından gelir */
export const DEMO_VM: DosyaViewModel = {
  baslik: "Örnek Mahalle Salonu Çevresi Çit Çekilmesi Yapım İşi",
  dosyaNo: "2026/50",
  birim: "Fen İşleri Müdürlüğü",
  tur: "Yapım",
  durum: "devam",
  tarihler: {
    acilis: "2026-10-22",
    sonTeklif: "2026-10-22",
    teslim: "2026-10-22",
  },
  yaklasikMaliyet: YM,
  kalemler: [{
    ad: "Çit ve montaj işçiliği",
    tur: "Yapım",
    miktar: "1 Adet",
    kdv: 20,
  }],
  asamalar: STAGES,
  firmalar: FIRMS,
  kazananIndex: 2,
  belgeler: INITIAL_DOCS,
  onKosullar: INITIAL_REQ,
  yapilacaklar: [
    { t: "Onay belgesi imzalatılacak", done: false },
    { t: "Teslim tutanağı hazırlanacak", done: false },
  ],
};

/**
 * Varsayılan export: vm verilirse kontrollü, verilmezse DEMO_VM ile kendi state'ini tutar.
 * Böylece hem <DosyaMerkezi vm={vm} onChange={setVm} /> hem de prop'suz <DosyaMerkezi /> çalışır
 * (prop'suz kullanım: önizleme/artifact ortamı).
 */
export default function DosyaMerkezi(props: Partial<DosyaMerkeziProps>) {
  const [local, setLocal] = useState<DosyaViewModel>(DEMO_VM);
  const vm = props.vm ?? local; // dışarıdan vm gelmediyse yerel demo verisi
  return (
    <DosyaMerkeziView
      {...props}
      vm={vm}
      onChange={(next) => {
        if (!props.vm) setLocal(next);
        props.onChange?.(next);
      }}
    />
  );
}
