/**
 * YAKLAŞIK MALİYET ARAŞTIRMA MEKTUBU ROTA TANIMI
 * Komisyon (Piyasa Araştırma Görevlileri): person-list => dosyadaki araştırma/yaklaşık maliyet görevlileri.
 * Hazırlayan: dosyadan/ayarlardan düzenleyen personel.
 */
import type { TemplateRouteDefinition } from "@temin360/direct-procurement-core/contracts";

export const arastirmaMektubuRoute = {
  templateId: "arastirma-mektubu",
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
        "Mektubun gönderileceği istekli firmayı seçin (boş bırakılırsa Sayın İlgili; olarak düzenlenir)",
    },
    {
      id: "komisyon",
      label: "Piyasa Fiyat Araştırma Görevlileri / Komisyonu",
      kind: "person-list",
      defaultSource: "document",
      required: false,
      fieldKey: "fiyatKomisyonu",
      targetFieldKeys: [
        "komisyon",
        "komisyonUyeleri",
        "gorevlendirilenler",
        "gorevliler",
        "fiyatArastirmaGorevlileri",
      ],
      sourceFieldKeys: [
        "fiyatKomisyonu",
        "fiyatArastirmaGorevlileri",
        "komisyon",
        "komisyonUyeleri",
        "gorevlendirilenler",
        "gorevliler",
      ],
      description: "Yaklaşık maliyet ve piyasa fiyat araştırmasını yürüten komisyon/görevliler",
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
      description: "Araştırma mektubunu hazırlayan görevli",
    },
  ],
} satisfies TemplateRouteDefinition;
