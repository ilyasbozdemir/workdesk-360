import { describe, expect, it } from "vitest";
import {
  formatCurrency,
  formatMoney,
  formatTurkishNumber,
} from "../numberFormatHelpers";

describe("numberFormatHelpers (formatCurrency, formatMoney, formatTurkishNumber)", () => {
  it("formatCurrency null/undefined/boş değerlerde fallback döner, sıfır ve negatif değerleri biçimlendirir", () => {
    expect(formatCurrency(undefined)).toBe("-");
    expect(formatCurrency(null)).toBe("-");
    expect(formatCurrency("")).toBe("-");
    expect(formatCurrency(undefined, "0,00")).toBe("0,00");
    expect(formatCurrency(Number.NaN)).toBe("-");
    expect(formatCurrency(0)).toBe("0,00");
    expect(formatCurrency(0, "-", true)).toBe("0,00 TL");
    expect(formatCurrency(-1250.5)).toBe("-1.250,50");
    expect(formatCurrency(125000.5, "-", true)).toBe("125.000,50 TL");
    expect(formatCurrency("125.000,00 TL")).toBe("125.000,00");
    expect(formatCurrency("125000.00", "-", true)).toBe("125.000,00 TL");
  });

  it("formatMoney formatCurrency ile olan davranış farklarını korur", () => {
    expect(formatMoney(undefined)).toBe("0,00");
    expect(formatMoney(null)).toBe("0,00");
    expect(formatMoney("")).toBe("0,00");
    expect(formatMoney("-")).toBe("-");
    expect(formatMoney(Number.NaN)).toBe("0,00");
    expect(formatMoney(0)).toBe("0,00");
    expect(formatMoney(-1234.56)).toBe("-1.234,56");
    expect(formatMoney("1.234,56")).toBe("1.234,56");
    expect(formatMoney("1234,56")).toBe("1.234,56");
    expect(formatMoney("1234.56")).toBe("1.234,56");
  });

  it("formatTurkishNumber sayı, sıfır, negatif ve metin değerlerini Türkçe formata çevirir", () => {
    expect(formatTurkishNumber(undefined)).toBe("0");
    expect(formatTurkishNumber(null)).toBe("0");
    expect(formatTurkishNumber("")).toBe("0");
    expect(formatTurkishNumber(Number.NaN)).toBe("0");
    expect(formatTurkishNumber(0)).toBe("0");
    expect(formatTurkishNumber(-1000.25)).toBe("-1.000,25");
    expect(formatTurkishNumber(1000)).toBe("1.000");
    expect(formatTurkishNumber(1250.5)).toBe("1.250,5");
    expect(formatTurkishNumber("1.000,50")).toBe("1.000,50");
    expect(formatTurkishNumber("1250.5")).toBe("1.250,5");
  });
});
