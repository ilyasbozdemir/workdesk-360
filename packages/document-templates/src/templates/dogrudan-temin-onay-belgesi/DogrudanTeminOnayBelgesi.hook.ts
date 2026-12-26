import { useMemo } from "react";
import { DogrudanTeminOnayBelgesiType } from "./DogrudanTeminOnayBelgesi.schema";
import { formatCurrency as formatCurrencyHelper } from "../../utils/textHelpers";
import {
  enrichCommissionMembersFromPersonel,
  resolveCommissionCategory,
} from "../../services/commissionResolver";

export const TEMIN_SEKLI_OPTIONS = [
  "4734 Sayılı K.İ.K. Madde 22/d (Doğrudan Temin - Parasal Limit)",
  "4734 Sayılı K.İ.K. Madde 22/a (Tek Kaynak / İhtiyacın Sadece Gerçek/Tüzel Tek Kişiden Temini)",
  "4734 Sayılı K.İ.K. Madde 22/b (Özel Hak / Fikri-Sınai Mülkiyet)",
  "4734 Sayılı K.İ.K. Madde 22/c (Mevcut Mal/Ekipman/Hizmet Uyum Zorunluluğu)",
  "4734 Sayılı K.İ.K. Madde 22/e (Taşınmaz Mal Alımı / Kiralanması)",
  "4734 Sayılı K.İ.K. Madde 22/f (Sağlık Hizmetleri & İlaç/Tıbbi Cihaz Alımları)",
];

export const ALIM_TURU_OPTIONS = [
  "Mal Alımı",
  "Hizmet Alımı",
  "Yapım İşi",
  "Danışmanlık Hizmet Alımı",
];

function normalizeAlimTuruOption(raw?: unknown): string {
  const val = String(raw ?? "").trim();
  if (!val) return "Mal Alımı";
  const lower = val.toLocaleLowerCase("tr-TR");
  const exact = ALIM_TURU_OPTIONS.find(
    (opt) => opt.toLocaleLowerCase("tr-TR") === lower,
  );
  if (exact) return exact;
  if (lower.includes("danışman") || lower.includes("danisman")) {
    return "Danışmanlık Hizmet Alımı";
  }
  if (
    lower.includes("yapım") ||
    lower.includes("yapim") ||
    lower.includes("inşaat") ||
    lower.includes("insaat")
  ) {
    return "Yapım İşi";
  }
  if (lower.includes("hizmet")) {
    return "Hizmet Alımı";
  }
  if (lower.includes("mal")) {
    return "Mal Alımı";
  }
  return val;
}

export const AVANS_OPTIONS = [
  "Avans verilmeyecektir.",
  "Avans verilecektir.",
  "Şartname ve sözleşmede belirtilen esaslar dahilinde avans verilecektir.",
];

export const FIYAT_FARKI_OPTIONS = [
  "Fiyat Farkı Ödenmeyecek.",
  "Fiyat Farkı Ödenmeyecek",
  "31.08.2013 Tarih ve 2013/5216 Sayılı Mal Alımı Bakanlar Kurulu Kararına Göre",
  "31.08.2013 Tarih ve 2013/5215 Sayılı Hizmet Alımı Bakanlar Kurulu Kararına Göre",
  "Fiyat farkı verilecektir.",
  "Yürürlükteki Fiyat Farkı Kararnamesi esaslarına göre fiyat farkı hesaplanacaktır.",
];

export const DOKUMAN_OPTIONS = [
  "Hazırlanmayacaktır.",
  "İdari ve teknik şartname hazırlanacaktır.",
  "Sadece teknik şartname hazırlanacaktır.",
];

export interface OnayBelgesiRowItem {
  id: string;
  label: string;
  name: string;
  value: string;
  placeholder?: string;
  isBold?: boolean;
  selectOptions?: string[];
  renderValue?: () => React.ReactNode;
}

function formatCurrency(val: any, fallback = "-"): string {
  return formatCurrencyHelper(val, fallback, true);
}

export interface UseDogrudanTeminOnayBelgesiParams {
  data?: Partial<DogrudanTeminOnayBelgesiType> & Record<string, any>;
  pageSize?: "A4" | "A3";
  orientation?: "portrait" | "landscape";
}

export interface GorevlendirilenPersonelItem {
  adSoyad: string;
  unvan: string;
  gorev: string;
}

export interface UseDogrudanTeminOnayBelgesiResult {
  idareAdi: string;
  vmakamina: string;
  butceTertibiList: string[];
  eklerList: any[];
  yaklasikMaliyetPersoneller: GorevlendirilenPersonelItem[];
  gorevlendirilenPersoneller: GorevlendirilenPersonelItem[];
  muayenePersoneller: GorevlendirilenPersonelItem[];
  rows: OnayBelgesiRowItem[];
  onayTarihi: string;
  hazirlayanAdi: string;
  hazirlayanUnvan: string;
  onaylayanAdi: string;
  onaylayanUnvan: string;
}

export function useDogrudanTeminOnayBelgesi(
  params: UseDogrudanTeminOnayBelgesiParams = {},
): UseDogrudanTeminOnayBelgesiResult {
  const { data = {} } = params;

  return useMemo(() => {
    const idareAdi = data.idareAdi ||
      data.kurumAdi ||
      (data.antetSatirlari && data.antetSatirlari[1]) ||
      "İDARE ADI";

    const vmakamina = data.sunulacakMakamAdi ||
      data.sunulacakMakam ||
      data.vmakamina ||
      data.makam ||
      data.makamAdi ||
      data.mudurluk ||
      (data.kurumAdi
        ? `${data.kurumAdi.toUpperCase()} HARCAMA YETKİLİSİ MAKAMINA`
        : "HARCAMA YETKİLİSİ MAKAMINA");

    const rawButceTertibi = data.butceTertibi ||
      data.odenekTertibi ||
      data.butce_tertibi ||
      data.butceKodu ||
      data.butce_kodu ||
      [];

    const butceTertibiList: string[] =
      Array.isArray(rawButceTertibi) && rawButceTertibi.length > 0
        ? rawButceTertibi.map(String)
        : typeof rawButceTertibi === "string" &&
            rawButceTertibi.trim() !== "" && rawButceTertibi.trim() !== "-"
        ? rawButceTertibi.split(/[\n,;]+/).map((s: string) => s.trim()).filter(
          Boolean,
        )
        : Array.isArray(data.kalemler) &&
            data.kalemler.some((k: any) =>
              k.butce_kodu || k.butceTertibi || k.butce_tertibi
            )
        ? (Array.from(
          new Set(
            data.kalemler.map((k: any) =>
              k.butce_kodu || k.butceTertibi || k.butce_tertibi
            ).filter(Boolean),
          ),
        ) as string[])
        : [];

    const eklerList = Array.isArray(data.ekler) ? data.ekler : [];

    const rows: OnayBelgesiRowItem[] =
      Array.isArray(data.customRows) && data.customRows.length > 0
        ? data.customRows
        : [
          {
            id: "teminNo",
            label: "Doğrudan Temin Numarası",
            name: "teminNo",
            value: data.teminNo || data.dosyaNo || data.evrakSayisi || "-",
            placeholder: "Temin Numarası",
          },
          {
            id: "isAdi",
            label: "İşin Adı",
            name: "isAdi",
            value: data.isAdi || data.dosyaKonusu || "",
            placeholder: "İşin Adı",
            isBold: true,
          },
          {
            id: "teminSekli",
            label: "Temin Şekli",
            name: "teminSekli",
            value: (() => {
              const rawSekil = String(data.teminSekli || data.maddeNo || "").trim();
              if (!rawSekil || rawSekil === "undefined") {
                return "4734 sayılı Kanun'un 22/d maddesi gereğince Doğrudan Temin";
              }
              if (rawSekil.includes("4734") || rawSekil.toLocaleLowerCase("tr-TR").includes("doğrudan temin")) {
                return rawSekil;
              }
              return `4734 sayılı Kanun'un ${rawSekil} maddesi gereğince Doğrudan Temin`;
            })(),
            placeholder: "Temin Usulü",
          },
          {
            id: "alimTuru",
            label: "Alım Türü",
            name: "alimTuru",
            value: normalizeAlimTuruOption(
              data.alimTuru || data.teklifSozlesmeTuru,
            ),
            placeholder: "Alım Türü",
            selectOptions: ALIM_TURU_OPTIONS,
          },
          {
            id: "yaklasikMaliyet",
            label: "Yaklaşık Maliyet",
            name: "yaklasikMaliyet",
            value: formatCurrency(data.yaklasikMaliyet),
            placeholder: "0,00 TL",
            isBold: true,
          },
          {
            id: "odenekTutari",
            label: "Kullanılabilir Ödenek Tutarı",
            name: "odenekTutari",
            value: data.odenekTutari || data.kullanilabilirOdenek ||
                data.kullanilabilir_odenek || data.odenek_tutari
              ? formatCurrency(
                data.odenekTutari || data.kullanilabilirOdenek ||
                  data.kullanilabilir_odenek || data.odenek_tutari,
              )
              : data.yaklasikMaliyet
              ? formatCurrency(data.yaklasikMaliyet)
              : "Yeterli Ödenek Mevcuttur",
            placeholder: "Ödenek Tutarı",
          },
          {
            id: "projeNo",
            label: "Yatırım Proje Numarası (varsa)",
            name: "projeNo",
            value: data.projeNo || "-",
            placeholder: "Proje No veya -",
          },
          {
            id: "butceTertibi",
            label: "Bütçe Tertibi",
            name: "butceTertibi",
            value: butceTertibiList.join(", ") || "-",
            placeholder: "Bütçe Tertibi",
          },
          {
            id: "avansSartlari",
            label: "Avans Verilecekse şartları",
            name: "avansSartlari",
            value: data.avansSartlari || "Avans verilmeyecektir.",
            placeholder: "Avans Şartları",
            selectOptions: AVANS_OPTIONS,
          },
          {
            id: "fiyatFarkiSartlari",
            label: "Fiyat Farkı Verilecekse Şartları",
            name: "fiyatFarkiSartlari",
            value: data.fiyatFarkiSartlari ||
              data.fiyat_farki_dayanagi ||
              data.fiyatFarkiDayanagi ||
              (data.fiyat_farki_var_mi === 0 || data.fiyatFarkiVarMi === false
                ? "Fiyat Farkı Ödenmeyecek."
                : undefined) ||
              "Fiyat Farkı Ödenmeyecek.",
            placeholder: "Fiyat Farkı Şartları",
            selectOptions: FIYAT_FARKI_OPTIONS,
          },
          {
            id: "dokumanHazirlik",
            label: "Doküman Hazırlanıp Hazırlanmayacağı",
            name: "dokumanHazirlik",
            value: data.dokumanHazirlik || "Hazırlanmayacaktır.",
            placeholder: "Doküman Durumu",
            selectOptions: DOKUMAN_OPTIONS,
          },
        ];

    const onayTarihi = String(
      data.onayTarihi || data.dosyaTarihi || data.tarih || "........",
    );

    const hazirlayanAdi = String(
      data.hazirlayanPersonelAdi || data.gerceklestirmeGorevlisiAdi || "",
    ).trim();
    const hazirlayanUnvan = String(
      data.hazirlayanPersonelUnvan ||
        data.gerceklestirmeGorevlisiUnvani ||
        data.gerceklestirmeGorevlisiUnvan ||
        "Gerçekleştirme Görevlisi",
    ).trim();

    const onaylayanAdi = String(
      data.onaylayanPersonelAdi || data.harcamaYetkilisiAdi || data.baskanAdi ||
        "",
    ).trim();
    const onaylayanUnvan = String(
      data.onaylayanPersonelUnvan ||
        data.harcamaYetkilisiUnvani ||
        data.harcamaYetkilisiUnvan ||
        "Harcama Yetkilisi",
    ).trim();

    const personelPool = Array.isArray(data.personelListesi)
      ? data.personelListesi
      : [];

    const rawYaklasikMaliyet = (() => {
      if (
        Array.isArray(data.yaklasikMaliyetKomisyonu) &&
        data.yaklasikMaliyetKomisyonu.length > 0
      ) {
        return data.yaklasikMaliyetKomisyonu;
      }
      if (Array.isArray(data.komisyon) && data.komisyon.length > 0) {
        return data.komisyon.filter((m: any) => {
          const tur = String(m?.komisyonTuru || m?.komisyon_turu || m?.gorev || m?.gorevi || "").toLocaleLowerCase("tr-TR");
          return (
            (tur.includes("yaklaşık") || tur.includes("yaklasik")) &&
            !tur.includes("piyasa") &&
            !tur.includes("fiyat")
          );
        });
      }
      return [];
    })();

    const yaklasikMaliyetPersoneller: GorevlendirilenPersonelItem[] =
      enrichCommissionMembersFromPersonel(rawYaklasikMaliyet, personelPool)
        .map((m: any) => ({
          adSoyad: String(m?.adSoyad || m?.ad_soyad || "").trim(),
          unvan: String(m?.unvan || "").trim(),
          gorev: String(m?.gorevi || m?.gorev || "").trim(),
        }))
        .filter((item: GorevlendirilenPersonelItem) => Boolean(item.adSoyad));

    const rawGorevliler = (() => {
      if (
        Array.isArray(data.fiyatArastirmaGorevlileri) &&
        data.fiyatArastirmaGorevlileri.length > 0
      ) {
        return data.fiyatArastirmaGorevlileri;
      }
      if (
        Array.isArray(data.fiyatKomisyonu) &&
        data.fiyatKomisyonu.length > 0
      ) {
        return data.fiyatKomisyonu;
      }
      if (
        Array.isArray(data.gorevlendirilenler) &&
        data.gorevlendirilenler.length > 0
      ) {
        return data.gorevlendirilenler;
      }
      if (Array.isArray(data.komisyon) && data.komisyon.length > 0) {
        const piyasaOnly = data.komisyon.filter((m: any) => {
          if (resolveCommissionCategory(m) !== "maliyet") return false;
          const g = String(m?.gorev || m?.gorevi || "").toLocaleLowerCase("tr-TR");
          if (
            g.includes("harcama yetkilisi") ||
            g.includes("gerçekleştirme") ||
            g.includes("gerceklestirme") ||
            g.includes("muhasebe")
          ) {
            return false;
          }
          return true;
        });
        return piyasaOnly.length > 0 ? piyasaOnly : [];
      }
      return [];
    })();

    const gorevlendirilenPersoneller: GorevlendirilenPersonelItem[] =
      enrichCommissionMembersFromPersonel(rawGorevliler, personelPool)
        .map((m: any) => {
          const adSoyad = String(m?.adSoyad || m?.ad_soyad || "").trim();
          const unvan = String(m?.unvan || "").trim();
          const gorev = String(m?.gorevi || m?.gorev || "").trim();
          return { adSoyad, unvan, gorev };
        })
        .filter((item: GorevlendirilenPersonelItem) => Boolean(item.adSoyad));

    const rawMuayene = (() => {
      if (
        Array.isArray(data.muayeneKomisyonu) &&
        data.muayeneKomisyonu.length > 0
      ) {
        return data.muayeneKomisyonu;
      }
      if (
        Array.isArray(data.muayeneKabulKomisyonu) &&
        data.muayeneKabulKomisyonu.length > 0
      ) {
        return data.muayeneKabulKomisyonu;
      }
      if (Array.isArray(data.komisyon) && data.komisyon.length > 0) {
        return data.komisyon.filter(
          (m: any) => resolveCommissionCategory(m) === "muayene",
        );
      }
      return [];
    })();

    const muayenePersoneller: GorevlendirilenPersonelItem[] =
      enrichCommissionMembersFromPersonel(rawMuayene, personelPool)
        .map((m: any) => {
          const adSoyad = String(m?.adSoyad || m?.ad_soyad || "").trim();
          const unvan = String(m?.unvan || "").trim();
          const gorev = String(m?.gorevi || m?.gorev || "").trim();
          return { adSoyad, unvan, gorev };
        })
        .filter((item: GorevlendirilenPersonelItem) => Boolean(item.adSoyad));

    return {
      idareAdi,
      vmakamina,
      butceTertibiList,
      eklerList,
      yaklasikMaliyetPersoneller,
      gorevlendirilenPersoneller,
      muayenePersoneller,
      rows,
      onayTarihi,
      hazirlayanAdi,
      hazirlayanUnvan,
      onaylayanAdi,
      onaylayanUnvan,
    };
  }, [data]);
}
