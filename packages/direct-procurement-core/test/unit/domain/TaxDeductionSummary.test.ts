import { describe, expect, it } from "vitest";
import {
  Money,
  calculateTaxDeductionSummary,
  parseTurkishMoney,
} from "../../../src";

describe("calculateTaxDeductionSummary (Money tabanlı borç = alacak & kesinti doğruluğu)", () => {
  it("875,00 TL için damga vergisini (8,30 TL) ve net tutarı kayıpsız hesaplar", () => {
    const res = calculateTaxDeductionSummary({
      matrah: parseTurkishMoney("875,00"),
      kdvOrani: 20,
      tevkifatPay: 0,
      odemeDamgaVergisiUygula: true,
      kararPuluUygula: false,
    });

    expect(res.matrah.kurus).toBe(87500n);
    expect(res.kdv.kurus).toBe(17500n);
    expect(res.brut.kurus).toBe(105000n);
    // 875.00 * 0.00948 = 8.295 -> ROUND_HALF_UP = 8,30 TL (830 kuruş)
    expect(res.odemeDamgaVergisi.kurus).toBe(830n);
    expect(res.odemeDamgaVergisi.toTLString()).toBe("8,30 TL");
    expect(res.kararPulu.kurus).toBe(0n);
    expect(res.tevkifEdilenKdv.kurus).toBe(0n);
    expect(res.netOdenecek.kurus).toBe(104170n);
    expect(res.toplamBorc.equals(res.toplamAlacak)).toBe(true);
    expect(res.dengeliMi).toBe(true);
  });

  it("150.798,33 TL (KDV %20, Tevkifat 5/10, DV + Karar Pulu) tutarlarını kuruşu kuruşuna doğrular", () => {
    const res = calculateTaxDeductionSummary({
      matrah: parseTurkishMoney("150.798,33"),
      kdvOrani: 20,
      tevkifatPay: 5,
      odemeDamgaVergisiUygula: true,
      kararPuluUygula: true,
    });

    expect(res.matrah.kurus).toBe(15079833n);
    expect(res.kdv.kurus).toBe(3015967n);
    expect(res.brut.kurus).toBe(18095800n);
    // Damga Vergisi: 150.798,33 * 0,00948 = 1.429,5681684 -> 1.429,57 TL
    expect(res.odemeDamgaVergisi.kurus).toBe(142957n);
    expect(res.odemeDamgaVergisi.toTLString()).toBe("1.429,57 TL");
    // Karar Pulu: 150.798,33 * 0,00569 = 858,0424977 -> 858,04 TL
    expect(res.kararPulu.kurus).toBe(85804n);
    expect(res.kararPulu.toTLString()).toBe("858,04 TL");
    // KDV Tevkifatı: 30.159,67 * 5/10 = 15.079,835 -> ROUND_HALF_UP = 15.079,84 TL
    expect(res.tevkifEdilenKdv.kurus).toBe(1507984n);
    expect(res.tevkifEdilenKdv.toTLString()).toBe("15.079,84 TL");
    // Net Ödenecek: 180.958,00 - (1.429,57 + 858,04 + 15.079,84) = 163.590,55 TL
    expect(res.netOdenecek.kurus).toBe(16359055n);
    expect(res.netOdenecek.toTLString()).toBe("163.590,55 TL");
    expect(res.toplamBorc.equals(res.toplamAlacak)).toBe(true);
    expect(res.dengeliMi).toBe(true);
  });

  it("45.000,00 TL standart senaryoda damga vergisi ve net tutarı doğrular", () => {
    const res = calculateTaxDeductionSummary({
      matrah: parseTurkishMoney("45000"),
      kdvOrani: 20,
      tevkifatPay: 0,
      odemeDamgaVergisiUygula: true,
      kararPuluUygula: false,
    });

    expect(res.brut.kurus).toBe(5400000n);
    expect(res.odemeDamgaVergisi.kurus).toBe(42660n);
    expect(res.netOdenecek.kurus).toBe(5357340n);
    expect(res.dengeliMi).toBe(true);
  });

  it("yarım kuruş sınırlarında (125 TL, 375 TL) ve 9/10 tevkifatta ROUND_HALF_UP uygular", () => {
    const r125 = calculateTaxDeductionSummary({
      matrah: Money.fromTL("125.00"),
      kdvOrani: 20,
      tevkifatPay: 0,
      odemeDamgaVergisiUygula: true,
      kararPuluUygula: false,
    });
    expect(r125.odemeDamgaVergisi.kurus).toBe(119n); // 1,185 -> 1,19
    expect(r125.dengeliMi).toBe(true);

    const r375 = calculateTaxDeductionSummary({
      matrah: Money.fromTL("375.00"),
      kdvOrani: 20,
      tevkifatPay: 0,
      odemeDamgaVergisiUygula: true,
      kararPuluUygula: false,
    });
    expect(r375.odemeDamgaVergisi.kurus).toBe(356n); // 3,555 -> 3,56
    expect(r375.dengeliMi).toBe(true);

    const r99999 = calculateTaxDeductionSummary({
      matrah: Money.fromTL("99999.99"),
      kdvOrani: 10,
      tevkifatPay: 9,
      odemeDamgaVergisiUygula: true,
      sozlesmeDamgaVergisiUygula: true,
      kararPuluUygula: false,
    });
    expect(r99999.kdv.kurus).toBe(1000000n);
    expect(r99999.tevkifEdilenKdv.kurus).toBe(900000n);
    expect(r99999.odemeDamgaVergisi.kurus).toBe(94800n);
    expect(r99999.sozlesmeDamgaVergisi.kurus).toBe(94800n);
    expect(r99999.toplamDamgaVergisi.kurus).toBe(189600n);
    expect(r99999.netOdenecek.kurus).toBe(9910399n);
    expect(r99999.dengeliMi).toBe(true);
  });

  it("0,01 TL ile 100,00 TL arasındaki her kuruş değerinde Borç = Alacak dengesini korur", () => {
    for (let k = 1; k <= 10000; k++) {
      const res = calculateTaxDeductionSummary({
        matrah: Money.fromCents(k),
        kdvOrani: 20,
        tevkifatPay: 5,
        odemeDamgaVergisiUygula: true,
        kararPuluUygula: true,
      });
      expect(res.dengeliMi).toBe(true);
      expect(res.toplamBorc.kurus).toBe(res.toplamAlacak.kurus);
    }
  });

  it("parseTurkishMoney geçersiz ve boş girdilerde Money.ZERO döner", () => {
    expect(parseTurkishMoney("").kurus).toBe(0n);
    expect(parseTurkishMoney("abc").kurus).toBe(0n);
    expect(parseTurkishMoney(Number.NaN).kurus).toBe(0n);
  });

  it("parseTurkishMoney istenen girişlerin mevcut davranışını raporlar", () => {
    const inputs = ["23,70", "23.70", "2.976,30", "", "abc"];
    const results = inputs.map((raw) => {
      const m = parseTurkishMoney(raw);
      return { input: raw, kurus: m.kurus.toString(), formatted: m.toTLString() };
    });

    console.log("parseTurkishMoney sonuçları:", results);

    expect(parseTurkishMoney("23,70").kurus).toBe(2370n);
    expect(parseTurkishMoney("23.70").kurus).toBe(237000n); // Mevcut kodda nokta binlik ayracı sayılıp siliniyor!
    expect(parseTurkishMoney("2.976,30").kurus).toBe(297630n);
    expect(parseTurkishMoney("").kurus).toBe(0n);
    expect(parseTurkishMoney("abc").kurus).toBe(0n);
  });
});
