import type { TemplateRouteDefinition } from "@temin360/direct-procurement-core/contracts";

export const odenekVeLimitDurumuRoute: TemplateRouteDefinition = {
  templateId: "odenek-ve-limit-durumu",
  version: 1,
  slots: [
    {
      id: "muhasebeYetkilisi",
      label: "Muhasebe Yetkilisi (Arz Eden)",
      kind: "person",
      defaultSource: "document",
      required: true,
      unitCategory: "muhasebe",
      fieldKey: "muhasebeYetkilisiAdi",
      titleFieldKey: "muhasebeYetkilisiUnvan",
      targetFieldKeys: ["muhasebeYetkilisiAdi", "muhasebeYetkilisi"],
      targetTitleFieldKeys: ["muhasebeYetkilisiUnvan", "muhasebeYetkilisiUnvani"],
      sourceFieldKeys: ["muhasebeYetkilisiAdi", "muhasebeYetkilisi"],
      sourceTitleFieldKeys: ["muhasebeYetkilisiUnvan", "muhasebeYetkilisiUnvani"],
      description:
        "Bütçe sorgusu ve yıllık %10 limit özetini hazırlayıp olura arz eden muhasebe yetkilisi",
    },
    {
      id: "onaylayan",
      label: "Harcama Yetkilisi (OLUR / Onaylayan)",
      kind: "person",
      defaultSource: "settings",
      required: true,
      fieldKey: "onaylayanPersonelAdi",
      titleFieldKey: "onaylayanPersonelUnvan",
      targetFieldKeys: ["harcamaYetkilisiAdi", "onaylayanPersonelAdi"],
      targetTitleFieldKeys: [
        "harcamaYetkilisiUnvan",
        "onaylayanPersonelUnvan",
      ],
      sourceFieldKeys: ["onaylayanPersonelAdi", "harcamaYetkilisiAdi"],
      sourceTitleFieldKeys: [
        "onaylayanPersonelUnvan",
        "harcamaYetkilisiUnvan",
      ],
      description:
        "Ödenek ve limit durum belgesini OLUR ile onaylayan harcama yetkilisi",
    },
  ],
};
