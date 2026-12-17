import type { TemplateVariantDescription } from "../../shared/types.js";

export type IhtiyacAlimTuru = "mal" | "hizmet" | "danismanlik" | "yapim";

export interface IhtiyacKalemiInput {
  id?: number | string;
  siraNo?: number | string;
  kodu?: string | null;
  tasinirKodu?: string | null;
  pozNo?: string | null;
  hizmetKodu?: string | null;
  malzemeAdi?: string;
  kalemAdi?: string;
  imalatAdi?: string;
  hizmetAdi?: string;
  danismanlikKonusu?: string;
  name?: string;
  ozelligi?: string | null;
  teknikTarifi?: string | null;
  aciklama?: string | null;
  kapsam?: string | null;
  birimi?: string | null;
  birim?: string | null;
  olcuBirimi?: string | null;
  unit?: string | null;
  kdvOrani?: number | string | null;
  miktar?: number | string;
  quantity?: number | string;
}

export interface IhtiyacListesiInput {
  alimTuru?: string;
  alim_turu?: string;
  tur?: string;
  isinTuru?: string;
  antetSatirlari?: string[];
  kurumAdi?: string;
  birimAdi?: string;
  evrakSayisi?: string;
  konu?: string;
  dosyaKonusu?: string;
  maddeNo?: string;
  tarih?: string;
  dosyaTarihi?: string;
  onayaSunulanTarih?: string;
  onayTarihi?: string;
  sunulacakMakamAdi?: string;
  ihtiyacYeri?: string;
  ihtiyacKalemleri?: IhtiyacKalemiInput[];
  items?: IhtiyacKalemiInput[];
  olurYazisi?: boolean;
  olurBaslik?: string;
  onaylayanPersonelAdi?: string;
  onaylayanPersonelUnvan?: string;
  harcamaYetkilisiAdi?: string;
  harcamaYetkilisiUnvan?: string;
  hazirlayanPersonelAdi?: string;
  hazirlayanPersonelUnvan?: string;
  kurumIci?: boolean;
  kurumAdres?: string;
  kurumTelefon?: string;
  kurumFaks?: string;
  kurumWeb?: string;
  kurumEposta?: string;
  kurumKep?: string;
  [key: string]: unknown;
}

export interface NormalizedIhtiyacKalemi {
  siraNo: number | string;
  kod: string;
  ad: string;
  ozellik: string;
  birim: string;
  kdvOrani: string;
  miktar: number | string;
}

export interface NormalizedIhtiyacListesiContext extends Record<string, unknown> {
  alimTuru: IhtiyacAlimTuru;
  antetSatirlari: string[];
  evrakSayisi: string;
  tarih: string;
  dosyaKonusu: string;
  sunulacakMakamAdi: string;
  ihtiyacYeri: string;
  itemDescriptionText: string;
  maddeNo: string;
  columns: {
    siraNo: string;
    kod: string;
    ad: string;
    ozellik: string;
    birim: string;
    kdvOrani: string;
    miktar: string;
  };
  items: NormalizedIhtiyacKalemi[];
  hazirlayan: {
    adSoyad: string;
    unvan: string;
  };
  olur: {
    goster: boolean;
    baslik: string;
    tarih: string;
    onaylayanAdSoyad: string;
    onaylayanUnvan: string;
  };
  kurumIci: boolean;
  iletisim: {
    adres: string;
    telefon: string;
    faks: string;
    web: string;
    eposta: string;
    kep: string;
  };
}

export const IHTIYAC_LISTESI_VARIANTS: Record<IhtiyacAlimTuru, TemplateVariantDescription> = {
  mal: {
    key: "mal",
    label: "Mal Alımı",
    description: "Taşınır Kodu ve Malzeme Adı kolonları ile standart mal alımı ihtiyaç listesi.",
    itemDescriptionText: "mal",
    columns: [
      { key: "siraNo", label: "Sıra No", width: "6%", align: "center" },
      { key: "kod", label: "Taşınır Kodu", width: "13%", align: "left" },
      { key: "ad", label: "Malzeme Adı", width: "27%", align: "left" },
      { key: "ozellik", label: "Özelliği / Açıklama", width: "24%", align: "left" },
      { key: "birim", label: "Birimi", width: "10%", align: "center" },
      { key: "kdvOrani", label: "KDV Oranı (%)", width: "10%", align: "center" },
      { key: "miktar", label: "Miktar", width: "10%", align: "center" },
    ],
  },
  hizmet: {
    key: "hizmet",
    label: "Hizmet Alımı",
    description: "Hizmet Kodu ve Hizmetin Adı kolonları ile hizmet alımı ihtiyaç listesi.",
    itemDescriptionText: "hizmet",
    columns: [
      { key: "siraNo", label: "Sıra No", width: "6%", align: "center" },
      { key: "kod", label: "Hizmet Kodu", width: "13%", align: "left" },
      { key: "ad", label: "Hizmetin Adı", width: "27%", align: "left" },
      { key: "ozellik", label: "Hizmetin Niteliği / Açıklama", width: "24%", align: "left" },
      { key: "birim", label: "Birimi / Süre", width: "10%", align: "center" },
      { key: "kdvOrani", label: "KDV Oranı (%)", width: "10%", align: "center" },
      { key: "miktar", label: "Miktar", width: "10%", align: "center" },
    ],
  },
  danismanlik: {
    key: "danismanlik",
    label: "Danışmanlık Hizmet Alımı",
    description: "Danışmanlık Hizmetinin Konusu ve Uzmanlık/Birim kolonları ile danışmanlık ihtiyaç listesi.",
    itemDescriptionText: "danışmanlık hizmet",
    columns: [
      { key: "siraNo", label: "Sıra No", width: "6%", "align": "center" },
      { key: "kod", label: "Hizmet Kodu", width: "13%", align: "left" },
      { key: "ad", label: "Danışmanlık Hizmetinin Konusu", width: "27%", align: "left" },
      { key: "ozellik", label: "Kapsam / Teknik Özellik", width: "24%", align: "left" },
      { key: "birim", label: "Uzmanlık / Birim", width: "10%", align: "center" },
      { key: "kdvOrani", label: "KDV Oranı (%)", width: "10%", align: "center" },
      { key: "miktar", label: "Miktar", width: "10%", align: "center" },
    ],
  },
  yapim: {
    key: "yapim",
    label: "Yapım İşleri",
    description: "Poz No / İş Kalemi No ve İmalat Adı kolonları ile yapım işleri ihtiyaç listesi.",
    itemDescriptionText: "yapım / imalat iş",
    columns: [
      { key: "siraNo", label: "Sıra No", width: "6%", align: "center" },
      { key: "kod", label: "Poz No / İş Kalemi No", width: "14%", align: "center" },
      { key: "ad", label: "İmalat / İş Kalemi Adı", width: "26%", align: "left" },
      { key: "ozellik", label: "Teknik Tarifi / Açıklama", width: "24%", align: "left" },
      { key: "birim", label: "Ölçü Birimi", width: "10%", align: "center" },
      { key: "kdvOrani", label: "KDV Oranı (%)", width: "10%", align: "center" },
      { key: "miktar", label: "Miktar", width: "10%", align: "center" },
    ],
  },
};

function firstNonEmpty(...values: unknown[]): string {
  for (const v of values) {
    if (v !== undefined && v !== null) {
      const s = String(v).trim();
      if (s.length > 0) return s;
    }
  }
  return "";
}

export function detectIhtiyacAlimTuru(raw: Partial<IhtiyacListesiInput>): IhtiyacAlimTuru {
  const candidate = firstNonEmpty(raw.alimTuru, raw.alim_turu, raw.tur, raw.isinTuru)
    .toLocaleLowerCase("tr-TR");

  if (candidate.includes("danışman") || candidate.includes("danisman")) return "danismanlik";
  if (candidate.includes("yapım") || candidate.includes("yapim") || candidate.includes("inşaat")) {
    return "yapim";
  }
  if (candidate.includes("hizmet")) return "hizmet";
  return "mal";
}

export function normalizeIhtiyacListesiData(
  raw: IhtiyacListesiInput = {},
): NormalizedIhtiyacListesiContext {
  const alimTuru = detectIhtiyacAlimTuru(raw);
  const variant = IHTIYAC_LISTESI_VARIANTS[alimTuru];

  const antetSatirlari =
    Array.isArray(raw.antetSatirlari) && raw.antetSatirlari.length > 0
      ? raw.antetSatirlari.map((line) => String(line).trim()).filter(Boolean)
      : [
          "T.C.",
          firstNonEmpty(raw.kurumAdi, "İDARE / KURUM ADI"),
          firstNonEmpty(raw.birimAdi),
        ].filter(Boolean);

  const rawItems = Array.isArray(raw.ihtiyacKalemleri)
    ? raw.ihtiyacKalemleri
    : Array.isArray(raw.items)
      ? raw.items
      : [];

  const items: NormalizedIhtiyacKalemi[] = rawItems.map((item, idx) => {
    const kdvRaw = item.kdvOrani;
    const kdvStr =
      kdvRaw === undefined || kdvRaw === null || String(kdvRaw).trim() === ""
        ? "-"
        : `%${String(kdvRaw).replace("%", "").trim()}`;

    return {
      siraNo: item.siraNo ?? idx + 1,
      kod: firstNonEmpty(item.pozNo, item.tasinirKodu, item.hizmetKodu, item.kodu, "-"),
      ad: firstNonEmpty(
        item.malzemeAdi,
        item.kalemAdi,
        item.imalatAdi,
        item.hizmetAdi,
        item.danismanlikKonusu,
        item.name,
        "-",
      ),
      ozellik: firstNonEmpty(item.ozelligi, item.teknikTarifi, item.aciklama, item.kapsam, "-"),
      birim: firstNonEmpty(item.birimi, item.birim, item.olcuBirimi, item.unit, "Adet"),
      kdvOrani: kdvStr,
      miktar: item.miktar ?? item.quantity ?? 0,
    };
  });

  const colMap = new Map((variant.columns ?? []).map((c) => [c.key, c.label]));
  const tarih = firstNonEmpty(raw.tarih, raw.onayaSunulanTarih, raw.dosyaTarihi);
  const onayTarihi = firstNonEmpty(raw.onayTarihi, tarih);

  return {
    alimTuru,
    antetSatirlari,
    evrakSayisi: firstNonEmpty(raw.evrakSayisi),
    tarih,
    dosyaKonusu: firstNonEmpty(raw.dosyaKonusu, raw.konu, "İhtiyaç Listesi"),
    sunulacakMakamAdi: firstNonEmpty(raw.sunulacakMakamAdi, "HARCAMA YETKİLİLİĞİNE"),
    ihtiyacYeri: firstNonEmpty(raw.ihtiyacYeri, "İlgili Birim"),
    itemDescriptionText: variant.itemDescriptionText ?? "mal/hizmet",
    maddeNo: firstNonEmpty(raw.maddeNo, "22/d"),
    columns: {
      siraNo: colMap.get("siraNo") ?? "Sıra No",
      kod: colMap.get("kod") ?? "Kodu",
      ad: colMap.get("ad") ?? "Kalem Adı",
      ozellik: colMap.get("ozellik") ?? "Özelliği / Açıklama",
      birim: colMap.get("birim") ?? "Birimi",
      kdvOrani: colMap.get("kdvOrani") ?? "KDV Oranı (%)",
      miktar: colMap.get("miktar") ?? "Miktar",
    },
    items,
    hazirlayan: {
      adSoyad: firstNonEmpty(raw.hazirlayanPersonelAdi),
      unvan: firstNonEmpty(raw.hazirlayanPersonelUnvan),
    },
    olur: {
      goster: raw.olurYazisi !== false,
      baslik: firstNonEmpty(raw.olurBaslik, "OLUR"),
      tarih: onayTarihi,
      onaylayanAdSoyad: firstNonEmpty(raw.onaylayanPersonelAdi, raw.harcamaYetkilisiAdi),
      onaylayanUnvan: firstNonEmpty(raw.onaylayanPersonelUnvan, raw.harcamaYetkilisiUnvan),
    },
    kurumIci: raw.kurumIci !== false,
    iletisim: {
      adres: firstNonEmpty(raw.kurumAdres),
      telefon: firstNonEmpty(raw.kurumTelefon),
      faks: firstNonEmpty(raw.kurumFaks),
      web: firstNonEmpty(raw.kurumWeb),
      eposta: firstNonEmpty(raw.kurumEposta),
      kep: firstNonEmpty(raw.kurumKep),
    },
  };
}

export interface IhtiyacValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
}

export function validateIhtiyacListesiData(
  raw: IhtiyacListesiInput = {},
): IhtiyacValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  const items = Array.isArray(raw.ihtiyacKalemleri)
    ? raw.ihtiyacKalemleri
    : Array.isArray(raw.items)
      ? raw.items
      : [];

  if (items.length === 0) {
    warnings.push("İhtiyaç listesinde kalem bulunmuyor.");
  }

  if (!firstNonEmpty(raw.sunulacakMakamAdi)) {
    warnings.push("sunulacakMakamAdi belirtilmedi; varsayılan makam adı kullanılacak.");
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}
