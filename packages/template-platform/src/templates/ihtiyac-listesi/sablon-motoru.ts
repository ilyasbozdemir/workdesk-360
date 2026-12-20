import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import Handlebars from "handlebars";
import type { IhtiyacListesiInput } from "./schema.js";

export type Kalem = { ad: string; ozellik: string; birim: string; miktar: string };
export type Firma = { ad: string; adres: string };
export type Uye = { gorev: string; ad: string; unvan: string };
export type Imza = { adSoyad: string; unvan: string };
export type Veri = {
  kurum: string;
  birim: string;
  sayi: string;
  tarih: string;
  konu: string;
  kalemler: Kalem[];
  firma?: Firma;
  komisyon?: Uye[];
  hazirlayan?: Imza;
  onaylayan?: Imza;
};
export type SablonId = "mektup" | "fiyat-mektup" | "cetvel" | "onay";

export type SayfaKenarBoslugu = {
  top?: number;
  right?: number;
  bottom?: number;
  left?: number;
};

/** Resmî Yazışma Yönetmeliği m.8 standart sayfa kenar boşluğu (1,5 cm = 15 mm). */
export const RESMI_SAYFA_KENAR_BOSLUGU = {
  top: 15,
  right: 15,
  bottom: 15,
  left: 15,
} as const;

function clampKenarMm(value: number | undefined, fallback: number): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.round(Math.max(5, Math.min(40, value)));
}

function resolveKenarBoslugu(kenar?: SayfaKenarBoslugu): Required<SayfaKenarBoslugu> {
  return {
    top: clampKenarMm(kenar?.top, RESMI_SAYFA_KENAR_BOSLUGU.top),
    right: clampKenarMm(kenar?.right, RESMI_SAYFA_KENAR_BOSLUGU.right),
    bottom: clampKenarMm(kenar?.bottom, RESMI_SAYFA_KENAR_BOSLUGU.bottom),
    left: clampKenarMm(kenar?.left, RESMI_SAYFA_KENAR_BOSLUGU.left),
  };
}

type KalemGirdi = {
  ad?: unknown;
  ozellik?: unknown;
  birim?: unknown;
  miktar?: unknown;
  malzemeAdi?: unknown;
  kalemAdi?: unknown;
  imalatAdi?: unknown;
  hizmetAdi?: unknown;
  danismanlikKonusu?: unknown;
  name?: unknown;
  ozelligi?: unknown;
  teknikOzellik?: unknown;
  teknikTarifi?: unknown;
  aciklama?: unknown;
  kapsam?: unknown;
  birimi?: unknown;
  olcuBirimi?: unknown;
  unit?: unknown;
  quantity?: unknown;
};

type FirmaGirdi = {
  ad?: unknown;
  adres?: unknown;
  unvan?: unknown;
  ilce?: unknown;
  il?: unknown;
};

type UyeGirdi = {
  gorev?: unknown;
  komisyonGorevi?: unknown;
  ad?: unknown;
  adSoyad?: unknown;
  unvan?: unknown;
};

type ImzaGirdi = {
  rol?: unknown;
  ad?: unknown;
  adSoyad?: unknown;
  unvan?: unknown;
};

/**
 * Zip'ten gelen `Veri` sözleşmesi ile mevcut ihtiyaç listesi veri
 * sözleşmesi (IhtiyacListesiInput / legacy kalemler) arasında köprü kuran
 * girdi tipi. Doğrudan `Veri` gönderilebileceği gibi `kurumAdi`,
 * `ihtiyacKalemleri`, `kalemler` gibi alanlar da kabul edilir.
 */
export type SablonVeriGirdi = Omit<
  Partial<Veri>,
  "kalemler" | "firma" | "komisyon"
> &
  Partial<IhtiyacListesiInput> & {
    kalemler?: KalemGirdi[];
    ihtiyacKalemleri?: KalemGirdi[];
    items?: KalemGirdi[];
    firma?: FirmaGirdi;
    selectedFirma?: FirmaGirdi;
    komisyon?: UyeGirdi[];
    komisyonUyeleri?: UyeGirdi[];
    fiyatKomisyonu?: UyeGirdi[];
    imzalar?: ImzaGirdi[];
  };

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SABLONLAR_DIR = path.join(__dirname, "sablonlar");

function loadHbs(name: string): string {
  return fs.readFileSync(path.join(SABLONLAR_DIR, `${name}.hbs`), "utf8");
}

function metin(value: unknown): string {
  if (value === null || value === undefined) return "";
  return String(value).trim();
}

function formatTarih(value: string): string {
  if (!value) return "";
  const isoMatch = value.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T\s].*)?$/);
  if (isoMatch) {
    return `${isoMatch[3]}.${isoMatch[2]}.${isoMatch[1]}`;
  }
  return value;
}

function firmaNormalize(girdi: SablonVeriGirdi): Firma | undefined {
  const kaynak = (girdi.firma ?? girdi.selectedFirma) as FirmaGirdi | undefined;
  if (!kaynak || typeof kaynak !== "object") return undefined;

  const ad = metin(kaynak.ad) || metin(kaynak.unvan);
  const adres =
    metin(kaynak.adres) ||
    [metin(kaynak.ilce), metin(kaynak.il)].filter(Boolean).join(" / ");
  if (!ad && !adres) return undefined;
  return { ad, adres };
}

function komisyonNormalize(girdi: SablonVeriGirdi): Uye[] | undefined {
  const kaynak = (girdi.komisyon ??
    girdi.komisyonUyeleri ??
    girdi.fiyatKomisyonu) as UyeGirdi[] | undefined;
  if (!Array.isArray(kaynak) || kaynak.length === 0) return undefined;

  const uyeler = kaynak.map((uye) => ({
    gorev: metin(uye.gorev) || metin(uye.komisyonGorevi),
    ad: metin(uye.ad) || metin(uye.adSoyad),
    unvan: metin(uye.unvan),
  }));
  return uyeler;
}

function imzaNormalize(girdi: SablonVeriGirdi): {
  hazirlayan?: Imza;
  onaylayan?: Imza;
} {
  let hazirlayanAdi = metin(girdi.hazirlayanPersonelAdi);
  let hazirlayanUnvan = metin(girdi.hazirlayanPersonelUnvan);
  let onaylayanAdi =
    metin(girdi.onaylayanPersonelAdi) || metin(girdi.harcamaYetkilisiAdi);
  let onaylayanUnvan =
    metin(girdi.onaylayanPersonelUnvan) || metin(girdi.harcamaYetkilisiUnvan);

  if (Array.isArray(girdi.imzalar)) {
    for (const imza of girdi.imzalar) {
      const rol = metin(imza.rol).toLocaleLowerCase("tr-TR");
      const adSoyad = metin(imza.adSoyad) || metin(imza.ad);
      const unvan = metin(imza.unvan);

      if (rol.includes("hazırlayan") || rol.includes("hazirlayan")) {
        hazirlayanAdi ||= adSoyad;
        hazirlayanUnvan ||= unvan;
      } else if (rol.includes("onay") || rol.includes("yetkili")) {
        onaylayanAdi ||= adSoyad;
        onaylayanUnvan ||= unvan;
      }
    }
  }

  const hazirlayan = girdi.hazirlayan;
  const onaylayan = girdi.onaylayan;
  const hazirlayanSonuc: Imza | undefined =
    hazirlayan && (metin(hazirlayan.adSoyad) || metin(hazirlayan.unvan))
      ? { adSoyad: metin(hazirlayan.adSoyad), unvan: metin(hazirlayan.unvan) }
      : hazirlayanAdi || hazirlayanUnvan
        ? { adSoyad: hazirlayanAdi, unvan: hazirlayanUnvan }
        : undefined;
  const onaylayanSonuc: Imza | undefined =
    onaylayan && (metin(onaylayan.adSoyad) || metin(onaylayan.unvan))
      ? { adSoyad: metin(onaylayan.adSoyad), unvan: metin(onaylayan.unvan) }
      : onaylayanAdi || onaylayanUnvan
        ? { adSoyad: onaylayanAdi, unvan: onaylayanUnvan }
        : undefined;

  return { hazirlayan: hazirlayanSonuc, onaylayan: onaylayanSonuc };
}

function kalemNormalize(girdi: SablonVeriGirdi): Kalem[] {
  const rawKalemler = Array.isArray(girdi.kalemler)
    ? girdi.kalemler
    : Array.isArray(girdi.ihtiyacKalemleri)
      ? girdi.ihtiyacKalemleri
      : Array.isArray(girdi.items)
        ? girdi.items
        : [];

  return rawKalemler.map((kalem) => ({
    ad:
      metin(kalem.ad) ||
      metin(kalem.malzemeAdi) ||
      metin(kalem.kalemAdi) ||
      metin(kalem.imalatAdi) ||
      metin(kalem.hizmetAdi) ||
      metin(kalem.danismanlikKonusu) ||
      metin(kalem.name) ||
      "-",
    ozellik:
      metin(kalem.ozellik) ||
      metin(kalem.ozelligi) ||
      metin(kalem.teknikOzellik) ||
      metin(kalem.teknikTarifi) ||
      metin(kalem.aciklama) ||
      metin(kalem.kapsam) ||
      "-",
    birim:
      metin(kalem.birim) ||
      metin(kalem.birimi) ||
      metin(kalem.olcuBirimi) ||
      metin(kalem.unit) ||
      "Adet",
    miktar: metin(kalem.miktar ?? kalem.quantity),
  }));
}

/**
 * Ham/legacy ihtiyaç listesi verisini parçalı `.hbs` şablonlarının beklediği
 * `Veri` modeline dönüştürür. Antet satırlarından kurum/birim ayrıştırılır,
 * ISO tarihler `GG.AA.YYYY` biçimine çevrilir.
 */
export function normalizeSablonVeri(girdi: SablonVeriGirdi = {}): Veri {
  const antetSatirlari = Array.isArray(girdi.antetSatirlari)
    ? girdi.antetSatirlari.map((satir) => metin(satir)).filter(Boolean)
    : [];
  const antetKurumSatirlari = antetSatirlari.filter(
    (satir) => satir.toLocaleUpperCase("tr-TR") !== "T.C.",
  );
  const antetKurum =
    antetKurumSatirlari.length > 1
      ? antetKurumSatirlari.slice(0, -1).join(" ")
      : antetKurumSatirlari.join(" ");
  const antetBirim =
    antetKurumSatirlari.length > 1
      ? antetKurumSatirlari[antetKurumSatirlari.length - 1]
      : "";

  const kurum = metin(girdi.kurum) || metin(girdi.kurumAdi) || antetKurum;
  const birim = metin(girdi.birim) || metin(girdi.birimAdi) || antetBirim;
  const sayi =
    metin(girdi.sayi) || metin(girdi.evrakSayisi) || metin(girdi.dosyaNo);
  const tarih = formatTarih(
    metin(girdi.tarih) ||
      metin(girdi.belgeTarihi) ||
      metin(girdi.dosyaTarihi) ||
      metin(girdi.onayaSunulanTarih),
  );
  const konu = metin(girdi.konu) || metin(girdi.dosyaKonusu);
  const { hazirlayan, onaylayan } = imzaNormalize(girdi);

  return {
    kurum,
    birim,
    sayi,
    tarih,
    konu,
    kalemler: kalemNormalize(girdi),
    firma: firmaNormalize(girdi),
    komisyon: komisyonNormalize(girdi),
    hazirlayan,
    onaylayan,
  };
}

const e = (v: unknown) => Handlebars.escapeExpression((v ?? "") as string);
const helpers = {
  // Veriden gelen KİLİTLİ alan: editörde değiştirilemez
  alan: (k: string, v: unknown) =>
    new Handlebars.SafeString(
      `<span data-alan="${e(k)}" contenteditable="false" class="alan" title="Veriden gelir">${e(v)}</span>`,
    ),
  inc: (n: number) => Number(n) + 1,
  concat: (...a: unknown[]) => a.slice(0, -1).join(""),
};

const PARTIAL_NAMES = ["ust", "bilgi", "tablo", "imza", "komisyon"] as const;
const partials = Object.fromEntries(
  PARTIAL_NAMES.map((name) => [name, Handlebars.compile(loadHbs(name))]),
);

const sablonlar = {
  "fiyat-mektup": Handlebars.compile(loadHbs("fiyat-mektup")),
  mektup: Handlebars.compile(loadHbs("mektup")),
  cetvel: Handlebars.compile(loadHbs("cetvel")),
  onay: Handlebars.compile(loadHbs("onay")),
} satisfies Record<SablonId, HandlebarsTemplateDelegate>;

/** şablon (.hbs) + veri → tek zengin HTML string */
export function render(
  id: SablonId,
  veri: SablonVeriGirdi,
  baslik: string,
): string {
  const sablon = sablonlar[id];
  if (!sablon) {
    throw new Error(`Bilinmeyen şablon: ${String(id)}`);
  }
  const normalize = normalizeSablonVeri(veri);
  return sablon({ ...normalize, baslik }, { helpers, partials });
}

function buildDokumanStili(kenar?: SayfaKenarBoslugu): string {
  const { top, right, bottom, left } = resolveKenarBoslugu(kenar);
  return `
@page { size: A4 portrait; margin: ${top}mm ${right}mm ${bottom}mm ${left}mm; }
* { box-sizing: border-box; }
body {
  margin: 0;
  padding: 0;
  background: #ffffff;
  color: #111827;
  font-family: "Times New Roman", Times, serif;
  font-size: 11.5pt;
  line-height: 1.45;
}
.kagit {
  width: 210mm;
  min-height: 297mm;
  margin: 0 auto;
  padding: ${top}mm ${right}mm ${bottom}mm ${left}mm;
  background: #ffffff;
  line-height: 1.55;
}
.kagit p { margin: .5em 0; }
.kagit table { width: 100%; border-collapse: collapse; margin: 1.2em 0; }
.kagit th, .kagit td { border: 1px solid #1f2937; padding: 5px 9px; text-align: left; }
.kagit th { background: #f1f2f4; }
.kagit th:first-child, .kagit td:first-child { width: 3.2em; text-align: center; }
.kagit th:nth-child(n+5), .kagit td:nth-child(n+5) { text-align: right; }
.kagit td.doldur { background: rgba(14, 107, 94, .07); }
.kagit .bilgi { display: flex; justify-content: space-between; gap: 1.5rem; margin: 1.6em 0 1.2em; }
.kagit .bilgi .sag { text-align: right; white-space: nowrap; }
.kagit .alan { border-radius: 2px; padding: 0 2px; }
@media print {
  body { background: #ffffff; }
  .kagit { width: auto; min-height: 0; padding: 0; }
  .kagit .alan { background: none !important; box-shadow: none !important; }
}
`.trim();
}

/** şablon (.hbs) + veri → A4 yazdırmaya hazır tam HTML dokümanı */
export function renderDocument(
  id: SablonId,
  veri: SablonVeriGirdi,
  baslik: string,
  kenarBoslugu?: SayfaKenarBoslugu,
): string {
  const icerik = render(id, veri, baslik);
  const stil = buildDokumanStili(kenarBoslugu);
  return `<!DOCTYPE html>
<html lang="tr">
<head>
  <meta charset="UTF-8" />
  <title>${e(baslik)}</title>
  <style>
${stil}
  </style>
</head>
<body>
  <article class="kagit">${icerik}</article>
</body>
</html>`;
}
