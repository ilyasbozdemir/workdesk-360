export interface BirimFiyatKalemInput {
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

export interface BirimFiyatTeklifCetveliInput {
  hitap?: string;
  selectedFirma?: {
    unvan?: string;
    firma_adi?: string;
    adres?: string;
    vergi_no?: string;
    telefon?: string;
    email?: string;
    eposta?: string;
    ilce?: string;
    il?: string;
  };
  isinAdi?: string;
  dosyaKonusu?: string;
  idareAdi?: string;
  kurumAdi?: string;
  antetSatirlari?: string[];
  dogrudanTeminNo?: string;
  teminNo?: string;
  dosyaNo?: string;
  sonTeklifVermeTarihi?: string;
  sonTeklifVermeSaati?: string;
  taahhutMetni?: string;
  aciklama?: string;
  teklifSahibi?: string;
  firmaUnvani?: string;
  tebligatAdresi?: string;
  firmaAdresi?: string;
  vergiNo?: string;
  firmaVergiNo?: string;
  telefonFaks?: string;
  telefon?: string;
  eposta?: string;
  email?: string;
  teklifGecerlilikTarihi?: string;
  sonTeklifTarihi?: string;
  son_teklif_verme_tarihi?: string;
  teklifSonTarihi?: string;
  bitisTarihi?: string;
  sonTarih?: string;
  ihtiyacKalemleri?: BirimFiyatKalemInput[];
  items?: BirimFiyatKalemInput[];
  toplamTutar?: number | string;
  teklifRakamla?: string;
  teklifYaziyla?: string;
  [key: string]: unknown;
}

export interface NormalizedBirimFiyatTeklifCetveliContext extends Record<string, unknown> {
  antetSatirlari: string[];
  hitap: string;
  isinAdi: string;
  idareAdi: string;
  dogrudanTeminNo: string;
  sonTeklifVermeTarihi: string;
  sonTeklifVermeSaati: string;
  teklifSahibi: string;
  tebligatAdresi: string;
  vergiNo: string;
  telefonFaks: string;
  eposta: string;
  teklifGecerlilikTarihi: string;
  taahhutMetni: string;
  aciklama: string;
  items: Array<{
    siraNo: number | string;
    ad: string;
    ozellik: string;
    birim: string;
    miktar: number | string;
    birimFiyat: string;
    tutar: string;
  }>;
  toplamTutar: string;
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

export function normalizeBirimFiyatTeklifCetveliData(
  raw: BirimFiyatTeklifCetveliInput = {},
): NormalizedBirimFiyatTeklifCetveliContext {
  const f = raw.selectedFirma;
  const firmaUnvan = firstNonEmpty(raw.teklifSahibi, raw.firmaUnvani, f?.unvan, f?.firma_adi);
  const rawItems = Array.isArray(raw.ihtiyacKalemleri)
    ? raw.ihtiyacKalemleri
    : Array.isArray(raw.items)
      ? raw.items
      : [];

  const items = rawItems.map((item, idx) => ({
    siraNo: item.siraNo ?? idx + 1,
    ad: firstNonEmpty(item.malzemeAdi, item.kalemAdi, item.imalatAdi, item.hizmetAdi, item.name, "-"),
    ozellik: firstNonEmpty(item.ozelligi, item.aciklama, "-"),
    birim: firstNonEmpty(item.birimi, item.birim, item.unit, "-"),
    miktar: item.miktar ?? item.quantity ?? 0,
    birimFiyat: item.birimFiyat ? `${item.birimFiyat} TL` : "",
    tutar: item.tutar ? `${item.tutar} TL` : "",
  }));

  const antetSatirlari = Array.isArray(raw.antetSatirlari) && raw.antetSatirlari.length > 0
    ? raw.antetSatirlari.map((s) => String(s)).filter(Boolean)
    : ["T.C.", firstNonEmpty(raw.idareAdi, raw.kurumAdi, "İDARE / KURUM ADI").toUpperCase()];

  const defaultTaahhut =
    "Yukarıda belirtilen ve idarenizce satın alınacak olan malların / hizmetlerin cinsi, özellikleri, miktarı ve diğer şartlarını okudum. KDV hariç yukarıda yazılı toplam bedelle vermeyi kabul ve taahhüt ediyorum.";

  return {
    antetSatirlari,
    hitap: firstNonEmpty(raw.hitap, firmaUnvan, "İLGİLİ FİRMALARA"),
    isinAdi: firstNonEmpty(raw.isinAdi, raw.dosyaKonusu, "Doğrudan Temin Alımı"),
    idareAdi: firstNonEmpty(raw.idareAdi, raw.kurumAdi, "İdare / Kurum Adı"),
    dogrudanTeminNo: firstNonEmpty(raw.dogrudanTeminNo, raw.teminNo, raw.dosyaNo, ""),
    sonTeklifVermeTarihi: firstNonEmpty(
      raw.sonTeklifVermeTarihi,
      raw.sonTeklifTarihi,
      raw.son_teklif_verme_tarihi,
      raw.teklifGecerlilikTarihi,
      raw.teklifSonTarihi,
    ),
    sonTeklifVermeSaati: firstNonEmpty(raw.sonTeklifVermeSaati, ""),
    teklifSahibi: firmaUnvan,
    tebligatAdresi: firstNonEmpty(raw.tebligatAdresi, raw.firmaAdresi, f?.adres),
    vergiNo: firstNonEmpty(raw.vergiNo, raw.firmaVergiNo, f?.vergi_no),
    telefonFaks: firstNonEmpty(raw.telefonFaks, raw.telefon, f?.telefon),
    eposta: firstNonEmpty(raw.eposta, raw.email, f?.email, f?.eposta),
    teklifGecerlilikTarihi: firstNonEmpty(
      raw.teklifGecerlilikTarihi,
      raw.sonTeklifVermeTarihi,
      raw.sonTeklifTarihi,
      raw.son_teklif_verme_tarihi,
      raw.teklifSonTarihi,
      raw.bitisTarihi,
      raw.sonTarih,
    ),
    taahhutMetni: firstNonEmpty(raw.taahhutMetni, defaultTaahhut),
    aciklama: firstNonEmpty(raw.aciklama, ""),
    items,
    toplamTutar: firstNonEmpty(raw.toplamTutar, raw.teklifRakamla),
    teklifYaziyla: firstNonEmpty(raw.teklifYaziyla),
  };
}
