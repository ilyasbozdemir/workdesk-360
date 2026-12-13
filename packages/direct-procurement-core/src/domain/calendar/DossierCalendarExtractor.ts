import type {
  CalendarFilterOptions,
  DossierCalendarEvent,
  DossierCalendarSource,
  IcsEventStatus,
} from "./IcsEventTypes";

const DATE_ONLY_REGEX = /^\d{4}-\d{2}-\d{2}$/;

function parseDateSafe(raw?: string | null): Date | null {
  if (!raw) return null;
  const trimmed = String(raw).trim();
  if (!trimmed) return null;
  if (DATE_ONLY_REGEX.test(trimmed)) {
    const [y, m, d] = trimmed.split("-").map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d, 0, 0, 0));
    return Number.isNaN(dt.getTime()) ? null : dt;
  }
  // SQLite CURRENT_TIMESTAMP format: "YYYY-MM-DD HH:MM:SS" (UTC)
  const normalized = /^\d{4}-\d{2}-\d{2}\s\d{2}:\d{2}:\d{2}/.test(trimmed)
    ? trimmed.replace(" ", "T") + (trimmed.endsWith("Z") ? "" : "Z")
    : trimmed;
  const dt = new Date(normalized);
  return Number.isNaN(dt.getTime()) ? null : dt;
}

function isDateOnlyString(raw?: string | null): boolean {
  return Boolean(raw && DATE_ONLY_REGEX.test(String(raw).trim()));
}

function toIsoDateOnly(dt: Date): string {
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const d = String(dt.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function addDaysDateOnly(dateOnly: string, days: number): string {
  const dt = parseDateSafe(dateOnly);
  if (!dt) return dateOnly;
  dt.setUTCDate(dt.getUTCDate() + days);
  return toIsoDateOnly(dt);
}

function addHoursIso(dt: Date, hours: number): string {
  const copy = new Date(dt.getTime() + hours * 3600_000);
  return copy.toISOString();
}

function normalizeProcurementType(raw?: string | null): string {
  const low = String(raw ?? "").toLocaleLowerCase("tr-TR").trim();
  if (low.includes("yapim") || low.includes("yapım")) return "Yapım İşi";
  if (low.includes("danisman") || low.includes("danışman")) return "Danışmanlık";
  if (low.includes("hizmet")) return "Hizmet Alımı";
  return "Mal Alımı";
}

function normalizeToken(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/\.html$/i, "")
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function isDossierCancelled(source: DossierCalendarSource): boolean {
  const status = String(source.status ?? "").toLowerCase().trim();
  return status === "iptal" || status === "cancelled" || Boolean(source.isDeleted);
}

function isDossierCompleted(source: DossierCalendarSource): boolean {
  const status = String(source.status ?? "").toLowerCase().trim();
  return status === "tamamlandi" || status === "completed";
}

function buildRangeStrings(
  rawDate: string,
): { dtStart: string; dtEnd: string; allDay: boolean; comparableDate: Date } | null {
  const dt = parseDateSafe(rawDate);
  if (!dt) return null;
  const allDay = isDateOnlyString(rawDate);
  if (allDay) {
    const startStr = rawDate.trim();
    return {
      dtStart: startStr,
      dtEnd: addDaysDateOnly(startStr, 1),
      allDay: true,
      comparableDate: dt,
    };
  }
  return {
    dtStart: dt.toISOString(),
    dtEnd: addHoursIso(dt, 1),
    allDay: false,
    comparableDate: dt,
  };
}

function isFutureDate(comparable: Date, allDay: boolean, now: Date): boolean {
  if (allDay) {
    const todayUtc = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 0, 0, 0),
    );
    return comparable.getTime() > todayUtc.getTime();
  }
  return comparable.getTime() > now.getTime();
}

function resolveLastModified(source: DossierCalendarSource, fallback: string): string {
  const upd = parseDateSafe(source.updatedAt);
  if (upd) return upd.toISOString();
  const fb = parseDateSafe(fallback);
  return fb ? fb.toISOString() : new Date(0).toISOString();
}

function makeEvent(
  source: DossierCalendarSource,
  params: {
    eventType: string;
    uidSuffix?: string;
    rawDate?: string | null;
    summary: string;
    description: string;
    importance: "milestone" | "document";
    forceKind?: "realized" | "planned";
    forceStatus?: IcsEventStatus;
    extraCategories?: string[];
    lastModifiedRaw?: string | null;
  },
  now: Date,
): DossierCalendarEvent | null {
  if (!params.rawDate) return null;
  const range = buildRangeStrings(params.rawDate);
  if (!range) return null;

  const cancelled = isDossierCancelled(source);
  const dosyaNo = source.teminNo?.trim() || `#${source.id}`;
  const turLabel = normalizeProcurementType(source.tur);
  const location = source.birimAdi?.trim() || "İdare Merkezi";

  const inferredKind =
    params.forceKind ??
    (isFutureDate(range.comparableDate, range.allDay, now) ? "planned" : "realized");

  const status: IcsEventStatus =
    params.forceStatus ??
    (cancelled
      ? "CANCELLED"
      : inferredKind === "planned"
      ? "TENTATIVE"
      : "CONFIRMED");

  const uidKey = params.uidSuffix
    ? `${params.eventType}-${params.uidSuffix}`
    : params.eventType;

  return {
    uid: `temin360-dosya-${source.id}-${uidKey}@temin360.local`,
    dosyaId: source.id,
    dosyaNo,
    dosyaKonu: source.konu,
    eventType: params.eventType,
    kind: inferredKind,
    importance: params.importance,
    summary: `[${dosyaNo}] ${params.summary} — ${source.konu}`,
    description: `${params.description} | Dosya: ${dosyaNo} | Alım Türü: ${turLabel}`,
    location,
    categories: [
      "TEMİN 360",
      "Doğrudan Temin",
      turLabel,
      inferredKind === "planned" ? "Planlanan" : "Gerçekleşen",
      ...(params.extraCategories || []),
    ],
    dtStart: range.dtStart,
    dtEnd: range.dtEnd,
    allDay: range.allDay,
    status,
    lastModified: resolveLastModified(
      source,
      params.lastModifiedRaw || params.rawDate,
    ),
    url: `temin360://dosya/${source.id}`,
  };
}

/**
 * Bir doğrudan temin dosyasının yalnızca sistemde gerçekten tanımlı tarihlerinden
 * takvim etkinlikleri üretir (uydurma/tahmini tarih üretmez, hassas kişisel/teklif verisi içermez).
 */
export function extractDossierCalendarEvents(
  source: DossierCalendarSource,
  now: Date = new Date(),
): DossierCalendarEvent[] {
  const events: DossierCalendarEvent[] = [];
  const cancelled = isDossierCancelled(source);
  const completed = isDossierCompleted(source);

  const pushIfValid = (ev: DossierCalendarEvent | null): void => {
    if (ev) events.push(ev);
  };

  // 1. Dosya oluşturuldu
  pushIfValid(
    makeEvent(
      source,
      {
        eventType: "dossier-created",
        rawDate: source.dosyaAcilisTarihi || source.createdAt,
        summary: "Dosya oluşturuldu",
        description: "Doğrudan temin dosyası oluşturuldu.",
        importance: "milestone",
        forceKind: "realized",
      },
      now,
    ),
  );

  // 2. İhtiyaç hazırlandı (ilk kalem zaman damgası varsa)
  if ((source.kalemCount ?? 0) > 0 && source.firstKalemAt) {
    pushIfValid(
      makeEvent(
        source,
        {
          eventType: "needs-prepared",
          rawDate: source.firstKalemAt,
          summary: "İhtiyaç hazırlandı",
          description: `İhtiyaç kalemleri tanımlandı (${source.kalemCount} kalem).`,
          importance: "milestone",
          forceKind: "realized",
        },
        now,
      ),
    );
  }

  // 3. Teklif / Piyasa Araştırması Son Teklif Tarihi (gerçekleşmiş veya planlanmış)
  if (source.sonTeklifVermeTarihi) {
    const parsed = parseDateSafe(source.sonTeklifVermeTarihi);
    const future = parsed
      ? isFutureDate(parsed, isDateOnlyString(source.sonTeklifVermeTarihi), now)
      : false;
    const kind = completed || !future ? "realized" : "planned";
    pushIfValid(
      makeEvent(
        source,
        {
          eventType: "bidding-deadline",
          rawDate: source.sonTeklifVermeTarihi,
          summary:
            kind === "planned"
              ? "Son teklif verme tarihi (Planlı)"
              : "Teklif süreci tamamlandı",
          description:
            kind === "planned"
              ? "İstekli firmalardan son teklif alma tarihi."
              : "Teklif toplama ve piyasa değerlendirme süreci tamamlandı.",
          importance: "milestone",
          forceKind: kind,
        },
        now,
      ),
    );
  } else if ((source.bidCount ?? 0) > 0 && source.lastBidAt) {
    pushIfValid(
      makeEvent(
        source,
        {
          eventType: "bidding-completed",
          rawDate: source.lastBidAt,
          summary: "Teklif süreci",
          description: "Teklif işlemleri sisteme işlendi.",
          importance: "milestone",
          forceKind: "realized",
        },
        now,
      ),
    );
  }

  // 4. Piyasa Fiyat Araştırması / Yaklaşık Maliyet
  if (source.piyasaFiyatOnayTarihi) {
    pushIfValid(
      makeEvent(
        source,
        {
          eventType: "market-research",
          rawDate: source.piyasaFiyatOnayTarihi,
          summary: "Piyasa araştırması",
          description: "Piyasa fiyat araştırması gerçekleştirildi.",
          importance: "milestone",
          forceKind: "realized",
        },
        now,
      ),
    );
  }

  // 5. Onay / Yüklenici belirlendi
  if (source.onayTarihi || source.teminTarihi) {
    const rawApproval = source.onayTarihi || source.teminTarihi;
    pushIfValid(
      makeEvent(
        source,
        {
          eventType: "approval-or-award",
          rawDate: rawApproval,
          summary: source.kazananSelected
            ? "Yüklenici belirlendi ve onaylandı"
            : "Alım onayı / temin tarihi",
          description: source.kazananSelected
            ? "Yüklenici seçimi ve harcama onayı gerçekleştirildi."
            : "Doğrudan temin onay / temin tarihi kaydedildi.",
          importance: "milestone",
        },
        now,
      ),
    );
  }

  // 6. Teslim Tarihi (mal/hizmet teslimi planlı veya gerçekleşmiş)
  if (source.teslimTarihi) {
    const parsed = parseDateSafe(source.teslimTarihi);
    const future = parsed
      ? isFutureDate(parsed, isDateOnlyString(source.teslimTarihi), now)
      : false;
    const kind = completed || !future ? "realized" : "planned";
    pushIfValid(
      makeEvent(
        source,
        {
          eventType: "delivery-date",
          rawDate: source.teslimTarihi,
          summary:
            kind === "planned"
              ? "Planlanan teslim tarihi"
              : "Teslimat gerçekleşti",
          description:
            kind === "planned"
              ? "Yüklenici tarafından planlanan mal/hizmet teslim tarihi."
              : "Mal/hizmet teslim tarihi kaydedildi.",
          importance: "milestone",
          forceKind: kind,
        },
        now,
      ),
    );
  }

  // 7. Snapshot / Belge oluşturuldu kayıtları (mükerrerliği önlemek için şablon kodu başına tek UID)
  const seenSnapshots = new Set<string>();
  for (const snap of source.snapshots || []) {
    const normCode = normalizeToken(snap.sablonKodu || "");
    if (!normCode || seenSnapshots.has(normCode)) continue;
    const snapDate = snap.createdAt || snap.updatedAt;
    if (!snapDate) continue;
    seenSnapshots.add(normCode);

    const docLabel = snap.title?.trim() || snap.sablonKodu;
    const isApproxCost = normCode.includes("yaklasik-maliyet");

    pushIfValid(
      makeEvent(
        source,
        {
          eventType: isApproxCost ? "approx-cost" : "document-generated",
          uidSuffix: isApproxCost ? undefined : normCode,
          rawDate: snapDate,
          lastModifiedRaw: snap.updatedAt || snap.createdAt,
          summary: isApproxCost
            ? "Yaklaşık maliyet"
            : `Belge oluşturuldu: ${docLabel}`,
          description: isApproxCost
            ? "Yaklaşık maliyet hesap cetveli oluşturuldu."
            : `${docLabel} belgesi üretildi.`,
          importance: isApproxCost ? "milestone" : "document",
          forceKind: "realized",
          extraCategories: ["Resmî Belge"],
        },
        now,
      ),
    );
  }

  // 8. Dosya kapatıldı / İptal edildi
  if (completed) {
    pushIfValid(
      makeEvent(
        source,
        {
          eventType: "dossier-closed",
          rawDate: source.updatedAt || source.teminTarihi || source.teslimTarihi,
          summary: "Dosya kapatıldı",
          description: "Doğrudan temin dosyası tamamlanarak kapatıldı.",
          importance: "milestone",
          forceKind: "realized",
          forceStatus: "CONFIRMED",
        },
        now,
      ),
    );
  } else if (cancelled) {
    pushIfValid(
      makeEvent(
        source,
        {
          eventType: "dossier-cancelled",
          rawDate: source.updatedAt || source.createdAt || source.dosyaAcilisTarihi,
          summary: "Dosya iptal edildi",
          description: "Doğrudan temin dosyası iptal edildi.",
          importance: "milestone",
          forceKind: "realized",
          forceStatus: "CANCELLED",
        },
        now,
      ),
    );
  }

  return events;
}

export function filterCalendarEvents(
  events: DossierCalendarEvent[],
  options: CalendarFilterOptions = {},
): DossierCalendarEvent[] {
  const {
    dateFrom,
    dateTo,
    importantOnly = false,
    includeRealized = true,
    includePlanned = true,
  } = options;

  const fromDt = parseDateSafe(dateFrom);
  const toDt = parseDateSafe(dateTo);
  if (toDt && isDateOnlyString(dateTo)) {
    toDt.setUTCHours(23, 59, 59, 999);
  }

  return events.filter((ev) => {
    if (importantOnly && ev.importance !== "milestone") return false;
    if (!includeRealized && ev.kind === "realized") return false;
    if (!includePlanned && ev.kind === "planned") return false;

    const evDt = parseDateSafe(ev.dtStart);
    if (!evDt) return false;
    if (fromDt && evDt.getTime() < fromDt.getTime()) return false;
    if (toDt && evDt.getTime() > toDt.getTime()) return false;
    return true;
  });
}
