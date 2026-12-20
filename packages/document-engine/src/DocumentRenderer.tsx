import React from "react";
import { InvalidTemplateKeyError, TemplateRegistry } from "./TemplateRegistry";
import {
  DocumentRenderEngineType,
  DocumentRendererComponentProps,
} from "./types/contracts";
import { projectTemplateData } from "./adapters/documentNormalizer";
import { DocumentEngine } from "./DocumentEngine";

export interface DocumentRendererProps<K extends string = string>
  extends DocumentRendererComponentProps {
  templateKey: K;
  /** İsteğe bağlı provider seçimi: 'react' | 'hbs' | 'mustache' */
  engine?: DocumentRenderEngineType;
  registry?: TemplateRegistry;
}

/**
 * Belge Çizim Yönlendiricisi (DocumentRenderer)
 * - Verilen templateKey üzerinden TemplateRegistry'deki ilgili belge tanımını bulur.
 * - Seçilen provider ('hbs' | 'mustache') ise ilgili render provider HTML çıktısını
 *   izole iframe içinde çizer; 'react' ise React şablon bileşenini çalıştırır.
 */
export function DocumentRenderer(
  props: DocumentRendererProps,
): React.JSX.Element {
  const { templateKey, registry = TemplateRegistry.default } = props;

  if (!registry.has(templateKey)) {
    throw new InvalidTemplateKeyError(templateKey);
  }

  const definition = registry.get(templateKey);
  const targetEngine: DocumentRenderEngineType =
    props.engine ?? definition.engine ?? "react";

  if (targetEngine === "hbs" || targetEngine === "mustache") {
    const rawData =
      props.data && typeof props.data === "object"
        ? (props.data as Record<string, unknown>)
        : {};
    const provider = DocumentEngine.getRenderProvider(targetEngine);
    const rendered = provider.renderHtml({
      canonicalKey: TemplateRegistry.normalizeKey(templateKey),
      definition,
      data: rawData,
      headerData:
        rawData.headerData && typeof rawData.headerData === "object"
          ? (rawData.headerData as Record<string, unknown>)
          : null,
      orientation: props.orientation ?? definition.orientation ?? "portrait",
    });

    return React.createElement("iframe", {
      title: definition.title || templateKey,
      srcDoc: rendered.bodyHtml,
      sandbox: "allow-same-origin",
      className: props.className,
      style: {
        width: "100%",
        minHeight: "297mm",
        border: 0,
        backgroundColor: "#ffffff",
        transform:
          props.scale && props.scale !== 1
            ? `scale(${props.scale})`
            : undefined,
        transformOrigin: "top center",
        ...props.style,
      },
    });
  }

  const SpecificRenderer = definition.renderer;
  if (!SpecificRenderer) {
    throw new Error(
      `React şablonu "${templateKey}" için renderer bileşeni tanımlanmamış.`,
    );
  }
  const projectedData =
    definition.dataMapping && props.data && typeof props.data === "object"
      ? projectTemplateData(
          props.data as Record<string, unknown>,
          definition.dataMapping,
        )
      : props.data;

  return React.createElement(SpecificRenderer, {
    data: projectedData as any,
    orientation: props.orientation,
    chrome: props.chrome,
    scale: props.scale,
    isEditing: props.isEditing,
    onFieldChange: props.onFieldChange,
    personelListesi: props.personelListesi,
    firmaListesi: props.firmaListesi,
    birimListesi: props.birimListesi,
    firstPageLimit: props.firstPageLimit,
    className: props.className,
    style: props.style,
    containerRef: props.containerRef,
  });
}
