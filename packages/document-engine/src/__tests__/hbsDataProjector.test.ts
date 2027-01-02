import { describe, expect, it } from "vitest";
import {
  DocumentEngine,
  projectHbsTemplateData,
  reconcileDataWithHeader,
  TemplateRegistry,
  type HbsTemplateFieldDefinition,
} from "../index";

const IHTIYAC_LISTESI_FIELDS: HbsTemplateFieldDefinition[] = [
  { key: "antetSatirlari", type: "array", required: true },
  { key: "evrakSayisi", type: "string", required: false },
  { key: "tarih", type: "date", required: true },
  {
    key: "dosyaKonusu",
    type: "string",
    required: true,
    defaultValue: "İhtiyaç Listesi",
  },
  { key: "sunulacakMakamAdi", type: "string", required: true },
  { key: "ihtiyacYeri", type: "string", required: true },
  { key: "alimTuru", type: "string", required: true, defaultValue: "mal" },
  { key: "maddeNo", type: "string", required: true, defaultValue: "22/d" },
  { key: "ihtiyacKalemleri", type: "array", required: true },
  { key: "hazirlayanPersonelAdi", type: "string", required: false },
  { key: "hazirlayanPersonelUnvan", type: "string", required: false },
  {
    key: "olurYazisi",
    type: "boolean",
    required: false,
    defaultValue: true,
  },
  { key: "onaylayanPersonelAdi", type: "string", required: false },
  { key: "onaylayanPersonelUnvan", type: "string", required: false },
  { key: "kurumIci", type: "boolean", required: false, defaultValue: true },
];

describe("hbsDataProjector", () => {
  it("yalnızca manifest alanlarını geçirir; komisyon, kopya diziler ve logolar sızmaz", () => {
    const result = projectHbsTemplateData({
      fields: IHTIYAC_LISTESI_FIELDS,
      data: {
        tarih: "2025-10-21",
        dosyaKonusu: "Lisans Sözleşmesi",
        ihtiyacYeri: "Belediyemizin",
        alimTuru: "mal",
        maddeNo: "22/d*",
        ihtiyacKalemleri: [{ id: 795, kalem_adi: "Yazılım Lisansı", miktar: 1 }],
        kalemler: [{ id: 795 }],
        items: [{ id: 795 }],
        solLogo: "data:image/png;base64,AAA",
        sagLogo: "data:image/png;base64,AAA",
        fiyatKomisyonu: [{ personelId: 16 }],
        muayeneKomisyonu: [{ personelId: 16 }],
        dagitimListesi: [{ personelId: 16 }],
        snapshot: { locked: false },
        schemaVersion: 2,
      },
      headerData: {
        antetSatirlari: [
          "T.C.",
          "Güneyyurt Belediye Başkanlığı",
          "Fen İşleri Müdürlüğü",
        ],
        evrakSayisi: "Z-50672572-934.01-2026/4",
        sunulacakMakamAdi: "GÜNEYYURT BELEDİYE BAŞKANLIK MAKAMINA",
        dosyaTarihi: "2025-10-22",
      },
    });

    expect(result.projectedData.tarih).toBe("21.10.2025");
    expect(result.projectedData.sunulacakMakamAdi).toBe(
      "GÜNEYYURT BELEDİYE BAŞKANLIK MAKAMINA",
    );
    expect(result.projectedData.kalemler).toBeUndefined();
    expect(result.projectedData.items).toBeUndefined();
    expect(result.projectedData.solLogo).toBeUndefined();
    expect(result.projectedData.sagLogo).toBeUndefined();
    expect(result.projectedData.fiyatKomisyonu).toBeUndefined();
    expect(result.projectedData.muayeneKomisyonu).toBeUndefined();
    expect(result.projectedData.dagitimListesi).toBeUndefined();
    expect(result.projectedData.snapshot).toBeUndefined();
    expect(result.projectedData.schemaVersion).toBeUndefined();
    expect(result.missingRequired).toEqual([]);
  });

  it("eksik required ve optional alanları doğru raporlar", () => {
    const result = projectHbsTemplateData({
      fields: IHTIYAC_LISTESI_FIELDS,
      data: {
        dosyaKonusu: "Lisans Sözleşmesi",
      },
      headerData: {
        antetSatirlari: ["T.C.", "Örnek İdare"],
      },
    });

    expect(result.missingRequired).toEqual([
      "tarih",
      "sunulacakMakamAdi",
      "ihtiyacYeri",
      "ihtiyacKalemleri",
    ]);
    expect(result.missingOptional).toEqual([
      "evrakSayisi",
      "hazirlayanPersonelAdi",
      "hazirlayanPersonelUnvan",
      "onaylayanPersonelAdi",
      "onaylayanPersonelUnvan",
    ]);
    expect(result.projectedData.alimTuru).toBe("mal");
    expect(result.projectedData.maddeNo).toBe("22/d");
  });

  it("reconcileDataWithHeader boş alanları tamamlar ve dosyaTarihi biçimini TR olarak eşitler", () => {
    const reconciled = reconcileDataWithHeader<Record<string, unknown>>(
      {
        birimId: null,
        butceYili: null,
        birimAdi: "",
        dosyaTarihi: "22.10.2025",
        hazirlayanPersonelAdi: "Mehmet MUTLU",
        hazirlayanPersonelUnvan: "Bld. Personeli",
      },
      {
        birimId: 1,
        butceYili: 2025,
        birimAdi: "Fen İşleri Müdürlüğü",
        dosyaTarihi: "2025-10-22",
        sunulacakMakamAdi: "GÜNEYYURT BELEDİYE BAŞKANLIK MAKAMINA",
        hazirlayanPersonelAdi: "",
      },
    );

    expect(reconciled.data.birimId).toBe(1);
    expect(reconciled.data.butceYili).toBe(2025);
    expect(reconciled.data.birimAdi).toBe("Fen İşleri Müdürlüğü");
    expect(reconciled.data.sunulacakMakamAdi).toBe(
      "GÜNEYYURT BELEDİYE BAŞKANLIK MAKAMINA",
    );
    expect(reconciled.data.dosyaTarihi).toBe("22.10.2025");
    expect(reconciled.headerData?.dosyaTarihi).toBe("22.10.2025");
    expect(reconciled.headerData?.hazirlayanPersonelAdi).toBe("Mehmet MUTLU");
  });

  it("DocumentEngine.compileHtml engine='hbs' şablonunu temiz veriyle derler", () => {
    const testKey = "hbs-compile-test";
    let capturedData: Record<string, unknown> | null = null;

    TemplateRegistry.register(
      {
        templateKey: testKey,
        name: "HbsTest",
        title: "HBS Test Belgesi",
        category: "test",
        categoryLabel: "Test",
        orientation: "portrait",
        engine: "hbs",
        hbsFields: [
          { key: "dosyaKonusu", type: "string", required: true },
          { key: "tarih", type: "date", required: true },
        ],
        hbsRenderer: (d) => {
          capturedData = d;
          return `<section><h1>${String(d.dosyaKonusu)}</h1><p>${String(d.tarih)}</p></section>`;
        },
      },
      { allowOverride: true },
    );

    try {
      const html = DocumentEngine.compileHtml({
        templateKey: testKey,
        data: {
          dosyaKonusu: "Yazılım Lisansı",
          tarih: "2025-10-21",
          dagitimListesi: [{ personelId: 16 }],
          solLogo: "data:image/png;base64,AAA",
        },
      });

      expect(html).toContain("<h1>Yazılım Lisansı</h1>");
      expect(html).toContain("<p>21.10.2025</p>");
      expect(capturedData).toEqual({
        dosyaKonusu: "Yazılım Lisansı",
        tarih: "21.10.2025",
      });
    } finally {
      TemplateRegistry.unregister(testKey);
    }
  });
});
