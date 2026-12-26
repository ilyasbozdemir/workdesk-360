/**
 * FİYAT ARAŞTIRMA MEKTUBU (BÜTÜNLEŞİK) ROTA TANIMI
 */
import type { TemplateRouteDefinition } from "@temin360/direct-procurement-core/contracts";

export const fiyatArastirmaMektubuRoute = {
  templateId: "fiyat-arastirma-mektubu",
  version: 1,
  slots: [
    {
      id: "muhatapFirma",
      label: "Muhatap Firma (İstekli)",
      kind: "firm",
      defaultSource: "document",
      required: false,
      fieldKey: "firmaId",
      description:
        "Fiyat araştırma mektubunun düzenleneceği istekli firmayı seçin",
    },
    {
      id: "komisyon",
      label: "Piyasa Fiyat Araştırma Görevlileri / Komisyonu",
      kind: "person-list",
      defaultSource: "document",
      required: false,
      fieldKey: "komisyonUyeleri",
      targetFieldKeys: [
        "komisyon",
        "fiyatKomisyonu",
        "gorevlendirilenler",
        "fiyatArastirmaGorevlileri",
        "dagitimListesi",
      ],
      sourceFieldKeys: [
        "komisyonUyeleri",
        "komisyon",
        "fiyatKomisyonu",
        "fiyatArastirmaGorevlileri",
        "gorevlendirilenler",
        "dagitimListesi",
      ],
      description: "Fiyat araştırma mektubunda yer alan piyasa araştırma görevlileri",
    },
    {
      id: "hazirlayan",
      label: "Hazırlayan Personel",
      kind: "person",
      defaultSource: "document",
      required: false,
      fieldKey: "hazirlayanPersonelAdi",
      titleFieldKey: "hazirlayanPersonelUnvan",
      sourceFieldKeys: ["hazirlayanPersonelAdi", "talepEdenPersonelAdi"],
      sourceTitleFieldKeys: ["hazirlayanPersonelUnvan", "talepEdenPersonelUnvan"],
      description: "Belgeyi hazırlayan görevli",
    },
  ],
} satisfies TemplateRouteDefinition;
