/**
 * BİRİM FİYAT TEKLİF CETVELİ (DOĞRUDAN TEMİN CETVELİ) ROTA TANIMI
 */
import type { TemplateRouteDefinition } from "@temin360/direct-procurement-core/contracts";

export const birimFiyatCetveliRoute = {
  templateId: "birim-fiyat-teklif-cetveli",
  version: 1,
  slots: [
    {
      id: "muhatapFirma",
      label: "Teklif Sahibi Firma",
      kind: "firm",
      defaultSource: "document",
      required: false,
      fieldKey: "firmaId",
      description:
        "Birim fiyat teklif cetvelinin düzenleneceği istekli firmayı seçin",
    },
    {
      id: "hazirlayan",
      label: "Bilgi İçin / Hazırlayan",
      kind: "person",
      defaultSource: "document",
      required: false,
      fieldKey: "hazirlayanPersonelAdi",
      titleFieldKey: "hazirlayanPersonelUnvan",
      sourceFieldKeys: ["hazirlayanPersonelAdi"],
      sourceTitleFieldKeys: ["hazirlayanPersonelUnvan"],
      description: "Cetveli hazırlayan veya bilgi alınabilecek görevli",
    },
  ],
} satisfies TemplateRouteDefinition;
