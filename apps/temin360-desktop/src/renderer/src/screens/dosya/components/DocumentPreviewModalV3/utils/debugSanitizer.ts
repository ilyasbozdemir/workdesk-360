import {
  resolveTemplateKey,
  TEMPLATE_REGISTRY,
} from "@temin360/document-templates";
import {
  type DocumentDataLayers,
  normalizeDocumentForStorage,
  normalizeKurumUst,
  projectTemplateData,
  splitDocumentIntoLayers,
} from "@worksuite-360/document-engine";

const SENSITIVE_DEBUG_KEYS = new Set([
  "tc_kimlik",
  "tckimlik",
  "tc_no",
  "tcno",
  "vergi_no",
  "vergino",
  "vkn",
  "iban",
  "telefon",
  "tel",
  "eposta",
  "e_posta",
  "email",
  "adres",
]);

function summarizeBase64IfImage(value: unknown): unknown {
  if (typeof value === "string" && value.startsWith("data:image/")) {
    const approxKb = Math.max(1, Math.round((value.length * 3) / 4 / 1024));
    return `[BASE64_IMAGE: ~${approxKb} KB]`;
  }
  return value;
}

function redactSensitiveDebugFields(value: unknown, depth = 0): unknown {
  if (depth > 8 || value === null || value === undefined) return value;
  if (typeof value === "string") return summarizeBase64IfImage(value);
  if (Array.isArray(value)) {
    return value.map((item) => redactSensitiveDebugFields(item, depth + 1));
  }
  if (typeof value === "object") {
    const result: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      if (
        val === undefined || val === "[undefined]" || typeof val === "function"
      ) continue;
      if (SENSITIVE_DEBUG_KEYS.has(key.toLowerCase())) {
        if (val !== null && val !== "") {
          result[key] = "[ANONİM]";
        }
        continue;
      }
      result[key] = redactSensitiveDebugFields(val, depth + 1);
    }
    return result;
  }
  return value;
}

export interface DebugPreviewInput {
  isLoading: boolean;
  previewScale: number;
  orientation: string;
  selectedDocId?: string;
  isEditingMode: boolean;
  localShowLogoLeft: boolean;
  localShowLogoRight: boolean;
  formData: Record<string, unknown>;
  layers?: DocumentDataLayers;
}

export function buildSanitizedDebugPayload(
  input: DebugPreviewInput,
): Record<string, unknown> {
  const normalizedDoc = normalizeDocumentForStorage(input.formData || {});
  normalizedDoc.kurumUst = normalizeKurumUst(normalizedDoc.kurumUst);

  // Şablonun kendi mapping kontratına göre yalnızca o şablonun kullandığı alanları yansıt (Mustache/schema.json gibi)
  const resolvedTplKey = input.selectedDocId
    ? resolveTemplateKey(input.selectedDocId)
    : undefined;
  const tplMapping = resolvedTplKey
    ? TEMPLATE_REGISTRY[resolvedTplKey]?.mapping
    : undefined;
  const projectedTemplateData = tplMapping
    ? projectTemplateData(normalizedDoc, Object.keys(tplMapping))
    : normalizedDoc;
  const safeDocumentData = redactSensitiveDebugFields(
    projectedTemplateData,
  ) as Record<string, unknown>;

  const resolvedLayers = input.layers ??
    splitDocumentIntoLayers(
      input.formData || {},
      {},
      {},
      {
        selectedDocId: input.selectedDocId ?? null,
        orientation: input.orientation,
        previewScale: input.previewScale,
        isEditingMode: input.isEditingMode,
        isLoading: input.isLoading,
        localShowLogoLeft: input.localShowLogoLeft,
        localShowLogoRight: input.localShowLogoRight,
      },
    );

  // Master listelerini debug çıktısında yalnızca özet sayaç + kurum özeti olarak göster
  const rawFirmalar =
    Array.isArray((input.formData as Record<string, unknown>)?.firmalar)
      ? ((input.formData as Record<string, unknown>).firmalar as unknown[])
      : undefined;

  const safeMasterSummary: Record<string, unknown> = {
    kurum: redactSensitiveDebugFields(resolvedLayers.master.kurum ?? {}),
    personelSayisi: resolvedLayers.master.personelListesi?.length ?? 0,
    birimSayisi: resolvedLayers.master.birimListesi?.length ?? 0,
    firmaSayisi: resolvedLayers.master.firmaListesi?.length ??
      rawFirmalar?.length ?? 0,
    kalemSayisi: resolvedLayers.master.kalemler?.length ?? 0,
    ...(rawFirmalar
      ? { firmalar: redactSensitiveDebugFields(rawFirmalar) }
      : {}),
  };

  return {
    selectedDocId: input.selectedDocId ?? null,
    orientation: input.orientation,
    previewScale: input.previewScale,
    isEditingMode: input.isEditingMode,
    isLoading: input.isLoading,
    localShowLogoLeft: input.localShowLogoLeft,
    localShowLogoRight: input.localShowLogoRight,
    documentData: safeDocumentData,
    // Gerçek 6 katmanlı model ayrımı (Issue #108): Record / View / Form / Lookup / Master / Runtime
    sections: {
      record: redactSensitiveDebugFields(resolvedLayers.record),
      view: redactSensitiveDebugFields(resolvedLayers.view),
      form: redactSensitiveDebugFields(resolvedLayers.form),
      lookup: redactSensitiveDebugFields(resolvedLayers.lookup),
      master: safeMasterSummary,
      runtime: redactSensitiveDebugFields(resolvedLayers.runtime),
    },
  };
}

export function buildSanitizedDebugJson(input: DebugPreviewInput): string {
  const payload = buildSanitizedDebugPayload(input);
  return JSON.stringify(
    payload,
    (_key, value) => {
      if (value === undefined) return undefined;
      if (typeof value === "bigint") return value.toString();
      return value;
    },
    2,
  );
}

// ─── Belge verisi model ayrımı (Record / View / Form / Lookup / Master) ──────
// Tek esnek yapıda dolaşan belge verisini (issue #108) hedef mimariye göre
// ayırır: kayıt → resolver → view model → şablon; form ayrı. Sınıflandırma
// anahtar adına ve değer şekline göre sezgiseldir; veriyi değiştirmez,
// yalnızca okunabilirlik için gruplar.

export type DebugSectionKey =
  | "record"
  | "view"
  | "form"
  | "lookup"
  | "master"
  | "runtime";

export const DEBUG_SECTION_LABELS: Record<DebugSectionKey, string> = {
  record: "Record",
  view: "View (VM)",
  form: "Form",
  lookup: "Lookup",
  master: "Master",
  runtime: "Runtime",
};

const MASTER_KEYS = new Set([
  "ihtiyackalemleri",
  "kalemler",
  "items",
  "firmalar",
  "firmalistesi",
  "personellistesi",
  "personeller",
  "birimler",
  "birimlistesi",
  "muayenekomisyonu",
  "_livemuayenekomisyonu",
  "_livefiyatkomisyonu",
  "_livecommissionofficers",
  "komisyonlar",
  "teminfirmalari",
  "teklifler",
]);

const RUNTIME_KEYS = new Set([
  "previewcontainerref",
  "templateoptions",
  "resolvedroute",
  "_hassavedsnapshot",
  "_isbasedefaultantet",
  "_haslivedossiercommission",
]);

const VIEW_KEYS = new Set([
  "antetsatirlari",
  "kurumust",
  "adsoyad",
  "ad_soyad",
  "gorev",
  "gorevi",
  "komisyongorevi",
  "kalemadi",
  "malzemeadi",
  "imalatadi",
  "hizmetadi",
  "danismanlikkonusu",
  "sirano",
  "kodu",
  "tasinirkodu",
  "pozno",
  "hizmetkodu",
  "birimi",
  "olcubirimi",
  "kdvorani",
  "makamadi",
  "sunulacakmakamadi",
  "dosyakonusu",
  "isinaciklamasi",
]);

const LOOKUP_KEYS = new Set([
  "sunulacakmakam",
  "makamadicustom",
  "ihalesekli",
  "ihaletipi",
  "fiyat_farki_dayanagi",
  "fiyatfarkidayangai",
  "teklifsozlesmeturu",
  "alimturu",
  "butcetipi",
  "finansmankodu",
  "ekonomikkod",
]);

const FORM_KEYS = new Set([
  "konu",
  "gerekce",
  "ihtiyacyeri",
  "kurumadres",
  "kurumtelefon",
  "kurumfaks",
  "kurumweb",
  "kurumeposta",
  "kurumkep",
  "harcamayetkilisiadi",
  "harcamayetkilisiunvan",
  "hazirlayanpersoneladi",
  "hazirlayanpersonelunvan",
  "talepedenpersoneladi",
  "talepedenpersonelunvan",
  "onaylayanpersoneladi",
  "onaylayanpersonelunvan",
  "dosyatarihi",
  "onaytarihi",
  "onayasunulantarih",
  "tarih",
  "butceyili",
]);

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Dizi bir master veri listesi mi? (nesne öğeleri ve id benzeri alan içeriyorsa) */
function looksLikeMasterArray(value: unknown[]): boolean {
  if (value.length === 0) return false;
  return value.some((item) => {
    if (!isPlainObject(item)) return false;
    return "id" in item || "personelId" in item || "temin_dosya_id" in item ||
      "firma_id" in item;
  });
}

export function classifyDocumentDebugData(
  data: Record<string, unknown>,
): Record<DebugSectionKey, Record<string, unknown>> {
  const sections: Record<DebugSectionKey, Record<string, unknown>> = {
    record: {},
    view: {},
    form: {},
    lookup: {},
    master: {},
    runtime: {},
  };

  for (const [key, value] of Object.entries(data || {})) {
    if (value === undefined) continue;
    const lower = key.toLowerCase();

    if (key.startsWith("_") || RUNTIME_KEYS.has(lower)) {
      sections.runtime[key] = value;
      continue;
    }
    if (
      MASTER_KEYS.has(lower) ||
      (Array.isArray(value) && looksLikeMasterArray(value))
    ) {
      sections.master[key] = value;
      continue;
    }
    if (VIEW_KEYS.has(lower)) {
      sections.view[key] = value;
      continue;
    }
    if (LOOKUP_KEYS.has(lower)) {
      sections.lookup[key] = value;
      continue;
    }
    if (FORM_KEYS.has(lower)) {
      sections.form[key] = value;
      continue;
    }
    if (Array.isArray(value)) {
      // İçinde nesne yoksa basit seçenek listesi (lookup), varsa alt kayıt (master)
      sections[value.some((item) => isPlainObject(item)) ? "master" : "lookup"][
        key
      ] = value;
      continue;
    }
    if (isPlainObject(value)) {
      sections.lookup[key] = value;
      continue;
    }
    sections.record[key] = value;
  }

  return sections;
}
