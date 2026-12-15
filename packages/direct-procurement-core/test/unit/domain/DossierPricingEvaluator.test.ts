import { describe, expect, it } from "vitest";
import {
  PRICING_BASIS_EN_DUSUK,
  PRICING_BASIS_ORTALAMA,
  calculateMatrixEstimatedCost,
  evaluateDossierPricing,
  findLowestBidFirm,
  findLowestTotalMatrixFirm,
  getAverageMatrixBid,
  getLowestMatrixBidInfo,
  isLowestPriceBasis,
  kurusToTlExact,
  normalizePricingBasis,
  resolvePricingQuantity,
  roundCurrency,
  tlToKurusExact,
} from "../../../src/index";

describe("P2.3 Merkezi Domain Fiyatlandırma Motoru (evaluateDossierPricing)", () => {
  describe("Para hassasiyeti, yuvarlama ve kuruş/TL dönüşümü", () => {
    it("IEEE-754 binary floating-point hatalarını Decimal ROUND_HALF_UP ile önler", () => {
      expect(roundCurrency(0.1 + 0.2)).toBe(0.3);
      expect(roundCurrency(1.005)).toBe(1.01);
      expect(roundCurrency(2.675)).toBe(2.68);
      expect(roundCurrency(Number.NaN)).toBe(0);
      expect(roundCurrency(Number.POSITIVE_INFINITY)).toBe(0);
    });

    it("TL <-> kuruş dönüşümlerinde kayıp üretmez ve geçersiz değerleri 0 döndürür", () => {
      expect(tlToKurusExact(19.99)).toBe(1999);
      expect(tlToKurusExact(1.005)).toBe(101);
      expect(tlToKurusExact("125000.50")).toBe(12500050);
      expect(tlToKurusExact(null)).toBe(0);
      expect(tlToKurusExact(undefined)).toBe(0);
      expect(tlToKurusExact("")).toBe(0);
      expect(tlToKurusExact(Number.NaN)).toBe(0);

      expect(kurusToTlExact(1999)).toBe(19.99);
      expect(kurusToTlExact(12500050n)).toBe(125000.5);
      expect(kurusToTlExact(null)).toBe(0);
      expect(kurusToTlExact(Number.POSITIVE_INFINITY)).toBe(0);
    });

    it("NUMERIC(18,4) miktar hassasiyetini korur, geçersiz/0 miktarlarda fallback uygular", () => {
      expect(resolvePricingQuantity(12.3456)).toBe(12.3456);
      expect(resolvePricingQuantity("3,75")).toBe(3.75);
      expect(resolvePricingQuantity(0)).toBe(1);
      expect(resolvePricingQuantity(-5)).toBe(1);
      expect(resolvePricingQuantity(null, 0)).toBe(0);
      expect(resolvePricingQuantity("", 1)).toBe(1);
    });
  });

  describe("Hesaplama esası normalizasyonu", () => {
    it("boş/tanımsız değerlerde kanonik varsayılan olarak Ortalama esasını döner", () => {
      expect(normalizePricingBasis(undefined)).toBe(PRICING_BASIS_ORTALAMA);
      expect(normalizePricingBasis(null)).toBe(PRICING_BASIS_ORTALAMA);
      expect(normalizePricingBasis("")).toBe(PRICING_BASIS_ORTALAMA);
      expect(isLowestPriceBasis("")).toBe(false);
    });

    it("en düşük / dusuk ifadelerini En Düşük Fiyat Esasına normalize eder", () => {
      expect(normalizePricingBasis("en_dusuk")).toBe(PRICING_BASIS_EN_DUSUK);
      expect(normalizePricingBasis("En Düşük fiyat esasına göre")).toBe(PRICING_BASIS_EN_DUSUK);
      expect(isLowestPriceBasis("EN DÜŞÜK")).toBe(true);
    });
  });

  describe("Çok kalemli ve çok firmalı değerlendirme (Ortalama vs En Düşük)", () => {
    const items = [
      { id: 1, miktar: 3 },
      { id: 2, miktar: 2.5 },
    ];
    const firms = [
      { id: 10, firma_id: 100, unvan: "Alfa A.Ş.", vergi_no: "1111111111" },
      { id: 11, firma_id: 101, unvan: "Beta Ltd.", vergi_no: "2222222222" },
      { id: 12, firma_id: 102, unvan: "Gama Tic.", vergi_no: "3333333333" },
    ];
    const bids: Record<string, number> = {
      "1_10": 100,
      "1_11": 110,
      "1_12": 120,
      "2_10": 50.1,
      "2_11": 40.2,
      "2_12": 45.3,
    };

    it("Ortalama fiyat esasında kalem ortalamaları, satır toplamları ve firma toplamlarını kesin hesaplar", () => {
      const res = evaluateDossierPricing({
        items,
        firms,
        bids,
        hesaplamaEsasi: PRICING_BASIS_ORTALAMA,
      });

      expect(res.pricingBasis).toBe("ortalama");
      // Kalem 1: avg = (100+110+120)/3 = 110, min = 100 (Alfa), avgLine = 330, minLine = 300
      expect(res.items[0].averageUnitPrice).toBe(110);
      expect(res.items[0].lowestUnitPrice).toBe(100);
      expect(res.items[0].lowestFirmaId).toBe(10);
      expect(res.items[0].selectedUnitPrice).toBe(110);
      expect(res.items[0].selectedLineTotal).toBe(330);

      // Kalem 2: avg = (50.1+40.2+45.3)/3 = 45.20, min = 40.2 (Beta), avgLine = 45.2*2.5 = 113.00
      expect(res.items[1].averageUnitPrice).toBe(45.2);
      expect(res.items[1].lowestUnitPrice).toBe(40.2);
      expect(res.items[1].lowestFirmaId).toBe(11);
      expect(res.items[1].selectedLineTotal).toBe(113);

      // Firma toplamları:
      // Alfa: 3*100 + 2.5*50.1 = 425.25
      // Beta: 3*110 + 2.5*40.2 = 430.50
      // Gama: 3*120 + 2.5*45.3 = 473.25
      expect(res.firms[0].effectiveTotal).toBe(425.25);
      expect(res.firms[1].effectiveTotal).toBe(430.5);
      expect(res.firms[2].effectiveTotal).toBe(473.25);
      expect(res.firms.every((f) => f.isComplete)).toBe(true);

      // Yaklaşık maliyet (ortalama): 330 + 113 = 443.00
      expect(res.approximateCost.itemAverageSum).toBe(443);
      expect(res.approximateCost.computedTotal).toBe(443);
      expect(res.approximateCost.computedTotalKurus).toBe(44300);

      // En düşük firma & kazanan: Alfa (425.25)
      expect(res.lowestFirm?.firmaId).toBe(10);
      expect(res.lowestFirm?.total).toBe(425.25);
      expect(res.winner.source).toBe("lowest_bid");
      expect(res.winner.firmaId).toBe(10);
      expect(res.winner.totalKurus).toBe(42525);
      expect(res.quotingFirmCount).toBe(3);

      // Helper parity
      expect(findLowestBidFirm(firms, items, bids)?.id).toBe(10);
      expect(
        calculateMatrixEstimatedCost({
          items,
          firms,
          bids,
          hesaplamaEsasi: PRICING_BASIS_ORTALAMA,
        }),
      ).toBe(443);
    });

    it("En Düşük fiyat esasında geçerli en düşük firma toplamını yaklaşık maliyet olarak seçer ve kalem minimumlarını korur", () => {
      const res = evaluateDossierPricing({
        items,
        firms,
        bids,
        hesaplamaEsasi: PRICING_BASIS_EN_DUSUK,
      });

      expect(res.pricingBasis).toBe("en_dusuk");
      expect(res.items[0].selectedUnitPrice).toBe(100);
      expect(res.items[1].selectedUnitPrice).toBe(40.2);
      // Kalem minimumları toplamı = 300 + 100.5 = 400.50; en düşük tekil firma toplamı = 425.25 (Alfa)
      expect(res.approximateCost.itemLowestSum).toBe(400.5);
      expect(res.approximateCost.computedTotal).toBe(425.25);
    });

    it("teklif değişiminde yeniden hesaplama tutarlı şekilde yeni kazananı ve toplamı üretir", () => {
      const updatedBids = { ...bids, "1_11": 90 }; // Beta: 3*90 + 2.5*40.2 = 370.50
      const res = evaluateDossierPricing({
        items,
        firms,
        bids: updatedBids,
        hesaplamaEsasi: PRICING_BASIS_ORTALAMA,
      });
      expect(res.lowestFirm?.firmaId).toBe(11);
      expect(res.lowestFirm?.total).toBe(370.5);
      expect(res.winner.firmaId).toBe(11);
    });
  });

  describe("Geçersiz teklifler, eşit teklifler ve açık kazanan önceliği", () => {
    it("0, negatif, NaN, Infinity ve eksik teklifleri sessizce dışlar", () => {
      const items = [{ id: 1, miktar: 2 }];
      const firms = [
        { id: 1, unvan: "Sıfır Firma" },
        { id: 2, unvan: "Negatif Firma" },
        { id: 3, unvan: "NaN Firma" },
        { id: 4, unvan: "Geçerli Firma" },
      ];
      const bids: Record<string, number> = {
        "1_1": 0,
        "1_2": -50,
        "1_3": Number.NaN,
        "1_4": 150.25,
      };

      const res = evaluateDossierPricing({ items, firms, bids });
      expect(res.items[0].validBidCount).toBe(1);
      expect(res.items[0].lowestUnitPrice).toBe(150.25);
      expect(res.items[0].averageUnitPrice).toBe(150.25);
      expect(res.quotingFirmCount).toBe(1);
      expect(res.winner.firmaId).toBe(4);
      expect(res.winner.total).toBe(300.5);

      expect(getLowestMatrixBidInfo(firms, bids, 1)).toEqual({ price: 150.25, firmaId: 4 });
      expect(getAverageMatrixBid(firms, bids, 1)).toBe(150.25);
    });

    it("eşit tekliflerde ilk firmayı seçer ve eşit firmaları tiedFirmaIds içinde bildirir", () => {
      const items = [{ id: 1, miktar: 1 }];
      const firms = [
        { id: 1, unvan: "Birinci" },
        { id: 2, unvan: "İkinci" },
        { id: 3, unvan: "Üçüncü" },
      ];
      const bids = { "1_1": 500, "1_2": 500, "1_3": 600 };

      const res = evaluateDossierPricing({ items, firms, bids });
      expect(res.items[0].lowestFirmaId).toBe(1);
      expect(res.items[0].lowestTiedFirmaIds).toEqual([2]);
      expect(res.lowestFirm?.firmaId).toBe(1);
      expect(res.lowestFirm?.tiedFirmaIds).toEqual([2]);
      expect(res.winner.firmaId).toBe(1);
      expect(res.winner.tiedFirmaIds).toEqual([2]);
    });

    it("açık kazanan (kazandi_mi / teklif_durumu='Kazandı' / manualWinnerFirmaId) en düşük teklife önceliklidir", () => {
      const items = [{ id: 1, miktar: 1 }];
      const firms = [
        { id: 1, firma_id: 10, unvan: "Ucuz Firma" },
        { id: 2, firma_id: 20, unvan: "Seçili Firma", teklif_durumu: "Kazandı" },
      ];
      const bids = { "1_1": 1000, "1_2": 1200 };

      const res = evaluateDossierPricing({ items, firms, bids });
      expect(res.lowestFirm?.firmaId).toBe(1);
      expect(res.winner.source).toBe("explicit");
      expect(res.winner.firmaId).toBe(2);
      expect(res.winner.total).toBe(1200);
    });

    it("hiç geçerli teklif yoksa storedApproximateCost preferStoredApproximateCost=true iken korunur", () => {
      const res = evaluateDossierPricing({
        items: [{ id: 1, miktar: 2 }],
        firms: [{ id: 1, unvan: "Boş Firma" }],
        bids: {},
        storedApproximateCost: 8333,
        preferStoredApproximateCost: true,
      });
      expect(res.approximateCost.computedTotal).toBe(0);
      expect(res.approximateCost.effectiveTotal).toBe(8333);
      expect(res.winner.source).toBe("none");
      expect(res.quotingFirmCount).toBe(0);
    });

    it("kuruş alanı (`teklif_toplami_kurus`) bulunan v53 firmalarını findLowestTotalMatrixFirm ile doğru okur", () => {
      const firms = [
        { id: 1, unvan: "A", teklif_toplami_kurus: 12400000 },
        { id: 2, unvan: "B", teklif_toplami_kurus: 11800050 },
      ];
      const lowest = findLowestTotalMatrixFirm(firms);
      expect(lowest.firmaId).toBe(2);
      expect(lowest.total).toBe(118000.5);
    });
  });
});
