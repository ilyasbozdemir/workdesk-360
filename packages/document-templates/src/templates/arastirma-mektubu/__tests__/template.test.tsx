import React from "react";
import { describe, expect, it } from "vitest";
import { renderToString } from "react-dom/server";
import { ArastirmaMektubu } from "../FiyatArastirmasi.template";
import { getTemplateRouteDefinition } from "../../../route-registry";
import { templateRegistry } from "../../../registry";

describe("ArastirmaMektubu — Hitap ve Komisyon Üyeleri", () => {
  it("firma verisi yoksa soldan 'Sayın İlgili;' satır başı olarak basılır", () => {
    const html = renderToString(
      <ArastirmaMektubu
        data={{
          ihtiyacKalemleri: [
            { siraNo: 1, malzemeAdi: "Kırtasiye", birimi: "Adet", miktar: 10 },
          ],
        }}
      />,
    );

    expect(html).toContain("Sayın İlgili;");
    expect(html).toContain("text-align:left");
    expect(html).not.toContain('placeholder="Firma Adresi"');
  });

  it("firma verisi gelirse ortalanmış Sayın Firma bloğu ve adres bilgileri basılır", () => {
    const html = renderToString(
      <ArastirmaMektubu
        data={{
          selectedFirma: {
            unvan: "ABC Bilişim A.Ş.",
            adres: "Atatürk Bulvarı No:12",
            ilce: "Çankaya",
            il: "Ankara",
          },
          ihtiyacKalemleri: [
            { siraNo: 1, malzemeAdi: "Kırtasiye", birimi: "Adet", miktar: 10 },
          ],
        }}
      />,
    );

    expect(html).toContain("Sayın ABC Bilişim A.Ş.");
    expect(html).toContain("Atatürk Bulvarı No:12");
    expect(html).toContain("Çankaya / Ankara");
  });

  it("fiyatKomisyonu boş dizi olsa bile komisyon/fiyatArastirmaGorevlileri üyelerini gösterir", () => {
    const html = renderToString(
      <ArastirmaMektubu
        data={{
          fiyatKomisyonu: [],
          fiyatArastirmaGorevlileri: [
            {
              komisyonGorevi: "Başkan",
              adSoyad: "Ayşe Yılmaz",
              unvan: "Mühendis",
            },
            {
              gorev: "Üye",
              ad_soyad: "Mehmet Demir",
              unvan: "Tekniker",
            },
          ],
        }}
      />,
    );

    expect(html).toContain("Ayşe Yılmaz");
    expect(html).toContain("Mühendis");
    expect(html).toContain("Mehmet Demir");
    expect(html).toContain("Tekniker");
  });

  it("arastirma-mektubu komisyon yeteneğine ve rota tanımına sahiptir", () => {
    expect(templateRegistry.arastirma_mektubu.capabilities.supportsCommission).toBe(true);
    expect(templateRegistry.fiyat_arastirma_mektubu.capabilities.supportsCommission).toBe(true);

    const route = getTemplateRouteDefinition("arastirma-mektubu");
    expect(route.slots.some((s) => s.id === "komisyon")).toBe(true);
  });
});
