import { describe, expect, it } from "vitest";
import { projectTemplateData } from "@worksuite-360/document-engine";
import { getTemplateMapping, templateRegistry } from "../registry";

describe("P0 Template Mapping Kapsamı ve projectTemplateData Doğrulaması", () => {
  it("kayıtlı tüm şablonların (29/29) geçerli dataMapping sözleşmesi vardır", () => {
    const entries = Object.entries(templateRegistry);
    expect(entries.length).toBeGreaterThanOrEqual(29);
    for (const [key, def] of entries) {
      const mapping = getTemplateMapping(def.id || key);
      expect(mapping, `${key} için dataMapping bulunamadı`).toBeTruthy();
      expect(Object.keys(mapping || {}).length, `${key} mapping boş`)
        .toBeGreaterThan(0);
    }
  });

  it("kritik şablon alanları projectTemplateData tarafından kırpılmaz, alakasız alanlar elenir", () => {
    const cases: Array<{ id: string; mustKeep: Record<string, unknown> }> = [
      {
        id: "muayene-kabul-tutanagi",
        mustKeep: {
          muayeneKomisyonu: [{ adSoyad: "Ali Veli", unvan: "Mühendis" }],
          yukleniciFirma: "Test A.Ş.",
          faturaNo: "FAT-001",
          olurGoster: true,
          genelToplam: 15000,
        },
      },
      {
        id: "dogrudan-temin-onay-belgesi",
        mustKeep: {
          fiyatKomisyonu: [{ adSoyad: "Ayşe Kaya" }],
          muayeneKomisyonu: [{ adSoyad: "Veli Can" }],
          odenekTertibi: "03.2.1.01",
          harcamaYetkilisiAdi: "Baskan Adı Soyadı",
          kalemler: [{ ad: "Kalem 1", miktar: 2 }],
        },
      },
      {
        id: "harcama-talimati",
        mustKeep: {
          olurTarihi: "14.12.2026",
          harcamaYetkilisiAdi: "Baskan Adı Soyadı",
          gerceklestirmeGorevlileri: "Ali CAN",
          isTutari: 50000,
          maddeNo: "22/d",
        },
      },
      {
        id: "fiyat-arastirma-mektubu",
        mustKeep: {
          sonTeklifTarihi: "20.12.2026",
          teslimGunu: 7,
          teklifSahibi: "Firma Ltd.",
          kdvOrani: 20,
          tableFontSize: 10,
        },
      },
      {
        id: "ihtiyac-listesi",
        mustKeep: {
          alimTuru: "mal",
          tur: "mal",
          olurBaslik: "OLUR",
          harcamaYetkilisiAdi: "Baskan Adı Soyadı",
          ekstraBosluk: 12,
        },
      },
    ];

    for (const c of cases) {
      const mapping = getTemplateMapping(c.id);
      const projected = projectTemplateData(
        {
          ...c.mustKeep,
          alakasizGereksizAlan: "SILINMELI",
          _internalTemp: 123,
        },
        mapping,
      );
      for (const [k, v] of Object.entries(c.mustKeep)) {
        expect(projected[k], `${c.id} -> ${k} korunmalı`).toEqual(v);
      }
      expect(projected).not.toHaveProperty("alakasizGereksizAlan");
      expect(projected).not.toHaveProperty("_internalTemp");
    }
  });

  it("Piyasa Fiyat Araştırma Tutanağı ve Yaklaşık Maliyet Cetveli gerçek firma tekliflerini ve alt alanlarını projeksiyon sonrası korur", () => {
    const sampleItems = [
      {
        id: 10,
        siraNo: 1,
        malzemeAdi: "Dizüstü Bilgisayar",
        ozelligi: "16GB RAM",
        birimi: "Adet",
        miktar: 2,
        firmaTeklifleri: { "1": 25000, "2": 27500 },
        firmaTeklifleriDetay: { "1": { birimFiyat: 25000, kdvOrani: 20 } },
        bids: { "1": 25000, "2": 27500 },
        enUygunFirmaAdi: "Alfa Teknoloji A.Ş.",
        enDusukFiyat: 25000,
        ortalamaFiyat: 26250,
        temin_dosya_id: 999,
      },
    ];
    const sampleFirmalar = [
      {
        id: 1,
        temin_firma_id: 1,
        firma_id: 101,
        unvan: "Alfa Teknoloji A.Ş.",
        firmaAdi: "Alfa Teknoloji A.Ş.",
        vergiNo: "1234567890",
        adres: "Ankara",
        yetkili: "Mehmet Yılmaz",
        teklifToplami: 50000,
        kazandi_mi: 1,
        created_at: "2026-01-01",
      },
    ];

    for (
      const tplId of [
        "piyasa-fiyat-arastirma-tutanagi",
        "yaklasik-maliyet-cetveli",
      ]
    ) {
      const mapping = getTemplateMapping(tplId);
      const projected = projectTemplateData(
        {
          isAdi: "Bilgisayar Alımı",
          ihtiyacKalemleri: sampleItems,
          firmalar: sampleFirmalar,
          firmaToplamlari: { "1": 50000 },
          hesaplamaEsasiText: "En Düşük fiyat esasına göre",
          "komisyon.0.adSoyad": "Ali Kaya",
          "komisyon.0.unvan": "Mühendis",
          headerDefinition: { lines: ["T.C.", "Test Belediyesi"] },
          antetBirimGosterilsin: true,
          rota: [{ a: "Ali", u: "Mühendis", t: "hazirlayan" }],
          hideFooter: false,
        },
        mapping,
      ) as any;

      // Firma teklifleri ve alt alanları korunmalı
      expect(projected.ihtiyacKalemleri[0].firmaTeklifleri).toEqual({
        "1": 25000,
        "2": 27500,
      });
      expect(projected.ihtiyacKalemleri[0].firmaTeklifleriDetay).toEqual({
        "1": { birimFiyat: 25000, kdvOrani: 20 },
      });
      expect(projected.ihtiyacKalemleri[0].bids).toEqual({
        "1": 25000,
        "2": 27500,
      });
      expect(projected.ihtiyacKalemleri[0].enUygunFirmaAdi).toBe(
        "Alfa Teknoloji A.Ş.",
      );
      expect(projected.ihtiyacKalemleri[0]).not.toHaveProperty(
        "temin_dosya_id",
      );

      expect(projected.firmalar[0].temin_firma_id).toBe(1);
      expect(projected.firmalar[0].vergiNo).toBe("1234567890");
      expect(projected.firmalar[0].teklifToplami).toBe(50000);
      expect(projected.firmalar[0].kazandi_mi).toBe(1);

      // Dinamik komisyon inline edit anahtarları ve ortak BASE_TEMPLATE_KEYS korunmalı
      expect(projected["komisyon.0.adSoyad"]).toBe("Ali Kaya");
      expect(projected["komisyon.0.unvan"]).toBe("Mühendis");
      expect(projected.headerDefinition).toEqual({
        lines: ["T.C.", "Test Belediyesi"],
      });
      expect(projected.antetBirimGosterilsin).toBe(true);
      expect(projected.rota).toHaveLength(1);
      expect(projected.hideFooter).toBe(false);
    }
  });

  it("KİK048-051, Harcama Pusulası ve Teslim Tesellüm dinamik alanları projeksiyon sonrası korunur", () => {
    const teslimMapping = getTemplateMapping(
      "luzum-muzekkeresi-teslim-tesellum",
    );
    const projectedTeslim = projectTemplateData(
      {
        teslimEdenler: [{ adSoyad: "Firma Yetkilisi" }],
        teslimAlanlar: [{ adSoyad: "Ambar Memuru" }],
        teslimEden_0_adSoyad: "Firma Yetkilisi",
        teslimAlan_0_unvan: "Taşınır Kayıt Yetkilisi",
        kazananFirma: "Beta Ltd.",
      },
      teslimMapping,
    );
    expect(projectedTeslim.teslimEden_0_adSoyad).toBe("Firma Yetkilisi");
    expect(projectedTeslim.teslimAlan_0_unvan).toBe("Taşınır Kayıt Yetkilisi");
    expect(projectedTeslim.kazananFirma).toBe("Beta Ltd.");

    for (
      const kikId of [
        "kik048-yapim-gecici-kabul-teklif",
        "kik049-yapim-gecici-kabul-tutanagi",
        "kik050-yapim-kesin-kabul-teklif",
        "kik051-yapim-kesin-kabul-tutanagi",
      ]
    ) {
      const mapping = getTemplateMapping(kikId);
      const projected = projectTemplateData(
        {
          muayeneKomisyonu: [{ adSoyad: "Mühendis 1" }],
          genelToplam: 420000,
          kazananFirmaUnvan: "Yapı İnşaat A.Ş.",
          kabulTarihi: "15.12.2026",
          harcamaYetkilisiAdi: "Baskan Adı Soyadı",
        },
        mapping,
      );
      expect(projected.muayeneKomisyonu).toHaveLength(1);
      expect(projected.genelToplam).toBe(420000);
      expect(projected.kazananFirmaUnvan).toBe("Yapı İnşaat A.Ş.");
      expect(projected.kabulTarihi).toBe("15.12.2026");
    }

    const pusulaMapping = getTemplateMapping("harcama-pusulasi");
    const projectedPusula = projectTemplateData(
      {
        yukleniciFirmaYetkilisi: "Hasan Demir",
        yukleniciAdresi: "İstanbul",
        firmaVergiNo: "9876543210",
      },
      pusulaMapping,
    );
    expect(projectedPusula.yukleniciFirmaYetkilisi).toBe("Hasan Demir");
    expect(projectedPusula.yukleniciAdresi).toBe("İstanbul");
    expect(projectedPusula.firmaVergiNo).toBe("9876543210");
  });
});
