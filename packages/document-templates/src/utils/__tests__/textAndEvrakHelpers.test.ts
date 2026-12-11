import { describe, expect, it } from "vitest";
import {
  formatTurkishNumber,
  getDativeSuffix,
  normalizeKdvOrani,
} from "../textHelpers";
import { resolveFormattedEvrakNo } from "../../resolver/helpers/resolveEvrakSayisi";

describe("Faz 1 — Ortak Formatter, KDV ve Evrak No Yardımcıları", () => {
  it("formatTurkishNumber sayı ve metin değerlerini Türkçe formata çevirir", () => {
    expect(formatTurkishNumber(undefined)).toBe("0");
    expect(formatTurkishNumber("")).toBe("0");
    expect(formatTurkishNumber(1000)).toBe("1.000");
    expect(formatTurkishNumber(1250.5)).toBe("1.250,5");
    expect(formatTurkishNumber("1.000,50")).toBe("1.000,50");
    expect(formatTurkishNumber("1250.5")).toBe("1.250,5");
  });

  it("normalizeKdvOrani görünüm ihtiyacına göre %20 ve 20 biçimlerini korur", () => {
    expect(normalizeKdvOrani(undefined)).toBe("20");
    expect(normalizeKdvOrani("%10")).toBe("10");
    expect(normalizeKdvOrani(20, { prefixPercent: true })).toBe("%20");
    expect(normalizeKdvOrani("%18", { prefixPercent: true })).toBe("%18");
    expect(normalizeKdvOrani("", { prefixPercent: true, fallback: "-" })).toBe("-");
  });

  it("resolveFormattedEvrakNo E- önekli tam sayıları korur, eksikleri resmi formata çevirir", () => {
    expect(resolveFormattedEvrakNo({ evrakSayisi: "E-10234521-934.01-0005" })).toBe(
      "E-10234521-934.01-0005",
    );
    expect(
      resolveFormattedEvrakNo({
        detsisNo: "46340205",
        tur: "hizmet",
        sayisi: 12,
      }),
    ).toBe("46340205-934.02-0012");
  });

  it("getDativeSuffix Türkçe büyük/küçük ünlü uyumunu uygular", () => {
    expect(getDativeSuffix("Durali Demircan")).toBe("’a");
    expect(getDativeSuffix("İlyas Bozdemir")).toBe("’e");
    expect(getDativeSuffix("Ali")).toBe("’ye");
  });
});
