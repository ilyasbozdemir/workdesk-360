/**
 * PİYASA ARAŞTIRMA VE TEKLİF MEKTUBU DAĞITIM ÇİZELGESİ ROTA TANIMI
 */
import type { TemplateRouteDefinition } from "@temin360/direct-procurement-core/contracts";

export const dagitimCizelgesiRoute = {
  templateId: "dagitim-cizelgesi",
  version: 1,
  slots: [
    {
      id: "hazirlayan",
      label: "Hazırlayan / Dağıtımı Yapan",
      kind: "person",
      defaultSource: "document",
      required: false,
      fieldKey: "hazirlayanPersonelAdi",
      titleFieldKey: "hazirlayanPersonelUnvan",
      sourceFieldKeys: ["hazirlayanPersonelAdi"],
      sourceTitleFieldKeys: ["hazirlayanPersonelUnvan"],
      description: "Dağıtım çizelgesini hazırlayan veya evrakları teslim eden görevli",
    },
  ],
} satisfies TemplateRouteDefinition;
