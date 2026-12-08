import React from "react";
import { CheckCircle2, FileSignature, Package, Search } from "lucide-react";
import { APP_ROUTES } from "../../../../constants/routeConstants";
import { StepConfig } from "./types";

export const STEPS: StepConfig[] = [
  {
    id: 1,
    label: "İhtiyaç Listesi & Maliyet & Onay",
    shortLabel: "Hazırlık",
    route: APP_ROUTES.HAZIRLIK_VE_IHTIYAC,
    icon: Package,
    docTemplates: [
      "ihtiyac-listesi",
      "dogrudan-temin-onay-belgesi",
      "piyasa-fiyat-arastirma-gorevlendirmesi",
      "komisyon-gorevlendirme-onayi",
      "luzum-muzekkeresi",
    ],
  },
  {
    id: 2,
    label: "Piyasa Fiyat Araştırması",
    shortLabel: "Araştırma",
    route: APP_ROUTES.PIYASA_FIYAT_ARASTIRMASI,
    icon: Search,
    docTemplates: [
      "piyasa-fiyat-arastirma-tutanagi",
      "yaklasik-maliyet-hesap-cetveli",
      "teklif-mektubu-dagitim-cizelgesi",
      "fiyat-arastirma-mektubu",
    ],
  },
  {
    id: 3,
    label: "Yüklenici & Sipariş İşlemleri",
    shortLabel: "Yüklenici İşlemleri",
    route: APP_ROUTES.SIPARIS_VE_SOZLESME,
    icon: FileSignature,
    docTemplates: [
      "kabul-edilen-teklif",
      "dogrudan-temin-sozlesmesi",
      "harcama-talimati",
    ],
  },
  {
    id: 4,
    label: "Muayene & Kabul & Ödeme",
    shortLabel: "Muayene & Kabul & Ödeme",
    route: APP_ROUTES.KABUL_VE_ODEME,
    icon: CheckCircle2,
    docTemplates: [
      "muayene-kabul-tutanagi",
      "muayene-kabul-komisyonu",
      "fatura-ve-odeme-belgesi",
    ],
  },
];

export const MAL_ALIMI_STEPS: StepConfig[] = [
  STEPS[0],
  STEPS[1],
  {
    id: 3,
    label: "Yüklenici, Kabul & Ödeme İşlemleri",
    shortLabel: "Yüklenici, Kabul & Ödeme",
    route: APP_ROUTES.SIPARIS_VE_SOZLESME,
    icon: FileSignature,
    docTemplates: [
      ...STEPS[2].docTemplates,
      ...STEPS[3].docTemplates,
    ],
  },
];

export function isMalAlimiThreeStep(alimTuru?: string | null): boolean {
  const normalized = String(alimTuru ?? "").trim().toLowerCase();
  if (!normalized) return false;
  if (
    normalized.includes("hizmet") ||
    normalized.includes("yapim") ||
    normalized.includes("yapım") ||
    normalized.includes("insaat") ||
    normalized.includes("inşaat") ||
    normalized.includes("danisman") ||
    normalized.includes("danışman")
  ) {
    return false;
  }
  return normalized === "mal" || normalized.includes("mal");
}

export function getStepsForAlimTuru(alimTuru?: string | null): StepConfig[] {
  return isMalAlimiThreeStep(alimTuru) ? MAL_ALIMI_STEPS : STEPS;
}

export function findCurrentStepIndex(
  currentRoute: string,
  steps: StepConfig[] = STEPS
): number {
  const idx = steps.findIndex((s) =>
    currentRoute.includes(s.route.replace("/dosya/", ""))
  );
  if (idx >= 0) return idx;
  if (
    steps.length === 3 &&
    currentRoute.includes(APP_ROUTES.KABUL_VE_ODEME.replace("/dosya/", ""))
  ) {
    return 2;
  }
  return -1;
}
