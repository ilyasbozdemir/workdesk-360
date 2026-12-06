import { describe, expect, it } from "vitest";
import { extractRawItems, normalizeProcurementItems } from "../itemNormalizer";

describe("Faz 2 & Uyumluluk — Merkezi ItemNormalizer", () => {
  it("farklı kalem dizi kaynaklarını (ihtiyacKalemleri, kalemler, malzemeler, items) çözer", () => {
    expect(extractRawItems({ kalemler: [{ ad: "A" }] })).toHaveLength(1);
    expect(extractRawItems({ malzemeler: [{ ad: "B" }] })).toHaveLength(1);
    expect(extractRawItems({ items: [{ ad: "C" }] })).toHaveLength(1);
    expect(extractRawItems({})).toEqual([]);
  });

  it("kalem kod/ad/teknik tarif/birim alias'larını ve Türkçe miktarı normalize eder", () => {
    const result = normalizeProcurementItems({
      malzemeler: [
        {
          tasinir_kodu: "150.01",
          kalem_adi: "A4 Kağıt",
          tanim: "80 gr",
          birim: "Kutu",
          miktar: 1250.5,
          kdvOrani: "%10",
        },
      ],
    });

    expect(result[0].kodu).toBe("150.01");
    expect(result[0].malzemeAdi).toBe("A4 Kağıt");
    expect(result[0].ozelligi).toBe("80 gr");
    expect(result[0].birimi).toBe("Kutu");
    expect(result[0].miktar).toBe("1.250,5");
    expect(result[0].miktarRaw).toBe(1250.5);
    expect(result[0].kdvOrani).toBe("10");
  });

  it("miktar ayrıştırmada Türkçe binlik/ondalık, sıfır, boş, null, undefined ve geçersiz değerleri doğru işler", () => {
    const items = normalizeProcurementItems(
      {
        ihtiyacKalemleri: [
          { malzemeAdi: "A", miktar: 1250.5 },
          { malzemeAdi: "B", miktar: "1250.50" },
          { malzemeAdi: "C", miktar: "1.250,5" },
          { malzemeAdi: "D", miktar: "1.250,50" },
          { malzemeAdi: "E", miktar: "0" },
          { malzemeAdi: "F", miktar: 0 },
          { malzemeAdi: "G", miktar: "" },
          { malzemeAdi: "H", miktar: null },
          { malzemeAdi: "I", miktar: undefined },
          { malzemeAdi: "J", miktar: "geçersiz" },
        ],
      },
      { defaultMiktar: 1 },
    );

    expect(items[0].miktarRaw).toBe(1250.5);
    expect(items[1].miktarRaw).toBe(1250.5);
    expect(items[2].miktarRaw).toBe(1250.5);
    expect(items[3].miktarRaw).toBe(1250.5);
    expect(items[4].miktarRaw).toBe(0);
    expect(items[4].miktar).toBe("0");
    expect(items[5].miktarRaw).toBe(0);
    expect(items[5].miktar).toBe("0");
    expect(items[6].miktarRaw).toBe(1);
    expect(items[6].miktar).toBe("1");
    expect(items[7].miktarRaw).toBe(1);
    expect(items[8].miktarRaw).toBe(1);
    expect(items[9].miktarRaw).toBe(1);
    expect(items[9].miktar).toBe("1");
  });

  it("KDV alias önceliğini (kdvOrani -> kdv_orani -> kdv) ve 0 değerini korur", () => {
    const res = normalizeProcurementItems(
      {
        items: [
          { malzemeAdi: "A", kdvOrani: 0 },
          { malzemeAdi: "B", kdv_orani: 10 },
          { malzemeAdi: "C", kdv: 8 },
          { malzemeAdi: "D" },
        ],
      },
      { kdvPrefixPercent: true, kdvFallback: "%20" },
    );
    expect(res[0].kdvOrani).toBe("%0");
    expect(res[1].kdvOrani).toBe("%10");
    expect(res[2].kdvOrani).toBe("%8");
    expect(res[3].kdvOrani).toBe("%20");
  });

  it("ozelligiPriority ve keepRawMiktar seçeneklerini şablon sözleşmesine göre korur", () => {
    const sample = {
      items: [
        {
          malzemeAdi: "Kalem",
          ozelligi: "Özellik Metni",
          teknikTarifi: "Teknik Tarif Metni",
          miktar: 0,
        },
      ],
    };

    const ihtiyacStyle = normalizeProcurementItems(sample, {
      ozelligiPriority: "teknikFirst",
    });
    expect(ihtiyacStyle[0].ozelligi).toBe("Teknik Tarif Metni");

    const luzumStyle = normalizeProcurementItems(sample, {
      ozelligiPriority: "ozelligiFirst",
      keepRawMiktar: true,
    });
    expect(luzumStyle[0].ozelligi).toBe("Özellik Metni");
    expect(luzumStyle[0].miktar).toBe(0);
    expect(luzumStyle[0].miktarRaw).toBe(0);
  });
});
