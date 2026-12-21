import { describe, expect, it } from "vitest";
import { smartMergeDocumentData } from "../mergers/smartMerge";

/**
 * A+B regresyon testi: Kullanıcının bilerek temizlediği (`_clearedFields`) alanlar
 * taze veritabanı verisiyle ASLA geri doldurulmamalıdır.
 *
 * Kök neden: `smartMergeDocumentData` içinde clearedFields koruması yalnızca
 * antet (adım 1) ve genel tamamlama (adım 4) bloklarında vardı; tutar alanları
 * (adım 3) ve personel/komisyon blokları (adım 1.1 / titles-and-commissions)
 * bu korumayı atlıyordu.
 */
describe("smartMerge — bilinçli alan silme (_clearedFields) koruması", () => {
  it("temizlenen tutar alanı taze DB verisiyle geri doldurulmaz", () => {
    const merged = smartMergeDocumentData(
      { _clearedFields: ["yaklasikMaliyet"], konu: "Kullanıcı konusu" },
      { yaklasikMaliyet: 75000, konu: "DB konusu" },
    );

    expect(merged.yaklasikMaliyet).toBeUndefined();
    // Temizlenmeyen kullanıcı metni korunur
    expect(merged.konu).toBe("Kullanıcı konusu");
  });

  it("temizlenen KDV / genel toplam alanları geri doldurulmaz", () => {
    const merged = smartMergeDocumentData(
      { _clearedFields: ["kdvTutari", "genelToplam"] },
      { kdvTutari: 13500, genelToplam: 88500, yaklasikMaliyet: 75000 },
    );

    expect(merged.kdvTutari).toBeUndefined();
    expect(merged.genelToplam).toBeUndefined();
    // Temizlenmeyen tutar alanı güncellenir
    expect(merged.yaklasikMaliyet).toBe(75000);
  });

  it("temizlenen personel alanı overwritePersonnel=true iken geri doldurulmaz", () => {
    const merged = smartMergeDocumentData(
      { _clearedFields: ["harcamaYetkilisiAdi"] },
      { harcamaYetkilisiAdi: "DB Yetkili", harcamaYetkilisiUnvan: "Müdür" },
      { overwritePersonnel: true },
    );

    expect(merged.harcamaYetkilisiAdi).toBeUndefined();
  });

  it("temizlenen komisyon listesi overwritePersonnel=true iken geri doldurulmaz", () => {
    const merged = smartMergeDocumentData(
      { _clearedFields: ["muayeneKomisyonu"] },
      { muayeneKomisyonu: [{ ad: "Ali" }], fiyatKomisyonu: [{ ad: "Ayşe" }] },
      { overwritePersonnel: true },
    );

    expect(merged.muayeneKomisyonu).toBeUndefined();
    // Temizlenmeyen komisyon güncellenir
    expect(merged.fiyatKomisyonu).toEqual([{ ad: "Ayşe" }]);
  });

  it("temizlenen komisyon listesi titles-and-commissions modunda geri doldurulmaz", () => {
    const merged = smartMergeDocumentData(
      { _clearedFields: ["fiyatKomisyonu"] },
      { fiyatKomisyonu: [{ ad: "Ayşe" }], _hasLiveDossierCommission: true },
      { overwritePersonnel: "titles-and-commissions" },
    );

    expect(merged.fiyatKomisyonu).toBeUndefined();
  });

  it("temizlenen personel adı titles-and-commissions modunda geri doldurulmaz", () => {
    const merged = smartMergeDocumentData(
      { _clearedFields: ["harcamaYetkilisiAdi"] },
      { harcamaYetkilisiAdi: "DB Yetkili", harcamaYetkilisiUnvan: "Müdür" },
      { overwritePersonnel: "titles-and-commissions" },
    );

    expect(merged.harcamaYetkilisiAdi).toBeUndefined();
  });

  it("temizlenmemiş boş alanlar taze dolu veriyle tamamlanır", () => {
    const merged = smartMergeDocumentData(
      { konu: "", isAdi: undefined },
      { konu: "Yeni konu", isAdi: "Yeni iş", yaklasikMaliyet: 100 },
    );

    expect(merged.konu).toBe("Yeni konu");
    expect(merged.isAdi).toBe("Yeni iş");
    expect(merged.yaklasikMaliyet).toBe(100);
  });

  it("evrak sayısı snapshot'ta preserve edilmez; dosya tablosundan (taze kaynak) gelen değer kullanılır", () => {
    const merged = smartMergeDocumentData(
      { evrakSayisi: "E-999888" },
      { evrakSayisi: "10234521-934.01-0001" },
    );
    expect(merged.evrakSayisi).toBe("10234521-934.01-0001");
  });

  it("snapshot'ta evrak sayısı yoksa taze kaynaktan doldurulur", () => {
    const merged = smartMergeDocumentData(
      { konu: "X" },
      { evrakSayisi: "10234521-934.01-0001" },
    );
    expect(merged.evrakSayisi).toBe("10234521-934.01-0001");
  });

  it("snapshot'ta dosyayla uyuşmayan eski otomatik evrak sayısı (2026/4) varsa dosya tablosundan gelen sayıyla (2025/1) ezilir", () => {
    const merged = smartMergeDocumentData(
      { evrakSayisi: "50672572-934.01-2026/4", evrakNo: "50672572-934.01-2026/4" },
      { evrakSayisi: "50672572-934.01-2025/1", evrakNo: "50672572-934.01-2025/1" },
    );
    expect(merged.evrakSayisi).toBe("50672572-934.01-2025/1");
    expect(merged.evrakNo).toBe("50672572-934.01-2025/1");
  });

  it("snapshot'ta eski formatsız/yıl-sırasız otomatik evrak sayısı varsa dosya tablosundaki standart formatla ezilir", () => {
    const mergedLegacy = smartMergeDocumentData(
      { evrakSayisi: "50672572-934.01-0001" },
      { evrakSayisi: "50672572-934.01-2025/1" },
    );
    expect(mergedLegacy.evrakSayisi).toBe("50672572-934.01-2025/1");

    const mergedTemin = smartMergeDocumentData(
      { evrakSayisi: "2025/1" },
      { evrakSayisi: "50672572-934.01-2025/1" },
    );
    expect(mergedTemin.evrakSayisi).toBe("50672572-934.01-2025/1");
  });

  it("temizlenen unvan alanı titles-and-commissions modunda aynı kişi olsa bile geri doldurulmaz", () => {
    const merged = smartMergeDocumentData(
      {
        _clearedFields: ["harcamaYetkilisiUnvan"],
        harcamaYetkilisiAdi: "Baskan Adı Soyadı",
        harcamaYetkilisiUnvan: "",
      },
      {
        harcamaYetkilisiAdi: "Baskan Adı Soyadı",
        harcamaYetkilisiUnvan: "Mali Hizmetler Müdürü",
        harcamaYetkilisiUnvani: "Mali Hizmetler Müdürü",
      },
      { overwritePersonnel: "titles-and-commissions" },
    );

    expect(merged.harcamaYetkilisiUnvan).toBe("");
    expect(merged.harcamaYetkilisiUnvani).toBeUndefined();
  });

  it("temizlenen dizi alanı (ihtiyacKalemleri) taze kaynaktaki kalemlerle geri doldurulmaz", () => {
    const merged = smartMergeDocumentData(
      {
        _clearedFields: ["ihtiyacKalemleri"],
        ihtiyacKalemleri: [],
        konu: "Kullanıcı konusu",
      },
      {
        ihtiyacKalemleri: [
          { id: 1, siraNo: 1, malzemeAdi: "DB Kalem 1", miktar: 5 },
          { id: 2, siraNo: 2, malzemeAdi: "DB Kalem 2", miktar: 3 },
        ],
      },
    );

    expect(merged.ihtiyacKalemleri).toEqual([]);
    expect(merged.konu).toBe("Kullanıcı konusu");
  });

  it("temizlenen komisyon listesi titles-and-commissions modunda geri doldurulmaz", () => {
    const merged = smartMergeDocumentData(
      {
        _clearedFields: ["fiyatKomisyonu"],
        fiyatKomisyonu: [],
      },
      {
        fiyatKomisyonu: [{ adSoyad: "Ali Veli", unvan: "Mühendis" }],
      },
      { overwritePersonnel: "titles-and-commissions" },
    );

    expect(merged.fiyatKomisyonu).toEqual([]);
  });

  it("kilitli snapshot hiçbir alanı değiştirmez", () => {
    const merged = smartMergeDocumentData(
      {
        snapshot: { locked: true },
        konu: "Kilitli",
        _clearedFields: ["yaklasikMaliyet"],
      },
      { konu: "DB", yaklasikMaliyet: 999 },
    );

    expect(merged.konu).toBe("Kilitli");
    expect(merged.yaklasikMaliyet).toBeUndefined();
  });

  it("kalem sıra numarası (siraNo) canlı kaynaktan güncellenir", () => {
    const merged = smartMergeDocumentData(
      {
        ihtiyacKalemleri: [
          { id: 10, siraNo: 2, sira_no: 2, malzemeAdi: "Test Kalem", ozelligi: "Özel Not" },
        ],
      },
      {
        ihtiyacKalemleri: [
          { id: 10, siraNo: 1, sira_no: 1, malzemeAdi: "Test Kalem" },
        ],
      },
    );

    const items = merged.ihtiyacKalemleri as Array<Record<string, unknown>>;
    expect(items[0].siraNo).toBe(1);
    expect(items[0].sira_no).toBe(1);
    expect(items[0].ozelligi).toBe("Özel Not");
  });

  it("dosyaTarihi kilitsiz snapshot'ta canlı kaynaktan güncellenir, temizlendiyse korunur", () => {
    const updated = smartMergeDocumentData(
      { dosyaTarihi: "2024-01-01" },
      { dosyaTarihi: "2024-01-02" },
    );
    expect(updated.dosyaTarihi).toBe("2024-01-02");

    const cleared = smartMergeDocumentData(
      { _clearedFields: ["dosyaTarihi"], dosyaTarihi: "" },
      { dosyaTarihi: "2024-01-02" },
    );
    expect(cleared.dosyaTarihi).toBe("");
  });
});
