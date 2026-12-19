import React from "react";
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import {
  enrichCommissionMembersFromPersonel,
  isMuayeneOrKabulTemplate,
  resolveCommissionCategory,
  resolveDossierCommissionForTemplate,
} from "../services/commissionResolver";
import { applyRefreshPolicy } from "../previewData/refreshPolicy";
import { TemplateEditProvider } from "../document/TemplateEditContext";
import { TemplateRegistryService } from "../services/templateRegistryService";
import { PiyasaFiyatArastirmaGorevlendirmesi } from "../templates/piyasa-fiyat-arastirma-gorevlendirmesi/PiyasaFiyatArastirmaGorevlendirmesi.template";
import { MuayeneKabulKomisyonu } from "../templates/muayene-kabul-komisyonu-gorevlendirmesi/MuayeneKabulKomisyonu.template";
import { YaklasikMaliyetCetveli } from "../templates/yaklasik-maliyet-cetveli/YaklasikMaliyetCetveli.template";

describe("Stage 7 — Commission Resolver & TemplateRegistryService Workflow Tests", () => {
  describe("1. Central Commission Classification (resolveCommissionCategory)", () => {
    it("should classify by explicit scope first", () => {
      expect(resolveCommissionCategory({ belge_kapsami: "piyasa_arastirma" }))
        .toBe("maliyet");
      expect(resolveCommissionCategory({ belge_kapsami: "yaklasik_maliyet" }))
        .toBe("maliyet");
      expect(resolveCommissionCategory({ belgeKapsami: "muayene_kabul" })).toBe(
        "muayene",
      );
      expect(resolveCommissionCategory({ belge_kapsami: "ihale_komisyonu" }))
        .toBe("ihale");
      expect(resolveCommissionCategory({ belge_kapsami: "gizli" })).toBe(
        "unmapped",
      );
    });

    it("should fall back to verified legacy database IDs", () => {
      expect(resolveCommissionCategory({ komisyon_id: 1 })).toBe("maliyet");
      expect(resolveCommissionCategory({ komisyon_id: 2 })).toBe("muayene");
      expect(resolveCommissionCategory({ komisyon_id: "1" })).toBe("maliyet");
      expect(resolveCommissionCategory({ komisyon_id: "2" })).toBe("muayene");
    });

    it("should fall back to normalized text classification", () => {
      expect(
        resolveCommissionCategory({
          komisyon_turu: "Piyasa Fiyat Araştırması",
        }),
      ).toBe("maliyet");
      expect(
        resolveCommissionCategory({
          komisyon_adi: "Muayene ve Kabul Komisyonu",
        }),
      ).toBe("muayene");
      expect(resolveCommissionCategory({ gorev: "Fiyat Araştırma Görevlisi" }))
        .toBe("maliyet");
    });

    it("should handle unmapped or invalid inputs safely without throwing", () => {
      expect(resolveCommissionCategory(null)).toBe("unmapped");
      expect(resolveCommissionCategory(undefined)).toBe("unmapped");
      expect(resolveCommissionCategory({})).toBe("unmapped");
      expect(resolveCommissionCategory({ komisyon_turu: "Bilinmeyen Heyet" }))
        .toBe("unmapped");
    });
  });

  describe("2. TemplateRegistryService Workflow Metadata Helpers", () => {
    it("should retrieve workflow metadata for templates with workflow", () => {
      const workflow = TemplateRegistryService.getWorkflow("harcama-talimati");
      expect(workflow).toBeDefined();

      const routing = TemplateRegistryService.getRouting("harcama-talimati");
      expect(routing).toBeDefined();
      expect(routing?.mode).toBe("role");
      expect(routing?.targetRole).toBe("harcama_yetkilisi");

      const rules = TemplateRegistryService.getSignatureRules(
        "harcama-talimati",
      );
      expect(rules).toBeDefined();
      expect(rules?.length).toBe(2);

      const approvalRole = TemplateRegistryService.getApprovalRole(
        "harcama-talimati",
      );
      expect(approvalRole).toBe("harcama_yetkilisi");
    });

    it("should return undefined for templates without workflow metadata or non-existent template", () => {
      expect(TemplateRegistryService.getWorkflow("non-existent-template"))
        .toBeUndefined();
      expect(TemplateRegistryService.getRouting("non-existent-template"))
        .toBeUndefined();
      expect(TemplateRegistryService.getSignatureRules("non-existent-template"))
        .toBeUndefined();
    });
  });

  describe("3. Canonical Dossier Commission Isolation (Dosya #1 Regression)", () => {
    const dosya1PersonelPool = [
      { id: 1, ad_soyad: "Baskan Adı Soyadı", unvan: "Belediye Başkanı" },
      { id: 2, ad_soyad: "Ali CAN", unvan: "Mali Hizmetler Müdürü" },
      { id: 3, ad_soyad: "Mert DEMİR", unvan: "Fen İşleri Müdürü" },
      { id: 4, ad_soyad: "Hasan EROĞLU", unvan: "Tekniker" },
      { id: 5, ad_soyad: "MAHMUT TOK", unvan: "Tekniker" },
      { id: 6, ad_soyad: "Mehmet TEZCAN", unvan: "Bld. Personeli" },
      { id: 7, ad_soyad: "Muhammet GÜNEŞ", unvan: "Memur" },
    ];

    // Dosya #1 "Lisans Sözleşmesi" DATA_TeminKomisyon satırları (8 Piyasa + 3 Muayene = 11 satır)
    const dosya1KomisyonRows = [
      {
        id: 101,
        komisyon_id: 1,
        ad_soyad: "Baskan Adı Soyadı",
        gorev: "Harcama Yetkilisi",
        komisyon_turu: "Yaklaşık Maliyet Tespit Komisyonu",
      },
      {
        id: 102,
        komisyon_id: 1,
        ad_soyad: "Baskan Adı Soyadı",
        gorev: "Satın Alma Harcama Yetkilisi",
        komisyon_turu: "Yaklaşık Maliyet Tespit Komisyonu",
      },
      {
        id: 103,
        komisyon_id: 1,
        ad_soyad: "Ali CAN",
        gorev: "Gerçekleştirme Görevlisi",
        komisyon_turu: "Yaklaşık Maliyet Tespit Komisyonu",
      },
      {
        id: 104,
        komisyon_id: 1,
        ad_soyad: "Ali CAN",
        gorev: "Muhasebe Yetkilisi",
        komisyon_turu: "Yaklaşık Maliyet Tespit Komisyonu",
      },
      {
        id: 105,
        komisyon_id: 1,
        personel_id: 0,
        ad_soyad: "Mert DEMİR",
        unvan: "Fiyat Araştırma Görevlisi",
        gorev: "Fiyat Araştırma Görevlisi",
        komisyon_turu: "Yaklaşık Maliyet Tespit Komisyonu",
      },
      {
        id: 106,
        komisyon_id: 1,
        personel_id: 4,
        ad_soyad: "Hasan EROĞLU",
        unvan: "Tekniker",
        gorev: "Fiyat Araştırma Görevlisi",
        komisyon_turu: "Yaklaşık Maliyet Tespit Komisyonu",
      },
      {
        id: 107,
        komisyon_id: 1,
        personel_id: 5,
        ad_soyad: "MAHMUT TOK",
        unvan: "Tekniker",
        gorev: "Fiyat Araştırma Görevlisi",
        komisyon_turu: "Yaklaşık Maliyet Tespit Komisyonu",
      },
      {
        id: 108,
        komisyon_id: 1,
        personel_id: null,
        ad_soyad: "Mehmet TEZCAN",
        unvan: "",
        gorev: "Fiyat Araştırma Görevlisi",
        komisyon_turu: "Yaklaşık Maliyet Tespit Komisyonu",
      },
      // Muayene & Kabul Komisyonu (3 personel)
      {
        id: 201,
        komisyon_id: 2,
        personel_id: 3,
        ad_soyad: "Mert DEMİR",
        unvan: "Komisyon Başkanı",
        gorev: "Komisyon Başkanı",
        komisyon_turu: "Muayene Kabul ve Tespit Komisyonu",
      },
      {
        id: 202,
        komisyon_id: 2,
        personel_id: 7,
        ad_soyad: "Muhammet GÜNEŞ",
        unvan: "Memur",
        gorev: "Üye",
        komisyon_turu: "Muayene Kabul ve Tespit Komisyonu",
      },
      {
        id: 203,
        komisyon_id: 2,
        personel_id: 6,
        ad_soyad: "Mehmet TEZCAN",
        unvan: "Üye",
        gorev: "Üye",
        komisyon_turu: "Muayene Kabul ve Tespit Komisyonu",
      },
    ];

    it("resolves exact 4 Piyasa officers without Muayene leakage or Hazırlayan deletion", () => {
      const piyasaOfficers = resolveDossierCommissionForTemplate(
        dosya1KomisyonRows,
        {
          templateId: "piyasa-fiyat-arastirma-gorevlendirmesi",
          personelList: dosya1PersonelPool,
          onaylayanAdi: "Baskan Adı Soyadı",
        },
      );

      expect(piyasaOfficers.map((m) => m.adSoyad)).toEqual([
        "Mert DEMİR",
        "Hasan EROĞLU",
        "MAHMUT TOK",
        "Mehmet TEZCAN",
      ]);
      // Muayene üyesi Muhammet GÜNEŞ Piyasa belgesine sızmamalı
      expect(piyasaOfficers.some((m) => m.adSoyad.includes("Muhammet"))).toBe(
        false,
      );
      // Komisyon içi görev etiketleri unvan olarak basılmamalı, TANIM_Personel gerçek unvanları alınmalı
      expect(
        piyasaOfficers.find((m) => m.adSoyad === "Mert DEMİR")?.unvan,
      ).toBe("Fen İşleri Müdürü");
      expect(piyasaOfficers.find((m) => m.adSoyad === "Mehmet TEZCAN")?.unvan)
        .toBe("Bld. Personeli");

      // Şablon render çıktısında Mehmet TEZCAN hem Hazırlayan olsa bile görevlendirilenlerde korunmalı
      const html = renderToStaticMarkup(
        React.createElement(PiyasaFiyatArastirmaGorevlendirmesi, {
          data: {
            isinAdi: "Lisans Sözleşmesi",
            olurYazisi: true,
            hazirlayanPersonelAdi: "Mehmet TEZCAN",
            hazirlayanPersonelUnvan: "Bld. Personeli",
            onaylayanPersonelAdi: "Baskan Adı Soyadı",
            onaylayanPersonelUnvan: "Belediye Başkanı",
            gorevlendirilenler: piyasaOfficers,
            dagitimListesi: piyasaOfficers,
          },
        }),
      );
      expect(html).toContain("Mert DEMİR");
      expect(html).toContain("Hasan EROĞLU");
      expect(html).toContain("MAHMUT TOK");
      expect(html).toContain("Mehmet TEZCAN");
      expect(html).not.toContain("Muhammet GÜNEŞ");
    });

    it("resolves exact 3 Muayene members without Piyasa leakage and does not misclassify kabul-edilen-teklif", () => {
      expect(isMuayeneOrKabulTemplate("muayene-kabul-komisyonu")).toBe(true);
      expect(isMuayeneOrKabulTemplate("kabul-edilen-teklif")).toBe(false);

      const muayeneOfficers = resolveDossierCommissionForTemplate(
        dosya1KomisyonRows,
        {
          templateId: "muayene-kabul-komisyonu",
          personelList: dosya1PersonelPool,
          onaylayanAdi: "Baskan Adı Soyadı",
        },
      );

      expect(muayeneOfficers.map((m) => m.adSoyad)).toEqual([
        "Mert DEMİR",
        "Muhammet GÜNEŞ",
        "Mehmet TEZCAN",
      ]);
      expect(muayeneOfficers.some((m) => m.adSoyad.includes("Hasan EROĞLU")))
        .toBe(false);
      expect(muayeneOfficers.some((m) => m.adSoyad.includes("MAHMUT TOK")))
        .toBe(false);

      const html = renderToStaticMarkup(
        React.createElement(MuayeneKabulKomisyonu, {
          data: {
            isinAdi: "Lisans Sözleşmesi",
            olurYazisi: true,
            hazirlayanPersonelAdi: "Mehmet TEZCAN",
            hazirlayanPersonelUnvan: "Bld. Personeli",
            onaylayanPersonelAdi: "Baskan Adı Soyadı",
            onaylayanPersonelUnvan: "Belediye Başkanı",
            muayeneKomisyonu: muayeneOfficers,
            gorevlendirilenler: muayeneOfficers,
            dagitimListesi: muayeneOfficers,
          },
        }),
      );
      expect(html).toContain("Mert DEMİR");
      expect(html).toContain("Muhammet GÜNEŞ");
      expect(html).toContain("Mehmet TEZCAN");
      expect(html).not.toContain("Hasan EROĞLU");
    });

    it("enriches Mert DEMİR (Memur) and Mehmet TEZCAN (Bld. Personeli) even with role-polluted/missing unvan and Turkish casing, and shows Komisyon Yönetimi tooltip in edit mode without <select>", () => {
      const personelPool = [
        { id: 1, ad_soyad: "Mert DEMİR", unvan: "Memur" },
        { id: 2, ad_soyad: "Hasan EROĞLU", unvan: "Tekniker" },
        { id: 3, ad_soyad: "MAHMUT TOK", unvan: "Tekniker" },
        { id: 4, ad_soyad: "Mehmet TEZCAN", unvan: "Bld. Personeli" },
        { id: 5, ad_soyad: "Baskan Adı Soyadı", unvan: "Belediye Başkanı" },
      ];

      const staleCommission = [
        {
          adSoyad: "MUSTAFA ÇALIŞKAN",
          unvan: "",
          gorevi: "Fiyat Araştırma Görevlisi",
        },
        {
          adSoyad: "HASAN EROĞLU",
          unvan: "Tekniker",
          gorevi: "Fiyat Araştırma Görevlisi",
        },
        {
          adSoyad: "MUSTAFA TUNCER",
          unvan: "Tekniker",
          gorevi: "Fiyat Araştırma Görevlisi",
        },
        {
          adSoyad: "MEHMET MUTLU",
          unvan: "Fiyat Araştırma Görevlisi",
          gorevi: "Fiyat Araştırma Görevlisi",
        },
      ];

      const enriched = enrichCommissionMembersFromPersonel(
        staleCommission,
        personelPool,
      );
      expect(enriched.map((m) => m.unvan)).toEqual([
        "Memur",
        "Tekniker",
        "Tekniker",
        "Bld. Personeli",
      ]);

      const previewHtml = renderToStaticMarkup(
        React.createElement(YaklasikMaliyetCetveli, {
          data: {
            isAdi: "Lisans Sözleşmesi",
            komisyon: staleCommission,
            baskanAdi: "Baskan Adı Soyadı",
            baskanUnvan: "Belediye Başkanı",
            personelListesi: personelPool,
            ihtiyacKalemleri: [{
              siraNo: 1,
              malzemeAdi: "Yazılım Lisansı",
              miktar: 1,
              birimi: "Adet",
            }],
          },
        }),
      );

      expect(previewHtml).toContain("Memur");
      expect(previewHtml).toContain("Bld. Personeli");

      const editHtml = renderToStaticMarkup(
        React.createElement(
          TemplateEditProvider,
          {
            isEditing: true,
            personelListesi: personelPool,
            onFieldChange: () => {},
            data: {
              isAdi: "Lisans Sözleşmesi",
              komisyon: staleCommission,
              baskanAdi: "Baskan Adı Soyadı",
              baskanUnvan: "Belediye Başkanı",
              personelListesi: personelPool,
            },
          },
          React.createElement(YaklasikMaliyetCetveli, {
            data: {
              isAdi: "Lisans Sözleşmesi",
              komisyon: staleCommission,
              baskanAdi: "Baskan Adı Soyadı",
              baskanUnvan: "Belediye Başkanı",
              personelListesi: personelPool,
              ihtiyacKalemleri: [{
                siraNo: 1,
                malzemeAdi: "Yazılım Lisansı",
                miktar: 1,
                birimi: "Adet",
              }],
            },
          }),
        ),
      );

      expect(editHtml).toContain("Komisyon Yönetimi&#x27;nden gelmektedir");
      expect((editHtml.match(/<select/g) || []).length).toBe(0);
    });

    it("applyRefreshPolicy overwrites stale personnel unvans and dot-key overrides when overwritePersonnel is true", () => {
      const freshSource = {
        komisyon: [
          {
            adSoyad: "Mert DEMİR",
            unvan: "Memur",
            gorevi: "Fiyat Araştırma Görevlisi",
          },
          {
            adSoyad: "Mehmet TEZCAN",
            unvan: "Bld. Personeli",
            gorevi: "Fiyat Araştırma Görevlisi",
          },
        ],
        baskanAdi: "Baskan Adı Soyadı",
        baskanUnvan: "Belediye Başkanı",
      };
      const staleSnapshot = {
        komisyon: [
          {
            adSoyad: "Mert DEMİR",
            unvan: "",
            gorevi: "Fiyat Araştırma Görevlisi",
          },
          {
            adSoyad: "Mehmet TEZCAN",
            unvan: "",
            gorevi: "Fiyat Araştırma Görevlisi",
          },
        ],
        "komisyon.0.unvan": "",
        "komisyon.3.unvan": "",
        baskanAdi: "Baskan Adı Soyadı",
        baskanUnvan: "Harcama Yetkilisi",
      };

      const refreshed = applyRefreshPolicy(freshSource, staleSnapshot, {
        overwritePersonnel: true,
      });
      expect(refreshed.komisyon[0].unvan).toBe("Memur");
      expect(refreshed.komisyon[1].unvan).toBe("Bld. Personeli");
      expect(refreshed["komisyon.0.unvan"]).toBeUndefined();
      expect(refreshed.baskanUnvan).toBe("Belediye Başkanı");
    });
  });
});
