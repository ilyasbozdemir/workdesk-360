import { describe, expect, it } from "vitest";
import {
  extractMaxSiraNoForYear,
  generateOnayEvrakSayisi,
  resolveBelgeTuru,
  resolveSdpKodu,
} from "../evrakSayisiGenerator";

describe("evrakSayisiGenerator (Onay Belgesi Sayı / İşlem No)", () => {
  it("varsayılan olarak Z- öneki olmadan [DETSIS]-[SDP]-[YIL]/[SIRA_NO] formatını üretir", () => {
    const result = generateOnayEvrakSayisi({
      detsisNo: "56383307",
      alimTuru: "Mal Alımı",
      activeYear: 2026,
      existingEvrakSayilariForYear: [],
    });

    expect(result).toBe("56383307-934.01-2026/1");
  });

  it("ayarlardan E veya Z belge türü seçilebilmesini destekler", () => {
    expect(resolveBelgeTuru("e")).toBe("E");
    expect(resolveBelgeTuru("Z")).toBe("Z");
    expect(resolveBelgeTuru(undefined)).toBe("Z");

    const result = generateOnayEvrakSayisi({
      belgeTuru: "E",
      detsisNo: "56383307",
      alimTuru: "Hizmet Alımı",
      activeYear: 2026,
      existingEvrakSayilariForYear: [],
    });

    expect(result).toBe("E-56383307-934.02-2026/1");
  });

  it("alım türüne göre doğru SDP kodunu seçer (Mal: 934.01, Hizmet: 934.02, Yapım: 934.03)", () => {
    expect(resolveSdpKodu("Mal Alımı")).toBe("934.01");
    expect(resolveSdpKodu("Hizmet Alımı")).toBe("934.02");
    expect(resolveSdpKodu("Yapım İşi")).toBe("934.03");
  });

  it("aynı yıl içindeki en yüksek sıra numarasını bulup +1 artırır", () => {
    const existing = [
      "Z-56383307-934.01-2026/1",
      "Z-56383307-934.02-2026/4",
      "Z-56383307-934.01-2026/2",
      "Z-56383307-934.01-2025/19",
    ];
    expect(extractMaxSiraNoForYear(existing, 2026)).toBe(4);

    const next = generateOnayEvrakSayisi({
      detsisNo: "56383307",
      alimTuru: "Yapım İşi",
      activeYear: 2026,
      existingEvrakSayilariForYear: existing,
    });
    expect(next).toBe("56383307-934.03-2026/5");
  });

  it("yeni yıla geçildiğinde (örneğin 2027) sayaç otomatik olarak 1'den başlar", () => {
    const existing = [
      "Z-56383307-934.01-2026/1",
      "Z-56383307-934.01-2026/12",
    ];
    const next2027 = generateOnayEvrakSayisi({
      detsisNo: "56383307",
      alimTuru: "Mal Alımı",
      activeYear: 2027,
      existingEvrakSayilariForYear: existing,
    });

    expect(next2027).toBe("56383307-934.01-2027/1");
  });

  it("dosyada geçerli formatta evrak_sayisi zaten varsa Z- önekini temizleyerek korur", () => {
    const result = generateOnayEvrakSayisi({
      detsisNo: "56383307",
      alimTuru: "Mal Alımı",
      activeYear: 2026,
      existingEvrakSayilariForYear: ["Z-56383307-934.01-2026/5"],
      currentDosyaEvrakSayisi: "Z-56383307-934.01-2026/2",
    });

    expect(result).toBe("56383307-934.01-2026/2");
  });

  it("teminNo (örn. 2025/1) verildiğinde eski otomatik sayı (2026/4) kayıtlı olsa bile üzerine yazar", () => {
    const result = generateOnayEvrakSayisi({
      detsisNo: "50672572",
      alimTuru: "Mal Alımı",
      activeYear: 2026,
      teminNo: "2025/1",
      currentDosyaEvrakSayisi: "50672572-934.01-2026/4",
      existingEvrakSayilariForYear: ["50672572-934.01-2026/3"],
    });

    expect(result).toBe("50672572-934.01-2025/1");
  });
});
