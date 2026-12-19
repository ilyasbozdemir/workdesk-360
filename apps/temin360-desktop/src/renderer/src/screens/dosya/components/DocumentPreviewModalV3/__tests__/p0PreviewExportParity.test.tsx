import React from "react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { renderToString } from "react-dom/server";
import {
  DocumentEngine,
  DocumentRenderer,
} from "@worksuite-360/document-engine";
import {
  InstitutionalHeaderProvider,
  registerTeminTemplates,
} from "@temin360/document-templates";
import {
  buildProjectedDocumentData,
  compileDocumentHtml,
  refreshDocumentFromDb,
  saveDocumentToDb,
} from "../hooks/helpers/previewExportUtils";
import { onAppEvent } from "../../../../../utils/appEvents";

describe("P0 Preview vs Export (PDF/DOCX/Print) Gerçek Firma Teklifi Eşitliği", () => {
  beforeAll(() => {
    registerTeminTemplates();
  });

  const buildSampleFirmQuoteFormData = () => ({
    antetSatirlari: [
      "T.C.",
      "TEST BELEDİYE BAŞKANLIĞI",
      "Fen İşleri Müdürlüğü",
    ],
    kurumAdi: "Test Belediye Başkanlığı",
    mudurluk: "Fen İşleri Müdürlüğü",
    isAdi: "Masaüstü Bilgisayar Alımı",
    isinAdi: "Masaüstü Bilgisayar Alımı",
    dosyaKonusu: "Masaüstü Bilgisayar Alımı",
    dosyaNo: "2026/15",
    tarih: "2026-06-10",
    dosyaTarihi: "2026-06-01",
    hesaplamaEsasi: "En Düşük fiyat esasına göre",
    hesaplamaEsasiText: "En Düşük fiyat esasına göre",
    firmalar: [
      {
        id: 1,
        temin_firma_id: 1,
        firma_id: 101,
        unvan: "Alfa Bilişim A.Ş.",
        firmaAdi: "Alfa Bilişim A.Ş.",
        vergiNo: "1111111111",
        adres: "Ankara",
        teklifToplami: 40000,
        kazandi_mi: 1,
      },
      {
        id: 2,
        temin_firma_id: 2,
        firma_id: 102,
        unvan: "Beta Teknoloji Ltd. Şti.",
        firmaAdi: "Beta Teknoloji Ltd. Şti.",
        vergiNo: "2222222222",
        adres: "İzmir",
        teklifToplami: 46000,
        kazandi_mi: 0,
      },
    ],
    ihtiyacKalemleri: [
      {
        id: 10,
        siraNo: 1,
        malzemeAdi: "İş İstasyonu Bilgisayar",
        ozelligi: "32GB RAM, 1TB SSD",
        birimi: "Adet",
        miktar: 2,
        firmaTeklifleri: [
          {
            firmaId: 1,
            temin_firma_id: 1,
            firmaAdi: "Alfa Bilişim A.Ş.",
            birimFiyat: 20000,
          },
          {
            firmaId: 2,
            temin_firma_id: 2,
            firmaAdi: "Beta Teknoloji Ltd. Şti.",
            birimFiyat: 23000,
          },
        ],
        firmaTeklifleriDetay: [
          {
            firmaId: 1,
            temin_firma_id: 1,
            firmaAdi: "Alfa Bilişim A.Ş.",
            birimFiyat: 20000,
          },
          {
            firmaId: 2,
            temin_firma_id: 2,
            firmaAdi: "Beta Teknoloji Ltd. Şti.",
            birimFiyat: 23000,
          },
        ],
        enDusukFiyat: 20000,
        ortalamaFiyat: 21500,
        enUygunFirmaAdi: "Alfa Bilişim A.Ş.",
      },
    ],
    komisyon: [
      { adSoyad: "Mehmet Demir", unvan: "Mühendis", gorevi: "Üye" },
      { adSoyad: "Ayşe Kaya", unvan: "Tekniker", gorevi: "Üye" },
    ],
    harcamaYetkilisiAdi: "Baskan Adı Soyadı",
    harcamaYetkilisiUnvan: "Fen İşleri Müdürü",
    baskanAdi: "Baskan Adı Soyadı",
    baskanUnvan: "Fen İşleri Müdürü",
    gereksizBaskaSablonAlani: "STRIP_ME",
  });

  it("Piyasa Fiyat Araştırması Tutanağı: gerçek firma teklifleri Preview ve Export HTML çıktısında birebir aynı ve eksiksiz görünür", () => {
    const formData = buildSampleFirmQuoteFormData();

    const previewProjected = buildProjectedDocumentData({
      templateKey: "piyasa-fiyat-arastirma-tutanagi",
      formData,
      localShowLogoLeft: false,
      localShowLogoRight: false,
      orientation: "landscape",
    });

    const previewHtml = renderToString(
      React.createElement(DocumentRenderer, {
        templateKey: "piyasa-fiyat-arastirma-tutanagi",
        data: previewProjected,
        orientation: "landscape",
        chrome: "bare",
        isEditing: false,
        personelListesi: [],
        firmaListesi: [],
        birimListesi: [],
      }),
    );

    const exportHtml = compileDocumentHtml({
      activeTemplateConf: {
        id: "piyasa-fiyat-arastirma-tutanagi",
        name: "Piyasa Fiyat Araştırması Tutanağı",
      },
      formData,
      personelListesi: [],
      firmaListesi: [],
      localShowLogoLeft: false,
      localShowLogoRight: false,
      logoLeft: null,
      logoRight: null,
      institutionLogo: null,
      orientation: "landscape",
    });

    // Preview ve Export gövdeleri birebir aynı olmalı
    expect(exportHtml).toContain(previewHtml);
    // Gerçek firma adları ve teklif birim fiyatları (20.000,00 / 23.000,00) korunmuş olmalı ("-" ile silinmemiş!)
    expect(previewHtml).toContain("Alfa Bilişim A.Ş.");
    expect(previewHtml).toContain("Beta Teknoloji Ltd. Şti.");
    expect(previewHtml).toContain("20.000,00");
    expect(previewHtml).toContain("23.000,00");
    expect(previewHtml).toContain("40.000,00");
    expect(previewProjected).not.toHaveProperty("gereksizBaskaSablonAlani");
  });

  it("Yaklaşık Maliyet Cetveli: gerçek firma teklifleri Preview ve Export HTML çıktısında birebir aynı ve eksiksiz görünür", () => {
    const formData = buildSampleFirmQuoteFormData();

    const previewProjected = buildProjectedDocumentData({
      templateKey: "yaklasik-maliyet-cetveli",
      formData,
      localShowLogoLeft: false,
      localShowLogoRight: false,
      orientation: "landscape",
    });

    const previewHtml = renderToString(
      React.createElement(DocumentRenderer, {
        templateKey: "yaklasik-maliyet-cetveli",
        data: previewProjected,
        orientation: "landscape",
        chrome: "bare",
        isEditing: false,
        personelListesi: [],
        firmaListesi: [],
        birimListesi: [],
      }),
    );

    const exportHtml = compileDocumentHtml({
      activeTemplateConf: {
        id: "yaklasik-maliyet-cetveli",
        name: "Yaklaşık Maliyet Hesap Cetveli",
      },
      formData,
      personelListesi: [],
      firmaListesi: [],
      localShowLogoLeft: false,
      localShowLogoRight: false,
      logoLeft: null,
      logoRight: null,
      institutionLogo: null,
      orientation: "landscape",
    });

    expect(exportHtml).toContain(previewHtml);
    expect(previewHtml).toContain("Alfa Bilişim A.Ş.");
    expect(previewHtml).toContain("Beta Teknoloji Ltd. Şti.");
    expect(previewHtml).toContain("20.000,00");
    expect(previewHtml).toContain("23.000,00");
    expect(previewProjected).not.toHaveProperty("gereksizBaskaSablonAlani");
  });

  it("refreshDocumentFromDb kilitli snapshot (snapshot.locked === true) olduğunda mevcut veriyi aynen döndürür", async () => {
    const lockedFormData = {
      snapshot: { locked: true },
      konu: "Kilitli Onay Belgesi",
      harcamaYetkilisiUnvan: "Eski Kilitli Unvan",
    };
    const result = await refreshDocumentFromDb({
      activeDosyaId: 1,
      resolvedId: "harcama-talimati",
      currentFormData: lockedFormData,
      overwritePersonnel: true,
    });
    expect(result).toBe(lockedFormData);
  });
});

describe("P2.2-B saveDocumentToDb Yazma Akışı (db:query yerine atomik db:transaction)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    delete (globalThis as any).window;
  });

  it("sunulacak_makam ve evrak_sayisi güncellemelerini read-only db:query yerine tek atomik db:transaction ile yapar ve cache/event senkronize eder", async () => {
    const invokeMock = vi.fn().mockResolvedValue({
      success: true,
      totalChanges: 1,
    });
    const winTarget = new EventTarget();
    (globalThis as any).window = Object.assign(winTarget, {
      electron: {
        ipcRenderer: {
          invoke: invokeMock,
        },
      },
    });

    vi.spyOn(DocumentEngine, "saveDocument").mockResolvedValue(
      undefined as any,
    );
    const clearCacheSpy = vi.spyOn(InstitutionalHeaderProvider, "clearCache");
    const dossierUpdatedListener = vi.fn();
    const unsubscribe = onAppEvent("dossier:updated", dossierUpdatedListener);

    try {
      await saveDocumentToDb({
        activeDosyaId: 42,
        resolvedId: "harcama-talimati",
        selectedDocId: "harcama-talimati",
        activeTemplateConf: {
          id: "harcama-talimati",
          name: "Harcama Talimatı",
        },
        formData: {
          sunulacakMakamAdi: "BELEDİYE BAŞKANLIĞINA",
          evrakSayisi: "E-96904102-934.02-0017",
          butceYili: 2026,
        },
        localShowLogoLeft: false,
        localShowLogoRight: false,
        logoLeft: null,
        logoRight: null,
        institutionLogo: null,
        orientation: "portrait",
      });

      // Asla read-only db:query üzerinden UPDATE gönderilmemeli
      const dbQueryCalls = invokeMock.mock.calls.filter(([ch]) =>
        ch === "db:query"
      );
      expect(dbQueryCalls).toHaveLength(0);

      // Tek atomik db:transaction çağrısı yapılmalı
      const txCalls = invokeMock.mock.calls.filter(([ch]) =>
        ch === "db:transaction"
      );
      expect(txCalls).toHaveLength(1);
      const statements = txCalls[0][1];
      expect(statements).toHaveLength(1);
      expect(statements[0].sql).toContain("UPDATE DATA_TeminDosyasi SET");
      expect(statements[0].sql).toContain("sunulacak_makam = ?");
      expect(statements[0].sql).toContain("evrak_sayisi = ?");
      expect(statements[0].sql).toContain("temin_no = ?");
      expect(statements[0].params).toEqual([
        "BELEDİYE BAŞKANLIĞINA",
        "96904102-934.02-0017",
        "2026/17",
        42,
      ]);

      expect(clearCacheSpy).toHaveBeenCalledWith(42);
      expect(dossierUpdatedListener).toHaveBeenCalledWith(
        expect.objectContaining({
          type: "dossier:updated",
          payload: { dosyaId: 42 },
        }),
      );
    } finally {
      unsubscribe();
    }
  });

  it("snapshot.locked === true olduğunda dosya üst verisi (DATA_TeminDosyasi) üzerine yazma yapmaz", async () => {
    const invokeMock = vi.fn().mockResolvedValue({ success: true });
    (globalThis as any).window = {
      electron: {
        ipcRenderer: {
          invoke: invokeMock,
        },
      },
    };
    vi.spyOn(DocumentEngine, "saveDocument").mockResolvedValue(
      undefined as any,
    );

    await saveDocumentToDb({
      activeDosyaId: 42,
      resolvedId: "harcama-talimati",
      selectedDocId: "harcama-talimati",
      activeTemplateConf: { id: "harcama-talimati", name: "Harcama Talimatı" },
      formData: {
        snapshot: { locked: true },
        sunulacakMakamAdi: "DEĞİŞTİRİLMEMELİ",
        evrakSayisi: "96904102-934.02-0099",
      },
      localShowLogoLeft: false,
      localShowLogoRight: false,
      logoLeft: null,
      logoRight: null,
      institutionLogo: null,
      orientation: "portrait",
    });

    expect(invokeMock).not.toHaveBeenCalled();
  });

  it("db:transaction başarısız dönerse dossier:updated eventini yayınlamaz ve uyarı loglar", async () => {
    const invokeMock = vi.fn().mockResolvedValue({
      success: false,
      error: "SQLITE_BUSY",
    });
    const winTarget = new EventTarget();
    (globalThis as any).window = Object.assign(winTarget, {
      electron: {
        ipcRenderer: {
          invoke: invokeMock,
        },
      },
    });
    vi.spyOn(DocumentEngine, "saveDocument").mockResolvedValue(
      undefined as any,
    );
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const dossierUpdatedListener = vi.fn();
    const unsubscribe = onAppEvent("dossier:updated", dossierUpdatedListener);

    try {
      await saveDocumentToDb({
        activeDosyaId: 42,
        resolvedId: "harcama-talimati",
        selectedDocId: "harcama-talimati",
        activeTemplateConf: {
          id: "harcama-talimati",
          name: "Harcama Talimatı",
        },
        formData: {
          sunulacakMakamAdi: "BAŞKANLIK MAKAMINA",
        },
        localShowLogoLeft: false,
        localShowLogoRight: false,
        logoLeft: null,
        logoRight: null,
        institutionLogo: null,
        orientation: "portrait",
      });

      expect(warnSpy).toHaveBeenCalled();
      expect(dossierUpdatedListener).not.toHaveBeenCalled();
    } finally {
      unsubscribe();
    }
  });
});
