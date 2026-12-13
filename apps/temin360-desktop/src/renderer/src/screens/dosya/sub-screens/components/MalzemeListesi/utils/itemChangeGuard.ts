import {
  resolveTemplateKey,
  templateRegistry,
} from "@temin360/document-templates";
import type { ItemChangeAlertSettings } from "@renderer/store/settingsStore";

export type DocumentStageGroup =
  | "ihtiyac"
  | "onay"
  | "piyasa"
  | "sozlesme_kabul"
  | "diger";

export type ItemChangeOperation =
  | "edit"
  | "delete"
  | "bulk-delete"
  | "excel-save"
  | "catalog-sync";

export interface RawSnapshotRow {
  sablon_kodu?: string | null;
  updated_at?: string | null;
  created_at?: string | null;
  sablon_adi?: string | null;
  sablon_dosya_adi?: string | null;
}

export interface DossierDocumentSnapshotStatus {
  key: string;
  rawCodes: string[];
  title: string;
  shortTitle: string;
  stage: DocumentStageGroup;
  stageLabel: string;
  stageOrder: number;
  isMilestone: boolean;
  hasSnapshot: boolean;
  snapshotCount: number;
  updatedAt: string | null;
}

export interface ItemChangeImpactResult {
  shouldWarn: boolean;
  severity: "none" | "info" | "warning" | "critical";
  affectedDocuments: DossierDocumentSnapshotStatus[];
  affectsQuotes: boolean;
  quoteCount: number;
  confirmMessage: string;
  noticeSummary: string;
}

export interface RecentChangeNotice {
  operationLabel: string;
  detail: string;
  affectedDocuments: DossierDocumentSnapshotStatus[];
  affectsQuotes: boolean;
  quoteCount: number;
  timestamp: number;
}

interface TemplateStageMeta {
  shortTitle: string;
  fullTitle: string;
  stage: DocumentStageGroup;
  order: number;
}

const STAGE_LABELS: Record<DocumentStageGroup, string> = {
  ihtiyac: "İhtiyaç & Lüzum",
  onay: "Onay & Talimat",
  piyasa: "Piyasa Araştırması",
  sozlesme_kabul: "Sözleşme, Kabul & Ödeme",
  diger: "Diğer Evraklar",
};

const STAGE_BASE_ORDER: Record<DocumentStageGroup, number> = {
  ihtiyac: 10,
  onay: 20,
  piyasa: 30,
  sozlesme_kabul: 40,
  diger: 50,
};

/**
 * İhtiyaç Raporu sonrası doğrudan temin sürecindeki belge şablonlarının aşama & kısa başlık haritası.
 * Anahtarlar canonical kebab-case şablon kimlikleridir (templateRegistry[key].id).
 */
const TEMPLATE_META_MAP: Record<string, TemplateStageMeta> = {
  "ihtiyac-listesi": {
    shortTitle: "İhtiyaç Listesi",
    fullTitle: "İhtiyaç Listesi Cetveli",
    stage: "ihtiyac",
    order: 11,
  },
  "ihtiyac-talep-formu": {
    shortTitle: "İhtiyaç Talep Formu",
    fullTitle: "İhtiyaç Talep Formu",
    stage: "ihtiyac",
    order: 12,
  },
  "luzum-muzekkeresi": {
    shortTitle: "Lüzum Müzekkeresi",
    fullTitle: "Lüzum Müzekkeresi",
    stage: "ihtiyac",
    order: 13,
  },
  "luzum-muzekkeresi-onay-eki": {
    shortTitle: "Lüzum Onay Eki",
    fullTitle: "Lüzum Müzekkeresi Onay Eki",
    stage: "ihtiyac",
    order: 14,
  },
  "teknik-sartname": {
    shortTitle: "Teknik Şartname",
    fullTitle: "Teknik Şartname",
    stage: "ihtiyac",
    order: 15,
  },
  "son-alim-fiyat-cetveli": {
    shortTitle: "Son Alım Fiyat Cetveli",
    fullTitle: "Son Alım Fiyat Araştırma ve Mukayese Cetveli",
    stage: "ihtiyac",
    order: 16,
  },
  "dogrudan-temin-onay-belgesi": {
    shortTitle: "Onay Belgesi",
    fullTitle: "Doğrudan Temin Onay Belgesi / Harcama Talimatı",
    stage: "onay",
    order: 21,
  },
  "harcama-talimati": {
    shortTitle: "Harcama Talimatı",
    fullTitle: "Harcama Talimatı",
    stage: "onay",
    order: 22,
  },
  "butce-sorgusu": {
    shortTitle: "Bütçe Sorgusu",
    fullTitle: "Bütçe Ödenek Kontrol ve Bloke Belgesi",
    stage: "onay",
    order: 23,
  },
  "yaklasik-maliyet-cetveli": {
    shortTitle: "Yaklaşık Maliyet",
    fullTitle: "Yaklaşık Maliyet Hesap Cetveli",
    stage: "piyasa",
    order: 31,
  },
  "fiyat-arastirma-mektubu": {
    shortTitle: "Fiyat Araştırma Mektubu",
    fullTitle: "Fiyat Araştırma Mektubu",
    stage: "piyasa",
    order: 32,
  },
  "birim-fiyat-teklif-mektubu": {
    shortTitle: "Birim Fiyat Teklif Cetveli",
    fullTitle: "Birim Fiyat Teklif Cetveli",
    stage: "piyasa",
    order: 33,
  },
  "arastirma-mektubu": {
    shortTitle: "Araştırma Mektubu",
    fullTitle: "Piyasa Fiyat Araştırma ve Teklif İsteme Mektubu",
    stage: "piyasa",
    order: 34,
  },
  "piyasa-fiyat-arastirma-tutanagi": {
    shortTitle: "Piyasa Araştırması",
    fullTitle: "Piyasa Fiyat Araştırması Tutanağı",
    stage: "piyasa",
    order: 35,
  },
  "dogrudan-temin-sonuc-onay-belgesi": {
    shortTitle: "Sonuç Onay Belgesi",
    fullTitle: "Piyasa Fiyat Araştırması Sonuç Onay Belgesi",
    stage: "onay",
    order: 36,
  },
  "piyasa-fiyat-arastirma-gorevlendirmesi": {
    shortTitle: "Piyasa Görevlendirmesi",
    fullTitle: "Piyasa Fiyat Araştırma Görevlendirme Onayı",
    stage: "piyasa",
    order: 37,
  },
  "komisyon-gorevlendirme-onayi": {
    shortTitle: "Komisyon Onayı",
    fullTitle: "Komisyon Görevlendirme Onayı",
    stage: "piyasa",
    order: 38,
  },
  "komisyon-gorevlendirme-onayi-eki": {
    shortTitle: "Komisyon Onay Eki",
    fullTitle: "Görevlendirilen Komisyon ve Personel Listesi Eki",
    stage: "piyasa",
    order: 39,
  },
  "kabul-edilen-teklif": {
    shortTitle: "Sipariş Mektubu",
    fullTitle: "Sipariş Mektubu ve Tebliğ-Tebellüğ Belgesi",
    stage: "sozlesme_kabul",
    order: 41,
  },
  "sozlesmeye-davet": {
    shortTitle: "Sözleşmeye Davet",
    fullTitle: "Sözleşmeye Davet Mektubu",
    stage: "sozlesme_kabul",
    order: 42,
  },
  "dogrudan-temin-sozlesmesi": {
    shortTitle: "Sözleşme",
    fullTitle: "Doğrudan Temin Tip Sözleşmesi",
    stage: "sozlesme_kabul",
    order: 43,
  },
  "muayene-kabul-tutanagi": {
    shortTitle: "Muayene & Kabul",
    fullTitle: "Muayene ve Kabul Komisyonu Tutanağı",
    stage: "sozlesme_kabul",
    order: 44,
  },
  "muayene-kabul-komisyonu": {
    shortTitle: "Muayene Komisyonu",
    fullTitle: "Muayene ve Kabul Komisyonu Görevlendirmesi",
    stage: "sozlesme_kabul",
    order: 45,
  },
  "luzum-muzekkeresi-teslim-tesellum": {
    shortTitle: "Teslim Tesellüm",
    fullTitle: "Teslim Tesellüm Tutanağı",
    stage: "sozlesme_kabul",
    order: 46,
  },
  "harcama-pusulasi": {
    shortTitle: "Harcama Pusulası",
    fullTitle: "Harcama Pusulası ve Klasör Dizi Fihristi",
    stage: "sozlesme_kabul",
    order: 47,
  },
  "odeme-yazisi": {
    shortTitle: "Ödeme Yazısı",
    fullTitle: "Muhasebe / Malmüdürlüğü Ödeme Gönderme Müzekkeresi",
    stage: "sozlesme_kabul",
    order: 48,
  },
  "kik048-yapim-gecici-kabul-teklif": {
    shortTitle: "KİK048 Geçici Kabul Teklifi",
    fullTitle: "Yapım İşleri Geçici Kabul Teklif Belgesi",
    stage: "sozlesme_kabul",
    order: 49,
  },
  "kik049-yapim-gecici-kabul-tutanagi": {
    shortTitle: "KİK049 Geçici Kabul",
    fullTitle: "Yapım İşleri Geçici Kabul Tutanağı",
    stage: "sozlesme_kabul",
    order: 50,
  },
  "kik050-yapim-kesin-kabul-teklif": {
    shortTitle: "KİK050 Kesin Kabul Teklifi",
    fullTitle: "Yapım İşleri Kesin Kabul Teklif Belgesi",
    stage: "sozlesme_kabul",
    order: 51,
  },
  "kik051-yapim-kesin-kabul-tutanagi": {
    shortTitle: "KİK051 Kesin Kabul",
    fullTitle: "Yapım İşleri Kesin Kabul Tutanağı",
    stage: "sozlesme_kabul",
    order: 52,
  },
  "dogrudan-temin-dosyasi": {
    shortTitle: "Dosya Kapağı",
    fullTitle: "Doğrudan Temin Dosyası (Dosya Kapağı)",
    stage: "diger",
    order: 60,
  },
};

/** İhtiyaç Raporu sonrası ana kilometre taşı belgeleri (her zaman hızlı durum için gösterilir) */
export const POST_IHTIYAC_MILESTONE_KEYS = [
  "ihtiyac-listesi",
  "dogrudan-temin-onay-belgesi",
  "yaklasik-maliyet-cetveli",
  "piyasa-fiyat-arastirma-tutanagi",
] as const;

export function normalizeSnapshotTemplateKey(
  rawCode: string | null | undefined,
): string {
  const cleaned = String(rawCode || "")
    .replace(/\.html$/i, "")
    .trim();
  if (!cleaned) return "";

  const resolved = resolveTemplateKey(cleaned);
  if (resolved && templateRegistry[resolved]?.id) {
    return templateRegistry[resolved].id;
  }
  return cleaned.toLowerCase().replace(/[_\s]+/g, "-");
}

function getTemplateMeta(
  canonicalKey: string,
  fallbackTitle?: string | null,
): TemplateStageMeta {
  const known = TEMPLATE_META_MAP[canonicalKey];
  if (known) return known;

  const resolved = resolveTemplateKey(canonicalKey);
  const regEntry = resolved ? templateRegistry[resolved] : undefined;
  const title = fallbackTitle?.trim() || regEntry?.title ||
    canonicalKey.replace(/-/g, " ");

  return {
    shortTitle: title.length > 28 ? `${title.slice(0, 26)}…` : title,
    fullTitle: title,
    stage: "diger",
    order: STAGE_BASE_ORDER.diger + 1,
  };
}

/**
 * Aktif dosyanın `DATA_TeminBelgeSnapshot` satırlarını dinamik ve aşama sıralı evrak listesine dönüştürür.
 * Ana kilometre taşları (İhtiyaç Listesi, Onay Belgesi, Yaklaşık Maliyet, Piyasa Araştırması) her zaman
 * gerçek snapshot durumuyla yer alır; dosyada kayıtlı diğer tüm evrak snapshot'ları da eklenir.
 */
export function buildDossierDocumentStatuses(
  rawRows: RawSnapshotRow[],
): DossierDocumentSnapshotStatus[] {
  const map = new Map<string, DossierDocumentSnapshotStatus>();

  // 1. Önce ana İhtiyaç Raporu sonrası kilometre taşlarını varsayılan (hasSnapshot: false) olarak yerleştir
  for (const key of POST_IHTIYAC_MILESTONE_KEYS) {
    const meta = getTemplateMeta(key);
    map.set(key, {
      key,
      rawCodes: [],
      title: meta.fullTitle,
      shortTitle: meta.shortTitle,
      stage: meta.stage,
      stageLabel: STAGE_LABELS[meta.stage],
      stageOrder: meta.order,
      isMilestone: true,
      hasSnapshot: false,
      snapshotCount: 0,
      updatedAt: null,
    });
  }

  // 2. Veritabanından gelen gerçek snapshot kayıtlarını birleştir
  for (const row of rawRows) {
    const rawCode = String(row.sablon_kodu || row.sablon_dosya_adi || "")
      .trim();
    const key = normalizeSnapshotTemplateKey(rawCode);
    if (!key) continue;

    const existing = map.get(key);
    const updatedAt = row.updated_at || row.created_at || null;

    if (existing) {
      existing.hasSnapshot = true;
      existing.snapshotCount += 1;
      if (rawCode && !existing.rawCodes.includes(rawCode)) {
        existing.rawCodes.push(rawCode);
      }
      if (
        updatedAt && (!existing.updatedAt || updatedAt > existing.updatedAt)
      ) {
        existing.updatedAt = updatedAt;
      }
    } else {
      const meta = getTemplateMeta(key, row.sablon_adi);
      map.set(key, {
        key,
        rawCodes: rawCode ? [rawCode] : [],
        title: meta.fullTitle,
        shortTitle: meta.shortTitle,
        stage: meta.stage,
        stageLabel: STAGE_LABELS[meta.stage],
        stageOrder: meta.order,
        isMilestone: false,
        hasSnapshot: true,
        snapshotCount: 1,
        updatedAt,
      });
    }
  }

  return Array.from(map.values()).sort((a, b) => {
    if (a.stageOrder !== b.stageOrder) return a.stageOrder - b.stageOrder;
    return a.shortTitle.localeCompare(b.shortTitle, "tr");
  });
}

function isStageWatched(
  stage: DocumentStageGroup,
  settings: ItemChangeAlertSettings,
): boolean {
  switch (stage) {
    case "onay":
      return settings.warnOnOnayBelgesi;
    case "piyasa":
      return settings.warnOnPiyasaArastirmasi;
    case "ihtiyac":
      return settings.warnOnIhtiyacBelgeleri;
    case "sozlesme_kabul":
      return settings.warnOnSozlesmeKabul;
    case "diger":
      return (
        settings.warnOnOnayBelgesi ||
        settings.warnOnPiyasaArastirmasi ||
        settings.warnOnIhtiyacBelgeleri ||
        settings.warnOnSozlesmeKabul
      );
  }
}

function isOperationWatched(
  operation: ItemChangeOperation,
  settings: ItemChangeAlertSettings,
): boolean {
  if (!settings.enabled) return false;
  switch (operation) {
    case "edit":
      return settings.warnOnEdit;
    case "delete":
    case "bulk-delete":
      return settings.warnOnDelete;
    case "excel-save":
    case "catalog-sync":
      return settings.warnOnExcelAndSync;
  }
}

const OPERATION_LABELS: Record<ItemChangeOperation, string> = {
  edit: "Kalem Düzenleme",
  delete: "Kalem Silme",
  "bulk-delete": "Toplu Kalem Silme",
  "excel-save": "Hızlı Tablo (Excel) Düzenleme",
  "catalog-sync": "Katalog Senkronizasyonu",
};

/**
 * Kullanıcının bildirim ayarlarına ve aktif dosyanın gerçek evrak/teklif kayıtlarına göre
 * değişiklik öncesi etki değerlendirmesi yapar.
 */
export function evaluateItemChangeImpact(params: {
  operation: ItemChangeOperation;
  changeSummary: string;
  snapshotDocuments: DossierDocumentSnapshotStatus[];
  activeQuoteCount: number;
  settings: ItemChangeAlertSettings;
}): ItemChangeImpactResult {
  const {
    operation,
    changeSummary,
    snapshotDocuments,
    activeQuoteCount,
    settings,
  } = params;

  if (!isOperationWatched(operation, settings)) {
    return {
      shouldWarn: false,
      severity: "none",
      affectedDocuments: [],
      affectsQuotes: false,
      quoteCount: 0,
      confirmMessage: "",
      noticeSummary: "",
    };
  }

  const affectedDocuments = snapshotDocuments.filter(
    (doc) => doc.hasSnapshot && isStageWatched(doc.stage, settings),
  );
  const affectsQuotes = settings.warnOnPiyasaArastirmasi &&
    activeQuoteCount > 0;

  if (affectedDocuments.length === 0 && !affectsQuotes) {
    return {
      shouldWarn: false,
      severity: "none",
      affectedDocuments: [],
      affectsQuotes: false,
      quoteCount: 0,
      confirmMessage: "",
      noticeSummary: "",
    };
  }

  const hasCriticalStage = affectedDocuments.some(
    (d) => d.stage === "onay" || d.stage === "sozlesme_kabul",
  );
  const hasWarningStage = affectsQuotes ||
    affectedDocuments.some((d) => d.stage === "piyasa" || d.stage === "diger");
  const severity: ItemChangeImpactResult["severity"] = hasCriticalStage
    ? "critical"
    : hasWarningStage
    ? "warning"
    : "info";

  const opLabel = OPERATION_LABELS[operation];
  const lines: string[] = [];
  lines.push(`⚠️ ETKİ UYARISI — ${opLabel}`);
  if (changeSummary) {
    lines.push("");
    lines.push(`Değişiklik: ${changeSummary}`);
  }

  lines.push("");
  lines.push(
    "Bu dosyada mevcut kayıtlı resmî evrak / piyasa verileri etkilenebilir:",
  );
  for (const doc of affectedDocuments) {
    lines.push(`  • ${doc.shortTitle} (${doc.stageLabel})`);
  }
  if (affectsQuotes) {
    lines.push(
      `  • Piyasa Fiyat Araştırması: ${activeQuoteCount} adet kayıtlı firma birim fiyat teklifi`,
    );
  }

  lines.push("");
  lines.push(
    "Not: Mevcut evrak snapshot kayıtları silinmez; ancak değişiklik sonrasında yukarıdaki belgelerin güncellenmesi gerekir.",
  );
  lines.push("");
  lines.push("Değişikliği yine de uygulamak istiyor musunuz?");

  const docNames = affectedDocuments.map((d) => d.shortTitle);
  const noticeParts: string[] = [];
  if (docNames.length > 0) {
    noticeParts.push(
      `${docNames.length} resmî evrak (${docNames.slice(0, 3).join(", ")}${
        docNames.length > 3 ? ` +${docNames.length - 3}` : ""
      })`,
    );
  }
  if (affectsQuotes) {
    noticeParts.push(`${activeQuoteCount} kayıtlı firma teklifi`);
  }

  return {
    shouldWarn: true,
    severity,
    affectedDocuments,
    affectsQuotes,
    quoteCount: activeQuoteCount,
    confirmMessage: lines.join("\n"),
    noticeSummary:
      `${opLabel} uygulandı. Gözden geçirilmesi önerilen kayıtlar: ${
        noticeParts.join(" ve ")
      }.`,
  };
}

export function describeEditedFields(
  previous: Record<string, any> | undefined,
  next: {
    kalem_adi: string;
    aciklama: string | null;
    miktar: number;
    birim: string;
    kdv_orani: number;
  },
): string[] {
  if (!previous) return ["Kalem bilgileri"];
  const diffs: string[] = [];
  const prevName = String(previous.kalem_adi || "").trim();
  if (prevName !== next.kalem_adi.trim()) {
    diffs.push(`Kalem Adı ("${prevName}" → "${next.kalem_adi.trim()}")`);
  }
  const prevDesc = String(previous.aciklama || "").trim();
  const nextDesc = String(next.aciklama || "").trim();
  if (prevDesc !== nextDesc) {
    diffs.push("Özellik / Açıklama");
  }
  if (Number(previous.miktar ?? 0) !== Number(next.miktar ?? 0)) {
    diffs.push(`Miktar (${previous.miktar ?? 0} → ${next.miktar})`);
  }
  if (String(previous.birim || "").trim() !== String(next.birim || "").trim()) {
    diffs.push(`Birim (${previous.birim || "-"} → ${next.birim})`);
  }
  if (Number(previous.kdv_orani ?? 20) !== Number(next.kdv_orani ?? 20)) {
    diffs.push(`KDV (%${previous.kdv_orani ?? 20} → %${next.kdv_orani})`);
  }
  return diffs;
}
