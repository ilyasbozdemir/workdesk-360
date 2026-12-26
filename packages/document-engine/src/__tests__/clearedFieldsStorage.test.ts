import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  DocumentEngine,
  normalizeDocumentForStorage,
  projectTemplateData,
  TemplateRegistry,
  type DocumentStorageAdapter,
} from "../index";

/**
 * A+B regresyon testi: `_clearedFields` depolama metası şablon mapping
 * projeksiyonunda ve DocumentEngine kayıt hattında kaybolmamalıdır.
 * Aksi halde kaydedilen belge yeniden açıldığında kullanıcının bilerek
 * temizlediği alanlar taze DB verisiyle geri doldurulur (veri kaybı).
 */
describe("_clearedFields depolama ve projeksiyon koruması", () => {
  const TEMPLATE_KEY = "cleared_fields_storage_test";

  beforeEach(() => {
    TemplateRegistry.default.unregister?.(TEMPLATE_KEY);
    DocumentEngine.setHeaderResolver(async () => ({
      antetSatirlari: ["T.C.", "TEST BELEDİYESİ"],
      kurumAdi: "TEST BELEDİYESİ",
    }));
  });

  it("normalizeDocumentForStorage _clearedFields dizisini korur, diğer _ iç bayraklarını dışlar", () => {
    const normalized = normalizeDocumentForStorage({
      konu: "Deneme",
      _clearedFields: ["harcamaYetkilisiUnvan"],
      _liveFiyatKomisyonu: [{ adSoyad: "X" }],
      _internalFlag: true,
    });

    expect(normalized._clearedFields).toEqual(["harcamaYetkilisiUnvan"]);
    expect((normalized as Record<string, unknown>)._internalFlag).toBeUndefined();
    expect((normalized as Record<string, unknown>)._liveFiyatKomisyonu).toBeUndefined();
  });

  it("projectTemplateData mapping kontratı olsa bile _clearedFields'ı korur, mapping dışı alanı eler", () => {
    const projected = projectTemplateData(
      {
        konu: "Kullanıcı konusu",
        onaylayanPersonelUnvan: "",
        _clearedFields: ["onaylayanPersonelUnvan"],
        _otherFlag: 1,
        ilgisizAlan: "strip",
      },
      {
        konu: { aciklama: "Konu" },
        onaylayanPersonelUnvan: { aciklama: "Unvan" },
      },
    );

    expect(projected._clearedFields).toEqual(["onaylayanPersonelUnvan"]);
    expect(projected.konu).toBe("Kullanıcı konusu");
    expect(projected.onaylayanPersonelUnvan).toBe("");
    expect(projected).not.toHaveProperty("ilgisizAlan");
    expect(projected).not.toHaveProperty("_otherFlag");
  });

  it("DocumentEngine.saveDocument _clearedFields'ı projeksiyondan sonra depoya yazar ve yeniden açılışta korur", async () => {
    let storedRecord: any = null;

    TemplateRegistry.register(
      {
        templateKey: TEMPLATE_KEY,
        name: "ClearedFieldsTest",
        title: "Cleared Fields Test",
        category: "test",
        categoryLabel: "Test",
        orientation: "portrait",
        dataMapping: {
          konu: { aciklama: "Konu" },
          onaylayanPersonelUnvan: { aciklama: "Unvan" },
          yaklasikMaliyet: { aciklama: "Maliyet" },
          ihtiyacKalemleri: { aciklama: "Kalemler", altEslestirme: { malzemeAdi: "malzemeAdi" } },
        },
        resolver: {
          resolve: async () => ({
            konu: "Kullanıcı konusu",
            onaylayanPersonelUnvan: "DB Unvanı",
            yaklasikMaliyet: 50000,
            ihtiyacKalemleri: [{ id: 1, siraNo: 1, malzemeAdi: "DB Kalemi", miktar: 2 }],
          }),
        },
        renderer: () => null,
      },
      { allowOverride: true },
    );

    const saveSpy = vi.fn(async (payload: any) => {
      storedRecord = {
        id: 1,
        dosyaId: payload.dosyaId,
        templateKey: payload.templateKey,
        sablonVersiyon: payload.sablonVersiyon,
        data: payload.data,
      };
      return { success: true, id: 1, updatedAt: "2026-12-17T00:00:00.000Z" };
    });

    const storage: DocumentStorageAdapter = {
      getDocument: vi.fn(async () => {
        if (!storedRecord) return { success: true, exists: false, record: null };
        return { success: true, exists: true, record: storedRecord };
      }),
      saveDocument: saveSpy,
      deleteDocument: vi.fn(async () => ({ success: true })),
      resetDocument: vi.fn(async () => ({ success: true })),
    };

    DocumentEngine.setStorageAdapter(storage);

    await DocumentEngine.saveDocument({
      dosyaId: 77,
      templateKey: TEMPLATE_KEY,
      validateBeforeSave: false,
      data: {
        konu: "Kullanıcı konusu",
        onaylayanPersonelUnvan: "",
        yaklasikMaliyet: undefined,
        ihtiyacKalemleri: [],
        _clearedFields: ["onaylayanPersonelUnvan", "yaklasikMaliyet", "ihtiyacKalemleri"],
        ilgisizAlan: "strip",
      },
    });

    expect(saveSpy).toHaveBeenCalledTimes(1);
    expect(storedRecord.data._clearedFields).toEqual([
      "onaylayanPersonelUnvan",
      "yaklasikMaliyet",
      "ihtiyacKalemleri",
    ]);
    expect(storedRecord.data).not.toHaveProperty("ilgisizAlan");

    const reloaded = await DocumentEngine.loadOrCreateDocument({
      dosyaId: 77,
      templateKey: TEMPLATE_KEY,
    });

    const data = reloaded.data as Record<string, any>;

    expect(reloaded.isExisting).toBe(true);
    expect(data._clearedFields).toEqual([
      "onaylayanPersonelUnvan",
      "yaklasikMaliyet",
      "ihtiyacKalemleri",
    ]);
    // Temizlenen alanlar taze DB kaynağıyla geri doldurulmadı
    expect(data.onaylayanPersonelUnvan).toBe("");
    expect(data.yaklasikMaliyet).toBeUndefined();
    expect(data.ihtiyacKalemleri).toEqual([]);
  });
});
