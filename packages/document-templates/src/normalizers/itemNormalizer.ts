import { formatTurkishNumber, normalizeKdvOrani } from "../utils/textHelpers";

export interface NormalizedProcurementItem {
  id?: number | string;
  siraNo: number;
  kodu: string;
  pozNo: string;
  tasinirKodu: string;
  hizmetKodu: string;
  malzemeAdi: string;
  kalemAdi: string;
  imalatAdi: string;
  hizmetAdi: string;
  danismanlikKonusu: string;
  ozelligi: string;
  teknikTarifi: string;
  aciklama: string;
  kapsam: string;
  birimi: string;
  birim: string;
  olcuBirimi: string;
  kdvOrani: string;
  miktar: string;
  miktarRaw: number;
  birimFiyat?: number;
  toplamTutar?: number;
  [key: string]: any;
}

export interface ItemNormalizationOptions {
  /** KDV değerinin başına `%` eklenip eklenmeyeceği (varsayılan: false -> "20") */
  kdvPrefixPercent?: boolean;
  /** KDV boş olduğunda kullanılacak varsayılan değer */
  kdvFallback?: string;
  /** Miktar boş olduğunda kullanılacak sayısal varsayılan (varsayılan: 1) */
  defaultMiktar?: number;
  /** Kalem adı / özelliği boş olduğunda kullanılacak varsayılan metin (varsayılan: "") */
  emptyTextFallback?: string;
  /** Mevcut siraNo korunacak mı yoksa her zaman 1..N yeniden mi numaralanacak (varsayılan: true -> korunur) */
  preserveSiraNo?: boolean;
  /** Miktarın formatlı string yerine ham sayı olarak bırakılması gerekirse */
  keepRawMiktar?: boolean;
}

/**
 * Farklı kaynak anahtarlarından (`ihtiyacKalemleri`, `kalemler`, `malzemeler`, `items`, `fiyatKalemleri`)
 * ham kalem dizisini tek merkezden çıkarır.
 */
export function extractRawItems(data: Record<string, any> = {}): any[] {
  if (Array.isArray(data.ihtiyacKalemleri) && data.ihtiyacKalemleri.length > 0) {
    return data.ihtiyacKalemleri;
  }
  if (Array.isArray(data.kalemler) && data.kalemler.length > 0) {
    return data.kalemler;
  }
  if (Array.isArray(data.malzemeler) && data.malzemeler.length > 0) {
    return data.malzemeler;
  }
  if (Array.isArray(data.items) && data.items.length > 0) {
    return data.items;
  }
  if (Array.isArray(data.fiyatKalemleri) && data.fiyatKalemleri.length > 0) {
    return data.fiyatKalemleri;
  }
  return [];
}

/**
 * Tüm kalem listesi şablonları için tek merkezi, tip güvenli kalem normalizasyonu.
 */
export function normalizeProcurementItems(
  rawOrData: Record<string, any> | any[] = {},
  options: ItemNormalizationOptions = {},
): NormalizedProcurementItem[] {
  const rawList = Array.isArray(rawOrData)
    ? rawOrData
    : extractRawItems(rawOrData);

  const defaultMiktar = options.defaultMiktar ?? 1;
  const emptyTextFallback = options.emptyTextFallback ?? "";
  const preserveSiraNo = options.preserveSiraNo ?? true;

  return rawList.map((k: any, idx: number) => {
    const rawMiktarVal = k?.miktar ?? defaultMiktar;
    const miktarRaw =
      typeof rawMiktarVal === "number"
        ? rawMiktarVal
        : Number(String(rawMiktarVal || defaultMiktar).replace(",", ".")) ||
          defaultMiktar;

    const miktarFormatted = options.keepRawMiktar
      ? (rawMiktarVal as any)
      : formatTurkishNumber(rawMiktarVal);

    const kdvOrani = normalizeKdvOrani(k?.kdvOrani, {
      prefixPercent: options.kdvPrefixPercent ?? false,
      fallback: options.kdvFallback,
    });

    const koduVal =
      k?.pozNo ||
      k?.kodu ||
      k?.tasinirKodu ||
      k?.tasinir_kodu ||
      k?.hizmetKodu ||
      k?.hizmet_kodu ||
      k?.kod ||
      "-";

    const adiVal =
      k?.imalatAdi ||
      k?.hizmetAdi ||
      k?.danismanlikKonusu ||
      k?.malzemeAdi ||
      k?.kalemAdi ||
      k?.kalem_adi ||
      k?.ad ||
      emptyTextFallback;

    const ozellikVal =
      k?.teknikTarifi ||
      k?.kapsam ||
      k?.ozelligi ||
      k?.aciklama ||
      k?.tanim ||
      emptyTextFallback;

    const birimVal = k?.olcuBirimi || k?.birimi || k?.birim || "Adet";

    return {
      ...k,
      id: k?.id ?? idx + 1,
      siraNo: preserveSiraNo ? (k?.siraNo ?? idx + 1) : idx + 1,
      pozNo: k?.pozNo || (koduVal !== "-" ? koduVal : ""),
      hizmetKodu: k?.hizmetKodu || (koduVal !== "-" ? koduVal : ""),
      kodu: koduVal,
      tasinirKodu:
        k?.tasinirKodu || k?.tasinir_kodu || (koduVal !== "-" ? koduVal : ""),
      malzemeAdi: adiVal,
      kalemAdi: adiVal,
      imalatAdi: k?.imalatAdi || adiVal,
      hizmetAdi: k?.hizmetAdi || adiVal,
      danismanlikKonusu: k?.danismanlikKonusu || adiVal,
      ozelligi: ozellikVal,
      teknikTarifi: k?.teknikTarifi || ozellikVal,
      aciklama: k?.aciklama || ozellikVal,
      kapsam: k?.kapsam || ozellikVal,
      birimi: birimVal,
      birim: birimVal,
      olcuBirimi: birimVal,
      kdvOrani,
      miktar: miktarFormatted,
      miktarRaw,
    };
  });
}
