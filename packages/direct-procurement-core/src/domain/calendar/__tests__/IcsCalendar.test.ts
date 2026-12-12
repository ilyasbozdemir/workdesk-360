import { describe, expect, it } from "vitest";
import {
  escapeIcsText,
  extractDossierCalendarEvents,
  filterCalendarEvents,
  foldIcsLine,
  formatIcsDateOnly,
  formatIcsDateUtc,
  generateIcsCalendar,
  type DossierCalendarSource,
} from "../index";

function unfoldIcs(ics: string): string {
  return ics.replace(/\r\n /g, "");
}

function makeFullDossier(overrides: Partial<DossierCalendarSource> = {}): DossierCalendarSource {
  return {
    id: 42,
    teminNo: "2026/DT-042",
    konu: "Laboratuvar Sarf Malzemesi Alımı; Şırınga, Eldiven ve Solüsyon",
    tur: "Mal Alımı",
    status: "devam_ediyor",
    birimAdi: "Satın Alma ve İhale Şube Müdürlüğü",
    dosyaAcilisTarihi: "2026-03-01",
    sonTeklifVermeTarihi: "2026-03-20T14:00:00Z",
    onayTarihi: "2026-03-05",
    piyasaFiyatOnayTarihi: "2026-03-10",
    teminTarihi: "2026-03-15",
    teslimTarihi: "2026-03-25",
    createdAt: "2026-03-01 08:30:00",
    updatedAt: "2026-03-16 11:45:00",
    kalemCount: 5,
    firstKalemAt: "2026-03-02 09:15:00",
    firmaCount: 3,
    bidCount: 3,
    lastBidAt: "2026-03-12 16:00:00",
    kazananSelected: true,
    snapshots: [
      {
        id: 101,
        sablonKodu: "PIYASA_FIYAT_ARASTIRMA",
        title: "Piyasa Fiyat Araştırma Tutanağı",
        createdAt: "2026-03-10 10:00:00",
        updatedAt: "2026-03-10 10:30:00",
      },
    ],
    ...overrides,
  };
}

describe("TEMİN 360 iCalendar (.ics) Entegrasyonu", () => {
  it("1. Tek dosya için etkinlikleri çıkarır ve geçerli ICS üretir", () => {
    const now = new Date("2026-03-18T10:00:00Z");
    const dossier = makeFullDossier();
    const events = extractDossierCalendarEvents(dossier, now);

    expect(events.length).toBeGreaterThanOrEqual(5);
    const ics = generateIcsCalendar(events, { dtStamp: now });

    expect(ics).toContain("BEGIN:VCALENDAR\r\n");
    expect(ics).toContain("END:VCALENDAR\r\n");
    expect(ics).toContain("UID:temin360-dosya-42-dossier-created@temin360.local");
  });

  it("2. Birden fazla dosyayı tek takvimde birleştirir", () => {
    const now = new Date("2026-03-18T10:00:00Z");
    const d1 = makeFullDossier({ id: 10, teminNo: "2026/DT-010", konu: "Kırtasiye Alımı" });
    const d2 = makeFullDossier({ id: 11, teminNo: "2026/DT-011", konu: "Bilgisayar Bakım Hizmeti", tur: "Hizmet Alımı" });

    const allEvents = [
      ...extractDossierCalendarEvents(d1, now),
      ...extractDossierCalendarEvents(d2, now),
    ];

    const ics = generateIcsCalendar(allEvents, { dtStamp: now });
    expect(ics).toContain("temin360-dosya-10-dossier-created@temin360.local");
    expect(ics).toContain("temin360-dosya-11-dossier-created@temin360.local");
  });

  it("3. Tüm dosyalar dışa aktarılırken benzersiz UID korunur", () => {
    const now = new Date("2026-03-18T10:00:00Z");
    const dossiers = [1, 2, 3].map((id) =>
      makeFullDossier({ id, teminNo: `2026/DT-00${id}`, konu: `Dosya ${id}` }),
    );
    const events = dossiers.flatMap((d) => extractDossierCalendarEvents(d, now));
    const uids = events.map((e) => e.uid);
    expect(new Set(uids).size).toBe(uids.length);
  });

  it("4. Tarih aralığı, önem derecesi ve gerçekleşen/planlanan filtreleri çalışır", () => {
    const now = new Date("2026-03-18T10:00:00Z");
    const dossier = makeFullDossier();
    const events = extractDossierCalendarEvents(dossier, now);

    const onlyRange = filterCalendarEvents(events, {
      dateFrom: "2026-03-10",
      dateTo: "2026-03-16",
    });
    expect(onlyRange.length).toBeGreaterThan(0);
    for (const ev of onlyRange) {
      const day = ev.dtStart.slice(0, 10);
      expect(day >= "2026-03-10" && day <= "2026-03-16").toBe(true);
    }

    const importantOnly = filterCalendarEvents(events, { importantOnly: true });
    expect(importantOnly.every((e) => e.importance === "milestone")).toBe(true);
    expect(importantOnly.some((e) => e.importance === "document")).toBe(false);

    const plannedOnly = filterCalendarEvents(events, {
      includeRealized: false,
      includePlanned: true,
    });
    expect(plannedOnly.length).toBeGreaterThan(0);
    expect(plannedOnly.every((e) => e.kind === "planned")).toBe(true);
  });

  it("5. Türkçe karakterler, CRLF satır sonları, 75-octet katlama ve RFC 5545 escape doğrudur", () => {
    const rawText = "Öğrenci İşleri; Çeşitli Malzeme, Kırtasiye\\Klasör\nYeni Satır";
    const escaped = escapeIcsText(rawText);
    expect(escaped).toBe("Öğrenci İşleri\\; Çeşitli Malzeme\\, Kırtasiye\\\\Klasör\\nYeni Satır");

    const longLine = `SUMMARY:ĞÜŞİÖÇğüşıöç ${"Doğrudan Temin İhalesi Çok Uzun Başlık ".repeat(5)}`;
    const folded = foldIcsLine(longLine);
    expect(folded).toContain("\r\n ");

    const encoder = new TextEncoder();
    for (const part of folded.split("\r\n")) {
      expect(encoder.encode(part).length).toBeLessThanOrEqual(75);
    }

    const unfolded = unfoldIcs(folded);
    expect(unfolded).toBe(longLine);
  });

  it("6. Tek dosyadan çoklu süreç ve belge etkinlikleri üretilir", () => {
    const now = new Date("2026-03-18T10:00:00Z");
    const events = extractDossierCalendarEvents(makeFullDossier(), now);
    const types = new Set(events.map((e) => e.eventType));

    expect(types.has("dossier-created")).toBe(true);
    expect(types.has("needs-prepared")).toBe(true);
    expect(types.has("approval-or-award")).toBe(true);
    expect(types.has("market-research")).toBe(true);
    expect(types.has("bidding-deadline")).toBe(true);
    expect(types.has("delivery-date")).toBe(true);
    expect(types.has("document-generated")).toBe(true);
  });

  it("7. Eksik tarihler için asla uydurma veya tahmini tarih üretilmez", () => {
    const now = new Date("2026-03-18T10:00:00Z");
    const sparse = makeFullDossier({
      id: 99,
      dosyaAcilisTarihi: null,
      sonTeklifVermeTarihi: null,
      onayTarihi: null,
      piyasaFiyatOnayTarihi: null,
      teminTarihi: null,
      teslimTarihi: null,
      createdAt: null,
      updatedAt: null,
      firstKalemAt: null,
      lastBidAt: null,
      snapshots: [],
    });

    const events = extractDossierCalendarEvents(sparse, now);
    expect(events).toEqual([]);
  });

  it("8. İptal edilen dosya veya etkinlikler STATUS:CANCELLED olarak işaretlenir", () => {
    const now = new Date("2026-03-18T10:00:00Z");
    const cancelled = makeFullDossier({ status: "iptal" });
    const events = extractDossierCalendarEvents(cancelled, now);

    expect(events.length).toBeGreaterThan(0);
    expect(events.every((e) => e.status === "CANCELLED")).toBe(true);

    const ics = generateIcsCalendar(events, { dtStamp: now });
    expect(ics).toContain("STATUS:CANCELLED\r\n");
  });

  it("9 & 10. UID kararlıdır ve tekrar dışa aktarmada LAST-MODIFIED güncellenir", () => {
    const now = new Date("2026-03-18T10:00:00Z");
    const first = extractDossierCalendarEvents(
      makeFullDossier({ updatedAt: "2026-03-16 10:00:00" }),
      now,
    );
    const second = extractDossierCalendarEvents(
      makeFullDossier({ updatedAt: "2026-03-17 15:30:00" }),
      now,
    );

    expect(first.map((e) => e.uid)).toEqual(second.map((e) => e.uid));

    const firstStart = first.find((e) => e.eventType === "dossier-created")!;
    const secondStart = second.find((e) => e.eventType === "dossier-created")!;
    expect(firstStart.uid).toBe(secondStart.uid);
    expect(secondStart.lastModified > firstStart.lastModified).toBe(true);
  });

  it("11. Google Calendar, Outlook ve Apple Calendar RFC 5545 zorunlu alanlarını içerir", () => {
    const now = new Date("2026-03-18T10:00:00Z");
    const events = extractDossierCalendarEvents(makeFullDossier(), now);
    const ics = generateIcsCalendar(events, { dtStamp: now });
    const unfolded = unfoldIcs(ics);

    expect(unfolded).toContain("BEGIN:VCALENDAR");
    expect(unfolded).toContain("VERSION:2.0");
    expect(unfolded).toContain("PRODID:-//WorkDesk 360//Temin 360//TR");
    expect(unfolded).toContain("CALSCALE:GREGORIAN");
    expect(unfolded).toContain("METHOD:PUBLISH");
    expect(unfolded).toContain("X-WR-CALNAME:");
    expect(unfolded).toContain("BEGIN:VEVENT");
    expect(unfolded).toContain("UID:");
    expect(unfolded).toContain("DTSTAMP:");
    expect(unfolded).toContain("LAST-MODIFIED:");
    expect(unfolded).toContain("DTSTART");
    expect(unfolded).toContain("DTEND");
    expect(unfolded).toContain("SUMMARY:");
    expect(unfolded).toContain("DESCRIPTION:");
    expect(unfolded).toContain("LOCATION:");
    expect(unfolded).toContain("STATUS:");
    expect(unfolded).toContain("CATEGORIES:");
    expect(unfolded).toContain("URL:temin360://dosya/42");
    expect(unfolded).toContain("END:VEVENT");
    expect(unfolded).toContain("END:VCALENDAR");
    // Privacy check: hassas vergi no / teklif tutarı olmamalı
    expect(unfolded).not.toContain("vergi_no");
    expect(unfolded).not.toContain("birim_fiyat");
  });

  it("12. Geçmiş (realized -> CONFIRMED) ve gelecek (planned -> TENTATIVE) etkinlikler ayrılır", () => {
    const now = new Date("2026-03-18T10:00:00Z");
    const events = extractDossierCalendarEvents(makeFullDossier(), now);

    const created = events.find((e) => e.eventType === "dossier-created")!;
    expect(created.kind).toBe("realized");
    expect(created.status).toBe("CONFIRMED");

    const deadline = events.find((e) => e.eventType === "bidding-deadline")!;
    expect(deadline.kind).toBe("planned");
    expect(deadline.status).toBe("TENTATIVE");

    const delivery = events.find((e) => e.eventType === "delivery-date")!;
    expect(delivery.kind).toBe("planned");
    expect(delivery.status).toBe("TENTATIVE");
  });

  it("Tarih formatlayıcıları UTC ve tam gün formatlarını doğru üretir", () => {
    expect(formatIcsDateUtc("2026-03-18T14:05:09Z")).toBe("20260318T140509Z");
    expect(formatIcsDateOnly("2026-03-18")).toBe("20260318");
  });
});
