import React from "react";
import { describe, expect, it } from "vitest";
import { renderToString } from "react-dom/server";
import { BirimFiyatCetveli } from "../BirimFiyatCetveli.template";
import {
  getTemplateDefinition,
  getTemplateMapping,
  resolveTemplateKey,
} from "../../../registry";
import { getTemplateRouteDefinition } from "../../../route-registry";

describe("BirimFiyatCetveli Şablonu", () => {
  it("birim-fiyat-teklif-cetveli ayrı şablon olarak kayıtlıdır ve birim-fiyat-teklif-mektubu ile karışmaz", () => {
    expect(resolveTemplateKey("birim-fiyat-teklif-cetveli")).toBe(
      "birim_fiyat_teklif_cetveli",
    );
    expect(resolveTemplateKey("birim-fiyat-teklif-mektubu")).toBe(
      "birim_fiyat_teklif_mektubu",
    );

    const cetvelDef = getTemplateDefinition("birim-fiyat-teklif-cetveli");
    const mektupDef = getTemplateDefinition("birim-fiyat-teklif-mektubu");
    expect(cetvelDef?.id).toBe("birim-fiyat-teklif-cetveli");
    expect(mektupDef?.id).toBe("birim-fiyat-teklif-mektubu");
    expect(cetvelDef?.component).not.toBe(mektupDef?.component);

    const cetvelMapping = getTemplateMapping("birim-fiyat-teklif-cetveli");
    expect(cetvelMapping.dogrudanTeminNo?.sutun).toBe("temin_no");
    expect(cetvelMapping.sonTeklifVermeTarihi?.sutun).toBe("son_teklif_verme_tarihi");
    expect(cetvelMapping.sonTeklifVermeSaati?.sutun).toBe("son_teklif_verme_tarihi");

    const route = getTemplateRouteDefinition("birim-fiyat-teklif-cetveli");
    expect(route.templateId).toBe("birim-fiyat-teklif-cetveli");
  });

  it("idare, doğrudan temin no, son teklif tarih/saati, kalem tablosu, taahhüt, açıklama ve imza kutusunu çizer", () => {
    const html = renderToString(
      <BirimFiyatCetveli
        data={{
          antetSatirlari: ["T.C.", "GÜNEYYURT BELEDİYE BAŞKANLIĞI", "Fen İşleri Müdürlüğü"],
          idareAdi: "GÜNEYYURT BELEDİYE BAŞKANLIĞI",
          dogrudanTeminNo: "1",
          isinAdi: "Lisans Sözleşmesi",
          sonTeklifVermeTarihi: "22/10/2025",
          sonTeklifVermeSaati: "14:00",
          aciklama: "Teslim süresi 5 iş günüdür.",
          ihtiyacKalemleri: [
            {
              siraNo: 1,
              malzemeAdi: "Yazılım Lisansı",
              ozelligi: "Yıllık",
              birimi: "Adet",
              miktar: 1,
            },
          ],
        }}
      />,
    );

    expect(html).toContain("BİRİM FİYAT TEKLİF CETVELİ");
    expect(html).toContain("GÜNEYYURT BELEDİYE BAŞKANLIĞI");
    expect(html).toContain("Lisans Sözleşmesi");
    expect(html).toContain("22/10/2025");
    expect(html).toContain("14:00");
    expect(html).toContain("Yazılım Lisansı");
    expect(html).toContain("Toplam Tutar(K.D.V. Hariç)");
    expect(html).toContain("kabul ve taahhüt ediyorum");
    expect(html).toContain("Teslim süresi 5 iş günüdür.");
    expect(html).toContain("Firma veya Kişinin");
    expect(html).toContain("Ad Soyad/İmza/Kaşe");
  });

  it("son_teklif_verme_tarihi tek alanda tarih+saat geldiğinde tarih ve saati ayrı ayrı doldurur", () => {
    const html = renderToString(
      <BirimFiyatCetveli
        data={{
          sonTeklifVermeTarihi: "2025-10-22T10:00",
          sonTeklifVermeSaati: "2025-10-22T10:00",
        }}
      />,
    );

    expect(html).toContain("22/10/2025");
    expect(html).toContain("10:00");
    expect(html).not.toContain("2025-10-22T10:00");
  });
});
