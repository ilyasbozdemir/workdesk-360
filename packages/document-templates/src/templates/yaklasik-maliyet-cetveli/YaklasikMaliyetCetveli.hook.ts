import { useMemo } from "react";
import { YaklasikMaliyetCetveliData } from "./YaklasikMaliyetCetveli.schema";
import { toTrDate } from "../../utils/textHelpers";
import { useTemplateEdit } from "../../document/TemplateEditContext";
import {
  enrichCommissionMembersFromPersonel,
  resolvePersonelPool,
} from "../../services/commissionResolver";
import {
  calculateQuoteMatrix,
  getQuoteFirmTitle,
} from "../../services/quoteMatrixCalculator";

export interface ProcessedKalem {
  siraNo: number;
  malzemeAdi: string;
  ozelligi: string;
  birimi: string;
  miktar: number | string;
  firmOffers: string[];
  enDusukFiyat: string;
  toplamBedel: string;
  [key: string]: any;
}

export interface DisplayFirm {
  id?: any;
  temin_firma_id?: any;
  unvan?: string;
  [key: string]: any;
}

export interface DisplayCommissionMember {
  adSoyad: string;
  unvan: string;
  gorevi?: string;
  pozisyonu?: string;
}

export interface UseYaklasikMaliyetCetveliResult {
  solLogo: string | null;
  sagLogo: string | null;
  kurumAdi: string;
  mudurluk: string;
  isAdi: string;
  tarih: string;
  antetLines: string[];
  displayFirmalar: DisplayFirm[];
  processedKalemler: ProcessedKalem[];
  displayFirmaToplamlari: { toplam: string }[];
  formattedGenelToplam: string;
  displayKomisyon: DisplayCommissionMember[];
  hesaplamaEsasiText: string;
  olurBaslik: string;
  olurTarihi: string;
  baskanAdi: string;
  baskanUnvan: string;
  showOlurBlock: boolean;
  firmalarColspan: number;
  getFirmTitle: (f: any, idx: number) => string;
}



const getFirmTitle = (f: any, idx: number): string => {
  if (!f) return `Firma ${idx + 1}`;
  if (typeof f === "string") return f;
  return (
    f.unvan ||
    f.firmaUnvan ||
    f.firma_unvan ||
    f.firmaAdi ||
    f.firma_adi ||
    f.name ||
    f.ad ||
    `Firma ${idx + 1}`
  );
};

export function useYaklasikMaliyetCetveli(
  data?: Partial<YaklasikMaliyetCetveliData> & Record<string, any>
): UseYaklasikMaliyetCetveliResult {
  const editContext = useTemplateEdit();
  const contextPersonelListesi = editContext?.personelListesi;

  return useMemo(() => {
    const raw = data || {};
    const personelPool = resolvePersonelPool(
      raw.personelListesi,
      contextPersonelListesi,
    );

    // 1. Logos
    const solLogo =
      raw.solLogo ||
      raw.institutionLogo ||
      raw.logoLeft ||
      raw.logo_sol ||
      raw.logo_url ||
      null;
    const sagLogo =
      raw.sagLogo || raw.logoRight || raw.logo_sag || null;

    // 2. Metadata / Headers
    const kurumAdi =
      raw.kurumAdi ||
      raw.ustKurumAdi ||
      raw.kurum_adi ||
      raw.idareAdi ||
      "";
    const mudurluk =
      raw.mudurluk ||
      raw.harcamaBirimi ||
      raw.harcama_birimi ||
      raw.birimAdi ||
      raw.birim_adi ||
      raw.harcamaBirimiAdi ||
      "";
    const isAdi =
      raw.isAdi ||
      raw.isinAdi ||
      raw.konu ||
      raw.isin_tanimi ||
      raw.isinTanimi ||
      raw.dosyaKonusu ||
      "";
    const tarih = toTrDate(
      raw.maliyetCetveliTarihi ||
      raw.maliyet_cetveli_tarihi ||
      raw.tarih ||
      raw.dosyaTarihi ||
      raw.acilisTarihi ||
      raw.dosyaAcilisTarihi ||
      raw.onayTarihi ||
      raw.onayaSunulanTarih ||
      ""
    );

    // 3. Antet satırları
    const antetLines: string[] = (raw.antetSatirlari &&
      Array.isArray(raw.antetSatirlari) &&
      raw.antetSatirlari.length > 0)
      ? raw.antetSatirlari.filter((l: any) =>
          typeof l === "string" ? l.trim() !== "" : Boolean(l)
        )
      : (raw.institutionLetterhead &&
          Array.isArray(raw.institutionLetterhead) &&
          raw.institutionLetterhead.length > 0)
      ? raw.institutionLetterhead.filter((l: any) =>
          typeof l === "string" ? l.trim() !== "" : Boolean(l)
        )
      : [];

    // 4-5. Raw kalemler ve firmalar ortak calculateQuoteMatrix ile çözülür.

    // 6. Commission List (Enriched with live TANIM_Personel unvan fallback)
    const rawCommissionList: any[] = (raw.fiyatArastirmaGorevlileri &&
      Array.isArray(raw.fiyatArastirmaGorevlileri) &&
      raw.fiyatArastirmaGorevlileri.length > 0)
      ? raw.fiyatArastirmaGorevlileri
      : (raw.komisyon &&
          Array.isArray(raw.komisyon) &&
          raw.komisyon.length > 0)
      ? raw.komisyon
      : (raw.fiyatKomisyonu &&
          Array.isArray(raw.fiyatKomisyonu) &&
          raw.fiyatKomisyonu.length > 0)
      ? raw.fiyatKomisyonu
      : (raw.gorevlendirilenler &&
          Array.isArray(raw.gorevlendirilenler) &&
          raw.gorevlendirilenler.length > 0)
      ? raw.gorevlendirilenler
      : (raw.komisyonUyeleri &&
          Array.isArray(raw.komisyonUyeleri) &&
          raw.komisyonUyeleri.length > 0)
      ? raw.komisyonUyeleri
      : (raw.piyasaFiyatArastirmaKomisyonu &&
          Array.isArray(raw.piyasaFiyatArastirmaKomisyonu) &&
          raw.piyasaFiyatArastirmaKomisyonu.length > 0)
      ? raw.piyasaFiyatArastirmaKomisyonu
      : (raw.personelListesi &&
          Array.isArray(raw.personelListesi) &&
          raw.personelListesi.length > 0)
      ? raw.personelListesi.slice(0, 2)
      : [];

    const displayKomisyon: DisplayCommissionMember[] =
      enrichCommissionMembersFromPersonel(rawCommissionList, personelPool).map(
        (m: any, idx: number) => ({
          ...m,
          adSoyad: raw[`komisyon.${idx}.adSoyad`] ?? m.adSoyad ?? m.ad_soyad ?? "",
          unvan: raw[`komisyon.${idx}.unvan`] ?? m.unvan ?? "",
          gorevi: raw[`komisyon.${idx}.gorevi`] ?? m.gorevi ?? m.gorev ?? "",
        }),
      );

    // 7-10. Ortak teklif/maliyet matrisi hesaplama
    const {
      displayFirmalar,
      processedKalemler,
      displayFirmaToplamlari,
      formattedGenelToplam,
      hesaplamaEsasiText,
    } = calculateQuoteMatrix(raw, { preserveItemSiraNo: false });
    const getFirmTitle = getQuoteFirmTitle;

    const olurBaslik = raw.olurBaslik || "O L U R";
    const olurTarihi = toTrDate(
      raw.olurTarihi ||
      raw.onayTarihi ||
      raw.tarih ||
      raw.dosyaTarihi ||
      ""
    );
    const baskanAdi =
      raw.baskanAdi ||
      raw.onaylayanPersonelAdi ||
      raw.onaylayan_ad_soyad ||
      raw.harcamaYetkilisiAdi ||
      raw.onaylayan ||
      "";
    const baskanUnvan =
      raw.baskanUnvan ||
      raw.onaylayanPersonelUnvan ||
      raw.onaylayan_unvan ||
      raw.harcamaYetkilisiUnvan ||
      "Harcama Yetkilisi";

    const showOlurBlock = raw.showOlurBlock ?? raw.olurGoster ?? true;
    const firmalarColspan = Math.max(displayFirmalar.length, 1);

    return {
      solLogo,
      sagLogo,
      kurumAdi,
      mudurluk,
      isAdi,
      tarih,
      antetLines,
      displayFirmalar,
      processedKalemler,
      displayFirmaToplamlari,
      formattedGenelToplam,
      displayKomisyon,
      hesaplamaEsasiText,
      olurBaslik,
      olurTarihi,
      baskanAdi,
      baskanUnvan,
      showOlurBlock,
      firmalarColspan,
      getFirmTitle,
    };
  }, [data, contextPersonelListesi]);
}
