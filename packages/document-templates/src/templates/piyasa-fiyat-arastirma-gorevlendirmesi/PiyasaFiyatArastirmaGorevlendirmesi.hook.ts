import { useMemo } from "react";
import { PiyasaFiyatArastirmaGorevlendirmesiData } from "./PiyasaFiyatArastirmaGorevlendirmesi.schema";
import { formatOfficialEvrakSayisi } from "../../resolver/helpers/resolveEvrakSayisi";
import { useTemplateEdit } from "../../document/TemplateEditContext";
import {
  isAdministrativeNonCommissionRole,
  normalizePersonelLookupKey,
  resolveCommissionCategory,
  sanitizeCommissionMemberUnvan,
} from "../../services/commissionResolver";
import { cleanPersonelName } from "../../utils/textHelpers";

export interface PiyasaOfficerInfo {
  adSoyad: string;
  unvan: string;
}

export interface UsePiyasaFiyatArastirmaGorevlendirmesiParams {
  data?: Partial<PiyasaFiyatArastirmaGorevlendirmesiData> & Record<string, any>;
  pageSize?: "A4" | "A3";
  orientation?: "portrait" | "landscape";
}

export interface UsePiyasaFiyatArastirmaGorevlendirmesiResult {
  evrakNo: string;
  konuMetni: string;
  fallbackKurum: string;
  kurumumuzMetni: string;
  isinAdiMetni: string;
  gorevlendirilenler: PiyasaOfficerInfo[];
  dagitimListesi: PiyasaOfficerInfo[];
  kapanisMetni: string;
  onaylayanAdi: string;
  onaylayanUnvan: string;
}

export function isExcludedGorevlendirmeOfficer(
  item: any,
  onaylayanAdi?: string,
  hazirlayanAdi?: string,
): boolean {
  if (!item) return true;
  const adSoyad = cleanPersonelName(
    typeof item === "string"
      ? item
      : item.adSoyad || item.ad_soyad || item.ad || item.adi || "",
  );

  if (!adSoyad) return true;

  const lower = adSoyad.toLocaleLowerCase("tr-TR");
  if (
    lower.includes("talep eden") ||
    lower.includes("hazırlayan personel") ||
    lower.includes("onaylayan yetkili") ||
    lower.includes("onaylayan personel") ||
    lower.includes("dosyayı hazırlayan")
  ) {
    return true;
  }

  if (typeof item === "object") {
    // Muayene & Kabul Komisyonu üyeleri Piyasa Fiyat Araştırması belgesine sızamaz
    if (resolveCommissionCategory(item) === "muayene") {
      return true;
    }
    if (isAdministrativeNonCommissionRole(item)) {
      return true;
    }
  }

  const nameKey = normalizePersonelLookupKey(adSoyad);
  const onayKey = normalizePersonelLookupKey(onaylayanAdi);
  if (onayKey && nameKey === onayKey) {
    return true;
  }

  // Eğer kişi komisyonda açıkça "Fiyat Araştırma Görevlisi" / "Üye" / "Başkan" olarak
  // görevlendirilmişse, yazıyı hazırlayan kişi olsa bile görevlendirme listesinden düşürülmez.
  const explicitDuty =
    typeof item === "object"
      ? String(
          item.gorev || item.gorevi || item.gorev_adi || item.komisyonGorevi || item.role || "",
        )
          .trim()
          .toLocaleLowerCase("tr-TR")
      : "";
  const isExplicitlyAppointedOfficer =
    explicitDuty.includes("fiyat") ||
    explicitDuty.includes("araştırma") ||
    explicitDuty.includes("arastirma") ||
    explicitDuty.includes("üye") ||
    explicitDuty.includes("uye") ||
    explicitDuty.includes("başkan") ||
    explicitDuty.includes("baskan");

  const hazKey = normalizePersonelLookupKey(hazirlayanAdi);
  if (!isExplicitlyAppointedOfficer && hazKey && nameKey === hazKey) {
    return true;
  }

  return false;
}

export function usePiyasaFiyatArastirmaGorevlendirmesi(
  params: UsePiyasaFiyatArastirmaGorevlendirmesiParams = {},
): UsePiyasaFiyatArastirmaGorevlendirmesiResult {
  const editContext = useTemplateEdit();
  const { data = {} } = params;

  return useMemo(() => {
    const personelPool: any[] = Array.isArray((data as any).personelListesi)
      ? (data as any).personelListesi
      : Array.isArray(editContext?.personelListesi)
        ? editContext.personelListesi
        : [];

    const personelUnvanByName = new Map<string, string>();
    const personelUnvanById = new Map<number, string>();
    for (const p of personelPool) {
      if (!p || typeof p !== "object") continue;
      const pUnvan = sanitizeCommissionMemberUnvan(p.unvan);
      if (!pUnvan) continue;
      const pid = Number(p.id);
      if (Number.isFinite(pid) && pid > 0) {
        personelUnvanById.set(pid, pUnvan);
      }
      const pKey = normalizePersonelLookupKey(p.ad_soyad || p.adSoyad || p.name);
      if (pKey && !personelUnvanByName.has(pKey)) {
        personelUnvanByName.set(pKey, pUnvan);
      }
    }

    const resolveOfficerUnvan = (raw: any, cleanName: string): string => {
      if (!raw || typeof raw !== "object") {
        return personelUnvanByName.get(normalizePersonelLookupKey(cleanName)) || "";
      }
      const pid = Number(raw.personel_id ?? raw.personelId ?? raw.id ?? 0);
      const fallbackUnvan =
        (Number.isFinite(pid) && pid > 0 ? personelUnvanById.get(pid) : undefined) ||
        personelUnvanByName.get(normalizePersonelLookupKey(cleanName)) ||
        "";
      return sanitizeCommissionMemberUnvan(raw.unvan || raw.unvani, fallbackUnvan);
    };

    const rawList: any[] = (() => {
      if (
        Array.isArray(data.gorevlendirilenler) &&
        data.gorevlendirilenler.length > 0
      ) {
        return data.gorevlendirilenler;
      }
      if (
        Array.isArray(data.fiyatKomisyonu) && data.fiyatKomisyonu.length > 0
      ) {
        return data.fiyatKomisyonu;
      }
      if (Array.isArray(data.komisyon) && data.komisyon.length > 0) {
        return data.komisyon;
      }
      if (
        Array.isArray(data.komisyonUyeleri) && data.komisyonUyeleri.length > 0
      ) {
        return data.komisyonUyeleri;
      }
      if (Array.isArray(data.gorevliler) && data.gorevliler.length > 0) {
        return data.gorevliler;
      }
      if (
        Array.isArray(data.dagitimListesi) && data.dagitimListesi.length > 0
      ) {
        return data.dagitimListesi;
      }
      return [];
    })();

    const onaylayanAdi = String(
      data.onaylayanPersonelAdi || data.harcamaYetkilisiAdi || data.baskanAdi ||
        "",
    ).trim();

    const hazirlayanAdi = String(
      data.hazirlayanPersonelAdi || data.hazirlayan || data.gerceklestirmeGorevlisiAdi ||
        "",
    ).trim();

    const effectiveHazirlayanForFilter = data.olurYazisi === true ? hazirlayanAdi : undefined;

    const gorevlendirilenler: PiyasaOfficerInfo[] = (() => {
      const list = rawList
        .filter((g) => !isExcludedGorevlendirmeOfficer(g, onaylayanAdi, effectiveHazirlayanForFilter))
        .map((g: any) => {
          const cleanName = cleanPersonelName(
            typeof g === "string"
              ? g
              : g.adSoyad || g.ad_soyad || g.ad || g.adi || "",
          );
          return {
            adSoyad: cleanName,
            unvan: resolveOfficerUnvan(g, cleanName),
          };
        })
        .filter((g) => g.adSoyad.length > 0);

      const seen = new Set<string>();
      return list.filter((item) => {
        const key = normalizePersonelLookupKey(item.adSoyad);
        if (!key || seen.has(key)) return false;
        seen.add(key);
        return true;
      });
    })();

    const dagitimListesi: PiyasaOfficerInfo[] = (() => {
      if (
        Array.isArray(data.dagitimListesi) && data.dagitimListesi.length > 0
      ) {
        const filtered = data.dagitimListesi
          .filter((d: any) =>
            !isExcludedGorevlendirmeOfficer(d, onaylayanAdi, effectiveHazirlayanForFilter)
          )
          .map((d: any) => {
            const cleanName = cleanPersonelName(
              typeof d === "string"
                ? d
                : d.adSoyad || d.ad_soyad || d.ad || d.adi || "",
            );
            return {
              adSoyad: cleanName,
              unvan: resolveOfficerUnvan(d, cleanName),
            };
          })
          .filter((d) => d.adSoyad.length > 0);

        if (filtered.length > 0) {
          const seen = new Set<string>();
          return filtered.filter((item) => {
            const key = normalizePersonelLookupKey(item.adSoyad);
            if (!key || seen.has(key)) return false;
            seen.add(key);
            return true;
          });
        }
      }
      return gorevlendirilenler;
    })();

    const evrakNo =
      data.evrakSayisi && String(data.evrakSayisi).startsWith("E-") &&
        !String(data.evrakSayisi).includes("/")
        ? data.evrakSayisi
        : formatOfficialEvrakSayisi({
          evrakSayisi: data.evrakSayisi,
          detsisNo: data.detsisNo,
          tur: (data as any)?.tur,
          sayisi: (data as any)?.sayisi,
          teminNo: (data as any)?.teminNo || (data as any)?.dosyaNo ||
            (data as any)?.dosyaSayisi,
        });

    const fallbackKurum = data.altKurumBizim || data.kurumBizim || "İdaremiz";
    const kurumumuzMetni =
      data.kurumumuz && data.kurumumuz !== "Belediyemiz / İdaremiz" &&
        data.kurumumuz !== "Belediyemiz"
        ? data.kurumumuz
        : fallbackKurum;

    const isinAdiMetni = data.isinAdi ?? (data as any)?.konu ??
      "Alımı yapılacak iş";

    const kapanisMetni = data.kapanisMetni ||
      (data.olurYazisi === true
        ? "Gereğini olurlarınıza arz ederim."
        : "Gereğini rica ederim.");

    const onaylayanUnvan = data.onaylayanPersonelUnvan ||
      data.harcamaYetkilisiUnvani || "Harcama Yetkilisi";

    return {
      evrakNo,
      konuMetni: "Piyasa Fiyat Araştırma Görevlendirmesi",
      fallbackKurum,
      kurumumuzMetni,
      isinAdiMetni,
      gorevlendirilenler,
      dagitimListesi,
      kapanisMetni,
      onaylayanAdi,
      onaylayanUnvan,
    };
  }, [data]);
}
