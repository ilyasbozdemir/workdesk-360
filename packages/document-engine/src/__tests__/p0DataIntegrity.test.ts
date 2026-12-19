import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderToString } from "react-dom/server";
import {
  DocumentEngine,
  DocumentRenderer,
  type DocumentStorageAdapter,
  smartMergeDocumentData,
  TemplateRegistry,
} from "../index";

describe("P0 Veri Doğruluğu: Snapshot Kalem/Personel Senkronu ve Projeksiyon Eşitliği", () => {
  const TEMPLATE_KEY = "p0_test_belge";

  beforeEach(() => {
    TemplateRegistry.default.unregister?.(TEMPLATE_KEY);
    DocumentEngine.setHeaderResolver(async () => ({
      antetSatirlari: ["T.C.", "GÜNEYYURT BELEDİYESİ"],
      kurumAdi: "GÜNEYYURT BELEDİYESİ",
    }));
  });

  it("kilitsiz snapshot yeniden açıldığında kalem ekleme/silme/miktar/ad değişiklikleri ve personel unvan güncellemesi yansır; manuel not korunur", async () => {
    let liveSource: Record<string, any> = {
      antetSatirlari: ["T.C.", "GÜNEYYURT BELEDİYESİ"],
      konu: "Yazılım Alımı",
      harcamaYetkilisiAdi: "Baskan Adı Soyadı",
      harcamaYetkilisiUnvan: "Mali Hizmetler Müdürü",
      fiyatKomisyonu: [
        { adSoyad: "Mehmet YILMAZ", unvan: "Mühendis", gorevi: "Başkan" },
      ],
      ihtiyacKalemleri: [
        {
          id: 1,
          siraNo: 1,
          malzemeAdi: "Eski Kalem Adı",
          miktar: 5,
          birim: "Adet",
          birimFiyat: 100,
          toplamTutar: 500,
          ozelligi: "İlk şart",
        },
        {
          id: 2,
          siraNo: 2,
          malzemeAdi: "Silinecek Kalem",
          miktar: 2,
          birim: "Adet",
          birimFiyat: 50,
          toplamTutar: 100,
        },
      ],
      kalemler: [
        {
          id: 1,
          siraNo: 1,
          malzemeAdi: "Eski Kalem Adı",
          miktar: 5,
          birim: "Adet",
          birimFiyat: 100,
          toplamTutar: 500,
          ozelligi: "İlk şart",
        },
        {
          id: 2,
          siraNo: 2,
          malzemeAdi: "Silinecek Kalem",
          miktar: 2,
          birim: "Adet",
          birimFiyat: 50,
          toplamTutar: 100,
        },
      ],
      yaklasikMaliyet: 600,
    };

    const savedRecord = {
      id: 10,
      sablonVersiyon: 2,
      data: {
        schemaVersion: 2,
        antetSatirlari: ["T.C.", "ESKİ ANTET"],
        konu: "Yazılım Alımı",
        kullaniciOzelNotu: "Kullanıcının elle yazdığı not",
        harcamaYetkilisiAdi: "Baskan Adı Soyadı",
        harcamaYetkilisiUnvan: "Eski Unvan",
        fiyatKomisyonu: [
          { adSoyad: "Eski Üye", unvan: "Memur", gorevi: "Üye" },
        ],
        ihtiyacKalemleri: [
          {
            id: 1,
            siraNo: 1,
            malzemeAdi: "Eski Kalem Adı",
            miktar: 5,
            birim: "Adet",
            birimFiyat: 100,
            toplamTutar: 500,
            ozelligi: "Kullanıcı özel özelliği",
          },
          {
            id: 2,
            siraNo: 2,
            malzemeAdi: "Silinecek Kalem",
            miktar: 2,
            birim: "Adet",
            birimFiyat: 50,
            toplamTutar: 100,
          },
        ],
        kalemler: [
          {
            id: 1,
            siraNo: 1,
            malzemeAdi: "Eski Kalem Adı",
            miktar: 5,
            birim: "Adet",
            birimFiyat: 100,
            toplamTutar: 500,
            ozelligi: "Kullanıcı özel özelliği",
          },
          {
            id: 2,
            siraNo: 2,
            malzemeAdi: "Silinecek Kalem",
            miktar: 2,
            birim: "Adet",
            birimFiyat: 50,
            toplamTutar: 100,
          },
        ],
        yaklasikMaliyet: 600,
      },
    };

    TemplateRegistry.register(
      {
        templateKey: TEMPLATE_KEY,
        name: "P0TestBelge",
        title: "P0 Test Belgesi",
        category: "test",
        categoryLabel: "Test",
        orientation: "portrait",
        resolver: { resolve: async () => liveSource },
        renderer: ({ data }) =>
          React.createElement("div", null, JSON.stringify(data)),
      },
      { allowOverride: true },
    );

    // Dosyada: Kalem 1 adı & miktarı güncellendi, Kalem 2 silindi, Kalem 3 eklendi; personel unvanı ve komisyon değişti
    liveSource = {
      ...liveSource,
      harcamaYetkilisiUnvan: "Belediye Başkan Yardımcısı",
      fiyatKomisyonu: [
        { adSoyad: "Mehmet YILMAZ", unvan: "Baş Mühendis", gorevi: "Başkan" },
        { adSoyad: "Ayşe DEMİR", unvan: "Şef", gorevi: "Üye" },
      ],
      ihtiyacKalemleri: [
        {
          id: 1,
          siraNo: 1,
          malzemeAdi: "Yeni Kalem Adı",
          miktar: 12,
          birim: "Adet",
          birimFiyat: 100,
          toplamTutar: 1200,
          ozelligi: "Varsayılan",
        },
        {
          id: 3,
          siraNo: 2,
          malzemeAdi: "Yeni Eklenen Kalem",
          miktar: 4,
          birim: "Kutu",
          birimFiyat: 250,
          toplamTutar: 1000,
        },
      ],
      kalemler: [
        {
          id: 1,
          siraNo: 1,
          malzemeAdi: "Yeni Kalem Adı",
          miktar: 12,
          birim: "Adet",
          birimFiyat: 100,
          toplamTutar: 1200,
          ozelligi: "Varsayılan",
        },
        {
          id: 3,
          siraNo: 2,
          malzemeAdi: "Yeni Eklenen Kalem",
          miktar: 4,
          birim: "Kutu",
          birimFiyat: 250,
          toplamTutar: 1000,
        },
      ],
      yaklasikMaliyet: 2200,
    };

    const storage: DocumentStorageAdapter = {
      getDocument: vi.fn(async () => ({
        success: true,
        exists: true,
        record: savedRecord,
      })),
      saveDocument: vi.fn(async () => ({ success: true })),
      deleteDocument: vi.fn(async () => ({ success: true })),
      resetDocument: vi.fn(async () => ({ success: true })),
    };

    DocumentEngine.setStorageAdapter(storage);

    const res = await DocumentEngine.loadOrCreateDocument({
      dosyaId: 1,
      templateKey: TEMPLATE_KEY,
    });

    const data = res.data as Record<string, any>;
    // Kalem 2 silinmiş, Kalem 1 adı ve miktarı güncellenmiş, Kalem 3 eklenmiş olmalı
    expect(data.ihtiyacKalemleri).toHaveLength(2);
    expect(data.ihtiyacKalemleri[0].malzemeAdi).toBe("Yeni Kalem Adı");
    expect(data.ihtiyacKalemleri[0].miktar).toBe(12);
    expect(data.ihtiyacKalemleri[0].ozelligi).toBe("Kullanıcı özel özelliği");
    expect(data.ihtiyacKalemleri[1].id).toBe(3);
    expect(data.kalemler).toHaveLength(2);
    expect(data.yaklasikMaliyet).toBe(2200);
    // Personel unvanı ve komisyon kadrosu canlı veriden güncellenmiş olmalı
    expect(data.harcamaYetkilisiUnvan).toBe("Belediye Başkan Yardımcısı");
    expect(data.fiyatKomisyonu).toHaveLength(2);
    expect(data.fiyatKomisyonu[0].unvan).toBe("Baş Mühendis");
    // Kullanıcının özel notu korunmuş olmalı
    expect(data.kullaniciOzelNotu).toBe("Kullanıcının elle yazdığı not");
  });

  it("kilitli (snapshot.locked: true) belgede eski kalem ve personel unvanı korunur", async () => {
    const lockedRecord = {
      id: 11,
      sablonVersiyon: 2,
      data: {
        schemaVersion: 2,
        snapshot: { locked: true, lockedAt: "2026-01-01T00:00:00Z" },
        harcamaYetkilisiAdi: "Baskan Adı Soyadı",
        harcamaYetkilisiUnvan: "Tarihsel Unvan",
        ihtiyacKalemleri: [{
          id: 1,
          siraNo: 1,
          malzemeAdi: "Kilitli Kalem",
          miktar: 3,
        }],
      },
    };

    const resolveSpy = vi.fn(async () => ({
      harcamaYetkilisiUnvan: "Yeni Unvan",
      ihtiyacKalemleri: [{
        id: 1,
        siraNo: 1,
        malzemeAdi: "Değişmiş Kalem",
        miktar: 99,
      }],
    }));

    TemplateRegistry.register(
      {
        templateKey: TEMPLATE_KEY,
        name: "P0TestBelge",
        title: "P0 Test Belgesi",
        category: "test",
        categoryLabel: "Test",
        orientation: "portrait",
        resolver: { resolve: resolveSpy },
        renderer: ({ data }) =>
          React.createElement("div", null, JSON.stringify(data)),
      },
      { allowOverride: true },
    );

    const storage: DocumentStorageAdapter = {
      getDocument: vi.fn(async () => ({
        success: true,
        exists: true,
        record: lockedRecord,
      })),
      saveDocument: vi.fn(async () => ({ success: true })),
      deleteDocument: vi.fn(async () => ({ success: true })),
      resetDocument: vi.fn(async () => ({ success: true })),
    };

    DocumentEngine.setStorageAdapter(storage);

    const res = await DocumentEngine.loadOrCreateDocument({
      dosyaId: 1,
      templateKey: TEMPLATE_KEY,
    });

    const data = res.data as Record<string, any>;
    expect(resolveSpy).not.toHaveBeenCalled();
    expect(data.harcamaYetkilisiUnvan).toBe("Tarihsel Unvan");
    expect(data.ihtiyacKalemleri[0].malzemeAdi).toBe("Kilitli Kalem");
    expect(data.ihtiyacKalemleri[0].miktar).toBe(3);
  });

  it("DocumentRenderer (Preview) ve DocumentEngine.compileHtml (PDF) aynı dataMapping projeksiyonunu uygular", () => {
    let previewReceived: Record<string, unknown> | null = null;
    let pdfReceived: Record<string, unknown> | null = null;
    let mode: "preview" | "pdf" = "preview";

    TemplateRegistry.register(
      {
        templateKey: TEMPLATE_KEY,
        name: "P0ProjectionTest",
        title: "P0 Projection Test",
        category: "test",
        categoryLabel: "Test",
        orientation: "portrait",
        dataMapping: {
          konu: { aciklama: "İşin konusu" },
          muayeneKomisyonu: { aciklama: "Komisyon" },
        },
        renderer: ({ data }) => {
          if (mode === "preview") {
            previewReceived = data as Record<string, unknown>;
          } else pdfReceived = data as Record<string, unknown>;
          return React.createElement(
            "div",
            null,
            String((data as any)?.konu || ""),
          );
        },
      },
      { allowOverride: true },
    );

    const rawInput = {
      konu: "Yazıcı Alımı",
      muayeneKomisyonu: [{ adSoyad: "Ali Veli" }],
      kurumIci: true,
      kurumAdres: "Gizlenmeli (Kurum İçi)",
      gereksizBaskaSablonAlani: "Silinmeli",
      _internalFlag: true,
    };

    mode = "preview";
    renderToString(
      React.createElement(DocumentRenderer, {
        templateKey: TEMPLATE_KEY,
        data: rawInput,
      }),
    );

    mode = "pdf";
    DocumentEngine.compileHtml({
      templateKey: TEMPLATE_KEY,
      data: rawInput,
    });

    expect(previewReceived).toEqual(pdfReceived);
    expect(previewReceived).toHaveProperty("konu", "Yazıcı Alımı");
    expect(previewReceived).toHaveProperty("muayeneKomisyonu");
    expect(previewReceived).not.toHaveProperty("gereksizBaskaSablonAlani");
    expect(previewReceived).not.toHaveProperty("_internalFlag");
    expect(previewReceived).not.toHaveProperty("kurumAdres");
  });

  it("smartMerge: id=0 eşleştirme yapmaz, usedIndices ile mükerrer tasinirKodu çapraz eşleşmesini engeller, boş komisyonu temizler ve freshName yokken manuel unvanı korur", () => {
    const existing = {
      ihtiyacKalemleri: [
        {
          id: 0,
          tasinirKodu: "150.01",
          malzemeAdi: "Kalem A",
          ozelligi: "Özel Not A",
          miktar: 1,
        },
        {
          id: 0,
          tasinirKodu: "150.01",
          malzemeAdi: "Kalem B",
          ozelligi: "Özel Not B",
          miktar: 2,
        },
      ],
      fiyatKomisyonu: [{ adSoyad: "Eski Üye", unvan: "Memur" }],
      harcamaYetkilisiAdi: "Manuel Yetkili",
      harcamaYetkilisiUnvan: "Manuel Unvan",
    };

    const fresh = {
      ihtiyacKalemleri: [
        {
          id: 0,
          tasinirKodu: "150.01",
          malzemeAdi: "Kalem A Güncel",
          miktar: 10,
        },
        {
          id: 0,
          tasinirKodu: "150.01",
          malzemeAdi: "Kalem B Güncel",
          miktar: 20,
        },
      ],
      fiyatKomisyonu: [],
      _hasLiveDossierCommission: true,
      harcamaYetkilisiAdi: "",
      harcamaYetkilisiUnvan: "Varsayılan DB Unvanı",
    };

    const merged = smartMergeDocumentData(existing as any, fresh as any, {
      overwritePersonnel: "titles-and-commissions",
    }) as any;

    // usedIndices sayesinde 1. satır 'Özel Not A', 2. satır 'Özel Not B' ile ayrı ayrı eşleşmeli
    expect(merged.ihtiyacKalemleri).toHaveLength(2);
    expect(merged.ihtiyacKalemleri[0].ozelligi).toBe("Özel Not A");
    expect(merged.ihtiyacKalemleri[0].miktar).toBe(10);
    expect(merged.ihtiyacKalemleri[1].ozelligi).toBe("Özel Not B");
    expect(merged.ihtiyacKalemleri[1].miktar).toBe(20);

    // Boş komisyon dizisi açıkça geldiğinde eski komisyon temizlenmeli
    expect(merged.fiyatKomisyonu).toEqual([]);

    // freshName boşken kullanıcının manuel unvanı ezilmemeli
    expect(merged.harcamaYetkilisiAdi).toBe("Manuel Yetkili");
    expect(merged.harcamaYetkilisiUnvan).toBe("Manuel Unvan");
  });

  it("snapshot.locked === true olduğunda saveDocument, syncWithSource, resetToDefault, deleteDocument ve smartMerge veriyi korur", async () => {
    const lockedData = {
      snapshot: { locked: true, lockedAt: "2026-12-10T10:00:00Z" },
      konu: "Onaylanmış Kilitli Belge",
      harcamaYetkilisiUnvan: "Kilitli Unvan",
    };

    const storage: DocumentStorageAdapter = {
      getDocument: vi.fn(async () => ({
        success: true,
        exists: true,
        record: {
          id: 55,
          dosyaId: 1,
          templateKey: TEMPLATE_KEY,
          data: lockedData,
          sablonVersiyon: 2,
        },
      })),
      saveDocument: vi.fn(async () => ({ success: true, id: 55 })),
      deleteDocument: vi.fn(async () => ({ success: true })),
      resetDocument: vi.fn(async () => ({ success: true })),
    };

    TemplateRegistry.register(
      {
        templateKey: TEMPLATE_KEY,
        name: "P0LockedTest",
        title: "P0 Locked Test",
        category: "test",
        categoryLabel: "Test",
        orientation: "portrait",
        dataMapping: {
          konu: { aciklama: "Konu" },
          harcamaYetkilisiUnvan: { aciklama: "Unvan" },
        },
        resolver: {
          resolve: vi.fn(async () => ({
            konu: "Yeni DB Konusu",
            harcamaYetkilisiUnvan: "Yeni DB Unvanı",
          })),
        },
        renderer: ({ data }) =>
          React.createElement("div", null, String((data as any)?.konu || "")),
      },
      { allowOverride: true },
    );

    DocumentEngine.setStorageAdapter(storage);

    // 1. smartMerge kilitli snapshot'ı değiştirmez
    const mergedLocked = smartMergeDocumentData(lockedData as any, {
      konu: "Ezilmemeli",
      harcamaYetkilisiUnvan: "Ezilmemeli",
    } as any, { overwritePersonnel: true });
    expect(mergedLocked.konu).toBe("Onaylanmış Kilitli Belge");

    // 2. syncWithSource kilitli snapshot'ı değiştirmez
    const synced = await DocumentEngine.syncWithSource({
      dosyaId: 1,
      templateKey: TEMPLATE_KEY,
      existingData: lockedData,
    });
    expect((synced.data as any).konu).toBe("Onaylanmış Kilitli Belge");

    // 3. saveDocument kilitli snapshot üzerine yazmayı reddeder (data.snapshot.locked: false gönderilse bile!)
    await expect(
      DocumentEngine.saveDocument({
        dosyaId: 1,
        templateKey: TEMPLATE_KEY,
        data: { konu: "Üzerine Yazma Denemesi", snapshot: { locked: false } },
        validateBeforeSave: false,
      }),
    ).rejects.toThrow(/Kilitli/i);
    expect(storage.saveDocument).not.toHaveBeenCalled();

    // 4. resetToDefault kilitli snapshot'ı sıfırlamayı reddeder
    await expect(
      DocumentEngine.resetToDefault({ dosyaId: 1, templateKey: TEMPLATE_KEY }),
    ).rejects.toThrow(/Kilitli/i);
    expect(storage.resetDocument).not.toHaveBeenCalled();

    // 5. deleteDocument kilitli snapshot'ı silmeyi reddeder
    await expect(
      DocumentEngine.deleteDocument({ dosyaId: 1, templateKey: TEMPLATE_KEY }),
    ).rejects.toThrow(/Kilitli/i);
    expect(storage.deleteDocument).not.toHaveBeenCalled();

    // 6. Yalnızca açık ve kontrollü unlockDocument aksiyonu kilidi açar ve gerekçeyi kaydeder
    const unlockRes = await DocumentEngine.unlockDocument({
      dosyaId: 1,
      templateKey: TEMPLATE_KEY,
      reason: "İdare onay revizyonu",
    });
    expect(unlockRes.success).toBe(true);
    expect(storage.saveDocument).toHaveBeenCalledTimes(1);
    const unlockedPayload = (storage.saveDocument as any).mock.calls[0][0].data;
    expect(unlockedPayload.snapshot.locked).toBe(false);
    expect(unlockedPayload.snapshot.unlockReason).toBe("İdare onay revizyonu");
    expect(typeof unlockedPayload.snapshot.unlockedAt).toBe("string");
  });

  it("DocumentEngine.saveDocument kayıt sırasında mapping projeksiyonunu uygular ve snapshot meta bilgisini korur", async () => {
    const savedPayloads: Record<string, unknown>[] = [];
    const storage: DocumentStorageAdapter = {
      getDocument: vi.fn(async () => ({ success: true, exists: false })),
      saveDocument: vi.fn(async (p) => {
        savedPayloads.push(p.data);
        return { success: true, id: 77 };
      }),
      deleteDocument: vi.fn(async () => ({ success: true })),
      resetDocument: vi.fn(async () => ({ success: true })),
    };

    TemplateRegistry.register(
      {
        templateKey: TEMPLATE_KEY,
        name: "P0SaveProj",
        title: "P0 Save Proj",
        category: "test",
        categoryLabel: "Test",
        orientation: "portrait",
        dataMapping: { konu: { aciklama: "Konu" } },
        renderer: ({ data }) =>
          React.createElement("div", null, String((data as any)?.konu || "")),
      },
      { allowOverride: true },
    );
    DocumentEngine.setStorageAdapter(storage);

    await DocumentEngine.saveDocument({
      dosyaId: 1,
      templateKey: TEMPLATE_KEY,
      data: {
        konu: "Temiz Kayıt",
        alakasizAlan: "Silinmeli",
        snapshot: { locked: true },
      },
      validateBeforeSave: false,
    });

    expect(savedPayloads).toHaveLength(1);
    expect(savedPayloads[0]).toHaveProperty("konu", "Temiz Kayıt");
    expect(savedPayloads[0]).toHaveProperty("snapshot", { locked: true });
    expect(savedPayloads[0]).not.toHaveProperty("alakasizAlan");
  });
});
