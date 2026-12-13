/**
 * Fiziksel Dosya Arşivi, Klasör & Kapaklar İş Kuralları (Archive Checklist Rules).
 *
 * 5. Aşama (Klasör & Kapaklar) kontrol listesi birleştirme, ilerleme hesabı,
 * dosya kapanış durumu ve liste manipülasyonu kurallarını saf fonksiyonlar olarak sağlar.
 */

export interface ArchiveChecklistItem {
  id: string;
  label: string;
  checked: boolean;
  isAttachment?: boolean;
  fileType?: "fatura" | "irsaliye" | "ek" | "resmi";
  filePath?: string;
  amount?: number;
  date?: string;
}

export interface ArchiveChecklistAttachmentRow {
  id: number | string;
  belge_adi?: string | null;
  sablon_kodu?: string | null;
  dosya_yolu?: string | null;
  veri_json?: string | null;
  created_at?: string | null;
}

export interface ArchiveProgressSummary {
  total: number;
  completed: number;
  percent: number;
}

export const DEFAULT_ARCHIVE_LOCATIONS: readonly string[] = [
  "Genel Arşiv",
  "Satınalma Arşivi",
  "Muhasebe Arşivi 1. Dolap",
  "Muhasebe Arşivi 2. Dolap",
  "Bodrum Kat Genel Arşiv",
  "Müdüriyet Odası",
];

export const DEFAULT_ARCHIVE_DOCUMENTS: readonly { id: string; label: string }[] = [
  { id: "g1", label: "İhtiyaç Belgesi / Talep Yazısı" },
  { id: "g2", label: "Harcama Talimatı / Onay Belgesi" },
  { id: "g3", label: "Yaklaşık Maliyet Cetveli" },
  { id: "g4", label: "Piyasa Fiyat Araştırması Görevlendirme Oluru" },
  { id: "g5", label: "Piyasa Fiyat Araştırma Tutanağı" },
  { id: "g6", label: "Firma Teklif Mektupları (Kaşeli/İmzalı)" },
  { id: "g7", label: "Sözleşme / Sipariş Formu" },
  { id: "g8", label: "Muayene ve Kabul Komisyonu Oluru" },
  { id: "g9", label: "Muayene Kabul Tutanağı" },
  { id: "g10", label: "Taşınır İşlem Fişi (TİF)" },
  { id: "g11", label: "Fatura Aslı" },
  { id: "g12", label: "Vergi Borcu Yoktur Yazısı" },
  { id: "g13", label: "SGK Borcu Yoktur Yazısı" },
  { id: "g14", label: "Ödeme Emri Belgesi (ÖEB) ve Ekleri" },
];

export const DEFAULT_INITIAL_ARCHIVE_CHECKLIST: readonly ArchiveChecklistItem[] = [
  { id: "1", label: "Harcama Talimatı / Onay Belgesi", checked: true },
  { id: "2", label: "Yaklaşık Maliyet Cetveli", checked: true },
  { id: "3", label: "Piyasa Fiyat Araştırma Tutanağı", checked: true },
  { id: "4", label: "Firma Teklif Mektupları (Kaşeli/İmzalı)", checked: false },
  { id: "5", label: "Sözleşme / Sipariş Formu", checked: false },
  { id: "6", label: "Muayene ve Kabul Komisyon Tutanağı", checked: false },
];

/**
 * Kurum ayarlarındaki `arsiv_lokasyonlari` değerini JSON veya virgüllü metinden listeye çözer.
 */
export function parseArchiveLocationsSetting(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    const cleaned = raw.map((item) => String(item).trim()).filter(Boolean);
    return cleaned.length > 0 ? cleaned : [...DEFAULT_ARCHIVE_LOCATIONS];
  }

  if (typeof raw === "string" && raw.trim()) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const cleaned = parsed.map((item) => String(item).trim()).filter(Boolean);
        if (cleaned.length > 0) return cleaned;
      }
    } catch {
      const split = raw
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      if (split.length > 0) return split;
    }
  }

  return [...DEFAULT_ARCHIVE_LOCATIONS];
}

/**
 * Dosya satırından dosyanın fiziksel arşiv/kapanış durumunu tespit eder.
 */
export function isDossierClosedStatus(
  fileData: { dosya_kapali_mi?: number | boolean | null; durum?: string | null } | null | undefined,
): boolean {
  if (!fileData) return false;
  return (
    fileData.dosya_kapali_mi === 1 ||
    fileData.dosya_kapali_mi === true ||
    fileData.durum === "KAPANDI" ||
    fileData.durum === "ARŞİVLENDİ"
  );
}

/**
 * Veritabanındaki `klasor_checklist` JSON alanını çözer.
 */
export function parseSavedArchiveChecklist(raw: unknown): ArchiveChecklistItem[] {
  if (!raw) return [];
  try {
    const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : [];
  } catch {
    return [];
  }
}

/**
 * `DATA_TeminBelge` tablosundaki fiziksel ek satırlarını arşiv kontrol listesi öğelerine dönüştürür.
 */
export function mapAttachmentRowsToChecklistItems(
  rows: readonly ArchiveChecklistAttachmentRow[] | null | undefined,
): ArchiveChecklistItem[] {
  if (!rows || rows.length === 0) return [];

  return rows.map((row) => {
    let meta: Record<string, any> = {};
    try {
      if (row.veri_json) meta = JSON.parse(row.veri_json) || {};
    } catch {
      meta = {};
    }

    const rawFileType = meta.fileType || row.sablon_kodu || "ek";
    const fileType: ArchiveChecklistItem["fileType"] =
      rawFileType === "fatura" || rawFileType === "irsaliye" || rawFileType === "resmi"
        ? rawFileType
        : "ek";

    const typeLabel =
      fileType === "irsaliye"
        ? "Teslimat İrsaliyesi"
        : fileType === "fatura"
          ? "Fatura Aslı"
          : "Ek Belge";

    return {
      id: `att_${row.id}`,
      label: `${typeLabel}: ${row.belge_adi || "Belge"}`,
      checked: true,
      isAttachment: true,
      fileType,
      filePath: row.dosya_yolu || undefined,
      amount: typeof meta.amount === "number" ? meta.amount : undefined,
      date: row.created_at || undefined,
    };
  });
}

/**
 * Kayıtlı kullanıcı kontrol listesi (yoksa varsayılan resmi liste) ile fiziksel dosya eklerini
 * yinelenmeleri engelleyerek birleştirir.
 */
export function buildMergedArchiveChecklist(
  savedChecklistJson: unknown,
  attachmentRows: readonly ArchiveChecklistAttachmentRow[] | null | undefined,
): ArchiveChecklistItem[] {
  const saved = parseSavedArchiveChecklist(savedChecklistJson);
  const initialList: ArchiveChecklistItem[] =
    saved.length > 0
      ? saved.map((item) => ({ ...item }))
      : DEFAULT_INITIAL_ARCHIVE_CHECKLIST.map((item) => ({ ...item }));

  const attachmentItems = mapAttachmentRowsToChecklistItems(attachmentRows);
  const existingLabels = new Set(initialList.map((item) => item.label));

  for (const att of attachmentItems) {
    if (!existingLabels.has(att.label)) {
      initialList.push(att);
      existingLabels.add(att.label);
    }
  }

  return initialList;
}

export function toggleArchiveChecklistItem(
  list: readonly ArchiveChecklistItem[],
  id: string,
): ArchiveChecklistItem[] {
  return list.map((item) =>
    item.id === id ? { ...item, checked: !item.checked } : item,
  );
}

export function removeArchiveChecklistItem(
  list: readonly ArchiveChecklistItem[],
  id: string,
): ArchiveChecklistItem[] {
  return list.filter((item) => item.id !== id);
}

export function addArchiveChecklistItemIfMissing(
  list: readonly ArchiveChecklistItem[],
  label: string,
  idFactory: () => string,
): ArchiveChecklistItem[] {
  const trimmed = label.trim();
  if (!trimmed) return [...list];
  if (list.some((item) => item.label === trimmed)) return [...list];

  return [
    ...list,
    {
      id: idFactory(),
      label: trimmed,
      checked: false,
    },
  ];
}

export function moveArchiveChecklistItem(
  list: readonly ArchiveChecklistItem[],
  index: number,
  direction: "up" | "down",
): ArchiveChecklistItem[] {
  const targetIndex = direction === "up" ? index - 1 : index + 1;
  if (index < 0 || index >= list.length || targetIndex < 0 || targetIndex >= list.length) {
    return [...list];
  }
  const next = [...list];
  const current = next[index]!;
  next[index] = next[targetIndex]!;
  next[targetIndex] = current;
  return next;
}

export function calculateArchiveChecklistProgress(
  checklist: readonly ArchiveChecklistItem[],
): ArchiveProgressSummary {
  const total = checklist.length;
  const completed = checklist.filter((c) => c.checked).length;
  const percent = total > 0 ? Math.round((completed / total) * 100) : 0;
  return { total, completed, percent };
}
