import { describe, expect, it } from "vitest";
import { formatDateTR, toIsoDate, toTrDate } from "../dateHelpers";

describe("dateHelpers (toTrDate, formatDateTR, toIsoDate)", () => {
  it("toTrDate / formatDateTR boş, null ve geçersiz Date değerlerinde boş string döner", () => {
    expect(toTrDate(undefined)).toBe("");
    expect(toTrDate(null)).toBe("");
    expect(toTrDate("")).toBe("");
    expect(toTrDate(new Date("invalid-date"))).toBe("");
    expect(formatDateTR).toBe(toTrDate);
  });

  it("toTrDate ISO tarih stringlerini saat dilimi kayması olmadan GG.AA.YYYY formatına çevirir", () => {
    expect(toTrDate("2026-01-01")).toBe("01.01.2026");
    expect(toTrDate("2026-12-31T23:59:59.000Z")).toBe("31.12.2026");
    expect(toTrDate("2026-05-09 14:30:00")).toBe("09.05.2026");
    expect(toTrDate("15.11.2026 10:00")).toBe("15.11.2026");
  });

  it("toTrDate Date nesnesini yerel takvim bileşenleriyle biçimlendirir", () => {
    const dt = new Date(2026, 2, 5); // 5 Mart 2026
    expect(toTrDate(dt)).toBe("05.03.2026");
  });

  it("toIsoDate Türkçe GG.AA.YYYY ve ISO formatlarını saat dilimi kayması olmadan YYYY-MM-DD çevirir", () => {
    expect(toIsoDate("15.11.2026")).toBe("2026-11-15");
    expect(toIsoDate("01.01.2026 00:00")).toBe("2026-01-01");
    expect(toIsoDate("2026-07-20T18:45:00Z")).toBe("2026-07-20");
    expect(toIsoDate(undefined)).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(toIsoDate(null)).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});
