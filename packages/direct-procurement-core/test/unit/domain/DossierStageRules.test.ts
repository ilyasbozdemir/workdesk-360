import { describe, expect, it } from "vitest";
import {
  PRICING_BASIS_LOWEST,
  PRICING_BASIS_AVERAGE,
  normalizePricingBasis,
  isLowestPriceBasis,
  getLowestMatrixBidInfo,
  getAverageMatrixBid,
  findLowestTotalMatrixFirm,
  hasSubmittedFirmPrices,
  calculateMatrixEstimatedCost,
  isSameProcurementFirm,
  resolveProcurementKind,
  matchesStageCategory,
  isDagitimTemplate,
  parseResultApprovalAttachmentsFromPrefs,
  DEFAULT_RESULT_APPROVAL_ATTACHMENTS,
  resolveDirectProcurementContractEligibility,
  computeDeliveryDateFromDays,
  resolveDeliveryScheduleFromDossier,
  extractInspectionCommissionSummary,
  normalizeTurkishMatchKey,
  parseArchiveLocationsSetting,
  DEFAULT_ARCHIVE_LOCATIONS,
  isDossierClosedStatus,
  buildMergedArchiveChecklist,
  toggleArchiveChecklistItem,
  addArchiveChecklistItemIfMissing,
  moveArchiveChecklistItem,
  calculateArchiveChecklistProgress,
} from "../../../src";

describe("DossierPricingEvaluator", () => {
  const firms = [
    { id: 10, firma_id: 100, unvan: "Alfa Bilişim Ltd.", teklif_toplami: 12000 },
    { id: 20, firma_id: 200, unvan: "Beta Teknoloji A.Ş.", teklif_toplami: 10500 },
  ];
  const items = [
    { id: 1, miktar: 2 },
    { id: 2, miktar: 5 },
  ];
  const bids: Record<string, number> = {
    "1_10": 1000,
    "1_20": 800,
    "2_10": 2000,
    "2_20": 1780,
  };

  it("hesaplama esasini kanonik formata normalize eder", () => {
    expect(normalizePricingBasis("en_dusuk")).toBe(PRICING_BASIS_LOWEST);
    expect(normalizePricingBasis("En Düşük Fiyat Esasına Göre")).toBe(PRICING_BASIS_LOWEST);
    expect(normalizePricingBasis("ortalama")).toBe(PRICING_BASIS_AVERAGE);
    expect(normalizePricingBasis(null)).toBe(PRICING_BASIS_AVERAGE);
    expect(isLowestPriceBasis("En Düşük")).toBe(true);
    expect(isLowestPriceBasis("Ortalama")).toBe(false);
  });

  it("en dusuk ve ortalama kalem birim fiyatlarini hesaplar", () => {
    expect(getLowestMatrixBidInfo(firms, bids, 1)).toEqual({ price: 800, firmaId: 20 });
    expect(getAverageMatrixBid(firms, bids, 1)).toBe(900);
    expect(getAverageMatrixBid(firms, bids, 2)).toBe(1890);
  });

  it("en dusuk firma ve yaklasik maliyet toplamini hesaplar", () => {
    const lowestFirm = findLowestTotalMatrixFirm(firms);
    expect(lowestFirm.firmaId).toBe(20);
    expect(lowestFirm.total).toBe(10500);

    expect(
      calculateMatrixEstimatedCost({
        items,
        firms,
        bids,
        hesaplamaEsasi: PRICING_BASIS_LOWEST,
        lowestBidFirmTotal: lowestFirm.total,
      }),
    ).toBe(10500);

    // Ortalama: 2 * 900 + 5 * 1890 = 1800 + 9450 = 11250
    expect(
      calculateMatrixEstimatedCost({
        items,
        firms,
        bids,
        hesaplamaEsasi: PRICING_BASIS_AVERAGE,
        lowestBidFirmTotal: lowestFirm.total,
      }),
    ).toBe(11250);
  });

  it("firma esitligi ve teklif girisi durumunu kontrol eder", () => {
    expect(hasSubmittedFirmPrices(firms)).toBe(true);
    expect(hasSubmittedFirmPrices([{ id: 1, teklif_toplami: 0, kalem_sayisi: 0 }])).toBe(false);
    expect(isSameProcurementFirm({ id: 20, firma_id: 200 }, { id: 99, firma_id: 200 })).toBe(true);
    expect(
      isSameProcurementFirm(
        { id: 1, unvan: "ÇINAR İNŞAAT" },
        { id: 2, unvan: "  çınar inşaat " },
      ),
    ).toBe(true);
  });
});

describe("ProcurementStageContext", () => {
  it("alim turunu ve stage kategorilerini cozer", () => {
    expect(resolveProcurementKind({ tur: "yapim_isi" }).isYapim).toBe(true);
    expect(resolveProcurementKind({ ihale_tipi: "Hakediş" }).kind).toBe("yapim");
    expect(resolveProcurementKind({ alim_turu: "Hizmet Alımı" }).kind).toBe("hizmet");
    expect(resolveProcurementKind({ tur: "mal" }).isMal).toBe(true);

    expect(
      matchesStageCategory(
        { kategori: "other", dosya_adi: "dogrudan-temin-onay-belgesi.html" },
        1,
      ),
    ).toBe(true);
    expect(isDagitimTemplate("fiyat-arastirma-mektubu.html")).toBe(true);
    expect(normalizeTurkishMatchKey("Piyasa Fiyat Araştırması Tutanağı.html")).toBe(
      "piyasafiyatarastirmasitutanagi",
    );
  });

  it("4734 Md.22 dogrudan teminde sozlesme kuralini ve teslim takvimini uygular", () => {
    expect(
      resolveDirectProcurementContractEligibility({
        ihale_usulu: "Doğrudan Temin (22/d)",
        sozlesme_yapilacak_mi: 1,
      }),
    ).toEqual({ isDirectProcurement: true, sozlesmeYapilacakMi: 0 });

    expect(
      resolveDirectProcurementContractEligibility({
        ihale_usulu: "Açık İhale",
        sozlesme_yapilacak_mi: 1,
      }),
    ).toEqual({ isDirectProcurement: false, sozlesmeYapilacakMi: 1 });

    expect(computeDeliveryDateFromDays(5, new Date("2026-01-10T00:00:00Z"))).toBe(
      "2026-01-15",
    );
    expect(
      resolveDeliveryScheduleFromDossier(
        { teslim_gun: null, teslim_tarihi: "2026-01-20T00:00:00Z" },
        new Date("2026-01-12T00:00:00Z"),
      ),
    ).toEqual({ teslimGunu: 8, teslimTarihi: "2026-01-20" });
  });

  it("sonuc onay eklerini ve muayene komisyon baskanini ayiklar", () => {
    expect(parseResultApprovalAttachmentsFromPrefs(null)).toEqual(DEFAULT_RESULT_APPROVAL_ATTACHMENTS);
    expect(parseResultApprovalAttachmentsFromPrefs(JSON.stringify({ sonucOnayEkler: ["Fatura"] }))).toEqual([
      "Fatura",
    ]);

    const summary = extractInspectionCommissionSummary([
      { ad_soyad: "Ali Kaya", gorev: "Üye", komisyon_turu: "muayene" },
      { ad_soyad: "Veli Demir", gorev: "Komisyon Başkanı", komisyon_turu: "muayene" },
      { ad_soyad: "Ayşe Yılmaz", gorev: "Üye", komisyon_turu: "piyasa" },
    ]);
    expect(summary.uyeler).toHaveLength(2);
    expect(summary.baskan).toBe("Veli Demir");
  });
});

describe("ArchiveChecklistRules", () => {
  it("arsiv lokasyonlarini ve kapanis durumunu cozer", () => {
    expect(parseArchiveLocationsSetting(null)).toEqual(DEFAULT_ARCHIVE_LOCATIONS);
    expect(parseArchiveLocationsSetting("Dolap A, Dolap B")).toEqual(["Dolap A", "Dolap B"]);
    expect(parseArchiveLocationsSetting('["Özel Oda"]')).toEqual(["Özel Oda"]);
    expect(isDossierClosedStatus({ durum: "KAPANDI" })).toBe(true);
    expect(isDossierClosedStatus({ dosya_kapali_mi: 0, durum: "devam_ediyor" })).toBe(false);
  });

  it("checklist ile ekli belgeleri birlestirir ve ilerlemeyi gunceller", () => {
    const merged = buildMergedArchiveChecklist(null, [
      {
        id: 7,
        belge_adi: "FTR-001.pdf",
        veri_json: JSON.stringify({ fileType: "fatura", amount: 500 }),
      },
    ]);
    expect(merged.some((i) => i.label === "Fatura Aslı: FTR-001.pdf" && i.checked)).toBe(true);

    const added = addArchiveChecklistItemIfMissing(merged, "Özel Evrak", () => "custom-1");
    const toggled = toggleArchiveChecklistItem(added, "custom-1");
    expect(toggled.find((i) => i.id === "custom-1")?.checked).toBe(true);

    const moved = moveArchiveChecklistItem(toggled, toggled.length - 1, "up");
    expect(moved[moved.length - 2]?.id).toBe("custom-1");

    const progress = calculateArchiveChecklistProgress(moved);
    expect(progress.total).toBe(moved.length);
    expect(progress.percent).toBeGreaterThan(0);
  });
});
