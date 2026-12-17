/**
 * BİRİM FİYAT TEKLİF CETVELİ ROTA TANIMI
 */
import type { TemplateRouteDefinition } from "@temin360/direct-procurement-core/contracts";

export const birimFiyatTeklifCetveliRoute = {
  templateId: "birim-fiyat-teklif-mektubu",
  version: 1,
  slots: [
    {
      id: "hazirlayan",
      label: "Düzenleyen / İhale Yetkilisi",
      kind: "person",
      defaultSource: "document",
      required: false,
      fieldKey: "hazirlayanPersonelAdi",
      titleFieldKey: "hazirlayanPersonelUnvan",
      sourceFieldKeys: ["hazirlayanPersonelAdi"],
      sourceTitleFieldKeys: ["hazirlayanPersonelUnvan"],
      description: "Birim fiyat teklif cetvelini hazırlayan personel",
    },
  ],
} satisfies TemplateRouteDefinition;
