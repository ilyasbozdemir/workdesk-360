/**
 * İHTİYAÇ LİSTESİNE ÖZEL ROTA TANIMI
 * - Hazırlayan / Düzenleyen: Gerçekleştirme Görevlisi (hazirlayanPersonelAdi / gerceklestirmeGorevlisiAdi).
 * - Onaylayan (OLUR): Harcama Yetkilisi (onaylayanPersonelAdi / harcamaYetkilisiAdi).
 * - Sunulacak Makam: ilgili birim/makam (sunulacakMakamAdi).
 */
import type { TemplateRouteDefinition } from "@temin360/direct-procurement-core/contracts";

export const ihtiyacListesiRoute = {
  templateId: "ihtiyac-listesi",
  version: 1,
  slots: [
    {
      id: "hazirlayan",
      label: "Düzenleyen / Hazırlayan (Gerçekleştirme Görevlisi)",
      kind: "person",
      defaultSource: "document",
      required: true,
      fieldKey: "hazirlayanPersonelAdi",
      titleFieldKey: "hazirlayanPersonelUnvan",
      targetFieldKeys: [
        "hazirlayanPersonelAdi",
        "gerceklestirmeGorevlisiAdi",
        "talepEdenPersonelAdi",
      ],
      targetTitleFieldKeys: [
        "hazirlayanPersonelUnvan",
        "gerceklestirmeGorevlisiUnvani",
        "gerceklestirmeGorevlisiUnvan",
        "talepEdenPersonelUnvan",
      ],
      sourceFieldKeys: [
        "hazirlayanPersonelAdi",
        "gerceklestirmeGorevlisiAdi",
        "talepEdenPersonelAdi",
      ],
      sourceTitleFieldKeys: [
        "hazirlayanPersonelUnvan",
        "gerceklestirmeGorevlisiUnvani",
        "gerceklestirmeGorevlisiUnvan",
        "talepEdenPersonelUnvan",
      ],
      description:
        "İhtiyaç listesini düzenleyen ve onaya arz eden gerçekleştirme görevlisi",
    },
    {
      id: "onaylayan",
      label: "Onaylayan / OLUR (Harcama Yetkilisi)",
      kind: "person",
      defaultSource: "settings",
      required: true,
      fieldKey: "onaylayanPersonelAdi",
      titleFieldKey: "onaylayanPersonelUnvan",
      targetFieldKeys: ["onaylayanPersonelAdi", "harcamaYetkilisiAdi"],
      targetTitleFieldKeys: [
        "onaylayanPersonelUnvan",
        "harcamaYetkilisiUnvan",
      ],
      sourceFieldKeys: ["onaylayanPersonelAdi", "harcamaYetkilisiAdi"],
      sourceTitleFieldKeys: [
        "onaylayanPersonelUnvan",
        "harcamaYetkilisiUnvan",
      ],
      description:
        "Belge altındaki OLUR bloğunu imzalayan harcama yetkilisi",
    },
    {
      id: "sunulacakMakam",
      label: "Sunulacak Makam",
      kind: "unit",
      defaultSource: "document",
      required: false,
      fieldKey: "sunulacakMakamAdi",
      targetFieldKeys: ["sunulacakMakam", "muhatapBirim"],
      sourceFieldKeys: ["sunulacakMakamAdi", "sunulacakMakam", "muhatapBirim"],
      description: "Belgenin arz edildiği üst makam / müdürlük",
    },
  ],
} satisfies TemplateRouteDefinition;
