import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { calculateQuoteMatrix, parseQuoteNumeric } from "../quoteMatrixCalculator";
import { PiyasaFiyatArastirmaTutanagi } from "../../templates/piyasa-fiyat-arastirma-tutanagi/PiyasaFiyatArastirmaTutanagi.template";
import { YaklasikMaliyetCetveli } from "../../templates/yaklasik-maliyet-cetveli/YaklasikMaliyetCetveli.template";

describe("Faz 3 & İş 2 — Merkezi QuoteMatrixCalculator Kenar Durumları ve Golden-Master", () => {
  it("parseQuoteNumeric Türkçe ve ham sayı string'lerini ayrıştırır", () => {
    expect(parseQuoteNumeric("1.250,50")).toBe(1250.5);
    expect(parseQuoteNumeric(750)).toBe(750);
    expect(parseQuoteNumeric("-")).toBeNull();
    expect(parseQuoteNumeric(undefined)).toBeNull();
  });

  it("firma eşleştirme (ID -> Unvan -> İndeks), en düşük fiyat, firma toplamları ve genel toplamı hesaplar", () => {
    const result = calculateQuoteMatrix({
      firmalar: [
        { id: 1, unvan: "Alfa Ltd." },
        { id: 2, unvan: "Beta A.Ş." },
      ],
      ihtiyacKalemleri: [
        {
          malzemeAdi: "Yazıcı",
          birimi: "Adet",
          miktar: 2,
          firmaTeklifleriDetay: [
            { firmaId: 1, birimFiyat: 5000 },
            { firmaId: 2, birimFiyat: 4200 },
          ],
        },
        {
          malzemeAdi: "Toner",
          birimi: "Adet",
          miktar: "1,5",
          firmaTeklifleriDetay: [
            { firmaUnvan: "alfa ltd.", birimFiyat: "1.000,00" },
            { firmaUnvan: "BETA A.Ş.", birimFiyat: "1.200,00" },
          ],
        },
      ],
    });

    expect(result.processedKalemler[0].enUygunFirmaAdi).toBe("Beta A.Ş.");
    expect(result.processedKalemler[0].enDusukFiyat).toBe("4.200,00");
    expect(result.processedKalemler[0].toplamBedel).toBe("8.400,00");

    expect(result.processedKalemler[1].enUygunFirmaAdi).toBe("Alfa Ltd.");
    expect(result.processedKalemler[1].enDusukFiyat).toBe("1.000,00");
    expect(result.processedKalemler[1].toplamBedel).toBe("1.500,00");

    expect(result.displayFirmaToplamlari).toEqual([
      { toplam: "11.500,00" }, // 2*5000 + 1.5*1000
      { toplam: "10.200,00" }, // 2*4200 + 1.5*1200
    ]);
    expect(result.formattedGenelToplam).toBe("9.900,00"); // 8400 + 1500
    expect(result.hesaplamaEsasiText).toBe("en düşük fiyatlar");
  });

  it("yuvarlama hassasiyeti, sıfır/boş teklif eleme ve KDV dahil ön-hesaplı toplamları korur", () => {
    const result = calculateQuoteMatrix({
      firmalar: [
        { id: 10, unvan: "Sıfır Teklifçi" },
        { id: 20, unvan: "Hassas Ltd." },
      ],
      ihtiyacKalemleri: [
        {
          malzemeAdi: "Kablo",
          birimi: "Metre",
          miktar: 3,
          firmaTeklifleriDetay: [
            { firmaId: 10, birimFiyat: 0 },
            { firmaId: 20, birimFiyat: 12.345 },
          ],
        },
        {
          malzemeAdi: "Ön Hesaplı KDV Dahil Kalem",
          birimi: "Adet",
          miktar: 2,
          enDusukFiyat: 1200,
          toplamBedel: 2400,
        },
      ],
      hesaplamaEsasi: "ortalama",
    });

    // 0 TL teklif en düşük seçilmez; 12.345 * 3 = 37.035 -> 37,04
    expect(result.processedKalemler[0].enUygunFirmaAdi).toBe("Hassas Ltd.");
    expect(result.processedKalemler[0].enDusukFiyat).toBe("12,35");
    expect(result.processedKalemler[0].toplamBedel).toBe("37,04");
    expect(result.processedKalemler[1].toplamBedel).toBe("2.400,00");
    expect(result.formattedGenelToplam).toBe("2.437,04");
    expect(result.hesaplamaEsasiText).toBe("birim fiyatların ortalaması");
  });

  it("Golden-Master HTML: PiyasaFiyatArastirmaTutanagi ve YaklasikMaliyetCetveli tutarlı HTML üretir", () => {
    const fixture = {
      kurumAdi: "Kadıköy Belediyesi",
      idareAdi: "Destek Hizmetleri Müdürlüğü",
      dosyaTarihi: "2026-11-15",
      isAdi: "Bilgisayar Alımı",
      firmalar: [
        { id: 1, unvan: "Alfa Bilişim" },
        { id: 2, unvan: "Beta Teknoloji" },
      ],
      ihtiyacKalemleri: [
        {
          siraNo: 1,
          malzemeAdi: "Dizüstü Bilgisayar",
          ozelligi: "16GB RAM",
          birimi: "Adet",
          miktar: 2,
          firmaTeklifleriDetay: [
            { firmaId: 1, birimFiyat: 25000 },
            { firmaId: 2, birimFiyat: 22500 },
          ],
        },
      ],
      fiyatArastirmaGorevlileri: [
        { adSoyad: "Ali Veli", unvan: "Mühendis", gorevi: "Üye" },
      ],
      onaylayanPersonelAdi: "Hasan Kaya",
      onaylayanPersonelUnvan: "Müdür",
    };

    const piyasaHtml = renderToStaticMarkup(
      React.createElement(PiyasaFiyatArastirmaTutanagi, { data: fixture }),
    );
    expect(piyasaHtml).toContain("Beta Teknoloji");
    expect(piyasaHtml).toContain("22.500,00");
    expect(piyasaHtml).toContain("45.000,00");

    const yaklasikHtml = renderToStaticMarkup(
      React.createElement(YaklasikMaliyetCetveli, { data: fixture }),
    );
    expect(yaklasikHtml).toContain("25.000,00");
    expect(yaklasikHtml).toContain("22.500,00");
    expect(yaklasikHtml).toContain("45.000,00");
    expect(yaklasikHtml).toContain("50.000,00");
  });

  it("istekliUnvani, istekli_unvani, calculatedTeklifler, bids ve string/number firma ID eşleşmesini korur", () => {
    const fromCalculated = calculateQuoteMatrix({
      calculatedTeklifler: [
        { id: "123", istekliUnvani: "Calculated Firma 1" },
        { id: 456, istekli_unvani: "Calculated Firma 2" },
      ],
      ihtiyacKalemleri: [
        {
          malzemeAdi: "Monitör",
          miktar: 1,
          bids: [
            { firmaId: 123, birimFiyat: 3500 },
            { firmaId: "456", birimFiyat: 3200 },
          ],
        },
      ],
    });
    expect(fromCalculated.displayFirmalar[0].unvan).toBe("Calculated Firma 1");
    expect(fromCalculated.displayFirmalar[1].unvan).toBe("Calculated Firma 2");
    expect(fromCalculated.processedKalemler[0].enUygunFirmaAdi).toBe("Calculated Firma 2");
    expect(fromCalculated.processedKalemler[0].enDusukFiyat).toBe("3.200,00");

    // Yalnızca kalem.bids üzerinden firma çıkarımı ve boş/null ID koruması
    const fromBidsOnly = calculateQuoteMatrix({
      ihtiyacKalemleri: [
        {
          malzemeAdi: "Klavye",
          miktar: 2,
          bids: [
            { firmaId: "", istekliUnvani: "Boş ID Firma A", birimFiyat: 500 },
            { firmaId: null, istekli_unvani: "Null ID Firma B", birimFiyat: 400 },
          ],
        },
      ],
    });
    expect(fromBidsOnly.displayFirmalar).toHaveLength(2);
    expect(fromBidsOnly.processedKalemler[0].firmOffers).toEqual(["500,00", "400,00"]);
    expect(fromBidsOnly.processedKalemler[0].enUygunFirmaAdi).toBe("Null ID Firma B");
    expect(fromBidsOnly.processedKalemler[0].toplamBedel).toBe("800,00");
  });
});
