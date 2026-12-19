export type ArastirmaAlimTuru = "mal" | "hizmet" | "danismanlik" | "yapim";

export interface ArastirmaKalemInput {
  siraNo?: number | string;
  malzemeAdi?: string;
  kalemAdi?: string;
  imalatAdi?: string;
  hizmetAdi?: string;
  danismanlikKonusu?: string;
  name?: string;
  ozelligi?: string | null;
  teknikTarifi?: string | null;
  aciklama?: string | null;
  birimi?: string | null;
  birim?: string | null;
  unit?: string | null;
  miktar?: number | string;
  quantity?: number | string;
  birimFiyat?: number | string | null;
  tutar?: number | string | null;
}

export interface ArastirmaKomisyonUyeInput {
  personelId?: number | string;
  personel_id?: number | string;
  adSoyad?: string;
  ad_soyad?: string;
  name?: string;
  unvan?: string;
  title?: string;
  komisyonGorevi?: string;
  gorevi?: string;
  gorev?: string;
  rol?: string;
}

export interface ArastirmaMektubuInput {
  alimTuru?: string;
  alim_turu?: string;
  tur?: string;
  antetSatirlari?: string[];
  kurumAdi?: string;
  birimAdi?: string;
  evrakSayisi?: string;
  detsisNo?: string;
  dosyaTarihi?: string;
  tarih?: string;
  dosyaKonusu?: string;
  sayinIlgili?: string;
  firmaUnvani?: string;
  firmaAdresi?: string;
  adres?: string;
  firmaSehir?: string;
  sehir?: string;
  selectedFirma?: {
    unvan?: string;
    firma_adi?: string;
    adres?: string;
    ilce?: string;
    il?: string;
    sehir?: string;
  };
  aciklamaMetni?: string;
  fiyatKomisyonu?: ArastirmaKomisyonUyeInput[];
  fiyatArastirmaGorevlileri?: ArastirmaKomisyonUyeInput[];
  komisyon?: ArastirmaKomisyonUyeInput[];
  komisyonUyeleri?: ArastirmaKomisyonUyeInput[];
  gorevlendirilenler?: ArastirmaKomisyonUyeInput[];
  gorevliler?: ArastirmaKomisyonUyeInput[];
  dagitimListesi?: ArastirmaKomisyonUyeInput[];
  ihtiyacKalemleri?: ArastirmaKalemInput[];
  items?: ArastirmaKalemInput[];
  kurumIci?: boolean;
  kurumAdres?: string;
  kurumTelefon?: string;
  kurumEposta?: string;
  kurumKep?: string;
  [key: string]: unknown;
}

export interface NormalizedArastirmaMektubuContext extends Record<string, unknown> {
  alimTuru: ArastirmaAlimTuru;
  antetSatirlari: string[];
  evrakSayisi: string;
  tarih: string;
  dosyaKonusu: string;
  hasFirmTarget: boolean;
  sayinIlgili: string;
  firmaAdresi: string;
  firmaSehir: string;
  aciklamaMetni: string;
  komisyon: Array<{
    gorev: string;
    adSoyad: string;
    unvan: string;
  }>;
  items: Array<{
    siraNo: number | string;
    ad: string;
    ozellik: string;
    birim: string;
    miktar: number | string;
    birimFiyat: string;
    tutar: string;
  }>;
  kurumIci: boolean;
  iletisim: {
    adres: string;
    telefon: string;
    eposta: string;
    kep: string;
  };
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

function detectAlimTuru(raw: Partial<ArastirmaMektubuInput>): ArastirmaAlimTuru {
  const s = firstNonEmpty(raw.alimTuru, raw.alim_turu, raw.tur).toLocaleLowerCase("tr-TR");
  if (s.includes("danışman") || s.includes("danisman")) return "danismanlik";
  if (s.includes("yapım") || s.includes("yapim") || s.includes("inşaat")) return "yapim";
  if (s.includes("hizmet")) return "hizmet";
  return "mal";
}

export function normalizeArastirmaMektubuData(
  raw: ArastirmaMektubuInput = {},
): NormalizedArastirmaMektubuContext {
  const alimTuru = detectAlimTuru(raw);
  const antetSatirlari =
    Array.isArray(raw.antetSatirlari) && raw.antetSatirlari.length > 0
      ? raw.antetSatirlari.map((line) => String(line).trim()).filter(Boolean)
      : [
          "T.C.",
          firstNonEmpty(raw.kurumAdi, "İDARE / KURUM ADI"),
          firstNonEmpty(raw.birimAdi),
        ].filter(Boolean);

  const explicitFirmaUnvani = firstNonEmpty(
    raw.firmaUnvani,
    raw.selectedFirma?.unvan,
    raw.selectedFirma?.firma_adi,
  );
  const explicitSayin = firstNonEmpty(raw.sayinIlgili);
  const isGenericSayin = !explicitSayin || /^say[ıi]n\s+[iİ]lgili[,;.]?$/i.test(explicitSayin);
  const firmaAdresi = firstNonEmpty(raw.firmaAdresi, raw.adres, raw.selectedFirma?.adres);
  const firmaSehir = firstNonEmpty(
    raw.firmaSehir,
    raw.sehir,
    [raw.selectedFirma?.ilce, raw.selectedFirma?.il || raw.selectedFirma?.sehir]
      .filter(Boolean)
      .join(" / "),
  );

  const hasFirmTarget = Boolean(
    explicitFirmaUnvani || !isGenericSayin || firmaAdresi || firmaSehir,
  );
  const sayinIlgili = hasFirmTarget
    ? !isGenericSayin
      ? explicitSayin
      : explicitFirmaUnvani
        ? `Sayın ${explicitFirmaUnvani}`
        : "Sayın İlgili;"
    : explicitSayin || "Sayın İlgili;";

  const komisyonRaw = pickFirstNonEmptyArray<ArastirmaKomisyonUyeInput>(
    raw.fiyatKomisyonu,
    raw.fiyatArastirmaGorevlileri,
    raw.komisyon,
    raw.komisyonUyeleri,
    raw.gorevlendirilenler,
    raw.gorevliler,
    raw.dagitimListesi,
  );

  const seenKeys = new Set<string>();
  const komisyon = komisyonRaw
    .filter((u) => {
      if (!u || typeof u !== "object") return false;
      const ad = firstNonEmpty(u.adSoyad, u.ad_soyad, u.name);
      const pid = u.personelId ?? u.personel_id;
      const key = pid ? `pid_${pid}` : ad ? `name_${ad.toLocaleLowerCase("tr-TR")}` : "";
      if (!key) return true;
      if (seenKeys.has(key)) return false;
      seenKeys.add(key);
      return true;
    })
    .map((u) => ({
      gorev: firstNonEmpty(u.komisyonGorevi, u.gorevi, u.gorev, u.rol, "Üye"),
      adSoyad: firstNonEmpty(u.adSoyad, u.ad_soyad, u.name),
      unvan: firstNonEmpty(u.unvan, u.title),
    }));

  const rawItems = pickFirstNonEmptyArray<ArastirmaKalemInput>(raw.ihtiyacKalemleri, raw.items);
  const items = rawItems.map((item, idx) => ({
    siraNo: item.siraNo ?? idx + 1,
    ad: firstNonEmpty(
      item.malzemeAdi,
      item.kalemAdi,
      item.imalatAdi,
      item.hizmetAdi,
      item.danismanlikKonusu,
      item.name,
      "-",
    ),
    ozellik: firstNonEmpty(item.ozelligi, item.teknikTarifi, item.aciklama, "-"),
    birim: firstNonEmpty(item.birimi, item.birim, item.unit, "-"),
    miktar: item.miktar ?? item.quantity ?? 0,
    birimFiyat: item.birimFiyat ? `${item.birimFiyat} TL` : "",
    tutar: item.tutar ? `${item.tutar} TL` : "",
  }));

  const itemNoun =
    alimTuru === "hizmet"
      ? "hizmet"
      : alimTuru === "danismanlik"
        ? "danışmanlık hizmet"
        : alimTuru === "yapim"
          ? "yapım/imalat iş"
          : "mal/hizmet";

  return {
    alimTuru,
    antetSatirlari,
    evrakSayisi: firstNonEmpty(raw.evrakSayisi, raw.detsisNo),
    tarih: firstNonEmpty(raw.dosyaTarihi, raw.tarih),
    dosyaKonusu: firstNonEmpty(raw.dosyaKonusu, "Fiyat Araştırması"),
    hasFirmTarget,
    sayinIlgili,
    firmaAdresi,
    firmaSehir,
    aciklamaMetni: firstNonEmpty(
      raw.aciklamaMetni,
      `Aşağıda cins ve miktarları belirtilen ${itemNoun} kalemlerinin yaklaşık maliyet tespiti için piyasa araştırması yapılmaktadır, birim fiyatlarını KDV hariç bildirmenizi rica ederim/ederiz.`,
    ),
    komisyon,
    items,
    kurumIci: raw.kurumIci === true,
    iletisim: {
      adres: firstNonEmpty(raw.kurumAdres),
      telefon: firstNonEmpty(raw.kurumTelefon),
      eposta: firstNonEmpty(raw.kurumEposta),
      kep: firstNonEmpty(raw.kurumKep),
    },
  };
}
