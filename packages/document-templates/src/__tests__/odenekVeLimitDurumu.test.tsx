import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { OdenekVeLimitDurumu } from "../templates/odenek-ve-limit-durumu";
import {
  getTemplateDefinition,
  getTemplateMapping,
  resolveTemplateKey,
} from "../registry";
import { getTemplateRouteDefinition } from "../route-registry";

describe("Ödenek ve Limit Durumu şablonu", () => {
  it("templateRegistry ve mapping üzerinden çözümlenir", () => {
    expect(resolveTemplateKey("odenek-ve-limit-durumu")).toBe(
      "odenek_ve_limit_durumu",
    );
    const def = getTemplateDefinition("odenek-ve-limit-durumu");
    expect(def).toBeDefined();
    expect(def?.id).toBe("odenek-ve-limit-durumu");
    expect(def?.title).toBe("Ödenek ve Limit Durumu");

    const mapping = getTemplateMapping("odenek-ve-limit-durumu");
    expect(mapping.kullanilabilirOdenek?.sutun).toBe("kullanilabilir_odenek");
    expect(mapping.yaklasikMaliyetKdvHaric?.sutun).toBe("yaklasik_maliyet");

    const route = getTemplateRouteDefinition("odenek-ve-limit-durumu");
    expect(route.templateId).toBe("odenek-ve-limit-durumu");
    expect(route.slots.some((s) => s.id === "muhasebeYetkilisi")).toBe(true);
    expect(route.slots.some((s) => s.id === "onaylayan")).toBe(true);
    expect(route.slots.some((s) => s.id === "gerceklestirmeGorevlisi")).toBe(false);
  });

  it("limit ve %10 dahilindeki veriyi doğru hesaplayıp çizer", () => {
    const html = renderToStaticMarkup(
      React.createElement(OdenekVeLimitDurumu, {
        data: {
          isAdi: "Lisans Sözleşmesi",
          alimTuru: "Hizmet Alımı",
          butceYili: 2026,
          tarih: "2026-06-15",
          idareTipi: "diger",
          kullanilabilirOdenek: 250000,
          yaklasikMaliyetKdvHaric: 100000,
          kdvOrani: 20,
          yillikOdenek: 5000000,
          oncekiHarcamaToplami: 275000,
          oncekiDosyaSayisi: 2,
          muhasebeYetkilisiAdi: "Ahmet Yılmaz",
        },
      }),
    );

    expect(html).toContain("HARCAMA YETKİLİSİ MAKAMINA");
    expect(html).toContain("Lisans Sözleşmesi");
    expect(html).toContain("250.000,00 TL");
    expect(html).toContain("100.000,00 TL");
    expect(html).toContain("120.000,00 TL");
    expect(html).toContain("340.391,00 TL");
    expect(html).toContain("5.000.000,00 TL");
    expect(html).toContain("500.000,00 TL");
    expect(html).toContain("275.000,00 TL");
    expect(html).toContain("375.000,00 TL (%7,5 / %10)");
    expect(html).toContain("125.000,00 TL");
    expect(html).toContain("2 dosya");
    expect(html).toContain("yıllık %10 sınırı içindedir");
    expect(html).toContain("Muhasebe Yetkilisi");
    expect(html).toContain("Harcama Yetkilisi");
    expect(html).toContain("OLUR");
  });

  it("personel boş olsa bile Muhasebe Yetkilisi ve Harcama Yetkilisi imza blokları asla silinmez", () => {
    const html = renderToStaticMarkup(
      React.createElement(OdenekVeLimitDurumu, {
        data: {
          isAdi: "Boş İmza Testi",
          kurumAdi: "Örnek Belediye",
          muhasebeBirimAdi: "Mali Hizmetler Müdürlüğü",
        },
      }),
    );

    expect(html).toContain("Mali Hizmetler Müdürlüğü");
    expect(html).toContain("Muhasebe Yetkilisi");
    expect(html).toContain("Harcama Yetkilisi");
    expect(html).toContain("OLUR");
  });

  it("yıllık %10 sınırı aşıldığında Kurul uygun görüşü uyarısı verir", () => {
    const html = renderToStaticMarkup(
      React.createElement(OdenekVeLimitDurumu, {
        data: {
          isAdi: "Yazılım Bakım Hizmeti",
          alimTuru: "Hizmet Alımı",
          butceYili: 2026,
          tarih: "2026-06-15",
          idareTipi: "diger",
          kullanilabilirOdenek: 500000,
          yaklasikMaliyetKdvHaric: 150000,
          kdvOrani: 20,
          yillikOdenek: 2000000, // azami %10 = 200.000
          oncekiHarcamaToplami: 100000, // toplam = 250.000 -> aşım
        },
      }),
    );

    expect(html).toContain("Kamu İhale Kurulu uygun görüşü alınması gerekmektedir");
    expect(html).toContain("250.000,00 TL (%12,5 / %10)");
    expect(html).toContain("0,00 TL");
  });
});
