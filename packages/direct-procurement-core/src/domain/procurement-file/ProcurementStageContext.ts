/**
 * Süreç Aşamaları Ortak İş Kuralları & Bağlam Çözümleyicileri (Stage Context Rules).
 *
 * Hazırlık, Piyasa Araştırması, Sipariş/Sözleşme ve Muayene/Kabul aşamalarındaki
 * saf iş mantığını React/UI ve SQLite katmanlarından bağımsız olarak sunar.
 */

export type ProcurementKind = "mal" | "hizmet" | "yapim";

export interface ResolvedProcurementKind {
  kind: ProcurementKind;
  isMal: boolean;
  isHizmet: boolean;
  isYapim: boolean;
}

export const DEFAULT_RESULT_APPROVAL_ATTACHMENTS: readonly string[] = [
  "Piyasa Fiyat Araştırması Tutanağı",
  "Teklif Mektupları",
  "İhtiyaç Raporu",
  "Harcama Talimatı",
  "Yaklaşık Maliyet Hesap Cetveli",
];

export const PREPARATION_DISTRIBUTION_TEMPLATE_FILES: readonly string[] = [
  "birim-fiyat-teklif-mektubu.html",
  "fiyat-arastirma-mektubu.html",
  "teklif-mektubu-dagitim-cizelgesi.html",
  "dagitim-cizelgesi-karma.html",
];

const HAZIRLIK_EXTRA_TEMPLATE_FILES = new Set<string>([
  "dogrudan-temin-onay-belgesi.html",
  "komisyon-gorevlendirme-onayi.html",
  "piyasa-fiyat-arastirma-gorevlendirmesi.html",
]);

const STAGE_CATEGORY_MATCHES: Record<1 | 2 | 3 | 4 | 5, readonly string[]> = {
  1: ["1-ihtiyac-tespiti-ve-baslangic", "1. İhtiyaç Tespiti & Başlangıç"],
  2: ["2-piyasa-fiyat-arastirmasi", "2. Piyasa Fiyat Araştırması"],
  3: ["3-siparis-ve-sozlesme", "3. Sipariş & Sözleşme"],
  4: ["4-kabul-ve-odeme-islemleri", "4. Kabul & Ödeme İşlemleri"],
  5: ["5-klasor-ve-kapaklar", "5. Klasör & Kapaklar"],
};

/**
 * Türkçe metin eşleştirmeleri için karakter katlama (folding) normalizasyonu uygular.
 */
export function normalizeTurkishMatchKey(str?: string | null): string {
  if (!str) return "";
  return str
    .replace(/\.html$/i, "")
    .toLocaleLowerCase("tr-TR")
    .replace(/ğ/g, "g")
    .replace(/ü/g, "u")
    .replace(/ş/g, "s")
    .replace(/ı/g, "i")
    .replace(/ö/g, "o")
    .replace(/ç/g, "c")
    .replace(/[^a-z0-9]/g, "");
}

/**
 * Dosya veya alım türü metninden kanonik alım kategorisini ('mal' | 'hizmet' | 'yapim') çözer.
 */
export function resolveProcurementKind(
  source:
    | string
    | {
        tur?: string | null;
        alimTuru?: string | null;
        alim_turu?: string | null;
        ihale_tipi?: string | null;
      }
    | null
    | undefined,
): ResolvedProcurementKind {
  let raw = "";
  let ihaleTipi = "";

  if (typeof source === "string") {
    raw = source;
  } else if (source) {
    raw = String(source.alimTuru || source.alim_turu || source.tur || "");
    ihaleTipi = String(source.ihale_tipi || "");
  }

  const normalized = raw.toLocaleLowerCase("tr-TR");
  const isYapim =
    normalized.includes("yapim") ||
    normalized.includes("yapım") ||
    normalized.includes("inşaat") ||
    normalized.includes("insaat") ||
    ihaleTipi === "Hakediş";

  const isHizmet =
    !isYapim &&
    (normalized.includes("hizmet") ||
      normalized.includes("danismanlik") ||
      normalized.includes("danışmanlık"));

  const isMal = !isYapim && !isHizmet;
  const kind: ProcurementKind = isYapim ? "yapim" : isHizmet ? "hizmet" : "mal";

  return { kind, isMal, isHizmet, isYapim };
}

/**
 * Şablon kaydının belirtilen dosya aşamasına (1..5) ait olup olmadığını kontrol eder.
 */
export function matchesStageCategory(
  sablon: { kategori?: string | null; dosya_adi?: string | null },
  stageNumber: 1 | 2 | 3 | 4 | 5,
): boolean {
  const categories = STAGE_CATEGORY_MATCHES[stageNumber];
  if (sablon.kategori && categories.includes(sablon.kategori)) {
    return true;
  }
  if (
    stageNumber === 1 &&
    sablon.dosya_adi &&
    HAZIRLIK_EXTRA_TEMPLATE_FILES.has(sablon.dosya_adi)
  ) {
    return true;
  }
  return false;
}

/**
 * Şablonun Hazırlık aşamasındaki teklif/dağıtım mektubu grubunda yer alıp almadığını kontrol eder.
 */
export function isDagitimTemplate(dosyaAdi?: string | null): boolean {
  return Boolean(dosyaAdi && PREPARATION_DISTRIBUTION_TEMPLATE_FILES.includes(dosyaAdi));
}

/**
 * `DATA_TeminDosyasi.sablon_tercihleri` JSON alanından sonuç onay belgesi ek listesini çözer.
 */
export function parseResultApprovalAttachmentsFromPrefs(rawPrefs: unknown): string[] {
  if (!rawPrefs) return [...DEFAULT_RESULT_APPROVAL_ATTACHMENTS];
  try {
    const parsed =
      typeof rawPrefs === "string" ? JSON.parse(rawPrefs) : rawPrefs;
    if (
      parsed &&
      typeof parsed === "object" &&
      Array.isArray((parsed as any).sonucOnayEkler) &&
      (parsed as any).sonucOnayEkler.length > 0
    ) {
      return (parsed as any).sonucOnayEkler;
    }
  } catch {
    // Bozuk JSON durumunda standart ek listesine dön
  }
  return [...DEFAULT_RESULT_APPROVAL_ATTACHMENTS];
}

/**
 * 4734 Md. 22 Doğrudan Temin usulü dosyaları için sözleşme zorunluluğu kuralını uygular.
 * Doğrudan teminde kural olarak resmi sözleşme adımı devre dışı bırakılır (sipariş / kabul esastır).
 */
export function resolveDirectProcurementContractEligibility(
  dosyaRow: {
    ihale_usulu?: string | null;
    ihale_sekli?: string | null;
    tedarik_sekli?: string | null;
    tur?: string | null;
    sozlesme_yapilacak_mi?: number | boolean | null;
  } | null | undefined,
): { isDirectProcurement: boolean; sozlesmeYapilacakMi: 0 | 1 } {
  const usulStr = [
    dosyaRow?.ihale_usulu,
    dosyaRow?.ihale_sekli,
    dosyaRow?.tedarik_sekli,
    dosyaRow?.tur,
  ]
    .filter(Boolean)
    .join(" ")
    .toLocaleLowerCase("tr-TR");

  const explicitlyOther =
    usulStr.includes("açık ihale") ||
    usulStr.includes("acik ihale") ||
    usulStr.includes("pazarlık") ||
    usulStr.includes("pazarlik") ||
    usulStr.includes("belli istekliler");

  const isDirectProcurement = !explicitlyOther;
  const sozlesmeYapilacakMi: 0 | 1 = isDirectProcurement
    ? 0
    : dosyaRow?.sozlesme_yapilacak_mi
      ? 1
      : 0;

  return { isDirectProcurement, sozlesmeYapilacakMi };
}

/**
 * Gün sayısını baz alarak ISO YYYY-MM-DD teslim tarihini hesaplar.
 */
export function computeDeliveryDateFromDays(
  gun: number,
  baseDate: Date = new Date(),
): string {
  const target = new Date(baseDate.getTime());
  target.setDate(target.getDate() + gun);
  return target.toISOString().split("T")[0]!;
}

/**
 * Dosya satırından teslim süresi (gün) ve teslim tarihini (YYYY-MM-DD) tutarlı biçimde türetir.
 */
export function resolveDeliveryScheduleFromDossier(
  dosyaRow: {
    teslim_gun?: number | null;
    teslim_tarihi?: string | null;
  } | null | undefined,
  now: Date = new Date(),
): { teslimGunu: number; teslimTarihi: string } {
  let teslimGunu =
    dosyaRow?.teslim_gun !== undefined && dosyaRow?.teslim_gun !== null
      ? Number(dosyaRow.teslim_gun)
      : 10;

  let teslimTarihi = "";

  if (dosyaRow?.teslim_tarihi) {
    const parsedDate = new Date(dosyaRow.teslim_tarihi);
    if (!Number.isNaN(parsedDate.getTime())) {
      teslimTarihi = parsedDate.toISOString().split("T")[0]!;
      if (dosyaRow.teslim_gun === undefined || dosyaRow.teslim_gun === null) {
        const diffDays = Math.ceil(
          (parsedDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24),
        );
        if (diffDays > 0) teslimGunu = diffDays;
      }
    }
  }

  return { teslimGunu, teslimTarihi };
}

/**
 * Komisyon listesinden Muayene & Kabul heyeti üyelerini ve başkanını ayıklar.
 */
export function extractInspectionCommissionSummary<
  T extends { ad_soyad: string; gorev?: string | null; komisyon_turu?: string | null },
>(
  members: readonly T[],
  isMuayeneMember?: (member: T) => boolean,
): { uyeler: T[]; baskan: string } {
  const predicate =
    isMuayeneMember ||
    ((m: T) => {
      const tur = String(m.komisyon_turu || "").toLocaleLowerCase("tr-TR");
      return tur.includes("muayene") || tur.includes("kabul");
    });

  const uyeler = members.filter(predicate);
  if (uyeler.length === 0) {
    return { uyeler: [], baskan: "" };
  }

  const baskanMember = uyeler.find((k) => {
    const gorev = String(k.gorev || "").toLocaleLowerCase("tr-TR");
    return gorev.includes("başkan") || gorev.includes("baskan");
  });

  return {
    uyeler,
    baskan: baskanMember ? baskanMember.ad_soyad : uyeler[0]?.ad_soyad || "",
  };
}
