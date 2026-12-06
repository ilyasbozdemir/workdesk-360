import { describe, expect, it } from "vitest";
import { extractRawItems, normalizeProcurementItems } from "../itemNormalizer";

describe("Faz 2 — Merkezi ItemNormalizer", () => {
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

  it("KDV yüzde öneki ve boş fallback seçeneklerini belgelere göre korur", () => {
    const luzum = normalizeProcurementItems(
      { items: [{ malzemeAdi: "Kalem" }] },
      { kdvPrefixPercent: true, kdvFallback: "%20" },
    );
    expect(luzum[0].kdvOrani).toBe("%20");

    const teslim = normalizeProcurementItems(
      { items: [{ malzemeAdi: "Kalem" }] },
      { kdvPrefixPercent: true, kdvFallback: "-" },
    );
    expect(teslim[0].kdvOrani).toBe("-");
  });
});
