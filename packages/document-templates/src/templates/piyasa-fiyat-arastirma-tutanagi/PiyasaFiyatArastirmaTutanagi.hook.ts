import { useMemo } from "react";
import { PiyasaFiyatArastirmaTutanagiData } from "./PiyasaFiyatArastirmaTutanagi.schema";
import { formatMoney } from "../../utils/textHelpers";
import { useTemplateEdit } from "../../document/TemplateEditContext";
import { enrichCommissionMembersFromPersonel } from "../../services/commissionResolver";
import { calculateQuoteMatrix } from "../../services/quoteMatrixCalculator";

export interface ProcessedPiyasaKalem {
  siraNo: number;
  malzemeAdi: string;
  ozelligi: string;
  birimi: string;
  miktar: number | string;
  enUygunFirmaAdi: string;
  enDusukFiyat: string;
  toplamBedel: string;
  [key: string]: any;
}

export interface UsePiyasaFiyatArastirmaTutanagiResult {
  idareAdi: string;
  kurumAdi: string;
  dosyaTarihi: string;
  evrakSayisi: string;
  tarih: string;
  isAdi: string;
  isBasligi: string;
  aciklama?: string;
  displayFirmalar: any[];
  processedKalemler: ProcessedPiyasaKalem[];
  displayFirmaToplamlari: { toplam: string }[];
  formattedGenelToplam: string;
  displayKomisyon: any[];
  baskanAdi: string;
  baskanUnvan: string;
  hesaplamaEsasiText: string;
  olurYazisi: boolean;
  formatMoney: (val: any) => string;
}



export function usePiyasaFiyatArastirmaTutanagi(
  data?: Partial<PiyasaFiyatArastirmaTutanagiData> & Record<string, any>
): UsePiyasaFiyatArastirmaTutanagiResult {
  const editContext = useTemplateEdit();
  const contextPersonelListesi = editContext?.personelListesi;

  return useMemo(() => {
    const raw = data || {};
    const personelPool =
      Array.isArray(raw.personelListesi) && raw.personelListesi.length > 0
        ? raw.personelListesi
        : Array.isArray(contextPersonelListesi)
          ? contextPersonelListesi
          : [];

    const idareAdi =
      raw.idareAdi || raw.kurumAdi || raw.ustKurumAdi || raw.kurum_adi || "";
    const kurumAdi = raw.kurumAdi || raw.idareAdi || "";
    const dosyaTarihi =
      raw.dosyaTarihi ||
      raw.onayTarihi ||
      raw.acilisTarihi ||
      raw.tarih ||
      "";
    const evrakSayisi = raw.evrakSayisi || raw.sayi || raw.evrakNo || "";
    const tarih =
      raw.tarih ||
      raw.duzenlemeTarihi ||
      raw.dosyaTarihi ||
      raw.acilisTarihi ||
      "";
    const isAdi =
      raw.isAdi ||
      raw.isinAdi ||
      raw.dosyaKonusu ||
      raw.konu ||
      raw.isin_tanimi ||
      "";
    const aciklama = raw.aciklama || "";
    const baskanAdi =
      raw.baskanAdi ||
      raw.onaylayanPersonelAdi ||
      raw.harcamaYetkilisiAdi ||
      raw.onaylayan_ad_soyad ||
      "";
    const baskanUnvan =
      raw.baskanUnvan ||
      raw.onaylayanPersonelUnvan ||
      raw.harcamaYetkilisiUnvan ||
      raw.onaylayan_unvan ||
      "Harcama Yetkilisi";

    const turLower = String(
      raw.alimTuru || raw.tur || raw.ihale_tipi || ""
    ).toLowerCase();
    const isBasligi =
      raw.isHizmet || turLower.includes("hizmet")
        ? "Alınan Hizmetin Adı, Niteliği:"
        : raw.isYapim ||
          turLower.includes("yapı") ||
          turLower.includes("yapim")
        ? "Yapılan İşin Adı, Niteliği:"
        : raw.isMal || turLower.includes("mal")
        ? "Alınan Malın Adı, Niteliği:"
        : "Yapılan İş / Mal / Hizmetin Adı, Niteliği:";

    // Komisyon çözümleme (Canlı TANIM_Personel unvan zenginleştirmesi ile)
    const rawCommissionList = (raw.fiyatArastirmaGorevlileri &&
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
      : (raw.gorevliler &&
          Array.isArray(raw.gorevliler) &&
          raw.gorevliler.length > 0)
      ? raw.gorevliler
      : (raw.personelListesi &&
          Array.isArray(raw.personelListesi) &&
          raw.personelListesi.length > 0)
      ? raw.personelListesi.slice(0, 2)
      : [];

    const displayKomisyon = enrichCommissionMembersFromPersonel(
      rawCommissionList,
      personelPool,
    ).map((m: any, idx: number) => ({
      ...m,
      adSoyad: raw[`komisyon.${idx}.adSoyad`] ?? m.adSoyad ?? m.ad_soyad ?? "",
      unvan: raw[`komisyon.${idx}.unvan`] ?? m.unvan ?? "",
      gorevi: raw[`komisyon.${idx}.gorevi`] ?? m.gorevi ?? m.gorev ?? "",
    }));

    const {
      displayFirmalar,
      processedKalemler,
      displayFirmaToplamlari,
      formattedGenelToplam,
      hesaplamaEsasiText,
    } = calculateQuoteMatrix(raw, { preserveItemSiraNo: true });

    return {
      idareAdi,
      kurumAdi,
      dosyaTarihi,
      evrakSayisi,
      tarih,
      isAdi,
      isBasligi,
      aciklama,
      displayFirmalar,
      processedKalemler,
      displayFirmaToplamlari,
      formattedGenelToplam,
      displayKomisyon,
      baskanAdi,
      baskanUnvan,
      hesaplamaEsasiText,
      olurYazisi: raw.olurYazisi !== false,
      formatMoney,
    };
  }, [data, contextPersonelListesi]);
}
