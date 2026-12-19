export interface FiyatArastirmaKalemInput {
  siraNo?: number | string;
  malzemeAdi?: string;
  kalemAdi?: string;
  imalatAdi?: string;
  hizmetAdi?: string;
  name?: string;
  ozelligi?: string | null;
  aciklama?: string | null;
  birimi?: string | null;
  birim?: string | null;
  unit?: string | null;
  miktar?: number | string;
  quantity?: number | string;
  birimFiyat?: number | string | null;
  tutar?: number | string | null;
}

export interface FiyatArastirmaMektubuInput {
  sunulacakMakam?: string;
  sunulacakMakamAdi?: string;
  antetSatirlari?: string[];
  kurumAdi?: string;
  idareAdi?: string;
  idareHitapMetni?: string;
  isinAdi?: string;
  dosyaKonusu?: string;
  gunSayisi?: string | number;
  gunSayisiYazi?: string;
  komisyonUyeleri?: any[];
  komisyon?: any[];
  fiyatKomisyonu?: any[];
  fiyatArastirmaGorevlileri?: any[];
  gorevlendirilenler?: any[];
  dagitimListesi?: any[];
  teklifSahibi?: string;
  firmaUnvani?: string;
  selectedFirma?: {
    unvan?: string;
    firma_adi?: string;
    adres?: string;
    vergi_no?: string;
    telefon?: string;
    email?: string;
    eposta?: string;
  };
  tebligatAdresi?: string;
  vergiNo?: string;
  telefonFaks?: string;
  eposta?: string;
  teklifGecerlilikTarihi?: string;
  sonTeklifTarihi?: string;
  ihtiyacKalemleri?: FiyatArastirmaKalemInput[];
  items?: FiyatArastirmaKalemInput[];
  teklifRakamla?: string;
  teklifYaziyla?: string;
  [key: string]: unknown;
}

export interface NormalizedFiyatArastirmaMektubuContext extends Record<string, unknown> {
  mainHeaderTitle: string;
  idareHitapMetni: string;
  isinAdi: string;
  gunSayisi: string;
  gunSayisiYazi: string;
  komisyon: Array<{ gorev: string; adSoyad: string; unvan: string }>;
  idareAdi: string;
  teklifSahibi: string;
  tebligatAdresi: string;
  vergiNo: string;
  telefonFaks: string;
  eposta: string;
  teklifGecerlilikTarihi: string;
  items: Array<{
    siraNo: number | string;
    ad: string;
    ozellik: string;
    birim: string;
    miktar: number | string;
    birimFiyat: string;
    tutar: string;
  }>;
  teklifRakamla: string;
  teklifYaziyla: string;
}

function firstNonEmpty(...values: unknown[]): string {
  for (const v of values) {
    if (v !== undefined && v !== null) {
      const s = String(v).trim();
      if (s.length > 0) return s;
    }
  }
  return "";
}

function pickFirstNonEmptyArray<T>(...candidates: unknown[]): T[] {
  for (const c of candidates) {
    if (Array.isArray(c) && c.length > 0) return c as T[];
  }
  return [];
}

export function normalizeFiyatArastirmaMektubuData(
  raw: FiyatArastirmaMektubuInput = {},
): NormalizedFiyatArastirmaMektubuContext {
  const antetJoined = Array.isArray(raw.antetSatirlari)
    ? raw.antetSatirlari
        .filter((s) => s && !/^t\.?c\.?$/i.test(String(s).trim()))
        .join(" ")
    : "";

  const mainHeaderTitle = firstNonEmpty(
    raw.sunulacakMakam,
    raw.sunulacakMakamAdi,
    antetJoined,
    raw.kurumAdi,
    raw.idareAdi,
    "İDARE / KURUM ADI",
  );

  const komisyonRaw = pickFirstNonEmptyArray<any>(
    raw.komisyonUyeleri,
    raw.komisyon,
    raw.fiyatKomisyonu,
    raw.fiyatArastirmaGorevlileri,
    raw.gorevlendirilenler,
    raw.dagitimListesi,
  );

  const komisyon = komisyonRaw.map((u) => ({
    gorev: firstNonEmpty(u.komisyonGorevi, u.gorevi, u.gorev, u.rol, "Üye"),
    adSoyad: firstNonEmpty(u.adSoyad, u.ad_soyad, u.name),
    unvan: firstNonEmpty(u.unvan, u.title),
  }));

  const f = raw.selectedFirma;
  const firmaUnvan = firstNonEmpty(raw.teklifSahibi, raw.firmaUnvani, f?.unvan, f?.firma_adi);

  const rawItems = pickFirstNonEmptyArray<FiyatArastirmaKalemInput>(raw.ihtiyacKalemleri, raw.items);
  const items = rawItems.map((item, idx) => ({
    siraNo: item.siraNo ?? idx + 1,
    ad: firstNonEmpty(item.malzemeAdi, item.kalemAdi, item.imalatAdi, item.hizmetAdi, item.name, "-"),
    ozellik: firstNonEmpty(item.ozelligi, item.aciklama, "-"),
    birim: firstNonEmpty(item.birimi, item.birim, item.unit, "-"),
    miktar: item.miktar ?? item.quantity ?? 0,
    birimFiyat: item.birimFiyat ? `${item.birimFiyat} TL` : "",
    tutar: item.tutar ? `${item.tutar} TL` : "",
  }));

  return {
    mainHeaderTitle,
    idareHitapMetni: firstNonEmpty(raw.idareHitapMetni, raw.idareAdi, "Kurumumuza ait"),
    isinAdi: firstNonEmpty(raw.isinAdi, raw.dosyaKonusu, "Doğrudan Temin Alımı"),
    gunSayisi: firstNonEmpty(raw.gunSayisi, "..."),
    gunSayisiYazi: firstNonEmpty(raw.gunSayisiYazi, "..."),
    komisyon,
    idareAdi: firstNonEmpty(raw.idareAdi, raw.kurumAdi, mainHeaderTitle),
    teklifSahibi: firmaUnvan,
    tebligatAdresi: firstNonEmpty(raw.tebligatAdresi, f?.adres),
    vergiNo: firstNonEmpty(raw.vergiNo, f?.vergi_no),
    telefonFaks: firstNonEmpty(raw.telefonFaks, f?.telefon),
    eposta: firstNonEmpty(raw.eposta, f?.email, f?.eposta),
    teklifGecerlilikTarihi: firstNonEmpty(raw.teklifGecerlilikTarihi, raw.sonTeklifTarihi),
    items,
    teklifRakamla: firstNonEmpty(raw.teklifRakamla),
    teklifYaziyla: firstNonEmpty(raw.teklifYaziyla),
  };
}
