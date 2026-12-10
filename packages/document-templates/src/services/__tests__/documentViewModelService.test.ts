import { describe, expect, it } from "vitest";
import {
  computeDocumentPagination,
  prepareCommonDocumentFields,
} from "../documentViewModelService";

describe("Faz 5 — Ortak ViewModel ve Sayfalama Servisi", () => {
  it("prepareCommonDocumentFields temel tarih, makam, idare, evrakNo ve kurumumuz alanlarını çözer", () => {
    const vm = prepareCommonDocumentFields({
      dosyaTarihi: "15.11.2026",
      sunulacakMakamAdi: "BAŞKANLIK MAKAMINA",
      idareAdi: "Fen İşleri Müdürlüğü",
      evrakSayisi: "E-10234521-934.01-0009",
      kurumumuz: "Belediyemiz",
      altKurumBizim: "Kadıköy Belediyesi",
    });

    expect(vm.tarih).toBe("15.11.2026");
    expect(vm.onayTarihi).toBe("15.11.2026");
    expect(vm.sunulacakMakam).toBe("BAŞKANLIK MAKAMINA");
    expect(vm.idareAdi).toBe("Fen İşleri Müdürlüğü");
    expect(vm.evrakNo).toBe("E-10234521-934.01-0009");
    expect(vm.kurumumuzMetni).toBe("Kadıköy Belediyesi");
  });

  it("computeDocumentPagination sabit ve imza duyarlı sayfalama ile getStartIndex üretir", () => {
    const items = Array.from({ length: 25 }, (_, i) => ({ siraNo: i + 1 }));
    const res = computeDocumentPagination(items, {
      baseLimits: { firstPage: 10, middle: 15, lastPage: 8 },
    });
    expect(res.limits).toEqual({ firstPage: 10, middle: 15, lastPage: 8 });
    expect(res.pages.length).toBeGreaterThan(1);
    expect(res.getStartIndex(0)).toBe(0);
    expect(res.getStartIndex(1)).toBe(10);
  });
});
