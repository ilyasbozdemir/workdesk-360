import React from "react";
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { DagitimCizelgesi } from "../DagitimCizelgesi.template";
import {
  getTemplateMapping,
  resolveTemplateKey,
  templateRegistry,
} from "../../../registry";
import { getTemplateRouteDefinition } from "../../../route-registry";
import { toCanonicalDocId } from "../../../constants/template-constants";

describe("DagitimCizelgesi", () => {
  it("template registry ve canonical alias çözümlemelerini doğru yapar", () => {
    expect(resolveTemplateKey("dagitim-cizelgesi")).toBe("dagitim_cizelgesi");
    expect(resolveTemplateKey("dagitim_cizelgesi")).toBe("dagitim_cizelgesi");
    expect(resolveTemplateKey("teklif-mektubu-dagitim-cizelgesi")).toBe(
      "dagitim_cizelgesi",
    );
    expect(toCanonicalDocId("dagitim-cizelgesi")).toBe("dagitim-cizelgesi");
    expect(toCanonicalDocId("teklif-mektubu-dagitim-cizelgesi")).toBe(
      "dagitim-cizelgesi",
    );
    expect(templateRegistry.dagitim_cizelgesi.id).toBe("dagitim-cizelgesi");
    expect(getTemplateMapping("dagitim-cizelgesi")).toBeDefined();
    expect(getTemplateRouteDefinition("dagitim-cizelgesi").templateId).toBe(
      "dagitim-cizelgesi",
    );
  });

  it("örnek veri barındırmadan dinamik başlık, 6 satır ve alt beyan metni çizer", () => {
    const html = renderToStaticMarkup(React.createElement(DagitimCizelgesi, {}));

    expect(html).toContain(
      "PİYASA ARAŞTIRMA VE TEKLİF MEKTUBU DAĞITIM ÇİZELGESİ",
    );
    expect(html).toContain("İŞİN ADI:");
    expect(html).toContain("PİYASA ARAŞTIRMA EVRAĞI");
    expect(html).toContain("VERİLİŞ TARİHİ");
    expect(html).toContain("ALINIŞ TARİHİ");
    expect(html).toContain("TEKLİF MEKTUBU EVRAĞI");

    // Verilen HTML'deki örnek veriler kesinlikle hardcoded olmamalıdır
    expect(html).not.toContain("GÜNEYYURT BELEDİYE BAŞKANLIĞI");
    expect(html).not.toContain("Lisans Sözleşmesi");
    expect(html).not.toContain("1 kalem Malzeme");

    // Varsayılan olarak 6 satır numaralandırması
    expect(html).toContain(">1<");
    expect(html).toContain(">6<");
  });

  it("sağlanan dosya konusu, kalem sayısı ve alım türünü dinamik olarak yansıtır", () => {
    const html = renderToStaticMarkup(
      React.createElement(DagitimCizelgesi, {
        data: {
          isinAdi: "Kırtasiye Malzemesi Alımı",
          alimTuru: "mal",
          ihtiyacKalemleri: [{ ad: "Kalem" }, { ad: "Kağıt" }, { ad: "Dosya" }],
        },
      }),
    );

    expect(html).toContain("Kırtasiye Malzemesi Alımı");
    expect(html).toContain(
      "Kurumumuzun ihtiyacı olan 3 kalem Malzeme için piyasa araştırma ve/veya Teklif Mektubunu teslim aldım.",
    );
  });
});
