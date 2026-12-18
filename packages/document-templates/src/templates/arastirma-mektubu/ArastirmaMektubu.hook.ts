import { useMemo } from "react";
import { useTemplateEdit } from "../../document/TemplateEditContext";
import { enrichCommissionMembersFromPersonel } from "../../services/commissionResolver";
import { ArastirmaMektubuType } from "./ArastirmaMektubu.schema";

function pickFirstNonEmptyArray(...candidates: unknown[]): any[] {
  for (const candidate of candidates) {
    if (Array.isArray(candidate) && candidate.length > 0) {
      return candidate;
    }
  }
  return [];
}

export interface UseArastirmaMektubuResult {
  items: any[];
  komisyon: any[];
  explicitFirmaUnvani: string;
  explicitSayin: string;
  isGenericSayin: boolean;
  explicitAdres: string;
  explicitSehir: string;
  hasFirmTarget: boolean;
  firstPageLimit: number | null;
  isMultiPage: boolean;
  page1Items: any[];
  page2Items: any[];
}

export function useArastirmaMektubu(
  data: Partial<ArastirmaMektubuType> & Record<string, any> = {},
): UseArastirmaMektubuResult {
  const editContext = useTemplateEdit();
  const contextPersonelListesi = editContext?.personelListesi;

  return useMemo(() => {
    const raw = data || {};
    const items = Array.isArray(raw.ihtiyacKalemleri) ? raw.ihtiyacKalemleri : [];

    const personelPool =
      Array.isArray(raw.personelListesi) && raw.personelListesi.length > 0
        ? raw.personelListesi
        : Array.isArray(contextPersonelListesi)
          ? contextPersonelListesi
          : [];

    const komisyonRaw = pickFirstNonEmptyArray(
      raw.fiyatKomisyonu,
      raw.fiyatArastirmaGorevlileri,
      raw.komisyon,
      raw.komisyonUyeleri,
      raw.gorevlendirilenler,
      raw.gorevliler,
      raw.piyasaFiyatArastirmaKomisyonu,
      raw.dagitimListesi,
    );

    const enrichedCommission = enrichCommissionMembersFromPersonel(
      komisyonRaw,
      personelPool,
    );

    const seenKeys = new Set<string>();
    const komisyon = enrichedCommission.filter((uye: any) => {
      if (!uye || typeof uye !== "object") return false;
      const rawName = String(uye.adSoyad || uye.ad_soyad || uye.name || "").trim();
      const pid = uye.personelId ?? uye.personel_id;
      const dedupeKey = pid
        ? `pid_${pid}`
        : rawName
          ? `name_${rawName.toLocaleLowerCase("tr-TR")}`
          : "";
      if (!dedupeKey) return true;
      if (seenKeys.has(dedupeKey)) return false;
      seenKeys.add(dedupeKey);
      return true;
    });

    const explicitFirmaUnvani = String(
      raw.firmaUnvani || raw.selectedFirma?.unvan || raw.selectedFirma?.firma_adi || "",
    ).trim();
    const explicitSayin = String(raw.sayinIlgili || "").trim();
    const isGenericSayin =
      !explicitSayin || /^say[ıi]n\s+[iİ]lgili[,;.]?$/i.test(explicitSayin);
    const explicitAdres = String(
      raw.firmaAdresi || raw.adres || raw.selectedFirma?.adres || "",
    ).trim();
    const explicitSehir = String(
      raw.firmaSehir ||
        raw.sehir ||
        [raw.selectedFirma?.ilce, raw.selectedFirma?.il || raw.selectedFirma?.sehir]
          .filter(Boolean)
          .join(" / ") ||
        "",
    ).trim();

    const hasFirmTarget = Boolean(
      explicitFirmaUnvani || !isGenericSayin || explicitAdres || explicitSehir,
    );

    const firstPageLimit = raw.firstPageLimit ? Number(raw.firstPageLimit) : null;
    const isMultiPage = firstPageLimit !== null && items.length > firstPageLimit;
    const page1Items = isMultiPage ? items.slice(0, firstPageLimit!) : items;
    const page2Items = isMultiPage ? items.slice(firstPageLimit!) : [];

    return {
      items,
      komisyon,
      explicitFirmaUnvani,
      explicitSayin,
      isGenericSayin,
      explicitAdres,
      explicitSehir,
      hasFirmTarget,
      firstPageLimit,
      isMultiPage,
      page1Items,
      page2Items,
    };
  }, [data, contextPersonelListesi]);
}

