import { describe, expect, it } from "vitest";
import JSZip from "jszip";
import {
  CsvExporter,
  ICalendarExporter,
  JsonExporter,
  OdsExporter,
  OdtExporter,
  VCardExporter,
} from "../../index";

describe("Unified Export Format Modülleri", () => {
  it("VCardExporter 3.0 ve 4.0 formatlarında Türkçe karakter, çoklu telefon/e-posta ve doğrulama üretir", async () => {
    const exporter = new VCardExporter();

    const v4 = await exporter.export(
      [
        {
          kind: "person",
          formattedName: "Dr. Ayşe Çeliköğretmen",
          organization: "Satın Alma Dairesi",
          title: "Gerçekleştirme Görevlisi",
          phones: [
            { number: "+90 312 111 22 33", types: ["WORK"], preferred: true },
            { number: "+90 532 000 11 22", types: ["CELL"] },
          ],
          emails: [
            { address: "ayse.celik@kurum.gov.tr", types: ["WORK"], preferred: true },
          ],
          addresses: [
            {
              street: "Atatürk Bulvarı No:10",
              city: "Ankara",
              country: "Türkiye",
              types: ["WORK"],
            },
          ],
        },
        {
          kind: "company",
          formattedName: "Özdemir Bilişim A.Ş.",
          phones: [{ number: "0212 555 44 33", types: ["WORK"] }],
        },
      ],
      { version: "4.0" },
    );

    expect(v4.success).toBe(true);
    if (v4.success) {
      const text = String(v4.data.content);
      expect(text).toContain("VERSION:4.0\r\n");
      expect(text).toContain("KIND:individual\r\n");
      expect(text).toContain("KIND:org\r\n");
      expect(text).toContain("FN:Dr. Ayşe Çeliköğretmen");
      expect(text).toContain("TEL;TYPE=work;VALUE=uri;PREF=1:tel:+903121112233");
      expect(v4.data.recordCount).toBe(2);
    }

    const v3 = await exporter.export(
      {
        kind: "institution",
        formattedName: "T.C. Örnek Üniversitesi",
      },
      { version: "3.0" },
    );
    expect(v3.success).toBe(true);
    if (v3.success) {
      expect(String(v3.data.content)).toContain("VERSION:3.0\r\n");
    }

    const invalid = await exporter.export({
      formattedName: "Test",
      emails: [{ address: "gecersiz-eposta" }],
    });
    expect(invalid.success).toBe(false);
  });

  it("ICalendarExporter RFC 5545, RRULE, EXDATE, SEQUENCE ve Türkçe katlama destekler", async () => {
    const exporter = new ICalendarExporter();
    const res = await exporter.export(
      [
        {
          uid: "temin360-dosya-101-meeting@temin360.local",
          summary: "İhale Komisyonu Değerlendirme Toplantısı — Çok Uzun Başlık " + "ĞÜŞİÖÇ ".repeat(8),
          dtStart: "2026-04-01T09:00:00Z",
          dtEnd: "2026-04-01T10:30:00Z",
          location: "Toplantı Salonu 1",
          status: "CONFIRMED",
          sequence: 2,
          rrule: "FREQ=WEEKLY;COUNT=4",
          exdates: ["2026-04-08T09:00:00Z"],
          categories: ["TEMİN 360", "Komisyon"],
        },
      ],
      {
        calName: "Kurum Takvimi",
        timezone: "Europe/Istanbul",
        dtStamp: new Date("2026-03-20T12:00:00Z"),
      },
    );

    expect(res.success).toBe(true);
    if (res.success) {
      const ics = String(res.data.content);
      expect(ics).toContain("BEGIN:VCALENDAR\r\n");
      expect(ics).toContain("X-WR-TIMEZONE:Europe/Istanbul\r\n");
      expect(ics).toContain("SEQUENCE:2\r\n");
      expect(ics).toContain("RRULE:FREQ=WEEKLY;COUNT=4\r\n");
      expect(ics).toContain("EXDATE:20260408T090000Z\r\n");
      const encoder = new TextEncoder();
      for (const line of ics.split("\r\n")) {
        expect(encoder.encode(line).length).toBeLessThanOrEqual(75);
      }
    }
  });

  it("CsvExporter UTF-8 BOM, kolon sırası ve formül enjeksiyonu koruması sağlar", async () => {
    const exporter = new CsvExporter();
    const res = await exporter.export(
      {
        columns: [
          { key: "ad", header: "Ad" },
          { key: "tutar", header: "Tutar" },
          { key: "not", header: "Not" },
        ],
        rows: [
          { ad: "Kalem; A4", tutar: 1250.5, not: "=CMD('calc')" },
          { ad: "Silgi", tutar: 10, not: "+1+1" },
        ],
      },
      {
        delimiter: ";",
        includeBom: true,
        selectedColumnKeys: ["not", "ad"],
      },
    );

    expect(res.success).toBe(true);
    if (res.success) {
      const csv = String(res.data.content);
      expect(csv.startsWith("\uFEFF")).toBe(true);
      expect(csv).toContain("Not;Ad\r\n");
      expect(csv).toContain("'=CMD('calc');\"Kalem; A4\"\r\n");
      expect(csv).toContain("'+1+1;Silgi\r\n");
    }
  });

  it("JsonExporter şema versiyonu, metadata ve hassas alan dışlaması uygular", async () => {
    const exporter = new JsonExporter();
    const res = await exporter.export(
      [{ id: 1, unvan: "A Firması", password: "gizli", vergi_no: "1234567890" }],
      {
        schemaVersion: "2.0",
        sourceModule: "firmalar",
        excludedFields: ["vergi_no"],
      },
    );

    expect(res.success).toBe(true);
    if (res.success) {
      const parsed = JSON.parse(String(res.data.content));
      expect(parsed.schemaVersion).toBe("2.0");
      expect(parsed.sourceModule).toBe("firmalar");
      expect(parsed.recordCount).toBe(1);
      expect(parsed.data[0].password).toBeUndefined();
      expect(parsed.data[0].vergi_no).toBeUndefined();
      expect(parsed.data[0].unvan).toBe("A Firması");
    }
  });

  it("OdtExporter geçerli OpenDocument Text (.odt) ZIP arşivi üretir", async () => {
    const exporter = new OdtExporter();
    const res = await exporter.export({
      title: "Doğrudan Temin Özet Raporu",
      subtitle: "2026 Mali Yılı",
      author: "TEMİN 360",
      sections: [
        {
          heading: "Genel Bilgi",
          paragraphs: ["Türkçe karakter testi: ğüşiöç ĞÜŞİÖÇ"],
          table: {
            headers: ["Kalem", "Miktar"],
            rows: [["Fotokopi Kağıdı", 50]],
          },
        },
      ],
    });

    expect(res.success).toBe(true);
    if (res.success) {
      expect(res.data.mimeType).toBe("application/vnd.oasis.opendocument.text");
      expect(res.data.content).toBeInstanceOf(Uint8Array);
      const zip = await JSZip.loadAsync(res.data.content as Uint8Array);
      const mime = await zip.file("mimetype")?.async("string");
      const contentXml = await zip.file("content.xml")?.async("string");
      const manifestXml = await zip.file("META-INF/manifest.xml")?.async("string");
      expect(mime).toBe("application/vnd.oasis.opendocument.text");
      expect(contentXml).toContain("Türkçe karakter testi: ğüşiöç ĞÜŞİÖÇ");
      expect(contentXml).toContain("Fotokopi Kağıdı");
      expect(manifestXml).toContain("content.xml");
    }
  });

  it("OdsExporter geçerli OpenDocument Spreadsheet (.ods) ZIP arşivi üretir", async () => {
    const exporter = new OdsExporter();
    const res = await exporter.export({
      name: "İhtiyaç Listesi",
      columns: [
        { key: "ad", header: "Malzeme Adı" },
        { key: "miktar", header: "Miktar", type: "number" },
      ],
      rows: [
        { ad: "Toner Siyah", miktar: 12 },
        { ad: "Klasör", miktar: 40 },
      ],
    });

    expect(res.success).toBe(true);
    if (res.success) {
      expect(res.data.mimeType).toBe(
        "application/vnd.oasis.opendocument.spreadsheet",
      );
      const zip = await JSZip.loadAsync(res.data.content as Uint8Array);
      const mime = await zip.file("mimetype")?.async("string");
      const contentXml = await zip.file("content.xml")?.async("string");
      expect(mime).toBe("application/vnd.oasis.opendocument.spreadsheet");
      expect(contentXml).toContain('office:value-type="float" office:value="12"');
      expect(contentXml).toContain("Toner Siyah");
    }
  });
});
